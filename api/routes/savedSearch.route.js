import express from 'express';
import { verifyToken } from '../utils/verify.js';
import {
  getSavedSearches,
  createSavedSearch,
  updateSavedSearch,
  deleteSavedSearch,
  getSavedSearchMatches
} from '../controllers/savedSearch.controller.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', getSavedSearches);
router.post('/', createSavedSearch);
router.patch('/:id', updateSavedSearch);
router.delete('/:id', deleteSavedSearch);
router.get('/:id/matches', getSavedSearchMatches);

export default router;
