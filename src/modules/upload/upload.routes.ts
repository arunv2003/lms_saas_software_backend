import { Router, Request, Response, NextFunction } from 'express';
import { uploadController } from './upload.controller.js';
import { imageUpload, upload } from '../../middleware/upload.js';
import { authenticate } from '../../middleware/auth.js';
import { verifyAccessToken } from '../../utils/jwt.js';
import { User } from '../auth/User.model.js';

const optionalAuthenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (token) {
      const payload = verifyAccessToken(token);
      if (payload && payload.userId) {
        const user = await User.findOne({ _id: payload.userId, isDeleted: false });
        if (user) {
          req.user = user as any;
        }
      }
    }
  } catch (_ignored) {
    // Optional auth - do not fail if token is expired, invalid, or missing
  }
  next();
};

export const uploadRoutes = Router();

// Single image handler using imageUpload.any() to handle any field name in 1 pass
const handleSingleImageUpload = (req: Request, res: Response, next: NextFunction) => {
  imageUpload.any()(req, res, (err) => {
    if (err) return next(err);
    const files = req.files as Express.Multer.File[];
    if (files && files.length > 0) {
      req.file = files[0];
    }
    next();
  });
};

// Single document/file handler using upload.any()
const handleSingleDocumentUpload = (req: Request, res: Response, next: NextFunction) => {
  upload.any()(req, res, (err) => {
    if (err) return next(err);
    const files = req.files as Express.Multer.File[];
    if (files && files.length > 0) {
      req.file = files[0];
    }
    next();
  });
};

// 1. Upload single image
uploadRoutes.post('/image', optionalAuthenticate, handleSingleImageUpload, uploadController.uploadImage);

// 2. Upload multiple images ('images')
uploadRoutes.post(
  '/images',
  optionalAuthenticate,
  imageUpload.array('images', 10),
  uploadController.uploadImages
);

// 3. Upload general document/file (PDF, Docs, etc.)
uploadRoutes.post('/file', optionalAuthenticate, handleSingleDocumentUpload, uploadController.uploadImage);
uploadRoutes.post('/document', optionalAuthenticate, handleSingleDocumentUpload, uploadController.uploadImage);

// 4. Get list of uploaded assets
uploadRoutes.get('/', authenticate, uploadController.getUploads);

// 5. Delete an uploaded asset
uploadRoutes.delete('/:id', authenticate, uploadController.deleteUpload);
