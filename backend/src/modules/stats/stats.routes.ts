import { Router } from 'express';
import { statsController } from './stats.controller.js';

const router = Router();

// Publik: angka ringkas untuk landing page (read-only, tanpa autentikasi).
router.get('/landing', statsController.getLanding);

export default router;
