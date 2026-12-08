import { Types } from 'mongoose';
import { Role, IRole } from './Role.model.js';
import { User, IUser } from '../auth/User.model.js';
import { UserRole } from '../../constants/roles.js';
import { AppError } from '../../utils/apiResponse.js';
import { MODULES_CATALOG, DEFAULT_ROLE_TEMPLATES } from './role.constants.js';

export class RoleService {
  /**
   * Return the static catalog of modules and actions available for permission assignment
   */
  getCatalog() {
    return MODULES_CATALOG;
  }

  /**
   * Return predefined instant templates (Accountant, Academic Coordinator, etc.)
   */
  getTemplates() {
    return DEFAULT_ROLE_TEMPLATES;
  }

  /**
   * Return roles created for this institute, excluding any 'Student' role.
   */
  async getAssignableRoles(instituteId: string): Promise<any[]> {
    // 1. Fetch active roles created for this institute from database
    const instituteRoles = await Role.find({
      instituteId: new Types.ObjectId(instituteId),
      status: 'ACTIVE',
      isDeleted: false,
    }).sort({ createdAt: 1 });

    // 2. Filter out Student role (by slug or name)
    const validRoles = instituteRoles.filter(
      (r) =>
        r.slug?.toLowerCase() !== 'student' &&
        r.name?.trim().toLowerCase() !== 'student'
    );

    // If institute has created custom roles, return those directly
    if (validRoles.length > 0) {
      return validRoles.map((r) => ({
        id: r._id.toString(),
        code: r.slug || r.name,
        roleId: r._id.toString(),
        name: r.name,
        description: r.description || '',
        isSystem: false,
      }));
    }

    // Fallback default only if no institute roles exist yet
    return [
      {
        id: UserRole.TEACHER,
        code: UserRole.TEACHER,
        roleId: undefined,
        name: 'Teacher',
        description: 'Course instructor and faculty member',
        isSystem: true,
      },
    ];
  }

  /**
   * List all roles created for a specific institute, enriched with user count
   */
  async getRoles(instituteId: string): Promise<any[]> {
    const roles = await Role.find({
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    }).sort({ createdAt: -1 });

    // Aggregate user counts assigned to each role
    const roleCounts = await User.aggregate([
      {
        $match: {
          instituteId: new Types.ObjectId(instituteId),
          isDeleted: false,
          roleId: { $ne: null },
        },
      },
      {
        $group: {
          _id: '$roleId',
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap: Record<string, number> = {};
    roleCounts.forEach((rc) => {
      countMap[rc._id.toString()] = rc.count;
    });

    return roles.map((r) => {
      const obj = r.toObject();
      return {
        ...obj,
        assignedUsersCount: countMap[r._id.toString()] || 0,
      };
    });
  }

  /**
   * Retrieve a single role by ID
   */
  async getRoleById(instituteId: string, roleId: string): Promise<IRole> {
    const role = await Role.findOne({
      _id: new Types.ObjectId(roleId),
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    });

    if (!role) {
      throw new AppError('Role not found or does not belong to this institute.', 404);
    }

    return role;
  }

  /**
   * Create a new custom role with selected module permissions
   */
  async createRole(
    instituteId: string,
    data: {
      name: string;
      description?: string;
      status?: 'ACTIVE' | 'INACTIVE';
      permissions?: { module: string; actions: string[] }[];
    }
  ): Promise<IRole> {
    const cleanName = data.name.trim();

    // Verify name uniqueness within the institute
    const existing = await Role.findOne({
      instituteId: new Types.ObjectId(instituteId),
      name: { $regex: new RegExp(`^${cleanName}$`, 'i') },
      isDeleted: false,
    });

    if (existing) {
      throw new AppError(`A role named "${cleanName}" already exists in your institute.`, 409);
    }

    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const role = await Role.create({
      instituteId: new Types.ObjectId(instituteId),
      name: cleanName,
      slug,
      description: data.description || '',
      status: data.status || 'ACTIVE',
      permissions: data.permissions || [],
      isSystemRole: false,
    });

    return role;
  }

  /**
   * Update role details and module action permissions
   */
  async updateRole(
    instituteId: string,
    roleId: string,
    data: {
      name?: string;
      description?: string;
      status?: 'ACTIVE' | 'INACTIVE';
      permissions?: { module: string; actions: string[] }[];
    }
  ): Promise<IRole> {
    const role = await this.getRoleById(instituteId, roleId);

    if (data.name && data.name.trim() !== role.name) {
      const cleanName = data.name.trim();
      const existing = await Role.findOne({
        _id: { $ne: role._id },
        instituteId: new Types.ObjectId(instituteId),
        name: { $regex: new RegExp(`^${cleanName}$`, 'i') },
        isDeleted: false,
      });

      if (existing) {
        throw new AppError(`A role named "${cleanName}" already exists.`, 409);
      }

      role.name = cleanName;
      role.slug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
    }

    if (data.description !== undefined) role.description = data.description;
    if (data.status !== undefined) role.status = data.status;
    if (data.permissions !== undefined) role.permissions = data.permissions;

    await role.save();
    return role;
  }

  /**
   * Delete custom role (with safeguard preventing deletion of assigned roles)
   */
  async deleteRole(instituteId: string, roleId: string): Promise<void> {
    const role = await this.getRoleById(instituteId, roleId);

    if (role.isSystemRole) {
      throw new AppError('Default system roles cannot be deleted.', 400);
    }

    // Check if any active staff member is assigned to this role
    const assignedCount = await User.countDocuments({
      instituteId: new Types.ObjectId(instituteId),
      roleId: role._id,
      isDeleted: false,
    });

    if (assignedCount > 0) {
      throw new AppError(
        `Cannot delete role '${role.name}' because ${assignedCount} staff member(s) are currently assigned to it. Please reassign them before deleting.`,
        400
      );
    }

    role.isDeleted = true;
    role.deletedAt = new Date();
    await role.save();
  }

  /**
   * List staff members of the institute who can be assigned roles
   */
  async getInstituteStaff(instituteId: string): Promise<any[]> {
    const staffMembers = await User.find({
      instituteId: new Types.ObjectId(instituteId),
      role: { $in: [UserRole.TEACHER, UserRole.STAFF, UserRole.INSTITUTE_ADMIN] },
      isDeleted: false,
    })
      .select('firstName lastName email phone role roleId customRoleTitle status avatarUrl createdAt')
      .populate('roleId', 'name slug permissions status')
      .sort({ createdAt: -1 });

    return staffMembers;
  }

  /**
   * Assign or reassign a custom role to an institute staff member
   */
  async assignRoleToUser(
    instituteId: string,
    data: {
      userId: string;
      roleId?: string | null;
      customRoleTitle?: string;
    }
  ): Promise<IUser> {
    const user = await User.findOne({
      _id: new Types.ObjectId(data.userId),
      instituteId: new Types.ObjectId(instituteId),
      isDeleted: false,
    });

    if (!user) {
      throw new AppError('User not found in this institute.', 404);
    }

    if (data.roleId) {
      const role = await this.getRoleById(instituteId, data.roleId);
      user.roleId = role._id as Types.ObjectId;
      user.customRoleTitle = data.customRoleTitle?.trim() || role.name;

      // If user was not an admin, ensure they have staff role for tenant routing
      if (user.role !== UserRole.INSTITUTE_ADMIN && user.role !== UserRole.TEACHER) {
        user.role = UserRole.STAFF;
      }
    } else {
      // Unassign custom role
      user.roleId = null;
      user.customRoleTitle = '';
    }

    await user.save();
    return user;
  }

  /**
   * Compute effective permissions for a user
   */
  async getUserEffectivePermissions(user: IUser & { roleId?: any }): Promise<{
    role: string;
    customRoleName?: string;
    isSuperAdmin: boolean;
    isInstituteAdmin: boolean;
    permissions: { module: string; actions: string[] }[];
  }> {
    if (user.role === UserRole.SUPER_ADMIN) {
      return {
        role: user.role,
        isSuperAdmin: true,
        isInstituteAdmin: false,
        permissions: [{ module: '*', actions: ['*'] }],
      };
    }

    if (user.role === UserRole.INSTITUTE_ADMIN) {
      return {
        role: user.role,
        isSuperAdmin: false,
        isInstituteAdmin: true,
        permissions: [{ module: '*', actions: ['*'] }],
      };
    }

    // If user has a custom role assigned
    if (user.roleId) {
      let roleDoc: any = user.roleId;
      if (!roleDoc.permissions && user.instituteId) {
        roleDoc = await Role.findOne({ _id: user.roleId, instituteId: user.instituteId, isDeleted: false });
      }

      if (roleDoc && roleDoc.status === 'ACTIVE') {
        return {
          role: user.role,
          customRoleName: roleDoc.name,
          isSuperAdmin: false,
          isInstituteAdmin: false,
          permissions: roleDoc.permissions || [],
        };
      }
    }

    // Default permissions for Teacher if no custom role
    if (user.role === UserRole.TEACHER) {
      const teacherTemplate = DEFAULT_ROLE_TEMPLATES.find((t) => t.slug === 'faculty-lead');
      return {
        role: user.role,
        isSuperAdmin: false,
        isInstituteAdmin: false,
        permissions: teacherTemplate?.permissions || [],
      };
    }

    return {
      role: user.role,
      isSuperAdmin: false,
      isInstituteAdmin: false,
      permissions: [],
    };
  }
}

export const roleService = new RoleService();
