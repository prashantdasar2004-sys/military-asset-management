import express from 'express';
import StockHistory from '../models/StockHistory.js';
import { protect } from '../middleware/auth.js';
import { resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/history — audit log of every stock change (who, what, when)
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const { action, search } = req.query;

    const filter = {};
    if (scopedBaseId) filter.base = scopedBaseId;
    if (action && action !== 'all') filter.action = action;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ assetName: regex }, { assetSku: regex }, { details: regex }];
    }

    const history = await StockHistory.find(filter)
      .sort({ createdAt: -1 })
      .limit(150)
      .populate('base', 'name code')
      .populate('performedBy', 'name email role');

    res.json({ history });
  } catch {
    res.status(500).json({ message: 'Failed to load stock history' });
  }
});

export default router;
