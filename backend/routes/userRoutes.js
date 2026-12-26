import express from 'express';
import User from '../models/User.js';
import Base from '../models/Base.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

// All user management routes are Admin only
router.use(protect, allowRoles('admin'));

// GET /api/users
router.get('/', async (req, res) => {
  try {
    const users = await User.find().populate('base', 'name code location').sort({ createdAt: -1 });
    res.json({ users });
  } catch {
    res.status(500).json({ message: 'Failed to load users' });
  }
});

// POST /api/users
router.post('/', async (req, res) => {
  try {
    const { name, email, password, role, baseId } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (!['admin', 'base_commander'].includes(role)) {
      return res.status(400).json({ message: 'Role must be admin or base_commander' });
    }

    let base = null;
    if (role === 'base_commander') {
      if (!baseId) {
        return res.status(400).json({ message: 'Base Commander must be assigned to a base' });
      }
      const foundBase = await Base.findById(baseId);
      if (!foundBase) {
        return res.status(404).json({ message: 'Selected base not found' });
      }
      base = foundBase._id;
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role,
      base,
    });

    const populated = await User.findById(user._id).populate('base', 'name code location');
    res.status(201).json({ user: populated });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Email is already registered' });
    }
    res.status(500).json({ message: 'Failed to create user' });
  }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch {
    res.status(500).json({ message: 'Failed to delete user' });
  }
});

export default router;
