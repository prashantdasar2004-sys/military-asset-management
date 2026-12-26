import mongoose from 'mongoose';

const assetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    sku: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['Vehicles', 'Weapons', 'Ammunition', 'Comms Gear', 'Protective Gear', 'Other'],
      required: true,
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      required: true,
    },
    unit: {
      type: String,
      default: 'units',
      trim: true,
    },
    // Available stock on hand at this base — can never be negative
    quantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    assignedQuantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    usedQuantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      min: 0,
      default: 10,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

// One inventory record per SKU per base
assetSchema.index({ base: 1, sku: 1 }, { unique: true });

export default mongoose.model('Asset', assetSchema);
