import React, { useEffect, useState } from 'react';
import { initSocket } from '../lib/socket';

export default function Admin() {
  const [feed, setFeed] = useState([]);
  useEffect(() => {
    const token = ''; // set admin JWT here for local tests if you require socket auth
    const socket = initSocket(token);
    socket.connect();
    socket.on('connect', ()=> console.log('connected', socket.id));
    socket.on('vendor:created', data => setFeed(f => [{type:'created', ...data}, ...f]));
    socket.on('vendor:payment:update', data => setFeed(f => [{type:'payment', ...data}, ...f]));
    return () => socket.disconnect();
  }, []);
  return (
    <div style={{padding:20}}>
      <h2>Admin Live Feed</h2>
      <ul>
        {feed.map((e,i)=>(
          <li key={i}>
            {e.type==='created' && <div>New vendor: {e.name} ({e.shop_name})</div>}
            {e.type==='payment' && <div>Payment: vendor {e.vendorId} status {e.status} amount {e.amount}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
