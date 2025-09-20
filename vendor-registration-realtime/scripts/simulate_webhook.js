/**
 * scripts/simulate_webhook.js
 * Usage:
 *   node simulate_webhook.js --url http://localhost:4000/api/payments/webhook --vendorId <vendorId> --secret <webhook_secret>
 *
 * Sends a test payload signed with the webhook secret so your local webhook handler can verify and process it.
 */
import axios from 'axios';
import crypto from 'crypto';
import minimist from 'minimist';

const argv = minimist(process.argv.slice(2));
const url = argv.url || 'http://localhost:4000/api/payments/webhook';
const vendorId = argv.vendorId || argv.vendor || 'test-vendor-id';
const secret = argv.secret || process.env.RAZORPAY_WEBHOOK_SECRET || 'whsec_test';

const payload = {
  event: 'payment.captured',
  payload: {
    payment: {
      entity: {
        id: 'pay_' + Date.now(),
        amount: 10000,
        currency: 'INR',
        status: 'captured'
      }
    },
    order: {
      entity: {
        id: 'order_test_' + Date.now(),
        notes: { vendorId }
      }
    }
  }
};
const body = JSON.stringify(payload);
const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');

(async ()=>{
  try {
    const res = await axios.post(url, payload, { headers: { 'x-razorpay-signature': signature, 'Content-Type':'application/json' }});
    console.log('webhook response', res.status, res.data);
  } catch (err) {
    console.error('error', err.response?.status, err.response?.data || err.message);
  }
})();
