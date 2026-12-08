import { Router } from 'express';
import { courseController } from './course.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import { courseSchema } from './course.validation.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

router.get('/', (req, res, next) => courseController.getCourses(req, res, next));
router.get('/:id', (req, res, next) => courseController.getCourseById(req, res, next));
router.post('/', validate(courseSchema), (req, res, next) => courseController.createCourse(req, res, next));
router.put('/:id', (req, res, next) => courseController.updateCourse(req, res, next));
router.delete('/:id', (req, res, next) => courseController.deleteCourse(req, res, next));

export const courseRoutes = router;
