import { Request } from 'express';
import path from 'path';
import fs from 'fs';
import { Upload, IUpload } from './Upload.model.js';
import { User } from '../auth/User.model.js';
import { Institute } from '../institute/Institute.model.js';
import { ENV } from '../../config/env.js';
import { AppError } from '../../utils/apiResponse.js';

export const getBaseBackendUrl = (req?: Request): string => {
  if (ENV.BACKEND_URL && ENV.BACKEND_URL.trim() !== '') {
    return ENV.BACKEND_URL.replace(/\/+$/, '');
  }

  if (req) {
    const protocol = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
    const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${ENV.PORT}`;
    return `${protocol}://${host}`;
  }

  return `http://localhost:${ENV.PORT}`;
};

export class UploadService {
  /**
   * Generates full backend URL, stores file record in MongoDB, and optionally links to User/Institute
   */
  async saveUploadedFile(params: {
    file: Express.Multer.File;
    req: Request;
    category?: 'avatar' | 'logo' | 'course_thumbnail' | 'document' | 'general';
    entityType?: 'user_avatar' | 'institute_logo' | 'course_thumbnail';
    entityId?: string;
  }): Promise<{ upload: IUpload; url: string }> {
    const { file, req, category = 'general', entityType, entityId } = params;

    const baseUrl = getBaseBackendUrl(req);
    const relativePath = `/uploads/${file.filename}`;
    const generatedFullUrl = `${baseUrl}${relativePath}`;

    // 1. Create upload record in database
    const upload = await Upload.create({
      filename: file.filename,
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      url: generatedFullUrl,
      relativePath,
      category,
      uploadedBy: req.user?._id,
      instituteId: req.user?.instituteId,
    });

    // 2. Optionally update target entity directly
    if (entityType === 'user_avatar' || category === 'avatar') {
      const targetUserId = entityId || req.user?._id;
      if (targetUserId) {
        await User.findByIdAndUpdate(targetUserId, { avatarUrl: generatedFullUrl });
      }
    } else if (entityType === 'institute_logo' || category === 'logo') {
      const targetInstituteId = entityId || req.user?.instituteId;
      if (targetInstituteId) {
        await Institute.findByIdAndUpdate(targetInstituteId, { logoUrl: generatedFullUrl });
      }
    }

    return { upload, url: generatedFullUrl };
  }

  /**
   * Save multiple files in batch
   */
  async saveMultipleFiles(params: {
    files: Express.Multer.File[];
    req: Request;
    category?: 'avatar' | 'logo' | 'course_thumbnail' | 'document' | 'general';
  }): Promise<Array<{ upload: IUpload; url: string }>> {
    const results = [];
    for (const file of params.files) {
      const res = await this.saveUploadedFile({
        file,
        req: params.req,
        category: params.category,
      });
      results.push(res);
    }
    return results;
  }

  /**
   * List uploaded files
   */
  async getUploads(filter: {
    uploadedBy?: string;
    instituteId?: string;
    category?: string;
    page?: number;
    limit?: number;
  }) {
    const { uploadedBy, instituteId, category, page = 1, limit = 20 } = filter;
    const query: Record<string, any> = {};

    if (uploadedBy) query.uploadedBy = uploadedBy;
    if (instituteId) query.instituteId = instituteId;
    if (category) query.category = category;

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Upload.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Upload.countDocuments(query),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Delete uploaded file from database and local storage
   */
  async deleteUpload(id: string, userId?: string, isSuperAdmin: boolean = false): Promise<void> {
    const record = await Upload.findById(id);
    if (!record) {
      throw new AppError('Upload not found.', 404);
    }

    // Permission check
    if (!isSuperAdmin && userId && record.uploadedBy && record.uploadedBy.toString() !== userId) {
      throw new AppError('You do not have permission to delete this file.', 403);
    }

    // Remove from disk if present
    const filePath = path.join(process.cwd(), 'uploads', record.filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.warn(`[UploadService] Could not unlink ${filePath}:`, err);
      }
    }

    await Upload.findByIdAndDelete(id);
  }
}

export const uploadService = new UploadService();
