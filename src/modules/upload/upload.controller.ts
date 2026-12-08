import { Request, Response, NextFunction } from 'express';
import { uploadService } from './upload.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';
import { UserRole } from '../../constants/roles.js';

export class UploadController {
  /**
   * Upload single image, generate full backend URL, save to DB, and return URL
   */
  uploadImage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        throw new AppError('No file provided or file format is unsupported.', 400);
      }

      const { category, entityType, entityId } = req.body;

      const result = await uploadService.saveUploadedFile({
        file: req.file,
        req,
        category,
        entityType,
        entityId,
      });

      sendResponse(res, 201, 'File uploaded successfully.', {
        id: result.upload._id,
        url: result.url,
        relativePath: result.upload.relativePath,
        filename: result.upload.filename,
        originalName: result.upload.originalName,
        mimetype: result.upload.mimetype,
        size: result.upload.size,
        category: result.upload.category,
      });
    } catch (err) {
      next(err);
    }
  };

  /**
   * Upload multiple images
   */
  uploadImages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        throw new AppError('No image files provided.', 400);
      }

      const { category } = req.body;

      const results = await uploadService.saveMultipleFiles({
        files,
        req,
        category,
      });

      sendResponse(res, 201, `${results.length} images uploaded successfully.`, {
        files: results.map((r) => ({
          id: r.upload._id,
          url: r.url,
          relativePath: r.upload.relativePath,
          filename: r.upload.filename,
          originalName: r.upload.originalName,
          mimetype: r.upload.mimetype,
          size: r.upload.size,
        })),
      });
    } catch (err) {
      next(err);
    }
  };

  /**
   * Get uploaded files list
   */
  getUploads = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { category, page, limit } = req.query;

      const filter: {
        uploadedBy?: string;
        instituteId?: string;
        category?: string;
        page?: number;
        limit?: number;
      } = {
        category: category as string,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      };

      // If not super-admin, restrict to user's institute or user's uploads
      if (req.user?.role !== UserRole.SUPER_ADMIN) {
        if (req.user?.instituteId) {
          filter.instituteId = req.user.instituteId.toString();
        } else {
          filter.uploadedBy = req.user?._id?.toString();
        }
      }

      const data = await uploadService.getUploads(filter);
      sendResponse(res, 200, 'Uploads fetched successfully.', data);
    } catch (err) {
      next(err);
    }
  };

  /**
   * Delete uploaded file
   */
  deleteUpload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
      const isSuperAdmin = req.user?.role === UserRole.SUPER_ADMIN;
      await uploadService.deleteUpload(id, req.user?._id?.toString(), isSuperAdmin);
      sendResponse(res, 200, 'Upload removed successfully.');
    } catch (err) {
      next(err);
    }
  };
}

export const uploadController = new UploadController();
