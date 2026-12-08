import { Router } from 'express';
import { batchController } from './batch.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { requireTenant } from '../../middleware/tenant.js';
import { validate } from '../../middleware/validate.js';
import { UserRole } from '../../constants/roles.js';
import { batchSchema, subjectSchema } from './batch.validation.js';

const router = Router();

router.use(authenticate, authorize(UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN), requireTenant);

// Batches
router.get('/', (req, res, next) => batchController.getBatches(req, res, next));
router.get('/:id', (req, res, next) => batchController.getBatchById(req, res, next));
router.post('/', validate(batchSchema), (req, res, next) => batchController.createBatch(req, res, next));
router.put('/:id', (req, res, next) => batchController.updateBatch(req, res, next));
router.delete('/:id', (req, res, next) => batchController.deleteBatch(req, res, next));

// Subjects
router.get('/subjects/list', (req, res, next) => batchController.getSubjects(req, res, next));
router.post('/subjects', validate(subjectSchema), (req, res, next) => batchController.createSubject(req, res, next));
router.delete('/subjects/:id', (req, res, next) => batchController.deleteSubject(req, res, next));

export const batchRoutes = router;
