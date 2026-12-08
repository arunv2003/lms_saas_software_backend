import { Router } from 'express';
import { reportsController } from './reports.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { UserRole } from '../../constants/roles.js';

const router = Router();

router.use(authenticate);

// Super Admin Platform-Wide Reports
router.get(
  '/super-admin',
  authorize(UserRole.SUPER_ADMIN),
  (req, res, next) => reportsController.getSuperAdminReports(req, res, next)
);

// Institute Admin Comprehensive Reports
router.get(
  '/institute',
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  (req, res, next) => reportsController.getInstituteReports(req, res, next)
);

// Teacher Class & Course Reports
router.get(
  '/teacher',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  (req, res, next) => reportsController.getTeacherReports(req, res, next)
);

// CSV Data Export Endpoint
router.get(
  '/export/:reportType',
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.TEACHER, UserRole.SUPER_ADMIN),
  (req, res, next) => reportsController.exportReport(req, res, next)
);

export const reportsRoutes = router;
