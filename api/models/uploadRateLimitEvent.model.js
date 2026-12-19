import mongoose from 'mongoose';

const uploadRateLimitEventSchema = new mongoose.Schema(
  {
    ip: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    username: {
      type: String,
      default: '',
      trim: true,
    },
    role: {
      type: String,
      enum: ['public', 'user', 'admin', 'rootadmin'],
      default: 'user',
    },
    bucket: {
      type: String,
      enum: ['media', 'video', 'control'],
      required: true,
    },
    endpoint: {
      type: String,
      default: '',
      trim: true,
    },
    fileCount: {
      type: Number,
      default: 1,
      min: 0,
    },
    bytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['allowed', 'blocked'],
      required: true,
      default: 'allowed',
    },
    reason: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: 'Unknown',
      trim: true,
    },
    device: {
      type: String,
      default: 'Unknown',
      trim: true,
    },
    userAgent: {
      type: String,
      default: '',
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  },
  {
    versionKey: false,
  }
);

// Fast sliding-window lookups by IP and authenticated user
uploadRateLimitEventSchema.index({ ip: 1, bucket: 1, status: 1, createdAt: -1 });
uploadRateLimitEventSchema.index({ userId: 1, bucket: 1, status: 1, createdAt: -1 });
// Fast admin dashboard queries for blocked attempts and recent activity
uploadRateLimitEventSchema.index({ status: 1, createdAt: -1 });
// Automatic TTL cleanup
uploadRateLimitEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const UploadRateLimitEvent = mongoose.model('UploadRateLimitEvent', uploadRateLimitEventSchema);

export default UploadRateLimitEvent;
