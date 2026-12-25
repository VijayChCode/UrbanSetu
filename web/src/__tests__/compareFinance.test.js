import { describe, it, expect } from 'vitest';
import {
  calculateMonthlyEMI,
  calculateRentVsBuy,
  formatINRCompact,
  getEffectivePrice,
  getPricePerSqFt,
} from '../utils/compareFinance';
import compareReducer, {
  addToCompare,
  removeFromCompare,
  toggleCompare,
  clearCompare,
  MAX_COMPARE_ITEMS,
} from '../redux/compare/compareSlice';
import { signoutUserSuccess } from '../redux/user/userSlice';

describe('compareFinance & compareSlice', () => {
  it('calculates effective price, price per sq.ft, and reducing-balance EMI accurately', () => {
    const prop = { regularPrice: 8000000, discountPrice: 7200000, offer: true, area: 1800, type: 'sale' };
    expect(getEffectivePrice(prop)).toBe(7200000);
    expect(getPricePerSqFt(prop)).toBe(4000);

    const emi = calculateMonthlyEMI(5000000, 8.5, 20);
    expect(emi).toBeGreaterThan(43000);
    expect(emi).toBeLessThan(44000);
    expect(calculateMonthlyEMI(0, 8.5, 20)).toBe(0);
    expect(formatINRCompact(12500000)).toBe('₹1.25 Cr');
  });

  it('models Rent vs Buy financial break-even and yearly breakdown cleanly', () => {
    const result = calculateRentVsBuy({
      propertyPrice: 6000000,
      downPaymentPct: 20,
      loanRatePct: 8.5,
      tenureYears: 20,
      annualAppreciationPct: 7,
      estimatedMonthlyRent: 25000,
      annualRentEscalationPct: 5,
      horizonYears: 10,
    });

    expect(result.yearlyBreakdown).toHaveLength(10);
    expect(result.monthlyEMI).toBeGreaterThan(40000);
    expect(result.rentNetCost).toBeGreaterThan(25000 * 12 * 10);
    expect(result.verdict).toMatch(/Buying|Renting|Break-Even/);
    expect(result.breakEvenYear === null || (result.breakEvenYear >= 1 && result.breakEvenYear <= 10)).toBe(true);
  });

  it('persists up to MAX_COMPARE_ITEMS (4) in compareSlice with deduplication and removal', () => {
    let state = compareReducer(undefined, { type: '@@INIT' });
    expect(state.items).toEqual([]);

    for (let i = 1; i <= 5; i++) {
      state = compareReducer(
        state,
        addToCompare({ _id: `prop-${i}`, name: `Property ${i}`, regularPrice: 1000000 * i, type: 'sale' })
      );
    }
    expect(state.items).toHaveLength(MAX_COMPARE_ITEMS);
    expect(state.items.some((p) => p._id === 'prop-5')).toBe(false);

    // Toggle removes an existing item
    state = compareReducer(state, toggleCompare({ _id: 'prop-2', name: 'Property 2' }));
    expect(state.items).toHaveLength(3);
    expect(state.items.some((p) => p._id === 'prop-2')).toBe(false);

    state = compareReducer(state, removeFromCompare('prop-1'));
    expect(state.items).toHaveLength(2);

    state = compareReducer(state, clearCompare());
    expect(state.items).toHaveLength(0);

    state = compareReducer(state, addToCompare({ _id: 'prop-9', name: 'Protected Home', regularPrice: 5000000, type: 'sale' }));
    expect(state.items).toHaveLength(1);
    state = compareReducer(state, signoutUserSuccess());
    expect(state.items).toHaveLength(0);
  });
});
