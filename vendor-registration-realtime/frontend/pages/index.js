import React, { useState } from 'react';
import axios from 'axios';

export default function Home() {
  const [form, setForm] = useState({ name:'', shop_name:'', phone:'', email:'', address:'' });
  const [status, setStatus] = useState('');

  const onChange = e => setForm({...form, [e.target.name]: e.target.value});

  async function submit(e) {
    e.preventDefault();
    setStatus('Creating vendor...');
    try {
      // In production you should first presign and upload images
      const res = await axios.post(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/vendors`, form);
      setStatus('Vendor created. Now create payment via Razorpay or use webhook simulator.');
      console.log(res.data);
    } catch (err) {
      console.error(err);
      setStatus('Error: ' + (err.response?.data?.error || err.message));
    }
  }

  return (
    <div style={{padding:24}}>
      <h1>Vendor Registration (demo)</h1>
      <form onSubmit={submit}>
        <div><input name="name" value={form.name} onChange={onChange} placeholder="Owner name" /></div>
        <div><input name="shop_name" value={form.shop_name} onChange={onChange} placeholder="Shop name" /></div>
        <div><input name="phone" value={form.phone} onChange={onChange} placeholder="Phone" /></div>
        <div><input name="email" value={form.email} onChange={onChange} placeholder="Email" /></div>
        <div><input name="address" value={form.address} onChange={onChange} placeholder="Address" /></div>
        <button type="submit">Register</button>
      </form>
      <p>{status}</p>
    </div>
  );
}
