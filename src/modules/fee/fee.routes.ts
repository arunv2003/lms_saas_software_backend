import { Router } from 'express';
import { feeController } from './fee.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import { feeStructureSchema, feePaymentSchema } from './fee.validation.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

// Structures
router.get('/structures', (req, res, next) => feeController.getFeeStructures(req, res, next));
router.post('/structures', validate(feeStructureSchema), (req, res, next) => feeController.createFeeStructure(req, res, next));

// Payments
router.get('/payments', (req, res, next) => feeController.getFeePayments(req, res, next));
router.post('/payments', validate(feePaymentSchema), (req, res, next) => feeController.recordFeePayment(req, res, next));

export const feeRoutes = router;
