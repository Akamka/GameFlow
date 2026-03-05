import type { Server as SocketIOServer } from "socket.io";

const globalForSocket = globalThis as typeof globalThis & {
  io?: SocketIOServer;
};

export function getIo() {
  return globalForSocket.io ?? null;
}

export function setIo(io: SocketIOServer) {
  globalForSocket.io = io;
}
