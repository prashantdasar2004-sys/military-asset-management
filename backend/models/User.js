import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false, // Never send password back in queries by default
    },
    role: {
      type: String,
      enum: ['admin', 'base_commander'],
      required: true,
    },
    // Admin oversees all bases (base = null). Base Commander belongs to one base.
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      default: null,
    },
  },
  { timestamps: true }
);

// Automatically hash the password before saving when it is new or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Helper method to check if a plain-text password matches the stored hash
userSchema.methods.matchPassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

export default mongoose.model('User', userSchema);
