import { createSlice } from '@reduxjs/toolkit';
import { signoutUserSuccess } from '../user/userSlice';

export const MAX_COMPARE_ITEMS = 4;

export const sanitizeCompareProperty = (property) => {
  if (!property || !property._id) return null;
  return {
    _id: String(property._id),
    name: property.name || 'Unnamed Property',
    type: property.type || 'sale',
    regularPrice: Number(property.regularPrice || 0),
    discountPrice: Number(property.discountPrice || 0),
    offer: Boolean(property.offer),
    bedrooms: Number(property.bedrooms ?? property.bhk ?? 0),
    bathrooms: Number(property.bathrooms ?? 0),
    bhk: property.bhk || (property.bedrooms ? `${property.bedrooms} BHK` : undefined),
    area: property.area ?? null,
    floor: property.floor ?? null,
    propertyAge: property.propertyAge ?? null,
    furnished: Boolean(property.furnished),
    parking: Boolean(property.parking),
    wifi: Boolean(property.wifi),
    powerBackup: Boolean(property.powerBackup),
    lift: Boolean(property.lift),
    gym: Boolean(property.gym),
    security: Boolean(property.security),
    isVerified: Boolean(property.isVerified),
    averageRating: Number(property.averageRating || 0),
    reviewCount: Number(property.reviewCount || 0),
    viewCount: Number(property.viewCount || 0),
    imageUrls: Array.isArray(property.imageUrls) ? property.imageUrls.slice(0, 2) : [],
    city: property.city || '',
    district: property.district || '',
    state: property.state || '',
    address: property.address || '',
    propertyNumber: property.propertyNumber || '',
    landmark: property.landmark || '',
    pincode: property.pincode || '',
    locationLink: property.locationLink || '',
    availabilityStatus: property.availabilityStatus || 'available',
    userRef: typeof property.userRef === 'object' ? property.userRef?._id : property.userRef,
  };
};

const initialState = {
  items: [],
  trayOpen: true,
};

const compareSlice = createSlice({
  name: 'compare',
  initialState,
  reducers: {
    addToCompare: (state, action) => {
      const normalized = sanitizeCompareProperty(action.payload);
      if (!normalized) return;
      if (state.items.some((p) => p._id === normalized._id)) return;
      if (state.items.length >= MAX_COMPARE_ITEMS) return;
      state.items.push(normalized);
      state.trayOpen = true;
    },
    removeFromCompare: (state, action) => {
      const id = String(action.payload || '');
      state.items = state.items.filter((p) => p._id !== id);
    },
    toggleCompare: (state, action) => {
      const normalized = sanitizeCompareProperty(action.payload);
      if (!normalized) return;
      const exists = state.items.some((p) => p._id === normalized._id);
      if (exists) {
        state.items = state.items.filter((p) => p._id !== normalized._id);
      } else if (state.items.length < MAX_COMPARE_ITEMS) {
        state.items.push(normalized);
        state.trayOpen = true;
      }
    },
    clearCompare: (state) => {
      state.items = [];
    },
    setCompareTrayOpen: (state, action) => {
      state.trayOpen = Boolean(action.payload);
    },
    hydrateCompareItems: (state, action) => {
      const incoming = Array.isArray(action.payload) ? action.payload : [];
      const map = new Map(incoming.map((item) => [String(item._id), sanitizeCompareProperty(item)]));
      state.items = state.items.map((existing) => map.get(existing._id) || existing);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(signoutUserSuccess, (state) => {
      state.items = [];
    });
  },
});

export const {
  addToCompare,
  removeFromCompare,
  toggleCompare,
  clearCompare,
  setCompareTrayOpen,
  hydrateCompareItems,
} = compareSlice.actions;

export default compareSlice.reducer;
