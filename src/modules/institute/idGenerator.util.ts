import { Types } from 'mongoose';
import { Institute } from './Institute.model.js';
import { Student } from '../student/Student.model.js';
import { Teacher } from '../teacher/Teacher.model.js';

/**
 * Generates an auto-incrementing, collision-safe unique Student ID
 * using the institute's configured studentIdPrefix (e.g., "STU-0001").
 */
export async function generateUniqueStudentId(instituteId: string | Types.ObjectId): Promise<string> {
  const instId = typeof instituteId === 'string' ? new Types.ObjectId(instituteId) : instituteId;
  const inst = await Institute.findById(instId);

  const rawPrefix = (inst?.settings?.studentIdPrefix || 'STU').trim().toUpperCase();
  const prefix = rawPrefix.endsWith('-') ? rawPrefix : `${rawPrefix}-`;

  const existingStudentCount = await Student.countDocuments({
    instituteId: instId,
    isDeleted: false,
  });

  let counter = Math.max(inst?.settings?.studentIdCounter || 0, existingStudentCount) + 1;
  let candidate = `${prefix}${String(counter).padStart(4, '0')}`;

  // Collision safety check
  while (await Student.exists({ instituteId: instId, studentId: candidate })) {
    counter += 1;
    candidate = `${prefix}${String(counter).padStart(4, '0')}`;
  }

  // Update institute counter atomically
  await Institute.findByIdAndUpdate(instId, {
    $set: { 'settings.studentIdCounter': counter },
  });

  return candidate;
}

/**
 * Generates an auto-incrementing, collision-safe unique Staff/Teacher ID
 * using the institute's configured staffIdPrefix (e.g., "EMP-0001").
 */
export async function generateUniqueStaffId(instituteId: string | Types.ObjectId): Promise<string> {
  const instId = typeof instituteId === 'string' ? new Types.ObjectId(instituteId) : instituteId;
  const inst = await Institute.findById(instId);

  const rawPrefix = (inst?.settings?.staffIdPrefix || 'EMP').trim().toUpperCase();
  const prefix = rawPrefix.endsWith('-') ? rawPrefix : `${rawPrefix}-`;

  const existingTeacherCount = await Teacher.countDocuments({
    instituteId: instId,
    isDeleted: false,
  });

  let counter = Math.max(inst?.settings?.staffIdCounter || 0, existingTeacherCount) + 1;
  let candidate = `${prefix}${String(counter).padStart(4, '0')}`;

  // Collision safety check
  while (await Teacher.exists({ instituteId: instId, teacherId: candidate })) {
    counter += 1;
    candidate = `${prefix}${String(counter).padStart(4, '0')}`;
  }

  // Update institute counter atomically
  await Institute.findByIdAndUpdate(instId, {
    $set: { 'settings.staffIdCounter': counter },
  });

  return candidate;
}

