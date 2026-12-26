import express from 'express';
import Asset from '../models/Asset.js';
import Base from '../models/Base.js';
import Transfer from '../models/Transfer.js';
import { protect } from '../middleware/auth.js';
import { getCommanderBaseId, logStockChange, resolveBaseScope } from '../utils/history.js';

const router = express.Router();

// GET /api/transfers — list transfers (optionally filtered by status)
router.get('/', protect, async (req, res) => {
  try {
    const scopedBaseId = resolveBaseScope(req.user, req.query.baseId);
    const { status } = req.query;

    const filter = {};
    if (scopedBaseId) {
      filter.$or = [{ fromBase: scopedBaseId }, { toBase: scopedBaseId }];
    }
    if (status && status !== 'all') {
      filter.status = status;
    }

    const transfers = await Transfer.find(filter)
      .sort({ createdAt: -1 })
      .populate('fromBase', 'name code location')
      .populate('toBase', 'name code location')
      .populate('sourceAsset', 'name sku unit quantity')
      .populate('requestedBy', 'name role')
      .populate('decidedBy', 'name role');

    res.json({ transfers });
  } catch {
    res.status(500).json({ message: 'Failed to load transfers' });
  }
});

// POST /api/transfers — request a transfer (does NOT move stock yet!)
router.post('/', protect, async (req, res) => {
  try {
    const { sourceAssetId, toBaseId, quantity, notes } = req.body;
    const qty = Number(quantity);

    if (!sourceAssetId || !toBaseId) {
      return res.status(400).json({ message: 'Source asset and destination base are required' });
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return res.status(400).json({ message: 'Transfer quantity must be at least 1' });
    }

    const sourceAsset = await Asset.findById(sourceAssetId);
    if (!sourceAsset) return res.status(404).json({ message: 'Source asset not found' });

    const destBase = await Base.findById(toBaseId);
    if (!destBase) return res.status(404).json({ message: 'Destination base not found' });

    if (sourceAsset.base.toString() === destBase._id.toString()) {
      return res.status(400).json({ message: 'Source and destination bases must be different' });
    }

    // A Base Commander can only request transfers involving their own base
    const commanderBaseId = getCommanderBaseId(req.user);
    if (
      commanderBaseId &&
      sourceAsset.base.toString() !== commanderBaseId &&
      destBase._id.toString() !== commanderBaseId
    ) {
      return res.status(403).json({
        message: 'Forbidden: you can only request transfers involving your own base',
      });
    }

    // Validate stock won't go negative (warning check at request time too)
    if (qty > sourceAsset.quantity) {
      return res.status(400).json({
        message: `Insufficient stock at source base. Available: ${sourceAsset.quantity} ${sourceAsset.unit}`,
      });
    }

    const transfer = await Transfer.create({
      sourceAsset: sourceAsset._id,
      fromBase: sourceAsset.base,
      toBase: destBase._id,
      assetName: sourceAsset.name,
      assetSku: sourceAsset.sku,
      quantity: qty,
      status: 'pending',
      requestedBy: req.user._id,
      notes: notes?.trim() || '',
    });

    const populated = await Transfer.findById(transfer._id)
      .populate('fromBase', 'name code location')
      .populate('toBase', 'name code location')
      .populate('sourceAsset', 'name sku unit quantity')
      .populate('requestedBy', 'name role')
      .populate('decidedBy', 'name role');

    res.status(201).json({ transfer: populated });
  } catch (error) {
    console.error('Create transfer error:', error);
    res.status(500).json({ message: 'Failed to create transfer request' });
  }
});

// PATCH /api/transfers/:id/approve — ONLY Admin or SOURCE base's commander can approve
router.patch('/:id/approve', protect, async (req, res) => {
  try {
    const transfer = await Transfer.findById(req.params.id);
    if (!transfer) return res.status(404).json({ message: 'Transfer not found' });

    if (transfer.status !== 'pending') {
      return res.status(400).json({ message: `Transfer is already ${transfer.status}` });
    }

    // Strict RBAC: Admin OR source base's commander ONLY
    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && transfer.fromBase.toString() !== commanderBaseId) {
      return res.status(403).json({
        message: 'Forbidden: only an Admin or the source base commander can approve this transfer',
      });
    }

    // Atomic decrement ensures stock can NEVER go below zero even under concurrent requests
    const updatedSource = await Asset.findOneAndUpdate(
      { _id: transfer.sourceAsset, quantity: { $gte: transfer.quantity } },
      { $inc: { quantity: -transfer.quantity } },
      { new: true }
    );

    if (!updatedSource) {
      return res.status(400).json({
        message: 'Cannot approve transfer: insufficient stock at source base',
      });
    }

    const sourceBefore = updatedSource.quantity + transfer.quantity;

    // Add stock to destination base (create the asset record at destination if missing)
    let destAsset = await Asset.findOne({ base: transfer.toBase, sku: transfer.assetSku });
    let destBefore = 0;

    if (destAsset) {
      destBefore = destAsset.quantity;
      destAsset.quantity += transfer.quantity;
      await destAsset.save();
    } else {
      destAsset = await Asset.create({
        name: updatedSource.name,
        sku: updatedSource.sku,
        category: updatedSource.category,
        base: transfer.toBase,
        unit: updatedSource.unit,
        quantity: transfer.quantity,
        lowStockThreshold: updatedSource.lowStockThreshold,
        notes: `Transferred from another base`,
      });
    }

    transfer.status = 'approved';
    transfer.decidedBy = req.user._id;
    transfer.decidedAt = new Date();
    transfer.decisionNote = req.body?.decisionNote?.trim() || '';
    await transfer.save();

    const [fromBaseDoc, toBaseDoc] = await Promise.all([
      Base.findById(transfer.fromBase),
      Base.findById(transfer.toBase),
    ]);

    await Promise.all([
      logStockChange({
        asset: updatedSource._id,
        assetName: updatedSource.name,
        assetSku: updatedSource.sku,
        base: transfer.fromBase,
        action: 'transfer_out',
        change: -transfer.quantity,
        beforeQuantity: sourceBefore,
        afterQuantity: updatedSource.quantity,
        details: `Approved transfer of ${transfer.quantity} ${updatedSource.unit} to ${toBaseDoc?.name || 'destination'}`,
        performedBy: req.user._id,
      }),
      logStockChange({
        asset: destAsset._id,
        assetName: destAsset.name,
        assetSku: destAsset.sku,
        base: transfer.toBase,
        action: 'transfer_in',
        change: transfer.quantity,
        beforeQuantity: destBefore,
        afterQuantity: destAsset.quantity,
        details: `Received transfer of ${transfer.quantity} ${destAsset.unit} from ${fromBaseDoc?.name || 'source'}`,
        performedBy: req.user._id,
      }),
    ]);

    const populated = await Transfer.findById(transfer._id)
      .populate('fromBase', 'name code location')
      .populate('toBase', 'name code location')
      .populate('sourceAsset', 'name sku unit quantity')
      .populate('requestedBy', 'name role')
      .populate('decidedBy', 'name role');

    res.json({ transfer: populated });
  } catch (error) {
    console.error('Approve transfer error:', error);
    res.status(500).json({ message: 'Failed to approve transfer' });
  }
});

// PATCH /api/transfers/:id/reject — ONLY Admin or SOURCE base's commander can reject
router.patch('/:id/reject', protect, async (req, res) => {
  try {
    const transfer = await Transfer.findById(req.params.id);
    if (!transfer) return res.status(404).json({ message: 'Transfer not found' });

    if (transfer.status !== 'pending') {
      return res.status(400).json({ message: `Transfer is already ${transfer.status}` });
    }

    const commanderBaseId = getCommanderBaseId(req.user);
    if (commanderBaseId && transfer.fromBase.toString() !== commanderBaseId) {
      return res.status(403).json({
        message: 'Forbidden: only an Admin or the source base commander can reject this transfer',
      });
    }

    transfer.status = 'rejected';
    transfer.decidedBy = req.user._id;
    transfer.decidedAt = new Date();
    transfer.decisionNote = req.body?.decisionNote?.trim() || '';
    await transfer.save();

    const populated = await Transfer.findById(transfer._id)
      .populate('fromBase', 'name code location')
      .populate('toBase', 'name code location')
      .populate('sourceAsset', 'name sku unit quantity')
      .populate('requestedBy', 'name role')
      .populate('decidedBy', 'name role');

    res.json({ transfer: populated });
  } catch {
    res.status(500).json({ message: 'Failed to reject transfer' });
  }
});

export default router;
