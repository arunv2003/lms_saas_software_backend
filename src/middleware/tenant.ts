import type { Request, Response, NextFunction } from 'express';
import { UserRole } from '../constants/roles.js';
import { AppError } from '../utils/apiResponse.js';

export const requireTenant = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    return next(new AppError('User not authenticated.', 401));
  }

  // Super Admin can access without tenant scope, or act across tenants
  if (req.user.role === UserRole.SUPER_ADMIN) {
    return next();
  }

  if (!req.user.instituteId) {
    return next(new AppError('Forbidden: User is not associated with any active tenant/institute.', 403));
  }

  // Protect against client IDOR attempts if tenant ID was passed in query or body
  const targetTenantId = (req.params.instituteId || req.query.instituteId || req.body?.instituteId)?.toString();
  if (targetTenantId && targetTenantId !== req.user.instituteId.toString()) {
    return next(
      new AppError('Forbidden: Cross-tenant data access is strictly prohibited.', 403)
    );
  }

  next();
};
