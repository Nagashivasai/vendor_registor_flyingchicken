import { io } from "socket.io-client";

let socket;
export function initSocket(token) {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000', {
      autoConnect: false,
      transports: ['websocket'],
      auth: { token }
    });
  }
  return socket;
}
export function getSocket() {
  if (!socket) throw new Error('socket not initialized');
  return socket;
}
