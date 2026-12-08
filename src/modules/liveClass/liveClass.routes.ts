import { Router } from 'express';
import { liveClassController } from './liveClass.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.TEACHER, UserRole.SUPER_ADMIN), requireTenant);

router.get('/', (req, res, next) => liveClassController.getLiveClasses(req, res, next));
router.post('/', (req, res, next) => liveClassController.createLiveClass(req, res, next));
router.patch('/:id/status', (req, res, next) => liveClassController.updateStatus(req, res, next));

export const liveClassRoutes = router;
