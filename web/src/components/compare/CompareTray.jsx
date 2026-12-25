import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaBalanceScale, FaChevronDown, FaChevronUp, FaFilePdf, FaTimes, FaTrash, FaArrowRight } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { clearCompare, removeFromCompare, setCompareTrayOpen } from '../../redux/compare/compareSlice';
import { exportComparisonToPdf, formatINRCompact, getEffectivePrice } from '../../utils/compareFinance';
import AdvancedImage from '../AdvancedImage';

const HIDDEN_PATH_PREFIXES = [
  '/listing/',
  '/user/listing/',
  '/admin/',
  '/compare',
  '/user/compare',
  '/route-planner',
  '/user/route-planner',
  '/call/',
  '/sign-in',
  '/sign-up',
  '/forgot-password',
];

export default function CompareTray() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { items = [], trayOpen = true } = useSelector((state) => state.compare || {});
  const { currentUser } = useSelector((state) => state.user || {});

  const shouldHide =
    !currentUser ||
    items.length === 0 ||
    HIDDEN_PATH_PREFIXES.some((prefix) => location.pathname.startsWith(prefix));

  if (shouldHide) return null;

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';
  const targetPath = isAdmin ? '/admin/compare' : '/user/compare';

  const handleExportPdf = () => {
    try {
      exportComparisonToPdf({ properties: items, isAuthenticated: Boolean(currentUser) });
      toast.success('Comparison PDF downloaded!');
    } catch (err) {
      toast.error(err?.message || 'Could not generate comparison PDF.');
    }
  };

  return (
    <div
      className={`fixed bottom-4 left-4 z-40 w-[calc(100%-2rem)] sm:w-80 transition-all duration-300 ${
        trayOpen ? 'translate-y-0' : 'translate-y-[calc(100%-3.25rem)]'
      }`}
    >
      <div className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border border-indigo-200/80 dark:border-gray-700 shadow-2xl rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => dispatch(setCompareTrayOpen(!trayOpen))}
          className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-3 flex items-center justify-between text-white text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-white/20">
              <FaBalanceScale className="text-sm" />
            </div>
            <div>
              <p className="font-bold text-sm leading-tight">Compare Tray</p>
              <p className="text-[11px] text-indigo-100">{items.length} of 4 properties saved</p>
            </div>
          </div>
          {trayOpen ? <FaChevronDown className="text-xs" /> : <FaChevronUp className="text-xs" />}
        </button>

        {trayOpen && (
          <div className="p-3 space-y-2.5 bg-gradient-to-b from-white to-slate-50 dark:from-gray-800 dark:to-gray-900">
            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {items.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between gap-2 bg-white dark:bg-gray-700/80 p-2 rounded-xl border border-gray-100 dark:border-gray-600 shadow-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-gray-100 dark:bg-gray-800">
                      <AdvancedImage
                        src={item.imageUrls?.[0]}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-gray-800 dark:text-white truncate">{item.name}</p>
                      <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        {formatINRCompact(getEffectivePrice(item))}
                        {item.type === 'rent' ? '/mo' : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch(removeFromCompare(item._id))}
                    className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-full transition-colors"
                    title="Remove from compare"
                    aria-label={`Remove ${item.name} from compare`}
                  >
                    <FaTimes size={11} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => dispatch(clearCompare())}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors inline-flex items-center gap-1"
                title="Clear compare tray"
              >
                <FaTrash size={10} /> Clear
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 transition-colors inline-flex items-center gap-1"
                title="Export PDF report"
              >
                <FaFilePdf size={11} /> PDF
              </button>
              <button
                type="button"
                onClick={() => navigate(targetPath)}
                className="flex-1 px-3 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-md transition-all inline-flex items-center justify-center gap-1.5"
              >
                <span>Compare</span>
                <FaArrowRight size={10} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
