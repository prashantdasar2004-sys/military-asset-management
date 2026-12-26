import mongoose from 'mongoose';

const transferSchema = new mongoose.Schema(
  {
    sourceAsset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
    },
    fromBase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      required: true,
    },
    toBase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      required: true,
    },
    // Snapshot of asset info so history remains readable
    assetName: {
      type: String,
      required: true,
    },
    assetSku: {
      type: String,
      required: true,
      uppercase: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    decisionNote: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Transfer', transferSchema);
