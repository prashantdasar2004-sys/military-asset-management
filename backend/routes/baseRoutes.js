import express from 'express';
import Base from '../models/Base.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

// GET /api/bases — list all bases (needed for dropdowns and transfer destinations)
router.get('/', protect, async (req, res) => {
  try {
    const bases = await Base.find().sort({ name: 1 });
    res.json({ bases });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load bases' });
  }
});

// POST /api/bases — Admin only
router.post('/', protect, allowRoles('admin'), async (req, res) => {
  try {
    const { name, code, location } = req.body;
    if (!name || !code || !location) {
      return res.status(400).json({ message: 'Name, code, and location are required' });
    }
    const base = await Base.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      location: location.trim(),
    });
    res.status(201).json({ base });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A base with that name or code already exists' });
    }
    res.status(500).json({ message: 'Failed to create base' });
  }
});

// DELETE /api/bases/:id — Admin only
router.delete('/:id', protect, allowRoles('admin'), async (req, res) => {
  try {
    const base = await Base.findByIdAndDelete(req.params.id);
    if (!base) return res.status(404).json({ message: 'Base not found' });
    res.json({ message: 'Base deleted' });
  } catch {
    res.status(500).json({ message: 'Failed to delete base' });
  }
});

export default router;
