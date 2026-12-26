import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema(
  {
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      required: true,
    },
    personnelName: {
      type: String,
      required: true,
      trim: true,
    },
    personnelRank: {
      type: String,
      required: true,
      trim: true,
    },
    personnelId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    assignedDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['assigned', 'returned', 'used'],
      default: 'assigned',
    },
    statusUpdatedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Assignment', assignmentSchema);
