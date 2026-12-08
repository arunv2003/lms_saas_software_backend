import { Router } from 'express';
import { assignmentController } from './assignment.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { UserRole } from '../../constants/roles.js';

export const assignmentRoutes = Router();

assignmentRoutes.use(authenticate);
assignmentRoutes.use(requireTenant);

assignmentRoutes.get(
  '/',
  authorize(UserRole.TEACHER, UserRole.STUDENT, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assignmentController.getAssignments
);

assignmentRoutes.post(
  '/',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  assignmentController.createAssignment
);

assignmentRoutes.post(
  '/:assignmentId/submit',
  authorize(UserRole.STUDENT, UserRole.INSTITUTE_ADMIN),
  assignmentController.submitAssignment
);

assignmentRoutes.post(
  '/submissions/:submissionId/grade',
  authorize(UserRole.TEACHER, UserRole.INSTITUTE_ADMIN),
  assignmentController.gradeAssignment
);
