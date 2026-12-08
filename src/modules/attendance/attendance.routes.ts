import { Router } from 'express';
import { attendanceController } from './attendance.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import { attendanceMarkSchema } from './attendance.validation.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

router.get('/student-report', (req, res, next) => attendanceController.getStudentReport(req, res, next));
router.get('/staff-report', (req, res, next) => attendanceController.getStaffReport(req, res, next));
router.get('/staff', (req, res, next) => attendanceController.getStaffAttendance(req, res, next));
router.post('/staff', (req, res, next) => attendanceController.markStaffAttendance(req, res, next));
router.get('/', (req, res, next) => attendanceController.getAttendance(req, res, next));
router.post('/', validate(attendanceMarkSchema), (req, res, next) => attendanceController.markAttendance(req, res, next));

export const attendanceRoutes = router;
