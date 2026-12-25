import mongoose from 'mongoose';

const promotionEventSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      required: true,
    },
    viewerId: {
      type: String,
      required: true,
    },
    eventType: {
      type: String,
      enum: ['impression', 'click', 'lead'],
      required: true,
    },
  },
  { timestamps: true }
);

// Fast lookup for 6h deduplication window
promotionEventSchema.index({ listingId: 1, viewerId: 1, eventType: 1, createdAt: -1 });
// Automatically expire records after 24 hours to keep collection compact
promotionEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

export default mongoose.model('PromotionEvent', promotionEventSchema);
