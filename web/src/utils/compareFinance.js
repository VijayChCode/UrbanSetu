import { jsPDF } from 'jspdf';
import { maskAddress } from './addressMasking';

export const getEffectivePrice = (property) => {
  if (!property) return 0;
  if (property.offer && Number(property.discountPrice) > 0) {
    return Number(property.discountPrice);
  }
  return Number(property.regularPrice || 0);
};

export const getPricePerSqFt = (property) => {
  const price = getEffectivePrice(property);
  const area = Number(property?.area || 0);
  if (!price || !area || area <= 0) return null;
  return Math.round(price / area);
};

export const formatINRCompact = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '₹0';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2).replace(/\.?0+$/, '')} Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2).replace(/\.?0+$/, '')} L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
};

/**
 * Standard reducing-balance monthly EMI formula.
 */
export const calculateMonthlyEMI = (principal, annualRatePct = 8.5, tenureYears = 20) => {
  const P = Number(principal);
  const years = Number(tenureYears);
  if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(years) || years <= 0) return 0;
  const r = Number(annualRatePct) / 12 / 100;
  const n = Math.round(years * 12);
  if (r <= 0) return Math.round(P / n);
  const factor = Math.pow(1 + r, n);
  return Math.round((P * r * factor) / (factor - 1));
};

/**
 * Multi-year Rent vs Buy wealth & cash-outflow simulator.
 */
export const calculateRentVsBuy = ({
  propertyPrice = 6000000,
  downPaymentPct = 20,
  loanRatePct = 8.5,
  tenureYears = 20,
  annualAppreciationPct = 6,
  estimatedMonthlyRent = 22000,
  annualRentEscalationPct = 5,
  annualMaintenancePct = 0.8,
  closingCostPct = 6,
  horizonYears = 10,
} = {}) => {
  const price = Math.max(0, Number(propertyPrice) || 0);
  const horizon = Math.max(1, Math.min(30, Math.round(Number(horizonYears) || 10)));
  const downPayment = price * (Math.max(0, Math.min(100, Number(downPaymentPct))) / 100);
  const loanPrincipal = Math.max(0, price - downPayment);
  const closingCosts = price * (Math.max(0, Number(closingCostPct) || 0) / 100);
  const monthlyEMI = calculateMonthlyEMI(loanPrincipal, loanRatePct, tenureYears);
  const monthlyRate = Math.max(0, Number(loanRatePct) || 0) / 12 / 100;
  const totalLoanMonths = Math.max(1, Math.round((Number(tenureYears) || 20) * 12));

  let remainingBalance = loanPrincipal;
  let cumulativeRent = 0;
  let cumulativeEMI = 0;
  let cumulativeMaintenance = 0;
  let breakEvenYear = null;
  const yearlyBreakdown = [];

  for (let yr = 1; yr <= horizon; yr++) {
    const yearRentMonthly = (Number(estimatedMonthlyRent) || 0) * Math.pow(1 + (Number(annualRentEscalationPct) || 0) / 100, yr - 1);
    cumulativeRent += yearRentMonthly * 12;

    const currentValue = price * Math.pow(1 + (Number(annualAppreciationPct) || 0) / 100, yr);
    cumulativeMaintenance += currentValue * ((Number(annualMaintenancePct) || 0) / 100);

    for (let m = 1; m <= 12; m++) {
      const monthIdx = (yr - 1) * 12 + m;
      if (monthIdx <= totalLoanMonths && remainingBalance > 0) {
        const interest = remainingBalance * monthlyRate;
        const principalPaid = Math.min(remainingBalance, Math.max(0, monthlyEMI - interest));
        remainingBalance = Math.max(0, remainingBalance - principalPaid);
        cumulativeEMI += monthlyEMI;
      }
    }

    const totalBuyOutflow = downPayment + closingCosts + cumulativeEMI + cumulativeMaintenance;
    const netEquity = currentValue - remainingBalance;
    const buyNetCost = Math.round(totalBuyOutflow - netEquity);
    const rentNetCost = Math.round(cumulativeRent);
    const buyAdvantage = rentNetCost - buyNetCost;

    if (breakEvenYear === null && buyAdvantage >= 0) {
      breakEvenYear = yr;
    }

    yearlyBreakdown.push({
      year: yr,
      propertyValue: Math.round(currentValue),
      remainingLoan: Math.round(remainingBalance),
      cumulativeRent: rentNetCost,
      buyNetCost,
      buyAdvantage,
    });
  }

  const finalYear = yearlyBreakdown[yearlyBreakdown.length - 1];
  const buyNetCost = finalYear ? finalYear.buyNetCost : 0;
  const rentNetCost = finalYear ? finalYear.cumulativeRent : 0;
  const netAdvantage = rentNetCost - buyNetCost;

  let verdict = 'Roughly Break-Even';
  if (netAdvantage > Math.max(100000, price * 0.02)) {
    verdict = 'Buying Wins Financially';
  } else if (netAdvantage < -Math.max(100000, price * 0.02)) {
    verdict = 'Renting Wins Financially';
  }

  return {
    propertyPrice: Math.round(price),
    downPayment: Math.round(downPayment),
    loanPrincipal: Math.round(loanPrincipal),
    monthlyEMI,
    estimatedMonthlyRent: Math.round(Number(estimatedMonthlyRent) || 0),
    horizonYears: horizon,
    buyNetCost,
    rentNetCost,
    netAdvantage,
    breakEvenYear,
    verdict,
    yearlyBreakdown,
  };
};

const asciiSafe = (val) =>
  String(val ?? '—')
    .replace(/₹/g, 'INR ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Generates and downloads a structured UrbanSetu Property Comparison PDF via jsPDF.
 */
export const exportComparisonToPdf = ({ properties = [], rentVsBuySummary = null, isAuthenticated = false } = {}) => {
  if (!Array.isArray(properties) || properties.length === 0) {
    throw new Error('Add at least one property to export comparison PDF.');
  }

  const doc = new jsPDF({ orientation: properties.length > 2 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const usableWidth = pageWidth - margin * 2;

  // Header Banner
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('UrbanSetu Property Comparison Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Generated ${new Date().toLocaleDateString('en-IN')} | Comparing ${properties.length} ${properties.length === 1 ? 'Property' : 'Properties'}`,
    margin,
    50
  );

  let y = 92;
  const labelColW = 120;
  const propColW = (usableWidth - labelColW) / properties.length;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 40) {
      doc.addPage();
      y = 40;
    }
  };

  const drawRow = (label, values, isHeader = false) => {
    ensureSpace(isHeader ? 34 : 24);
    if (isHeader) {
      doc.setFillColor(238, 242, 255);
      doc.rect(margin, y, usableWidth, 30, 'F');
    } else {
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 22, margin + usableWidth, y + 22);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(asciiSafe(label), margin + 6, y + 15);

    values.forEach((val, idx) => {
      const x = margin + labelColW + idx * propColW;
      doc.setFont('helvetica', isHeader ? 'bold' : 'normal');
      doc.setFontSize(isHeader ? 9 : 8.5);
      doc.setTextColor(isHeader ? 30 : 71, isHeader ? 41 : 85, isHeader ? 59 : 105);
      const clipped = doc.splitTextToSize(asciiSafe(val), propColW - 10);
      doc.text(clipped[0] || '-', x + 6, y + 15);
    });

    y += isHeader ? 32 : 24;
  };

  drawRow(
    'Property',
    properties.map((p) => p.name || 'Property'),
    true
  );

  drawRow(
    'Listing Type',
    properties.map((p) => (p.type === 'rent' ? 'For Rent' : 'For Sale'))
  );

  drawRow(
    'Effective Price',
    properties.map((p) => {
      const eff = getEffectivePrice(p);
      return `INR ${eff.toLocaleString('en-IN')}${p.type === 'rent' ? '/mo' : ''}`;
    })
  );

  drawRow(
    'Est. EMI (20y @8.5%)',
    properties.map((p) => {
      if (p.type === 'rent') return 'N/A (Rental)';
      const eff = getEffectivePrice(p);
      const emi = calculateMonthlyEMI(eff * 0.8, 8.5, 20);
      return `INR ${emi.toLocaleString('en-IN')}/mo`;
    })
  );

  drawRow(
    'Price / Sq.Ft.',
    properties.map((p) => {
      const ppsf = getPricePerSqFt(p);
      return ppsf ? `INR ${ppsf.toLocaleString('en-IN')}` : 'N/A';
    })
  );

  drawRow(
    'Config / Area',
    properties.map((p) => `${p.bedrooms || '-'} BHK | ${p.bathrooms || '-'} Bath${p.area ? ` | ${p.area} sq.ft` : ''}`)
  );

  drawRow(
    'Location',
    properties.map((p) => {
      const addrData = p.propertyNumber || p.city
        ? { propertyNumber: p.propertyNumber, landmark: p.landmark, city: p.city, district: p.district, state: p.state, pincode: p.pincode }
        : p.address;
      return maskAddress(addrData, isAuthenticated) || p.city || 'India';
    })
  );

  drawRow(
    'Verification & Rating',
    properties.map((p) => `${p.isVerified ? 'Verified' : 'Standard'} | ${(p.averageRating || 0).toFixed(1)}/5 (${p.reviewCount || 0})`)
  );

  drawRow(
    'Key Amenities',
    properties.map((p) => {
      const flags = [];
      if (p.furnished) flags.push('Furnished');
      if (p.parking) flags.push('Parking');
      if (p.lift) flags.push('Lift');
      if (p.powerBackup) flags.push('Power Backup');
      if (p.security) flags.push('Security');
      if (p.gym) flags.push('Gym');
      return flags.length ? flags.join(', ') : 'Basic';
    })
  );

  if (rentVsBuySummary) {
    y += 18;
    ensureSpace(105);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, usableWidth, 88, 6, 6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 138);
    doc.text(
      `Rent vs Buy Financial Analysis (${rentVsBuySummary.horizonYears}-Year Horizon): ${asciiSafe(rentVsBuySummary.verdict)}`,
      margin + 12,
      y + 22
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Target Price: INR ${rentVsBuySummary.propertyPrice.toLocaleString('en-IN')} | Down Payment: INR ${rentVsBuySummary.downPayment.toLocaleString('en-IN')} | Monthly EMI: INR ${rentVsBuySummary.monthlyEMI.toLocaleString('en-IN')} vs Est. Rent: INR ${rentVsBuySummary.estimatedMonthlyRent.toLocaleString('en-IN')}/mo`,
      margin + 12,
      y + 44
    );
    doc.text(
      `Net Cost of Buying: INR ${rentVsBuySummary.buyNetCost.toLocaleString('en-IN')} | Cumulative Rent Cost: INR ${rentVsBuySummary.rentNetCost.toLocaleString('en-IN')} | Break-Even: ${rentVsBuySummary.breakEvenYear ? `Year ${rentVsBuySummary.breakEvenYear}` : `> ${rentVsBuySummary.horizonYears} yrs`}`,
      margin + 12,
      y + 64
    );
  }

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Generated by UrbanSetu Smart Real Estate Ecosystem (urbansetu.vercel.app)', margin, pageHeight - 18);

  doc.save(`UrbanSetu-Property-Comparison-${new Date().toISOString().slice(0, 10)}.pdf`);
};
