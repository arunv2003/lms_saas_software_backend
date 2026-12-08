import { Router } from 'express';
import { roleController } from './role.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { requireTenant } from '../../middleware/tenant.js';
import { checkPermission } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { createRoleSchema, updateRoleSchema, assignRoleSchema } from './role.validation.js';

const router = Router();

// 1. Get current logged-in user permissions (Any authenticated user)
router.get('/my-permissions', authenticate, (req, res, next) =>
  roleController.getMyPermissions(req, res, next)
);

// All subsequent routes require Tenant context
router.use(authenticate, requireTenant);

// 2. Metadata Catalog, Role Templates & Assignable Roles
router.get('/catalog', (req, res, next) => roleController.getCatalog(req, res, next));
router.get('/templates', (req, res, next) => roleController.getTemplates(req, res, next));
router.get('/assignable', (req, res, next) => roleController.getAssignableRoles(req, res, next));

// 3. Staff assignment & listing
router.get('/staff', checkPermission('roles', 'read'), (req, res, next) =>
  roleController.getStaff(req, res, next)
);
router.post(
  '/assign',
  checkPermission('roles', 'assign'),
  validate(assignRoleSchema),
  (req, res, next) => roleController.assignRole(req, res, next)
);

// 4. Role CRUD Endpoints
router.get('/', checkPermission('roles', 'read'), (req, res, next) =>
  roleController.getRoles(req, res, next)
);

router.post(
  '/',
  checkPermission('roles', 'create'),
  validate(createRoleSchema),
  (req, res, next) => roleController.createRole(req, res, next)
);

router.get('/:id', checkPermission('roles', 'read'), (req, res, next) =>
  roleController.getRoleById(req, res, next)
);

router.put(
  '/:id',
  checkPermission('roles', 'update'),
  validate(updateRoleSchema),
  (req, res, next) => roleController.updateRole(req, res, next)
);

router.delete('/:id', checkPermission('roles', 'delete'), (req, res, next) =>
  roleController.deleteRole(req, res, next)
);

export const roleRoutes = router;
