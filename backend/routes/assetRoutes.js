import express from 'express';
import Asset from '../models/Asset.js';
import { protect } from '../middleware/auth.js';
import { getCommanderBaseId, logStockChange, resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/assets — search & filter assets
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const { category, search, lowStock } = req.query;

    const filter = {};
    if (scopedBaseId) filter.base = scopedBaseId;
    if (category && category !== 'all') filter.category = category;
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { notes: regex }];
    }

    let assets = await Asset.find(filter)
      .populate('base', 'name code location')
      .sort({ name: 1, base: 1 });

    if (lowStock === 'true') {
      assets = assets.filter((a) => a.quantity <= a.lowStockThreshold);
    }

    res.json({ assets });
  } catch (error) {
    console.error('Get assets error:', error);
    res.status(500).json({ message: 'Failed to load assets' });
  }
});

// POST /api/assets — add a new asset
router.post('/', protect, async (req, res) => {
  try {
    const { name, sku, category, baseId, unit, quantity, lowStockThreshold, notes } = req.body;
    const commanderBaseId = getCommanderBaseId(req.user);
    const targetBaseId = commanderBaseId || baseId;

    if (!name || !sku || !category || !targetBaseId) {
      return res.status(400).json({ message: 'Name, SKU, category, and base are required' });
    }

    const qty = Number(quantity ?? 0);
    const threshold = Number(lowStockThreshold ?? 10);
    if (!Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({ message: 'Quantity cannot be negative' });
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      return res.status(400).json({ message: 'Low stock threshold cannot be negative' });
    }

    const asset = await Asset.create({
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      category,
      base: targetBaseId,
      unit: unit?.trim() || 'units',
      quantity: qty,
      lowStockThreshold: threshold,
      notes: notes?.trim() || '',
    });

    await logStockChange({
      asset: asset._id,
      assetName: asset.name,
      assetSku: asset.sku,
      base: asset.base,
      action: 'asset_created',
      change: qty,
      beforeQuantity: 0,
      afterQuantity: qty,
      details: `Created asset ${asset.name} (${asset.sku}) with initial stock ${qty} ${asset.unit}`,
      performedBy: req.user._id,
    });

    const populated = await Asset.findById(asset._id).populate('base', 'name code location');
    res.status(201).json({ asset: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An asset with this SKU already exists at this base' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Failed to create asset' });
  }
});

// PUT /api/assets/:id — edit asset details / stock
router.put('/:id', protect, async (req, res) => {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: 'Asset not found' });

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && asset.base.toString() !== commanderBaseId) {
      return res.status(403).json({ message: 'Forbidden: you can only edit assets at your own base' });
    }

    const { name, category, unit, quantity, lowStockThreshold, notes } = req.body;
    const beforeQty = asset.quantity;

    if (quantity !== undefined) {
      const nextQty = Number(quantity);
      if (!Number.isFinite(nextQty) || nextQty < 0) {
        return res.status(400).json({ message: 'Stock quantity cannot be negative' });
      }
      asset.quantity = nextQty;
    }

    if (lowStockThreshold !== undefined) {
      const nextThreshold = Number(lowStockThreshold);
      if (!Number.isFinite(nextThreshold) || nextThreshold < 0) {
        return res.status(400).json({ message: 'Low stock threshold cannot be negative' });
      }
      asset.lowStockThreshold = nextThreshold;
    }

    if (name !== undefined && name.trim()) asset.name = name.trim();
    if (category !== undefined) asset.category = category;
    if (unit !== undefined && unit.trim()) asset.unit = unit.trim();
    if (notes !== undefined) asset.notes = notes.trim();

    await asset.save();

    await logStockChange({
      asset: asset._id,
      assetName: asset.name,
      assetSku: asset.sku,
      base: asset.base,
      action: 'asset_updated',
      change: asset.quantity - beforeQty,
      beforeQuantity: beforeQty,
      afterQuantity: asset.quantity,
      details: `Updated asset ${asset.name} (${asset.sku})${
        asset.quantity !== beforeQty ? ` — stock changed from ${beforeQty} to ${asset.quantity}` : ''
      }`,
      performedBy: req.user._id,
    });

    const populated = await Asset.findById(asset._id).populate('base', 'name code location');
    res.json({ asset: populated });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Failed to update asset' });
  }
});

// DELETE /api/assets/:id — delete asset
router.delete('/:id', protect, async (req, res) => {
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: 'Asset not found' });

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && asset.base.toString() !== commanderBaseId) {
      return res.status(403).json({ message: 'Forbidden: you can only delete assets at your own base' });
    }

    if (asset.assignedQuantity > 0) {
      return res.status(400).json({
        message: 'Cannot delete an asset while units are still assigned to personnel',
      });
    }

    await logStockChange({
      asset: null,
      assetName: asset.name,
      assetSku: asset.sku,
      base: asset.base,
      action: 'asset_deleted',
      change: -asset.quantity,
      beforeQuantity: asset.quantity,
      afterQuantity: 0,
      details: `Deleted asset ${asset.name} (${asset.sku})`,
      performedBy: req.user._id,
    });

    await asset.deleteOne();
    res.json({ message: 'Asset deleted' });
  } catch {
    res.status(500).json({ message: 'Failed to delete asset' });
  }
});

export default router;
