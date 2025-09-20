-- init.sql: create required tables for vendor app
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  shop_name TEXT,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  aadhar_number TEXT,
  pan_number TEXT,
  aadhar_image_key TEXT,
  pan_image_key TEXT,
  gst_number TEXT,
  address TEXT,
  latitude NUMERIC,
  longitude NUMERIC,
  shop_image_key TEXT,
  subscription_plan TEXT,
  subscription_status TEXT DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT now(),
  updated_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vendor_id UUID REFERENCES vendors(id),
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  amount BIGINT,
  currency TEXT,
  status TEXT,
  created_at TIMESTAMP DEFAULT now()
);
