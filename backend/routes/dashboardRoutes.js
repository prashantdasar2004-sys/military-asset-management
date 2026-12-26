import express from 'express';
import Asset from '../models/Asset.js';
import Base from '../models/Base.js';
import Transfer from '../models/Transfer.js';
import StockHistory from '../models/StockHistory.js';
import { protect } from '../middleware/auth.js';
import { resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/dashboard
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const assetFilter = scopedBaseId ? { base: scopedBaseId } : {};
    const transferFilter = scopedBaseId
      ? { status: 'pending', $or: [{ fromBase: scopedBaseId }, { toBase: scopedBaseId }] }
      : { status: 'pending' };

    const [assets, bases, pendingTransfers, recentHistory] = await Promise.all([
      Asset.find(assetFilter).populate('base', 'name code location'),
      scopedBaseId ? Base.find({ _id: scopedBaseId }) : Base.find().sort({ name: 1 }),
      Transfer.countDocuments(transferFilter),
      StockHistory.find(assetFilter)
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('base', 'name code')
        .populate('performedBy', 'name role'),
    ]);

    const totalAssetRecords = assets.length;
    const totalAvailableStock = assets.reduce((sum, a) => sum + a.quantity, 0);
    const totalAssignedStock = assets.reduce((sum, a) => sum + a.assignedQuantity, 0);
    const totalUsedStock = assets.reduce((sum, a) => sum + a.usedQuantity, 0);

    const lowStockAssets = assets
      .filter((a) => a.quantity <= a.lowStockThreshold)
      .sort((a, b) => a.quantity - b.quantity);

    const stockByBase = bases.map((base) => {
      const baseAssets = assets.filter((a) => a.base?._id?.toString() === base._id.toString());
      return {
        baseId: base._id,
        name: base.name,
        code: base.code,
        location: base.location,
        assetCount: baseAssets.length,
        availableStock: baseAssets.reduce((s, a) => s + a.quantity, 0),
        assignedStock: baseAssets.reduce((s, a) => s + a.assignedQuantity, 0),
        usedStock: baseAssets.reduce((s, a) => s + a.usedQuantity, 0),
        lowStockCount: baseAssets.filter((a) => a.quantity <= a.lowStockThreshold).length,
      };
    });

    res.json({
      summary: {
        totalAssetRecords,
        totalAvailableStock,
        totalAssignedStock,
        totalUsedStock,
        pendingTransfers,
        lowStockCount: lowStockAssets.length,
      },
      stockByBase,
      lowStockAssets,
      recentHistory,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: 'Failed to load dashboard' });
  }
});

export default router;
