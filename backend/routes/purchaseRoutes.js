import express from 'express';
import Asset from '../models/Asset.js';
import Purchase from '../models/Purchase.js';
import { protect } from '../middleware/auth.js';
import { getCommanderBaseId, logStockChange, resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/purchases
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const { assetId, startDate, endDate } = req.query;

    const filter = {};
    if (scopedBaseId) filter.base = scopedBaseId;
    if (assetId && assetId !== 'all') filter.asset = assetId;
    if (startDate || endDate) {
      filter.purchaseDate = {};
      if (startDate) filter.purchaseDate.$gte = new Date(`${startDate}T00:00:00.000Z`);
      if (endDate) filter.purchaseDate.$lte = new Date(`${endDate}T23:59:59.999Z`);
    }

    const purchases = await Purchase.find(filter)
      .sort({ purchaseDate: -1, createdAt: -1 })
      .populate('asset', 'name sku category unit')
      .populate('base', 'name code location')
      .populate('createdBy', 'name role');

    res.json({ purchases });
  } catch {
    res.status(500).json({ message: 'Failed to load purchases' });
  }
});

// POST /api/purchases — add purchase and increase asset stock
router.post('/', protect, async (req, res) => {
  try {
    const { assetId, quantity, unitCost, supplier, purchaseDate, notes } = req.body;
    const qty = Number(quantity);
    const cost = Number(unitCost);

    if (!assetId || !supplier?.trim()) {
      return res.status(400).json({ message: 'Asset and supplier are required' });
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: 'Purchase quantity must be at least 1' });
    }
    if (!Number.isFinite(cost) || cost < 0) {
      return res.status(400).json({ message: 'Unit cost cannot be negative' });
    }

    const asset = await Asset.findById(assetId);
    if (!asset) return res.status(404).json({ message: 'Asset not found' });

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && asset.base.toString() !== commanderBaseId) {
      return res.status(403).json({
        message: 'Forbidden: you can only record purchases for your own base',
      });
    }

    const beforeQty = asset.quantity;
    asset.quantity += qty;
    await asset.save();

    const purchase = await Purchase.create({
      asset: asset._id,
      base: asset.base,
      quantity: qty,
      unitCost: cost,
      totalCost: qty * cost,
      supplier: supplier.trim(),
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      notes: notes?.trim() || '',
      createdBy: req.user._id,
    });

    await logStockChange({
      asset: asset._id,
      assetName: asset.name,
      assetSku: asset.sku,
      base: asset.base,
      action: 'purchase',
      change: qty,
      beforeQuantity: beforeQty,
      afterQuantity: asset.quantity,
      details: `Purchased +${qty} ${asset.unit} from ${supplier.trim()}`,
      performedBy: req.user._id,
    });

    const populated = await Purchase.findById(purchase._id)
      .populate('asset', 'name sku category unit quantity')
      .populate('base', 'name code location')
      .populate('createdBy', 'name role');

    res.status(201).json({ purchase: populated });
  } catch (error) {
    console.error('Create purchase error:', error);
    res.status(500).json({ message: 'Failed to record purchase' });
  }
});

export default router;
