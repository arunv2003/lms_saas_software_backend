import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { User } from '../modules/auth/User.model.js';
import { Institute } from '../modules/institute/Institute.model.js';
import { AppError } from '../utils/apiResponse.js';
import { AccountStatus, InstituteStatus } from '../constants/status.js';
import { UserRole } from '../constants/roles.js';

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      throw new AppError('Authentication required. No token provided.', 401);
    }

    const payload = verifyAccessToken(token);

    // Fetch user from DB to ensure state is completely up-to-date with populated role
    const user = await User.findOne({ _id: payload.userId, isDeleted: false }).populate('roleId');
    if (!user) {
      throw new AppError('User belonging to this token no longer exists.', 401);
    }

    // Verify account status
    if (user.status === AccountStatus.SUSPENDED) {
      throw new AppError('Your account has been suspended. Please contact your administrator.', 403);
    }
    if (user.status === AccountStatus.ARCHIVED) {
      throw new AppError('This account has been deactivated.', 403);
    }

    // Tenant check if user belongs to an institute
    if (user.role !== UserRole.SUPER_ADMIN && user.instituteId) {
      const institute = await Institute.findOne({ _id: user.instituteId, isDeleted: false });
      if (!institute) {
        throw new AppError('The institute associated with this account was not found.', 404);
      }
      if (institute.status === InstituteStatus.SUSPENDED) {
        throw new AppError('Access suspended: Your institute account has been temporarily suspended.', 403);
      }
      if (institute.status === InstituteStatus.INACTIVE) {
        throw new AppError('Access denied: Your institute account is inactive.', 403);
      }

      // Check subscription validity & expiration
      const isExpired =
        institute.subscription?.status === 'EXPIRED' ||
        (institute.subscription?.currentPeriodEnd && new Date(institute.subscription.currentPeriodEnd) < new Date());

      if (isExpired) {
        if (institute.subscription && institute.subscription.status !== 'EXPIRED') {
          institute.subscription.status = 'EXPIRED';
          await institute.save();
        }

        if (user.role !== UserRole.INSTITUTE_ADMIN) {
          throw new AppError('Subscription Expired: Your institute license has expired. Please contact institute administration.', 403);
        }
      }

      req.tenant = institute;
    }

    req.user = user as any;
    req.user!.userId = user._id.toString();
    req.user!.id = user._id.toString();

    // Attach computed permissions
    if (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.INSTITUTE_ADMIN) {
      req.user!.permissions = [{ module: '*', actions: ['*'] }];
    } else if (user.roleId && (user.roleId as any).permissions) {
      req.user!.permissions = (user.roleId as any).permissions;
    } else {
      req.user!.permissions = [];
    }

    req.tenantId = user.instituteId ? user.instituteId.toString() : undefined;
    (req as any).tenantId = req.tenantId;
    next();
  } catch (error) {
    next(error);
  }
};
