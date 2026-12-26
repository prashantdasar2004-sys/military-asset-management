import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Base from '../models/Base.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

function createToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Explicitly include password because User schema hides it by default
    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .populate('base', 'name code location');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = createToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        base: user.base,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me — returns the currently logged-in user
router.get('/me', protect, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      base: req.user.base,
    },
  });
});

// GET /api/auth/admin-check — simple route to test Admin-only access
router.get('/admin-check', protect, allowRoles('admin'), async (req, res) => {
  const baseCount = await Base.countDocuments();
  res.json({
    message: `Access granted for Admin (${req.user.name}).`,
    totalBases: baseCount,
  });
});

export default router;
