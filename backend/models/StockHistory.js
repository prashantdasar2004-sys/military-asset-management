import mongoose from 'mongoose';

const stockHistorySchema = new mongoose.Schema(
  {
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null,
    },
    assetName: {
      type: String,
      required: true,
    },
    assetSku: {
      type: String,
      required: true,
    },
    base: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Base',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'asset_created',
        'asset_updated',
        'asset_deleted',
        'purchase',
        'transfer_out',
        'transfer_in',
        'assigned',
        'returned',
        'used',
      ],
      required: true,
    },
    // Positive = stock added, Negative = stock removed, 0 = metadata/status update
    change: {
      type: Number,
      required: true,
    },
    beforeQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    afterQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    details: {
      type: String,
      required: true,
      trim: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('StockHistory', stockHistorySchema, 'stock_history');
