import express from 'express';
import Asset from '../models/Asset.js';
import Assignment from '../models/Assignment.js';
import { protect } from '../middleware/auth.js';
import { getCommanderBaseId, logStockChange, resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/assignments
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const { status } = req.query;

    const filter = {};
    if (scopedBaseId) filter.base = scopedBaseId;
    if (status && status !== 'all') filter.status = status;

    const assignments = await Assignment.find(filter)
      .sort({ assignedDate: -1, createdAt: -1 })
      .populate('asset', 'name sku category unit quantity')
      .populate('base', 'name code location')
      .populate('createdBy', 'name role');

    res.json({ assignments });
  } catch {
    res.status(500).json({ message: 'Failed to load assignments' });
  }
});

// POST /api/assignments — assign available stock to personnel
router.post('/', protect, async (req, res) => {
  try {
    const { assetId, personnelName, personnelRank, personnelId, quantity, assignedDate, notes } =
      req.body;
    const qty = Number(quantity);

    if (!assetId || !personnelName?.trim() || !personnelRank?.trim() || !personnelId?.trim()) {
      return res.status(400).json({
        message: 'Asset, personnel name, rank, and service ID are required',
      });
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: 'Quantity must be at least 1' });
    }

    const asset = await Asset.findById(assetId);
    if (!asset) return res.status(404).json({ message: 'Asset not found' });

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && asset.base.toString() !== commanderBaseId) {
      return res.status(403).json({
        message: 'Forbidden: you can only assign assets from your own base',
      });
    }

    // Atomic check ensures stock can never go below zero
    const updatedAsset = await Asset.findOneAndUpdate(
      { _id: asset._id, quantity: { $gte: qty } },
      { $inc: { quantity: -qty, assignedQuantity: qty } },
      { new: true }
    );

    if (!updatedAsset) {
      return res.status(400).json({
        message: `Insufficient stock. Available: ${asset.quantity} ${asset.unit}`,
      });
    }

    const assignment = await Assignment.create({
      asset: updatedAsset._id,
      base: updatedAsset.base,
      personnelName: personnelName.trim(),
      personnelRank: personnelRank.trim(),
      personnelId: personnelId.trim().toUpperCase(),
      quantity: qty,
      assignedDate: assignedDate ? new Date(assignedDate) : new Date(),
      status: 'assigned',
      notes: notes?.trim() || '',
      createdBy: req.user._id,
    });

    await logStockChange({
      asset: updatedAsset._id,
      assetName: updatedAsset.name,
      assetSku: updatedAsset.sku,
      base: updatedAsset.base,
      action: 'assigned',
      change: -qty,
      beforeQuantity: updatedAsset.quantity + qty,
      afterQuantity: updatedAsset.quantity,
      details: `Assigned ${qty} ${updatedAsset.unit} to ${personnelRank.trim()} ${personnelName.trim()} (${personnelId.trim().toUpperCase()})`,
      performedBy: req.user._id,
    });

    const populated = await Assignment.findById(assignment._id)
      .populate('asset', 'name sku category unit quantity')
      .populate('base', 'name code location')
      .populate('createdBy', 'name role');

    res.status(201).json({ assignment: populated });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({ message: 'Failed to create assignment' });
  }
});

// PATCH /api/assignments/:id/status — mark returned or used
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['returned', 'used'].includes(status)) {
      return res.status(400).json({ message: 'Status must be "returned" or "used"' });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && assignment.base.toString() !== commanderBaseId) {
      return res.status(403).json({
        message: 'Forbidden: you can only update assignments at your own base',
      });
    }

    if (assignment.status !== 'assigned') {
      return res.status(400).json({ message: `Assignment is already marked as ${assignment.status}` });
    }

    const asset = await Asset.findById(assignment.asset);
    if (!asset) return res.status(404).json({ message: 'Linked asset not found' });

    const beforeQty = asset.quantity;
    asset.assignedQuantity = Math.max(0, asset.assignedQuantity - assignment.quantity);

    if (status === 'returned') {
      asset.quantity += assignment.quantity;
    } else {
      asset.usedQuantity += assignment.quantity;
    }
    await asset.save();

    assignment.status = status;
    assignment.statusUpdatedAt = new Date();
    await assignment.save();

    await logStockChange({
      asset: asset._id,
      assetName: asset.name,
      assetSku: asset.sku,
      base: asset.base,
      action: status,
      change: status === 'returned' ? assignment.quantity : 0,
      beforeQuantity: beforeQty,
      afterQuantity: asset.quantity,
      details:
        status === 'returned'
          ? `Returned +${assignment.quantity} ${asset.unit} from ${assignment.personnelRank} ${assignment.personnelName}`
          : `Marked ${assignment.quantity} ${asset.unit} as used by ${assignment.personnelRank} ${assignment.personnelName}`,
      performedBy: req.user._id,
    });

    const populated = await Assignment.findById(assignment._id)
      .populate('asset', 'name sku category unit quantity')
      .populate('base', 'name code location')
      .populate('createdBy', 'name role');

    res.json({ assignment: populated });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({ message: 'Failed to update assignment status' });
  }
});

export default router;
