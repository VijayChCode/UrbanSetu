import mongoose from 'mongoose';

const savedSearchSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    name: {
        type: String,
        default: 'My Search'
    },
    criteria: {
        searchTerm: { type: String, trim: true, default: '' },
        location: { type: String, trim: true, default: '' }, // e.g., "Mumbai", "Andheri"
        city: { type: String, trim: true, default: '' },
        state: { type: String, trim: true, default: '' },
        type: { type: String, enum: ['all', 'sale', 'rent'], default: 'all' },
        minPrice: Number,
        maxPrice: Number,
        bedrooms: Number,
        bathrooms: Number,
        parking: { type: Boolean, default: false },
        furnished: { type: Boolean, default: false },
        offer: { type: Boolean, default: false },
        minArea: Number,
        propertyType: String // Apartment, Villa, etc.
    },
    frequency: {
        type: String,
        enum: ['daily', 'weekly', 'instant'],
        default: 'daily'
    },
    channels: {
        email: { type: Boolean, default: true },
        inApp: { type: Boolean, default: true }
    },
    quietHours: {
        enabled: { type: Boolean, default: false },
        startHour: { type: Number, default: 22, min: 0, max: 23 }, // 10 PM IST
        endHour: { type: Number, default: 8, min: 0, max: 23 }     // 8 AM IST
    },
    lastAlertSentAt: {
        type: Date,
        default: null
    },
    lastSpotlightNotifiedAt: {
        type: Date,
        default: null
    },
    lastMatchCount: {
        type: Number,
        default: 0
    },
    lastAlertMatchCount: {
        type: Number,
        default: 0
    },
    alertsSentCount: {
        type: Number,
        default: 0
    },
    notifiedListingIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Listing'
    }],
    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

const SavedSearch = mongoose.model('SavedSearch', savedSearchSchema);

export default SavedSearch;
