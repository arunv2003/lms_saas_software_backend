import { Router } from 'express';
import { certificateController } from './certificate.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { UserRole } from '../../constants/roles.js';

export const certificateRoutes = Router();

// Public certificate verification route
certificateRoutes.get('/verify/:certificateNumber', certificateController.verifyCertificate);

// Protected routes
certificateRoutes.use(authenticate);
certificateRoutes.use(requireTenant);

certificateRoutes.get(
  '/my-certificates',
  authorize(UserRole.STUDENT),
  certificateController.getStudentCertificates
);

certificateRoutes.post(
  '/issue',
  authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN),
  certificateController.issueCertificate
);
