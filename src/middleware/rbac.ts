import type { Request, Response, NextFunction } from 'express';
import { UserRole } from '../constants/roles.js';
import { AppError } from '../utils/apiResponse.js';

/**
 * Standard Role-Based Authorization
 */
export const authorize = (...allowedRoles: (UserRole | string)[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('User not authenticated.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access forbidden: Role '${req.user.role}' is not authorized to access this resource.`,
          403
        )
      );
    }

    next();
  };
};

/**
 * Granular Dynamic Permission Check
 * Verifies if the authenticated user has permission to perform an action on a specific module.
 * Super Admin and Institute Admin are automatically granted full wildcard access.
 */
export const checkPermission = (moduleName: string, actionName: string) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('User not authenticated.', 401));
    }

    // Super Admin and Institute Admin have universal access
    if (
      req.user.role === UserRole.SUPER_ADMIN ||
      req.user.role === UserRole.INSTITUTE_ADMIN
    ) {
      return next();
    }

    const permissions = req.user.permissions || [];
    const targetModule = moduleName.toLowerCase();
    const targetAction = actionName.toLowerCase();

    const hasAccess = permissions.some((p) => {
      const matchModule = p.module === '*' || p.module.toLowerCase() === targetModule;
      const matchAction =
        p.actions.includes('*') ||
        p.actions.map((a) => a.toLowerCase()).includes(targetAction);
      return matchModule && matchAction;
    });

    if (!hasAccess) {
      return next(
        new AppError(
          `Access forbidden: You do not have '${actionName}' permission on the '${moduleName}' module.`,
          403
        )
      );
    }

    next();
  };
};

/**
 * Flexible Guard: Allows either specific explicit roles OR dynamic permission
 */
export const requirePermissionOrRole = (options: {
  roles?: (UserRole | string)[];
  module: string;
  action: string;
}) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('User not authenticated.', 401));
    }

    // 1. Role match
    if (options.roles && options.roles.includes(req.user.role)) {
      return next();
    }

    // 2. Super admin or Institute admin
    if (
      req.user.role === UserRole.SUPER_ADMIN ||
      req.user.role === UserRole.INSTITUTE_ADMIN
    ) {
      return next();
    }

    // 3. Dynamic module permission check
    const permissions = req.user.permissions || [];
    const targetModule = options.module.toLowerCase();
    const targetAction = options.action.toLowerCase();

    const hasAccess = permissions.some((p) => {
      const matchModule = p.module === '*' || p.module.toLowerCase() === targetModule;
      const matchAction =
        p.actions.includes('*') ||
        p.actions.map((a) => a.toLowerCase()).includes(targetAction);
      return matchModule && matchAction;
    });

    if (!hasAccess) {
      return next(
        new AppError(
          `Access forbidden: Insufficient permissions for module '${options.module}' (${options.action}).`,
          403
        )
      );
    }

    next();
  };
};
