/**
 * src/server.js
 * Express + Socket.IO server with Redis adapter, S3 presign endpoint, Razorpay order creation & webhook,
 * plus simple vendor create endpoint that emits realtime events to admin and vendor rooms.
 *
 * Configure via environment variables (see .env.example).
 */

import express from "express";
import http from "http";
import dotenv from "dotenv";
dotenv.config();

import { Server as SocketIOServer } from "socket.io";
import { createClient } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import bodyParser from "body-parser";
import cors from "cors";
import { Pool } from "pg";
import { v4 as uuidv4 } from "uuid";

import { getUploadPresignedUrl } from "./libs/s3.js";
import { verifyRazorpaySignature } from "./utils/razorpay.js";
import { sendRegistrationEmail } from "./libs/email.js";

import Razorpay from "razorpay";

const app = express();
app.use(bodyParser.json({limit: '10mb'}));
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));

const server = http.createServer(app);

const PORT = process.env.PORT || 4000;

/* ======= Socket.IO + Redis adapter setup ======= */
let io;
async function initSocket(httpServer) {
  const pubClient = createClient({ url: process.env.REDIS_URL });
  const subClient = pubClient.duplicate && pubClient.duplicate();
  await pubClient.connect();
  await subClient.connect();

  io = new SocketIOServer(httpServer, {
    cors: { origin: process.env.FRONTEND_URL || '*', credentials: true },
    transports: ['websocket','polling'],
  });
  io.adapter(createAdapter(pubClient, subClient));

  io.use((socket, next) => {
    // simple token auth - expects handshake.auth = { token }
    try {
      const token = socket.handshake.auth?.token || (socket.handshake.headers?.authorization||'').split(' ')[1];
      if (!token) return next(new Error('Auth token required'));
      // verify JWT (synchronous for brevity)
      import('jsonwebtoken').then(({default: jwt}) => {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = { id: payload.sub, role: payload.role, email: payload.email };
        next();
      }).catch(err => next(new Error('Invalid token')));
    } catch (err) {
      return next(new Error('Socket auth error'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user || {};
    if (user.role === 'admin') {
      socket.join('admin');
    } else if (user.role === 'vendor') {
      socket.join(`vendor:${user.id}`);
    }
    socket.on('admin:watchVendor', vendorId => {
      if (socket.user?.role === 'admin') socket.join(`vendor:${vendorId}`);
    });
    socket.on('admin:message', data => {
      if (socket.user?.role !== 'admin') return;
      const payload = { from: socket.user.email, message: data.message, ts: new Date().toISOString() };
      io.to(`vendor:${data.vendorId}`).emit('vendor:message', payload);
    });
    socket.on('disconnect', () => {});
  });

  console.log('Socket.IO initialized');
}

/* ======= DB ======= */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function createVendorRecord(payload) {
  const q = `INSERT INTO vendors (name, shop_name, phone, email, aadhar_number, pan_number, aadhar_image_key, pan_image_key, gst_number, address, latitude, longitude, shop_image_key, subscription_plan, subscription_status)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'pending') RETURNING *`;
  const vals = [
    payload.name, payload.shop_name, payload.phone, payload.email,
    payload.aadhar_number || null, payload.pan_number || null, payload.aadhar_image_key || null,
    payload.pan_image_key || null, payload.gst_number || null, payload.address || null,
    payload.latitude || null, payload.longitude || null, payload.shop_image_key || null,
    payload.subscription_plan || 'basic'
  ];
  const res = await pool.query(q, vals);
  return res.rows[0];
}

/* ======= Routes ======= */

app.get('/health', (req,res)=> res.json({ok:true}));

// presign upload - returns a single presigned URL for PUT
app.post('/api/uploads/presign', async (req,res) => {
  try {
    const { key, contentType, expires = 900 } = req.body;
    if (!key || !contentType) return res.status(400).json({error: 'key and contentType required'});
    const url = await getUploadPresignedUrl({ key, contentType, expiresSeconds: expires });
    return res.json({ url, key });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'presign error' });
  }
});

// create vendor (partial) - expects client to have uploaded images to S3 already and pass the s3 keys
app.post('/api/vendors', async (req,res) => {
  try {
    const vendor = await createVendorRecord(req.body);
    // emit realtime event to admin room
    if (io) io.to('admin').emit('vendor:created', {
      vendorId: vendor.id,
      name: vendor.name,
      shop_name: vendor.shop_name,
      phone: vendor.phone,
      email: vendor.email,
      created_at: vendor.created_at
    });
    return res.json({ vendor });
  } catch (err) {
    console.error('create vendor', err);
    return res.status(500).json({ error: 'create vendor failed' });
  }
});

// create razorpay order
app.post('/api/payments/create-order', async (req,res) => {
  try {
    const { amountPaise, currency='INR', receiptVendorId, notes = {} } = req.body;
    const razor = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_SECRET });
    const order = await razor.orders.create({
      amount: amountPaise,
      currency,
      receipt: `vendor_${receiptVendorId}_${Date.now()}`,
      notes: { vendorId: receiptVendorId, ...notes },
      payment_capture: 1
    });
    return res.json(order);
  } catch (err) {
    console.error('create order', err);
    res.status(500).json({ error: 'create order failed' });
  }
});

// Razorpay webhook
app.post('/api/payments/webhook', async (req,res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const verified = verifyRazorpaySignature(req.body, signature, process.env.RAZORPAY_WEBHOOK_SECRET);
    if (!verified) return res.status(400).send('invalid signature');

    const event = req.body.event;
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = req.body.payload?.payment?.entity || {};
      const orderEntity = req.body.payload?.order?.entity || {};
      const vendorId = orderEntity?.notes?.vendorId || orderEntity?.receipt; // fallback
      // save payment in DB
      await pool.query(
        `INSERT INTO payments (vendor_id, razorpay_order_id, razorpay_payment_id, amount, currency, status)
         VALUES ($1,$2,$3,$4,$5,$6)`,
         [vendorId, orderEntity?.id, paymentEntity?.id, paymentEntity?.amount, paymentEntity?.currency, paymentEntity?.status]
      );
      // update vendor status
      await pool.query(`UPDATE vendors SET subscription_status='active' WHERE id = $1`, [vendorId]);

      // send registration email
      const vendorRes = await pool.query(`SELECT * FROM vendors WHERE id = $1`, [vendorId]);
      const vendor = vendorRes.rows[0];
      if (vendor) {
        await sendRegistrationEmail(vendor.email, { vendor, payment: paymentEntity });
      }

      // emit realtime events
      const payload = { vendorId, status: 'active', paymentId: paymentEntity?.id, amount: paymentEntity?.amount, ts: new Date().toISOString() };
      if (io) {
        io.to(`vendor:${vendorId}`).emit('vendor:payment:update', payload);
        io.to('admin').emit('vendor:payment:update', payload);
      }
    }

    res.status(200).send('ok');
  } catch (err) {
    console.error('webhook error', err);
    res.status(500).send('error');
  }
});

// admin endpoints (example)
app.get('/api/admin/vendors', async (req,res) => {
  const pg = await pool.query('SELECT id, name, shop_name, email, phone, subscription_status, created_at FROM vendors ORDER BY created_at DESC LIMIT 200');
  res.json(pg.rows);
});

(async ()=> {
  await initSocket(server);
  server.listen(PORT, ()=> console.log(`Server listening on ${PORT}`));
})();
