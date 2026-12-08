import type { Request, Response, NextFunction } from 'express';
import { roleService } from './role.service.js';
import { sendResponse, AppError } from '../../utils/apiResponse.js';

export class RoleController {
  private getInstituteId(req: Request): string {
    const id = req.user?.instituteId?.toString() || req.params.instituteId;
    if (!id) throw new AppError('Institute context is required.', 400);
    return id;
  }

  // 1. Get module catalog
  async getCatalog(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const catalog = roleService.getCatalog();
      sendResponse(res, 200, 'Module permission catalog retrieved successfully.', { catalog });
    } catch (error) {
      next(error);
    }
  }

  // 2. Get role templates
  async getTemplates(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const templates = roleService.getTemplates();
      sendResponse(res, 200, 'Predefined role templates retrieved successfully.', { templates });
    } catch (error) {
      next(error);
    }
  }

  // 2b. Get assignable roles (All roles except Student)
  async getAssignableRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const roles = await roleService.getAssignableRoles(this.getInstituteId(req));
      sendResponse(res, 200, 'Assignable roles retrieved successfully.', { roles });
    } catch (error) {
      next(error);
    }
  }

  // 3. List roles for institute
  async getRoles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const roles = await roleService.getRoles(this.getInstituteId(req));
      sendResponse(res, 200, 'Institute roles retrieved successfully.', { roles });
    } catch (error) {
      next(error);
    }
  }

  // 4. Get role by ID
  async getRoleById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const role = await roleService.getRoleById(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Role details retrieved successfully.', { role });
    } catch (error) {
      next(error);
    }
  }

  // 5. Create new role
  async createRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const role = await roleService.createRole(this.getInstituteId(req), req.body);
      sendResponse(res, 201, `Role '${role.name}' created successfully.`, { role });
    } catch (error) {
      next(error);
    }
  }

  // 6. Update role
  async updateRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const role = await roleService.updateRole(
        this.getInstituteId(req),
        req.params.id as string,
        req.body
      );
      sendResponse(res, 200, `Role '${role.name}' updated successfully.`, { role });
    } catch (error) {
      next(error);
    }
  }

  // 7. Delete role
  async deleteRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await roleService.deleteRole(this.getInstituteId(req), req.params.id as string);
      sendResponse(res, 200, 'Role deleted successfully.', null);
    } catch (error) {
      next(error);
    }
  }

  // 8. List institute staff
  async getStaff(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const staff = await roleService.getInstituteStaff(this.getInstituteId(req));
      sendResponse(res, 200, 'Institute staff directory retrieved.', { staff });
    } catch (error) {
      next(error);
    }
  }

  // 9. Assign role to user
  async assignRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updatedUser = await roleService.assignRoleToUser(this.getInstituteId(req), req.body);
      sendResponse(res, 200, 'User role assignment updated successfully.', { user: updatedUser });
    } catch (error) {
      next(error);
    }
  }

  // 10. Get effective permissions for logged-in user
  async getMyPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentication required.', 401);
      }
      const data = await roleService.getUserEffectivePermissions(req.user as any);
      sendResponse(res, 200, 'Current user permissions retrieved.', data);
    } catch (error) {
      next(error);
    }
  }
}

export const roleController = new RoleController();
