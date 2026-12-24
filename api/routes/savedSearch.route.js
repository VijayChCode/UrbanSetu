import express from 'express';
import { verifyToken } from '../utils/verify.js';
import {
  getSavedSearches,
  createSavedSearch,
  updateSavedSearch,
  deleteSavedSearch,
  getSavedSearchMatches,
  checkSavedSearchNow,
  bulkToggleSavedSearches
} from '../controllers/savedSearch.controller.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', getSavedSearches);
router.post('/', createSavedSearch);
router.post('/bulk-toggle', bulkToggleSavedSearches);
router.patch('/:id', updateSavedSearch);
router.delete('/:id', deleteSavedSearch);
router.get('/:id/matches', getSavedSearchMatches);
router.post('/:id/check-now', checkSavedSearchNow);

export default router;
