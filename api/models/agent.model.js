import mongoose from "mongoose";

const agentSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        trim: true
    },
    mobileNumber: {
        type: String,
        required: true,
        trim: true
    },
    city: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    areas: [{
        type: String,
        trim: true
    }], // List of areas served
    experience: {
        type: Number,
        default: 0,
        min: 0
    },
    about: {
        type: String,
        maxLength: 1000
    },
    reraId: {
        type: String,
        trim: true
    },
    agencyName: {
        type: String,
        trim: true
    },
    photo: {
        type: String,
        default: "https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png"
    },
    idProof: {
        type: String,
        required: false // Can be required depending on validation strictness
    },

    // Trust & Reputation
    rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },
    reviewCount: {
        type: Number,
        default: 0
    },
    isVerified: {
        type: Boolean,
        default: false
    },

    // Admin / Workflow status
    status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending",
        index: true
    },
    rejectionReason: {
        type: String
    },
    revokedAt: {
        type: Date,
        default: null
    },
    processedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    processedAt: {
        type: Date,
        default: null
    },

    // Application Lifecycle & History Tracking
    applicationHistory: [{
        attemptNumber: {
            type: Number,
            required: true
        },
        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            required: true
        },
        action: {
            type: String,
            enum: ["applied", "reapplied", "approved", "rejected", "revoked"],
            required: true
        },
        appliedAt: {
            type: Date,
            default: Date.now
        },
        processedAt: {
            type: Date,
            default: null
        },
        processedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        rejectionReason: {
            type: String,
            default: null
        },
        snapshot: {
            name: String,
            email: String,
            mobileNumber: String,
            city: String,
            areas: [String],
            experience: Number,
            about: String,
            reraId: String,
            agencyName: String,
            photo: String,
            idProof: String
        }
    }],

    // Performance (Admin internal)
    leadsReceived: {
        type: Number,
        default: 0
    },
    propertiesListed: {
        type: Number,
        default: 0
    },

    // Paid Agent Subscription Tier & Boost Credits
    subscription: {
        tier: {
            type: String,
            enum: ["free", "pro", "elite"],
            default: "free",
            index: true
        },
        status: {
            type: String,
            enum: ["active", "expired", "cancelled"],
            default: "active"
        },
        badgeLabel: {
            type: String,
            default: "Verified Agent"
        },
        priorityWeight: {
            type: Number,
            default: 0,
            index: true
        },
        boostCreditsRemaining: {
            type: Number,
            default: 0,
            min: 0
        },
        startedAt: {
            type: Date,
            default: null
        },
        expiresAt: {
            type: Date,
            default: null,
            index: true
        },
        autoRenew: {
            type: Boolean,
            default: false
        },
        lastOrderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "PromotionOrder",
            default: null
        }
    }
}, { timestamps: true });

agentSchema.index({ 'subscription.priorityWeight': -1, rating: -1, createdAt: -1 });

// Text indices for robust searching
agentSchema.index({ name: 'text', city: 'text', areas: 'text', agencyName: 'text' });

const Agent = mongoose.model("Agent", agentSchema);

export default Agent;
