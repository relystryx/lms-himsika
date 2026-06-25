import { Router } from 'express';
import { contactController } from './contact.controller.js';
import { validate } from '../../middlewares/validate.js';
import { contactSchema } from './contact.validator.js';

const router = Router();

// Publik — tidak membutuhkan autentikasi.
router.post('/', validate(contactSchema), contactController.send);

export default router;
