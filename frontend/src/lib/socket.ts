import { io, type Socket } from 'socket.io-client';

// URL Socket.IO mengikuti origin backend (NEXT_PUBLIC_API_URL tanpa suffix /api).
const SOCKET_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ?? 'http://localhost:5000';

let socket: Socket | null = null;
const debugEnabled = process.env.NODE_ENV !== 'production';

function log(...args: unknown[]) {
  if (debugEnabled) console.log('[socket]', ...args);
}

/** Singleton socket — dibuat lazy saat dibutuhkan pertama kali. */
export function getSocket(): Socket {
  if (socket) return socket;
  socket = io(SOCKET_URL, {
    autoConnect: false,
    transports: ['websocket', 'polling'],
  });
  socket.onAny((event, ...args) => log(`event: ${event}`, args));
  socket.on('connect', () => log('connected', socket?.id));
  socket.on('disconnect', (reason) => log('disconnected', reason));
  socket.on('connect_error', (err) => log('connect error', err.message));
  return socket;
}

/** Connect socket dan join room personal user (untuk notifikasi realtime). */
export function connectSocket(userId: string): Socket {
  const s = getSocket();
  const joinUserRoom = () => s.emit('join:user', userId);
  if (s.connected) {
    joinUserRoom();
  } else {
    s.connect();
    s.once('connect', joinUserRoom);
  }
  return s;
}

export function disconnectSocket(): void {
  if (socket?.connected) socket.disconnect();
}

/* ── Room helpers ── */
function emitIfConnected(event: string, payload: string) {
  const s = getSocket();
  if (s.connected) s.emit(event, payload);
}

export const joinDMRoom = (roomId: string) => emitIfConnected('join:dm', roomId);
export const leaveDMRoom = (roomId: string) => emitIfConnected('leave:dm', roomId);
export const joinGroupRoom = (groupId: string) => emitIfConnected('join:group', groupId);
export const leaveGroupRoom = (groupId: string) => emitIfConnected('leave:group', groupId);
