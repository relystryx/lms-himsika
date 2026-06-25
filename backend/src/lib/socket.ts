import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { config } from '../config/index.js';

let io: Server;

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: config.frontendUrl,
      credentials: true,
    },
  });

  io.on('connection', (socket: Socket) => {
    socket.on('join:user', (userId: string) => {
      socket.join(`user:${userId}`);
    });

    socket.on('join:dm', (roomId: string) => {
      socket.join(`dm:${roomId}`);
    });
    socket.on('leave:dm', (roomId: string) => {
      socket.leave(`dm:${roomId}`);
    });

    socket.on('join:group', (groupId: string) => {
      socket.join(`group:${groupId}`);
    });
    socket.on('leave:group', (groupId: string) => {
      socket.leave(`group:${groupId}`);
    });

    socket.on('join:thread', (threadId: string) => {
      socket.join(`thread:${threadId}`);
    });
    socket.on('leave:thread', (threadId: string) => {
      socket.leave(`thread:${threadId}`);
    });

    socket.on('join:course', (courseId: string) => {
      socket.join(`course:${courseId}`);
    });
    socket.on('leave:course', (courseId: string) => {
      socket.leave(`course:${courseId}`);
    });
  });

  return io;
}

export function emitToUser(userId: string, event: string, data: unknown) {
  io?.to(`user:${userId}`).emit(event, data);
}

export function emitToThread(threadId: string, event: string, data: unknown) {
  io?.to(`thread:${threadId}`).emit(event, data);
}

export function emitToCourse(courseId: string, event: string, data: unknown) {
  io?.to(`course:${courseId}`).emit(event, data);
}

export function emitToDM(roomId: string, event: string, data: unknown) {
  io?.to(`dm:${roomId}`).emit(event, data);
}

export function emitToGroup(groupId: string, event: string, data: unknown) {
  io?.to(`group:${groupId}`).emit(event, data);
}
