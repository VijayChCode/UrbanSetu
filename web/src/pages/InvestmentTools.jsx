import React, { useState, useEffect } from 'react';
import {
  FaCalculator,
  FaChartLine,
  FaHome,
  FaDollarSign,
  FaChartBar,
  FaShieldAlt,
  FaPercent,
  FaCalendar,
  FaMoneyBillWave,
  FaPiggyBank,
  FaChartPie,
  FaExclamationTriangle,
  FaCheckCircle,
  FaInfoCircle,
  FaDownload,
  FaSave,
  FaHistory,
  FaTimes,
} from 'react-icons/fa';
import { usePageTitle } from '../hooks/usePageTitle';
import ContactSupportWrapper from '../components/ContactSupportWrapper';
import contactSupportWrapper from '../components/ContactSupportWrapper';
import investmentAnalysisService from '../services/investmentAnalysisService';
import SearchSuggestions from '../components/SearchSuggestions';
import ConfirmationModal from '../components/ConfirmationModal';

const InvestmentTools = () => {
  usePageTitle("Investment Tools - Real Estate Investment Calculator");

  const [activeTab, setActiveTab] = useState('roi');
  const [savedCalculations, setSavedCalculations] = useState([]);
  const [marketAnalysisData, setMarketAnalysisData] = useState(null);
  const [riskAssessmentData, setRiskAssessmentData] = useState(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showClearHistoryModal, setShowClearHistoryModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);

  // ROI Calculator State
  const [roiData, setRoiData] = useState({
    propertyValue: '',
    downPayment: '',
    monthlyRent: '',
    monthlyExpenses: '',
    loanAmount: '',
    interestRate: '',
    loanTerm: '',
    appreciationRate: ''
  });

  // Mortgage Calculator State
  const [mortgageData, setMortgageData] = useState({
    loanAmount: '',
    interestRate: '',
    loanTerm: '',
    downPayment: '',
    propertyTax: '',
    insurance: '',
    pmi: ''
  });

  // Portfolio State
  const [portfolio, setPortfolio] = useState(() => {
    try {
      const saved = localStorage.getItem('investmentPortfolio');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to load portfolio:", e);
      return [];
    }
  });

  // Save portfolio to localStorage
  useEffect(() => {
    localStorage.setItem('investmentPortfolio', JSON.stringify(portfolio));
  }, [portfolio]);
  const [newProperty, setNewProperty] = useState({
    name: '',
    value: '',
    monthlyRent: '',
    monthlyExpenses: '',
    purchaseDate: '',
    location: ''
  });

  // Market Analysis State
  const [marketData, setMarketData] = useState({
    location: '',
    propertyType: '',
    timeFrame: '12',
    analysisType: 'price_trend'
  });

  // Risk Assessment State
  const [riskData, setRiskData] = useState({
    propertyValue: '',
    location: '',
    propertyType: '',
    marketVolatility: 'medium',
    tenantStability: 'medium',
    maintenanceHistory: 'good',
    neighborhoodGrowth: 'stable'
  });

  const [results, setResults] = useState({});

  // Load saved calculations from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('investmentCalculations');
    if (saved) {
      setSavedCalculations(JSON.parse(saved));
    }
  }, []);

  // Fetch market analysis data
  const fetchMarketAnalysis = async () => {
    if (!marketData.location || !marketData.propertyType) {
      alert('Please enter location and select property type');
      return;
    }

    setLoadingAnalysis(true);
    try {
      const location = {
        city: marketData.location.split(',')[0]?.trim() || '',
        state: marketData.location.split(',')[1]?.trim() || '',
        district: marketData.location.split(',')[2]?.trim() || ''
      };

      const filters = {
        propertyType: marketData.propertyType,
        timeFrame: marketData.timeFrame,
        analysisType: marketData.analysisType
      };

      const data = await investmentAnalysisService.getMarketAnalysis(location, filters);
      setMarketAnalysisData(data);
      setResults(prev => ({ ...prev, market: data }));
      saveCalculation('Market Analysis', marketData, data);
    } catch (error) {
      console.error('Error fetching market analysis:', error);
      alert('Failed to fetch market analysis data');
    } finally {
      setLoadingAnalysis(false);
    }
  };

  // Fetch risk assessment data
  const fetchRiskAssessment = async () => {
    if (!riskData.propertyValue || !riskData.location) {
      alert('Please enter property value and location');
      return;
    }

    setLoadingAnalysis(true);
    try {
      const location = {
        city: riskData.location.split(',')[0]?.trim() || '',
        state: riskData.location.split(',')[1]?.trim() || '',
        district: riskData.location.split(',')[2]?.trim() || ''
      };

      const propertyData = {
        propertyValue: parseFloat(riskData.propertyValue),
        marketVolatility: riskData.marketVolatility,
        tenantStability: riskData.tenantStability,
        maintenanceHistory: riskData.maintenanceHistory,
        neighborhoodGrowth: riskData.neighborhoodGrowth
      };

      const data = await investmentAnalysisService.getRiskAssessment(propertyData, location);
      setRiskAssessmentData(data);
      setResults(prev => ({ ...prev, risk: data }));
      saveCalculation('Risk Assessment', riskData, data);
    } catch (error) {
      console.error('Error fetching risk assessment:', error);
      alert('Failed to fetch risk assessment data');
    } finally {
      setLoadingAnalysis(false);
    }
  };

  // Save calculations to localStorage
  const saveCalculation = async (type, data, result) => {
    const newCalculation = {
      id: Date.now(),
      type,
      data,
      result,
      timestamp: new Date().toISOString()
    };

    // Save to localStorage immediately
    const updated = [...savedCalculations, newCalculation];
    setSavedCalculations(updated);
    localStorage.setItem('investmentCalculations', JSON.stringify(updated));

    // Try to save to backend (map display labels to CalculationHistory schema enum values)
    try {
      const calculationTypeMap = {
        'ROI Calculator': 'ROI',
        'Mortgage Calculator': 'Mortgage',
        'Portfolio Property Added': 'Portfolio',
      };
      const calculationData = {
        calculationType: calculationTypeMap[type] || type,
        inputData: data,
        resultData: result,
        location: {
          city: data.location?.split(',')[0]?.trim() || '',
          state: data.location?.split(',')[1]?.trim() || '',
          district: data.location?.split(',')[2]?.trim() || ''
        }
      };

      await investmentAnalysisService.saveCalculation(calculationData);
    } catch (error) {
      console.error('Failed to save to backend:', error);
      // Continue with localStorage save even if backend fails
    }
  };

  // ROI Calculator Functions
  const calculateROI = () => {
    const {
      propertyValue,
      downPayment,
      monthlyRent,
      monthlyExpenses,
      loanAmount,
      interestRate,
      loanTerm,
      appreciationRate
    } = roiData;

    const pv = parseFloat(propertyValue) || 0;
    const dp = parseFloat(downPayment) || 0;
    const mr = parseFloat(monthlyRent) || 0;
    const me = parseFloat(monthlyExpenses) || 0;
    const la = parseFloat(loanAmount) || 0;
    const ir = parseFloat(interestRate) || 0;
    const lt = parseFloat(loanTerm) || 0;
    const ar = parseFloat(appreciationRate) || 0;

    // Monthly mortgage payment calculation
    const monthlyRate = ir / 100 / 12;
    const numPayments = lt * 12;
    const monthlyPayment = la * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
      (Math.pow(1 + monthlyRate, numPayments) - 1);

    // Annual calculations
    const annualRent = mr * 12;
    const annualOperatingExpenses = me * 12;
    const annualMortgage = monthlyPayment * 12;
    const annualExpenses = annualOperatingExpenses + annualMortgage;
    const netAnnualIncome = annualRent - annualExpenses; // Cash Flow
    const annualAppreciation = pv * (ar / 100);
    const totalAnnualReturn = netAnnualIncome + annualAppreciation;
    const noi = annualRent - annualOperatingExpenses; // Net Operating Income

    // ROI calculations
    const cashOnCashROI = dp > 0 ? (netAnnualIncome / dp) * 100 : 0;
    const totalROI = dp > 0 ? (totalAnnualReturn / dp) * 100 : 0;
    const capRate = pv > 0 ? (noi / pv) * 100 : 0;

    const result = {
      monthlyPayment: monthlyPayment.toFixed(2),
      annualRent: annualRent.toFixed(2),
      annualExpenses: annualExpenses.toFixed(2),
      netAnnualIncome: netAnnualIncome.toFixed(2),
      annualAppreciation: annualAppreciation.toFixed(2),
      totalAnnualReturn: totalAnnualReturn.toFixed(2),
      cashOnCashROI: cashOnCashROI.toFixed(2),
      totalROI: totalROI.toFixed(2),
      capRate: capRate.toFixed(2)
    };

    setResults({ ...results, roi: result });
    saveCalculation('ROI Calculator', roiData, result);
  };

  // Mortgage Calculator Functions
  const calculateMortgage = () => {
    const {
      loanAmount,
      interestRate,
      loanTerm,
      downPayment,
      propertyTax,
      insurance,
      pmi
    } = mortgageData;

    const la = parseFloat(loanAmount) || 0;
    const ir = parseFloat(interestRate) || 0;
    const lt = parseFloat(loanTerm) || 0;
    const dp = parseFloat(downPayment) || 0;
    const pt = parseFloat(propertyTax) || 0;
    const ins = parseFloat(insurance) || 0;
    const pmiAmount = parseFloat(pmi) || 0;

    // Monthly mortgage payment
    const monthlyRate = ir / 100 / 12;
    const numPayments = lt * 12;
    const monthlyPayment = la * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) /
      (Math.pow(1 + monthlyRate, numPayments) - 1);

    // Total monthly payment including taxes, insurance, PMI
    const totalMonthlyPayment = monthlyPayment + (pt / 12) + (ins / 12) + pmiAmount;

    // Total interest paid over loan term
    const totalInterest = (monthlyPayment * numPayments) - la;

    // Total cost of loan
    const totalCost = monthlyPayment * numPayments + (pt * lt) + (ins * lt) + (pmiAmount * 12 * lt);

    const result = {
      monthlyPayment: monthlyPayment.toFixed(2),
      totalMonthlyPayment: totalMonthlyPayment.toFixed(2),
      totalInterest: totalInterest.toFixed(2),
      totalCost: totalCost.toFixed(2),
      totalPrincipal: la.toFixed(2),
      downPayment: dp.toFixed(2),
      propertyValue: (la + dp).toFixed(2)
    };

    setResults({ ...results, mortgage: result });
    saveCalculation('Mortgage Calculator', mortgageData, result);
  };

  // Portfolio Management Functions
  const addToPortfolio = () => {
    if (newProperty.name && newProperty.value && newProperty.monthlyRent) {
      const property = {
        ...newProperty,
        id: Date.now(),
        roi: ((parseFloat(newProperty.monthlyRent) * 12) / parseFloat(newProperty.value) * 100).toFixed(2)
      };
      const updatedPortfolio = [...portfolio, property];
      setPortfolio(updatedPortfolio);

      // Save to calculation history as well
      saveCalculation('Portfolio Property Added', newProperty, {
        propertyName: property.name,
        propertyValue: property.value,
        monthlyRent: property.monthlyRent,
        estimatedROI: property.roi + '%',
        totalPortfolioValue: updatedPortfolio.reduce((sum, p) => sum + parseFloat(p.value), 0).toFixed(2)
      });
      setNewProperty({
        name: '',
        value: '',
        monthlyRent: '',
        monthlyExpenses: '',
        purchaseDate: '',
        location: ''
      });
    }
  };

  const removeFromPortfolio = (id) => {
    setPortfolio(portfolio.filter(prop => prop.id !== id));
  };

  // Market Analysis Functions
  const analyzeMarket = () => {
    // Simulated market analysis (in real app, this would call an API)
    const mockAnalysis = {
      priceTrend: '+8.5%',
      marketScore: '85/100',
      demandLevel: 'High',
      supplyLevel: 'Medium',
      averageDaysOnMarket: '45',
      pricePerSqFt: '$180',
      recommendation: 'Strong Buy',
      riskLevel: 'Medium'
    };

    setResults({ ...results, market: mockAnalysis });
    saveCalculation('Market Analysis', marketData, mockAnalysis);
  };

  // Risk Assessment Functions


  const exportResults = () => {
    // Helper function to escape CSV fields
    const escapeCsvField = (field) => {
      if (field === null || field === undefined) return '';
      const stringValue = String(field);
      // If the field contains special characters, wrap in quotes and escape internal quotes
      if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
        return `"${stringValue.replace(/"/g, '""')}"`;
      }
      return stringValue;
    };

    // Prepare CSV headers
    const headers = ['Date', 'Calculation Type', 'Input Details', 'Result Summary'];

    // Prepare CSV rows from saved calculations
    const rows = savedCalculations.map(calc => {
      const date = new Date(calc.timestamp).toLocaleString();

      // Format inputs as a readable string
      const inputs = Object.entries(calc.data)
        .map(([key, value]) => {
          // Format specific keys for better readability
          const formattedKey = key.replace(/([A-Z])/g, ' $1').trim().replace(/^\w/, c => c.toUpperCase());
          return `${formattedKey}: ${value}`;
        })
        .join('; ');

      // Format results as a readable string
      const results = Object.entries(calc.result)
        .map(([key, value]) => {
          const formattedKey = key.replace(/([A-Z])/g, ' $1').trim().replace(/^\w/, c => c.toUpperCase());
          return `${formattedKey}: ${value}`;
        })
        .join('; ');

      return [
        escapeCsvField(date),
        escapeCsvField(calc.type),
        escapeCsvField(inputs),
        escapeCsvField(results)
      ].join(',');
    });

    // Combine headers and rows
    const csvContent = [headers.join(','), ...rows].join('\n');

    // Create and trigger download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `investment_analysis_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSuggestionClick = (suggestion) => {
    // Construct full location string
    const locationParts = [suggestion.address, suggestion.city, suggestion.state].filter(Boolean);
    const fullLocation = locationParts.join(', ');

    // Determine price field based on property type
    const priceStr = suggestion.price ? String(suggestion.price) : '';
    const isRent = suggestion.type && suggestion.type.toLowerCase() === 'rent';

    setNewProperty(prev => ({
      ...prev,
      name: suggestion.name,
      location: fullLocation || prev.location,
      // If rent, price goes to monthlyRent. If sale, price goes to value.
      value: !isRent ? (priceStr || prev.value) : prev.value,
      monthlyRent: isRent ? (priceStr || prev.monthlyRent) : prev.monthlyRent
    }));
    setShowSuggestions(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/40 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 transition-colors overflow-x-clip">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5 sm:space-y-6">
        {/* Hero Header */}
        <header className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <FaCalculator className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
                  <span className="bg-gradient-to-r from-emerald-600 to-blue-600 dark:from-emerald-400 dark:to-blue-400 bg-clip-text text-transparent">
                    Investment Tools
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                  Real estate ROI, mortgage, portfolio tracking, market trends, and risk assessment calculators.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
              <button
                onClick={exportResults}
                disabled={savedCalculations.length === 0}
                className={`flex-1 lg:flex-initial px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 min-h-[42px] ${savedCalculations.length === 0
                  ? 'bg-gray-100 dark:bg-gray-700/60 text-gray-400 dark:text-gray-500 cursor-not-allowed border border-gray-200 dark:border-gray-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700 shadow-sm'
                  }`}
              >
                <FaDownload className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                onClick={() => setShowClearHistoryModal(true)}
                disabled={savedCalculations.length === 0}
                className={`flex-1 lg:flex-initial px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 min-h-[42px] ${savedCalculations.length === 0
                  ? 'bg-gray-100 dark:bg-gray-700/60 text-gray-400 dark:text-gray-500 cursor-not-allowed border border-gray-200 dark:border-gray-700'
                  : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
                  }`}
              >
                <FaHistory className="w-3.5 h-3.5" />
                Clear History
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Pill Tab Navigation (Mobile-Friendly) */}
        <nav aria-label="Investment tool tabs" className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl p-2 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'roi', label: 'ROI Calculator', icon: FaChartLine, activeCls: 'bg-emerald-600 text-white shadow-sm' },
              { id: 'mortgage', label: 'Mortgage', icon: FaHome, activeCls: 'bg-blue-600 text-white shadow-sm' },
              { id: 'portfolio', label: 'Portfolio', icon: FaChartPie, activeCls: 'bg-purple-600 text-white shadow-sm' },
              { id: 'market', label: 'Market Analysis', icon: FaChartBar, activeCls: 'bg-orange-600 text-white shadow-sm' },
              { id: 'risk', label: 'Risk Assessment', icon: FaShieldAlt, activeCls: 'bg-rose-600 text-white shadow-sm' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 sm:flex-initial px-3.5 sm:px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all min-h-[42px] ${activeTab === tab.id
                  ? tab.activeCls
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/60'
                  }`}
              >
                <tab.icon className="w-3.5 h-3.5 shrink-0" />
                {tab.label}
              </button>
            ))}
          </div>
        </nav>

        {/* ROI Calculator */}
        {activeTab === 'roi' && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6 transition-colors">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <FaChartLine className="w-4 h-4" />
              </span>
              ROI Calculator
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Property Value ($)</label>
                <input
                  type="number"
                  value={roiData.propertyValue}
                  onChange={(e) => setRoiData({ ...roiData, propertyValue: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="500000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Down Payment ($)</label>
                <input
                  type="number"
                  value={roiData.downPayment}
                  onChange={(e) => setRoiData({ ...roiData, downPayment: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="100000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Rent ($)</label>
                <input
                  type="number"
                  value={roiData.monthlyRent}
                  onChange={(e) => setRoiData({ ...roiData, monthlyRent: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="3000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Expenses ($)</label>
                <input
                  type="number"
                  value={roiData.monthlyExpenses}
                  onChange={(e) => setRoiData({ ...roiData, monthlyExpenses: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Loan Amount ($)</label>
                <input
                  type="number"
                  value={roiData.loanAmount}
                  onChange={(e) => setRoiData({ ...roiData, loanAmount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="400000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Interest Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={roiData.interestRate}
                  onChange={(e) => setRoiData({ ...roiData, interestRate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="4.5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Loan Term (Years)</label>
                <input
                  type="number"
                  value={roiData.loanTerm}
                  onChange={(e) => setRoiData({ ...roiData, loanTerm: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="30"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Appreciation Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={roiData.appreciationRate}
                  onChange={(e) => setRoiData({ ...roiData, appreciationRate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 dark:text-white"
                  placeholder="3.0"
                />
              </div>
            </div>
            <button
              onClick={calculateROI}
              className="w-full bg-green-600 text-white py-3 px-6 rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
            >
              <FaCalculator className="text-sm" />
              Calculate ROI
            </button>

            {/* ROI Results */}
            {results.roi && (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-green-800 dark:text-green-300 mb-2">Cash-on-Cash ROI</h3>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">{results.roi.cashOnCashROI}%</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Total ROI</h3>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{results.roi.totalROI}%</p>
                </div>
                <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-purple-800 dark:text-purple-300 mb-2">Cap Rate</h3>
                  <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{results.roi.capRate}%</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Monthly Payment</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">${results.roi.monthlyPayment}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Net Annual Income</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">${results.roi.netAnnualIncome}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Annual Appreciation</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">${results.roi.annualAppreciation}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Mortgage Calculator */}
        {activeTab === 'mortgage' && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaHome className="w-4 h-4" />
              </span>
              Mortgage Calculator
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Loan Amount ($)</label>
                <input
                  type="number"
                  value={mortgageData.loanAmount}
                  onChange={(e) => setMortgageData({ ...mortgageData, loanAmount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="400000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Interest Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={mortgageData.interestRate}
                  onChange={(e) => setMortgageData({ ...mortgageData, interestRate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="4.5"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Loan Term (Years)</label>
                <input
                  type="number"
                  value={mortgageData.loanTerm}
                  onChange={(e) => setMortgageData({ ...mortgageData, loanTerm: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="30"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Down Payment ($)</label>
                <input
                  type="number"
                  value={mortgageData.downPayment}
                  onChange={(e) => setMortgageData({ ...mortgageData, downPayment: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="100000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Property Tax (Annual $)</label>
                <input
                  type="number"
                  value={mortgageData.propertyTax}
                  onChange={(e) => setMortgageData({ ...mortgageData, propertyTax: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="6000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Insurance (Annual $)</label>
                <input
                  type="number"
                  value={mortgageData.insurance}
                  onChange={(e) => setMortgageData({ ...mortgageData, insurance: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="1200"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">PMI (Monthly $)</label>
                <input
                  type="number"
                  value={mortgageData.pmi}
                  onChange={(e) => setMortgageData({ ...mortgageData, pmi: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="200"
                />
              </div>
            </div>
            <button
              onClick={calculateMortgage}
              className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <FaCalculator className="text-sm" />
              Calculate Mortgage
            </button>

            {/* Mortgage Results */}
            {results.mortgage && (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Monthly Payment</h3>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">${results.mortgage.monthlyPayment}</p>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-green-800 dark:text-green-300 mb-2">Total Monthly Payment</h3>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">${results.mortgage.totalMonthlyPayment}</p>
                </div>
                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-red-800 dark:text-red-300 mb-2">Total Interest</h3>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">${results.mortgage.totalInterest}</p>
                </div>
                <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-purple-800 dark:text-purple-300 mb-2">Total Cost</h3>
                  <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">${results.mortgage.totalCost}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Property Value</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">${results.mortgage.propertyValue}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Down Payment</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">${results.mortgage.downPayment}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Portfolio Tracking */}
        {activeTab === 'portfolio' && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <FaChartPie className="w-4 h-4" />
              </span>
              Investment Portfolio
            </h2>

            {/* Add New Property */}
            <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg mb-6">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Add New Property</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Property Name"
                    value={newProperty.name}
                    onChange={(e) => {
                      setNewProperty({ ...newProperty, name: e.target.value });
                      if (e.target.value.length >= 2) setShowSuggestions(true);
                      else setShowSuggestions(false);
                    }}
                    onFocus={() => {
                      if (newProperty.name.length >= 2) setShowSuggestions(true);
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                  />
                  <SearchSuggestions
                    searchTerm={newProperty.name}
                    onSuggestionClick={handleSuggestionClick}
                    onClose={() => setShowSuggestions(false)}
                    isVisible={showSuggestions}
                    className="mt-1"
                  />
                </div>
                <input
                  type="number"
                  placeholder="Property Value ($)"
                  value={newProperty.value}
                  onChange={(e) => setNewProperty({ ...newProperty, value: e.target.value })}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                />
                <input
                  type="number"
                  placeholder="Monthly Rent ($)"
                  value={newProperty.monthlyRent}
                  onChange={(e) => setNewProperty({ ...newProperty, monthlyRent: e.target.value })}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                />
                <input
                  type="number"
                  placeholder="Monthly Expenses ($)"
                  value={newProperty.monthlyExpenses}
                  onChange={(e) => setNewProperty({ ...newProperty, monthlyExpenses: e.target.value })}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                />
                <input
                  type="date"
                  placeholder="Purchase Date"
                  value={newProperty.purchaseDate}
                  onChange={(e) => setNewProperty({ ...newProperty, purchaseDate: e.target.value })}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                />
                <input
                  type="text"
                  placeholder="Location"
                  value={newProperty.location}
                  onChange={(e) => setNewProperty({ ...newProperty, location: e.target.value })}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 dark:bg-gray-800 dark:text-white"
                />
              </div>
              <button
                onClick={addToPortfolio}
                className="mt-4 bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition-colors"
              >
                Add Property
              </button>
            </div>

            {/* Portfolio List */}
            <div className="space-y-4">
              {portfolio.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <FaChartPie className="text-4xl mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                  <p>No properties in your portfolio yet. Add your first property above!</p>
                </div>
              ) : (
                portfolio.map(property => (
                  <div key={property.id} className="bg-gray-50/80 dark:bg-gray-900/40 border border-gray-200/70 dark:border-gray-700/70 p-4 rounded-xl flex items-start sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 dark:text-white truncate">{property.name}</h4>
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 truncate">{property.location}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                        <span>Value: ${parseFloat(property.value).toLocaleString()}</span>
                        <span>Rent: ${property.monthlyRent}/mo</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">ROI: {property.roi}%</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setItemToDelete(property.id)}
                      className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 p-2 rounded-lg transition-colors shrink-0"
                      aria-label="Remove property"
                    >
                      <FaTimes className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Portfolio Summary */}
            {portfolio.length > 0 && (
              <div className="mt-6 bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                <h3 className="font-semibold text-purple-800 dark:text-purple-300 mb-2">Portfolio Summary</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-purple-600 dark:text-purple-400">Total Properties</p>
                    <p className="text-xl font-bold text-purple-800 dark:text-purple-300">{portfolio.length}</p>
                  </div>
                  <div>
                    <p className="text-sm text-purple-600 dark:text-purple-400">Total Value</p>
                    <p className="text-xl font-bold text-purple-800 dark:text-purple-300">
                      ${portfolio.reduce((sum, prop) => sum + parseFloat(prop.value), 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-purple-600 dark:text-purple-400">Average ROI</p>
                    <p className="text-xl font-bold text-purple-800 dark:text-purple-300">
                      {(portfolio.reduce((sum, prop) => sum + parseFloat(prop.roi), 0) / portfolio.length).toFixed(2)}%
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Market Analysis */}
        {activeTab === 'market' && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <FaChartBar className="w-4 h-4" />
              </span>
              Market Analysis
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location</label>
                <input
                  type="text"
                  value={marketData.location}
                  onChange={(e) => setMarketData({ ...marketData, location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="New York, NY"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Property Type</label>
                <select
                  value={marketData.propertyType}
                  onChange={(e) => setMarketData({ ...marketData, propertyType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="">Select Type</option>
                  <option value="single_family">Single Family</option>
                  <option value="condo">Condo</option>
                  <option value="townhouse">Townhouse</option>
                  <option value="multi_family">Multi-Family</option>
                  <option value="commercial">Commercial</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Time Frame (Months)</label>
                <select
                  value={marketData.timeFrame}
                  onChange={(e) => setMarketData({ ...marketData, timeFrame: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="6">6 Months</option>
                  <option value="12">12 Months</option>
                  <option value="24">24 Months</option>
                  <option value="36">36 Months</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Analysis Type</label>
                <select
                  value={marketData.analysisType}
                  onChange={(e) => setMarketData({ ...marketData, analysisType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="price_trend">Price Trend</option>
                  <option value="rental_yield">Rental Yield</option>
                  <option value="market_activity">Market Activity</option>
                  <option value="investment_potential">Investment Potential</option>
                </select>
              </div>
            </div>
            <button
              onClick={fetchMarketAnalysis}
              disabled={loadingAnalysis}
              className="w-full bg-orange-600 text-white py-3 px-6 rounded-lg hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FaChartBar className="text-sm" />
              {loadingAnalysis ? 'Analyzing...' : 'Analyze Market'}
            </button>

            {/* Market Analysis Results */}
            {results.market && (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-green-800 dark:text-green-300 mb-2">Price Trend</h3>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">{results.market.priceTrend}</p>
                </div>
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-blue-800 dark:text-blue-300 mb-2">Market Score</h3>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{results.market.marketScore}</p>
                </div>
                <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-purple-800 dark:text-purple-300 mb-2">Demand Level</h3>
                  <p className="text-xl font-bold text-purple-600 dark:text-purple-400">{results.market.demandLevel}</p>
                </div>
                <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                  <h3 className="font-semibold text-orange-800 dark:text-orange-300 mb-2">Recommendation</h3>
                  <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{results.market.recommendation}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Days on Market</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">{results.market.averageDaysOnMarket}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Price per Sq Ft</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">{results.market.pricePerSqFt}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Supply Level</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">{results.market.supplyLevel}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg">
                  <h3 className="font-semibold text-gray-800 dark:text-gray-300 mb-2">Risk Level</h3>
                  <p className="text-xl font-bold text-gray-600 dark:text-gray-200">{results.market.riskLevel}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Risk Assessment */}
        {activeTab === 'risk' && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <FaShieldAlt className="w-4 h-4" />
              </span>
              Risk Assessment
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Property Value ($)</label>
                <input
                  type="number"
                  value={riskData.propertyValue}
                  onChange={(e) => setRiskData({ ...riskData, propertyValue: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="500000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location</label>
                <input
                  type="text"
                  value={riskData.location}
                  onChange={(e) => setRiskData({ ...riskData, location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  placeholder="Downtown, City Center"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Property Type</label>
                <select
                  value={riskData.propertyType}
                  onChange={(e) => setRiskData({ ...riskData, propertyType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="">Select Type</option>
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="luxury">Luxury</option>
                  <option value="affordable">Affordable</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Market Volatility</label>
                <select
                  value={riskData.marketVolatility}
                  onChange={(e) => setRiskData({ ...riskData, marketVolatility: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tenant Stability</label>
                <select
                  value={riskData.tenantStability}
                  onChange={(e) => setRiskData({ ...riskData, tenantStability: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Maintenance History</label>
                <select
                  value={riskData.maintenanceHistory}
                  onChange={(e) => setRiskData({ ...riskData, maintenanceHistory: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="excellent">Excellent</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="poor">Poor</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Neighborhood Growth</label>
                <select
                  value={riskData.neighborhoodGrowth}
                  onChange={(e) => setRiskData({ ...riskData, neighborhoodGrowth: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                >
                  <option value="growing">Growing</option>
                  <option value="stable">Stable</option>
                  <option value="declining">Declining</option>
                </select>
              </div>
            </div>
            <button
              onClick={fetchRiskAssessment}
              disabled={loadingAnalysis}
              className="w-full bg-red-600 text-white py-3 px-6 rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FaShieldAlt className="text-sm" />
              {loadingAnalysis ? 'Assessing...' : 'Assess Risk'}
            </button>

            {/* Risk Assessment Results */}
            {results.risk && (
              <div className="mt-6">
                <div className="bg-gray-50 dark:bg-gray-700/50 p-6 rounded-lg mb-4">
                  <div className="text-center">
                    <h3 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">Risk Assessment Result</h3>
                    <p className={`text-3xl font-bold mb-2 ${results.risk.riskColor}`}>
                      {results.risk.riskLevel}
                    </p>
                    <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">{results.risk.recommendation}</p>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg">
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Risk Score: {results.risk.riskScore}/20</p>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${results.risk.riskScore <= 5 ? 'bg-green-500' :
                            results.risk.riskScore <= 10 ? 'bg-yellow-500' :
                              results.risk.riskScore <= 15 ? 'bg-orange-500' : 'bg-red-500'
                            }`}
                          style={{ width: `${(results.risk.riskScore / 20) * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white dark:bg-gray-800 p-4 rounded-lg">
                    <h4 className="font-semibold text-gray-800 dark:text-white mb-3">Risk Factors</h4>
                    <div className="space-y-2">
                      {results.risk.riskFactors.map((factor, index) => (
                        <div key={index} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <FaInfoCircle className="text-blue-500" />
                          {factor}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-gray-800 p-4 rounded-lg">
                    <h4 className="font-semibold text-gray-800 dark:text-white mb-3">Mitigation Strategies</h4>
                    <div className="space-y-2">
                      {results.risk.mitigationStrategies && results.risk.mitigationStrategies.map((strategy, index) => (
                        <div key={index} className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <FaShieldAlt className="text-green-500" />
                          {strategy}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg mt-4">
                  <h4 className="font-semibold text-yellow-800 dark:text-yellow-300 mb-2">Last Updated</h4>
                  <p className="text-sm text-yellow-700 dark:text-yellow-400">
                    {results.risk.lastUpdated ? new Date(results.risk.lastUpdated).toLocaleString() : new Date().toLocaleString()}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Saved Calculations History */}
        {savedCalculations.length > 0 && (
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 flex items-center justify-center shrink-0">
                <FaHistory className="w-4 h-4" />
              </span>
              Calculation History
            </h2>
            <div className="space-y-2.5">
              {savedCalculations.slice(-10).reverse().map(calc => (
                <div key={calc.id} className="bg-gray-50/80 dark:bg-gray-900/40 border border-gray-200/70 dark:border-gray-700/70 p-3.5 sm:p-4 rounded-xl flex justify-between items-center gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{calc.type}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(calc.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (calc.type === 'ROI Calculator') {
                        setRoiData(calc.data);
                        setActiveTab('roi');
                      } else if (calc.type === 'Mortgage Calculator') {
                        setMortgageData(calc.data);
                        setActiveTab('mortgage');
                      } else if (calc.type === 'Market Analysis') {
                        setMarketData(calc.data);
                        setActiveTab('market');
                      } else if (calc.type === 'Risk Assessment') {
                        setRiskData(calc.data);
                        setActiveTab('risk');
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-semibold transition-colors shrink-0"
                  >
                    Load
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmationModal
        isOpen={showClearHistoryModal}
        onClose={() => setShowClearHistoryModal(false)}
        onConfirm={() => {
          setSavedCalculations([]);
          setShowClearHistoryModal(false);
        }}
        title="Clear Calculation History"
        message="Are you sure you want to clear your entire calculation history? This action cannot be undone."
        confirmText="Clear History"
        isDestructive={true}
      />

      <ConfirmationModal
        isOpen={itemToDelete !== null}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete) {
            removeFromPortfolio(itemToDelete);
            setItemToDelete(null);
          }
        }}
        title="Remove Property"
        message="Are you sure you want to remove this property from your portfolio?"
        confirmText="Remove"
        isDestructive={true}
      />

      {/* Contact Support Wrapper */}
      <ContactSupportWrapper />
    </div>
  );
};

export default InvestmentTools;