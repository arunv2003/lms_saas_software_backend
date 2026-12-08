import { User } from '../modules/auth/User.model.js';
import { UserRole } from '../constants/roles.js';
import { AccountStatus } from '../constants/status.js';
import { hashPassword } from '../utils/password.js';

export const seedSuperAdmin = async (): Promise<void> => {
  try {
    const existing = await User.findOne({ role: UserRole.SUPER_ADMIN });
    if (!existing) {
      const passwordHash = await hashPassword('Arun@123');
      await User.create({
        instituteId: null,
        role: UserRole.SUPER_ADMIN,
        firstName: 'System',
        lastName: 'Administrator',
        email: 'superadmin@lmsplatform.com',
        passwordHash,
        isEmailVerified: true,
        status: AccountStatus.ACTIVE,
      });
      console.log('[Seed] Super Admin initialized: superadmin@lmsplatform.com / Arun@123');
    }
  } catch (error) {
    console.error('[Seed] Error checking or seeding Super Admin:', error);
  }
};
