import { describe, it, expect } from 'vitest';
import { maskAddress, formatFullAddress } from '../utils/addressMasking.js';

describe('addressMasking privacy utilities', () => {
  const structuredAddress = {
    propertyNumber: 'Plot 42, Flat 502',
    landmark: 'Near Collectorate Junction',
    city: 'Hanamkonda',
    district: 'Warangal',
    state: 'Telangana',
    pincode: '506001',
  };

  it('returns complete structured address when user is authenticated', () => {
    const full = formatFullAddress(structuredAddress);
    expect(full).toContain('Plot 42, Flat 502');
    expect(full).toContain('Near Collectorate Junction');
    expect(full).toContain('506001');
    expect(maskAddress(structuredAddress, true)).toBe(full);
  });

  it('masks street, landmark, city, and pincode into district/state when not authenticated', () => {
    const masked = maskAddress(structuredAddress, false);
    expect(masked).not.toContain('Plot 42');
    expect(masked).not.toContain('Collectorate');
    expect(masked).not.toContain('506001');
    expect(masked).toContain('Warangal, Telangana');
    expect(masked).toContain('Sign in to view full address');

    const cityOnlyMasked = maskAddress({ propertyNumber: '12B', city: 'Hanamkonda' }, false);
    expect(cityOnlyMasked).toBe('Hanamkonda (Sign in to view full address)');
  });

  it('strips building/floor tokens from legacy string addresses for public visitors', () => {
    const masked = maskAddress('Flat 301, 2nd Floor, Jubilee Hills, Hyderabad', false);
    expect(masked).not.toContain('Flat 301');
    expect(masked).not.toContain('2nd Floor');
    expect(masked).toContain('Hyderabad');
  });
});
