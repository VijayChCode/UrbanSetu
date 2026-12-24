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
        propertyType: String // Apartment, Villa, etc.
    },
    frequency: {
        type: String,
        enum: ['daily', 'weekly', 'instant'],
        default: 'daily'
    },
    lastAlertSentAt: {
        type: Date,
        default: null
    },
    lastMatchCount: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

const SavedSearch = mongoose.model('SavedSearch', savedSearchSchema);

export default SavedSearch;
