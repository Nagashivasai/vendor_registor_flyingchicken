
# Vendor Registration App — Realtime (Full instructions)

This repository is a scaffold for a production-ready vendor registration system with realtime features:
- Vendor registration (form, upload of Aadhar/PAN/shop image via presigned S3 URLs)
- Payment flow via Razorpay (server-side order creation + webhook verification)
- Realtime notifications and admin live feed via Socket.IO using a Redis adapter (scales across instances)
- Email notifications via Amazon SES (templated)
- Local dev using docker-compose (Postgres + Redis)
- Dockerized backend + frontend, ready for ECR/ECS deployment

**Important architecture notes**
- We use Socket.IO with the Redis adapter so multiple backend instances can broadcast events. See Socket.IO docs for the adapter. (recommended for horizontal scaling). See: Socket.IO Redis Adapter docs.
- Use an AWS Application Load Balancer (ALB) in front of ECS Fargate; ALB provides native WebSocket support and works with Socket.IO. See AWS docs for ALB websocket support.
- Generate S3 presigned URLs using the AWS SDK v3 `getSignedUrl` helper for secure client-side uploads.
- Verify Razorpay webhook signatures (x-razorpay-signature) in your webhook endpoint to avoid spoofed events.
- SES requires you to move out of the sandbox to send email to arbitrary recipients.

**Key references**
- AWS ALB WebSocket support. citeturn0search0
- Socket.IO Redis adapter (scaling sockets). citeturn0search16turn0search1
- Generate S3 presigned URLs (AWS SDK v3). citeturn0search17turn0search2
- Razorpay webhook testing & verification. citeturn0search3turn0search8
- SES sandbox → production & templated emails. citeturn0search4turn0search14

---

## What's in this scaffold

- backend/
  - src/server.js            (Express + Socket.IO server, routes & webhook handlers)
  - src/libs/s3.js          (S3 presign helper)
  - src/libs/db.js          (Postgres pool + helper queries)
  - src/libs/email.js       (SES templated email sender)
  - src/utils/razorpay.js   (webhook signature verification)
  - seed-admin.js           (create admin user)
  - package.json, Dockerfile

- frontend/
  - pages/index.js          (vendor registration form)
  - pages/admin.js          (live admin feed)
  - lib/socket.js           (socket client helper)
  - package.json, Dockerfile

- docker-compose.yml       (postgres + redis for local dev)
- scripts/simulate_webhook.js  (simulate Razorpay webhook locally)
- README-full.md (this file)

---

## Local development (quick start)

Prereqs:
- Node.js v18+
- Docker & Docker Compose (for Postgres + Redis)
- AWS credentials (for S3 presign & SES) OR stub those for local dev
- Razorpay test keys (for payment flow)

Steps:

1. Copy `.env.example` to `.env` in the project root and fill values (DB, REDIS, AWS keys, Razorpay keys).
2. Start local infra:
   ```
   docker-compose up -d
   ```
   This will run Postgres (vendor_db:5432) and Redis (6379).

3. Initialize DB schema:
   - Connect to Postgres and run SQL from `backend/migrations/init.sql` (file included).
   - Or run the provided seed script after installing packages.

4. Install & start backend:
   ```
   cd backend
   npm install
   npm run seed      # creates admin
   npm run dev       # starts server (src/server.js)
   ```

5. Install & start frontend:
   ```
   cd frontend
   npm install
   npm run dev
   ```

6. Open:
   - Frontend: http://localhost:3000  (registration form)
   - Admin: http://localhost:3000/admin  (live feed)

7. Test realtime:
   - Register a vendor via the form → admin should immediately see `vendor:created`
   - Simulate a successful payment (use Razorpay test checkout or run `node scripts/simulate_webhook.js`) → vendor and admin will receive `vendor:payment:update` events.

---

## Simulate Razorpay webhook (local)
```
cd scripts
npm install
node simulate_webhook.js --url http://localhost:4000/api/payments/webhook --vendorId <vendorId> --secret <RAZORPAY_WEBHOOK_SECRET>
```
This will send a test webhook (signed) to your local webhook endpoint so you can observe DB updates + socket emits.

---

## Production deployment (AWS overview)

The README includes detailed step-by-step AWS instructions and Terraform hints to:
1. Create an RDS Postgres instance (Multi-AZ recommended).
2. Create an ElastiCache Redis cluster (in same VPC & subnets as ECS tasks).
3. Create S3 bucket (private) for uploads, enable SSE at rest.
4. Verify domain in SES and request production access (move out of sandbox).
5. Create ECR repos, build images, push backend & frontend images.
6. Create ECS cluster + Task Definition (Fargate) with environment variables from Secrets Manager.
7. Create an Application Load Balancer (ALB) with HTTPS listener (ACM cert) and a target group pointing to ECS service.
   - **Important**: enable target group stickiness; Socket.IO + Redis adapter still requires sticky sessions to avoid HTTP 400 during handshake in some setups. See Socket.IO docs. citeturn0search1turn0search6
8. Configure ALB idle timeout to > 2 minutes (recommended 400s) to keep long-lived connections stable.
9. Configure Razorpay webhook URL (HTTPS) and webhook secret; verify and test in their dashboard.
10. Configure CloudFront in front of static frontend or host Next.js on SSR cluster. Use Route53 & ACM for DNS & TLS.

There is a `terraform/` folder with starter templates in this repo to get you going (you'll still need to adapt and add secrets).

---

## Next steps I can do for you (pick any)
- I can push this scaffold as a ZIP for download (done below).
- I can expand the Terraform module to a full IaC template for ECS + RDS + ElastiCache + ALB.
- I can implement more robust migrations (Prisma / TypeORM), tests, monitoring & CI (GitHub Actions).

---

Enjoy — the ZIP is ready below.
