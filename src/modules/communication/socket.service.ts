import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { ENV } from '../../config/env.js';
import { User } from '../auth/User.model.js';
import { Enrollment, EnrollmentStatus } from '../enrollment/Enrollment.model.js';
import { Course } from '../course/Course.model.js';
import { ChatMessage } from './ChatMessage.model.js';
import { Types } from 'mongoose';
import { UserRole } from '../../constants/roles.js';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  instituteId?: string;
  userRole?: string;
  userFullName?: string;
}

class SocketService {
  private io: SocketIOServer | null = null;

  init(httpServer: HttpServer) {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: [ENV.CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173'],
        credentials: true,
      },
      pingTimeout: 30000,
      pingInterval: 10000,
    });

    // Authentication Middleware
    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token =
          socket.handshake.auth?.token ||
          socket.handshake.headers?.authorization?.replace('Bearer ', '');

        if (!token) {
          return next(new Error('Authentication error: Missing token'));
        }

        const decoded = jwt.verify(token, ENV.JWT_ACCESS_SECRET) as {
          userId: string;
          instituteId?: string;
          role: string;
        };

        const user = await User.findById(decoded.userId).select('firstName lastName role instituteId status isDeleted');
        if (!user || user.isDeleted) {
          return next(new Error('Authentication error: User not found or deleted'));
        }

        socket.userId = user._id.toString();
        socket.instituteId = user.instituteId ? user.instituteId.toString() : decoded.instituteId;
        socket.userRole = user.role;
        socket.userFullName = `${user.firstName} ${user.lastName}`;

        next();
      } catch (err) {
        next(new Error('Authentication error: Invalid or expired token'));
      }
    });

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      const userId = socket.userId;
      const instituteId = socket.instituteId;

      if (userId) {
        socket.join(`user:${userId}`);
      }
      if (instituteId) {
        socket.join(`institute:${instituteId}`);
      }

      console.log(`[Socket.IO] Client connected: ${socket.userFullName} (${userId}) in inst: ${instituteId}`);

      // 1. Join Course Channel
      socket.on('join_course_room', async ({ courseId }: { courseId: string }) => {
        try {
          if (!courseId || !instituteId || !userId) return;

          const isAuthorized = await this.verifyCourseAccess(userId, socket.userRole!, courseId, instituteId);
          if (!isAuthorized) {
            socket.emit('error_message', { message: 'Unauthorized to join this course chat room.' });
            return;
          }

          socket.join(`course:${courseId}`);
          socket.emit('joined_room', { room: `course:${courseId}`, courseId });
        } catch (err) {
          socket.emit('error_message', { message: 'Failed to join course room.' });
        }
      });

      // 2. Send Course Channel Message
      socket.on('send_course_message', async ({ courseId, message, attachments }: { courseId: string; message: string; attachments?: string[] }) => {
        try {
          if (!courseId || !message?.trim() || !userId || !instituteId) return;

          const isAuthorized = await this.verifyCourseAccess(userId, socket.userRole!, courseId, instituteId);
          if (!isAuthorized) {
            socket.emit('error_message', { message: 'Unauthorized to post in this course room.' });
            return;
          }

          const newMsg = await ChatMessage.create({
            instituteId: new Types.ObjectId(instituteId),
            roomType: 'COURSE_CHANNEL',
            courseId: new Types.ObjectId(courseId),
            senderId: new Types.ObjectId(userId),
            message: message.trim(),
            attachments: attachments || [],
            readBy: [new Types.ObjectId(userId)],
          });

          const populatedMsg = {
            _id: newMsg._id,
            roomType: newMsg.roomType,
            courseId: newMsg.courseId,
            sender: {
              _id: userId,
              name: socket.userFullName,
              role: socket.userRole,
            },
            message: newMsg.message,
            attachments: newMsg.attachments,
            createdAt: newMsg.createdAt,
          };

          this.io?.to(`course:${courseId}`).emit('receive_course_message', populatedMsg);
        } catch (err) {
          socket.emit('error_message', { message: 'Failed to send course message.' });
        }
      });

      // 3. Join Direct 1-on-1 Chat
      socket.on('join_direct_chat', async ({ otherUserId }: { otherUserId: string }) => {
        try {
          if (!otherUserId || !userId || !instituteId) return;

          // Cross-tenant protection: verify other user is in same institute
          const otherUser = await User.findOne({
            _id: new Types.ObjectId(otherUserId),
            instituteId: new Types.ObjectId(instituteId),
            isDeleted: false,
          });

          if (!otherUser) {
            socket.emit('error_message', { message: 'User does not belong to your institute.' });
            return;
          }

          const roomKey = this.getDirectRoomKey(userId, otherUserId);
          socket.join(roomKey);
          socket.emit('joined_room', { room: roomKey, otherUserId });
        } catch (err) {
          socket.emit('error_message', { message: 'Failed to join direct chat.' });
        }
      });

      // 4. Send Direct Message
      socket.on('send_direct_message', async ({ receiverId, message, attachments }: { receiverId: string; message: string; attachments?: string[] }) => {
        try {
          if (!receiverId || !message?.trim() || !userId || !instituteId) return;

          const otherUser = await User.findOne({
            _id: new Types.ObjectId(receiverId),
            instituteId: new Types.ObjectId(instituteId),
            isDeleted: false,
          });

          if (!otherUser) {
            socket.emit('error_message', { message: 'Recipient not found in your institute.' });
            return;
          }

          const newMsg = await ChatMessage.create({
            instituteId: new Types.ObjectId(instituteId),
            roomType: 'DIRECT',
            senderId: new Types.ObjectId(userId),
            receiverId: new Types.ObjectId(receiverId),
            message: message.trim(),
            attachments: attachments || [],
            readBy: [new Types.ObjectId(userId)],
          });

          const formatted = {
            _id: newMsg._id,
            roomType: newMsg.roomType,
            senderId: userId,
            receiverId,
            senderName: socket.userFullName,
            message: newMsg.message,
            attachments: newMsg.attachments,
            createdAt: newMsg.createdAt,
          };

          const roomKey = this.getDirectRoomKey(userId, receiverId);
          this.io?.to(roomKey).emit('receive_direct_message', formatted);
          // Also notify recipient directly in their personal room
          this.io?.to(`user:${receiverId}`).emit('direct_message_notification', formatted);
        } catch (err) {
          socket.emit('error_message', { message: 'Failed to send direct message.' });
        }
      });

      // 5. Typing Indicator
      socket.on('typing', ({ room, isTyping }: { room: string; isTyping: boolean }) => {
        socket.to(room).emit('user_typing', {
          userId,
          name: socket.userFullName,
          isTyping,
          room,
        });
      });

      socket.on('disconnect', () => {
        console.log(`[Socket.IO] Client disconnected: ${socket.userFullName}`);
      });
    });
  }

  getDirectRoomKey(userIdA: string, userIdB: string): string {
    const sorted = [userIdA, userIdB].sort();
    return `direct:${sorted[0]}_${sorted[1]}`;
  }

  async verifyCourseAccess(userId: string, role: string, courseId: string, instituteId: string): Promise<boolean> {
    const instId = new Types.ObjectId(instituteId);
    const cId = new Types.ObjectId(courseId);

    const course = await Course.findOne({ _id: cId, instituteId: instId, isDeleted: false });
    if (!course) return false;

    if (role === UserRole.SUPER_ADMIN || role === UserRole.INSTITUTE_ADMIN) {
      return true;
    }

    if (role === UserRole.TEACHER) {
      return course.instructorIds.some((id: any) => id.toString() === userId);
    }

    // Student must be actively enrolled
    const enrollment = await Enrollment.findOne({
      studentId: new Types.ObjectId(userId),
      courseId: cId,
      instituteId: instId,
      status: { $in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
    });

    return !!enrollment;
  }

  // Server-side emit helpers
  emitToUser(userId: string, event: string, data: any) {
    if (this.io) {
      this.io.to(`user:${userId}`).emit(event, data);
    }
  }

  emitToInstitute(instituteId: string, event: string, data: any) {
    if (this.io) {
      this.io.to(`institute:${instituteId}`).emit(event, data);
    }
  }

  emitToCourse(courseId: string, event: string, data: any) {
    if (this.io) {
      this.io.to(`course:${courseId}`).emit(event, data);
    }
  }
}

export const socketService = new SocketService();
