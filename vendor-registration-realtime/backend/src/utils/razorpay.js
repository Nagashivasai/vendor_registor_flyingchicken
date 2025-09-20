import crypto from 'crypto';

// Verify Razorpay webhook signature: HMAC SHA256 of payload JSON with the webhook secret
export function verifyRazorpaySignature(body, signature, secret) {
  try {
    const payload = JSON.stringify(body);
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    return expected === signature;
  } catch (err) {
    console.error('verify signature error', err);
    return false;
  }
}
