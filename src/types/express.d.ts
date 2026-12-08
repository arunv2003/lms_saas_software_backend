import { IUser } from '../modules/auth/User.model.js';
import { IInstitute } from '../modules/institute/Institute.model.js';
import { UserRole } from '../constants/roles.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser & {
        _id: any;
        id?: string;
        userId?: string;
        role: UserRole;
        roleId?: any;
        permissions?: Array<{ module: string; actions: string[] }>;
        instituteId?: any;
      };
      tenant?: IInstitute;
      tenantId?: string;
    }
  }
}

export {};
