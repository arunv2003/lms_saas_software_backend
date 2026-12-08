import { Router } from 'express';
import { enrollmentController } from './enrollment.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import { enrollmentSchema } from './enrollment.validation.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

router.get('/', (req, res, next) => enrollmentController.getEnrollments(req, res, next));
router.post('/', validate(enrollmentSchema), (req, res, next) => enrollmentController.enrollStudent(req, res, next));

export const enrollmentRoutes = router;
