import mongoose from 'mongoose';

const adminEmailLogSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ['template', 'custom'],
      required: true,
      index: true,
    },
    templateName: {
      type: String,
      default: null,
      index: true,
    },
    templateCategory: {
      type: String,
      default: null,
    },
    subject: {
      type: String,
      default: null,
    },
    category: {
      type: String,
      enum: ['essential', 'promotional'],
      default: 'essential',
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipientName: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['sent', 'skipped', 'failed'],
      required: true,
      index: true,
    },
    provider: {
      type: String,
      default: null,
    },
    messageId: {
      type: String,
      default: null,
    },
    error: {
      type: String,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sentByEmail: {
      type: String,
      default: null,
    },
    sentByName: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

adminEmailLogSchema.index({ createdAt: -1 });

const AdminEmailLog = mongoose.model('AdminEmailLog', adminEmailLogSchema);
export default AdminEmailLog;
