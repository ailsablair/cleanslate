import React, { useMemo, useState } from 'react';
import {
  CheckIcon,
  ChevronRightIcon,
  ClipboardIcon,
  InfoCircleIcon,
  RefreshIcon,
  ShieldCheckeredIcon,
  SparklesIcon,
  TrophyIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { MonthlyReport, UserProfile } from '../types';
import { formatCurrency } from '../lib/formatters';

interface SurplusSimulatorViewProps {
  profile: UserProfile;
  activeReport?: MonthlyReport;
  onNavigateToReports: () => void;
  onNavigateToPathway: () => void;
}

const getHouseholdFreeLimit = (size: number): number => {
  switch (size) {
    case 1:
      return 2400;
    case 2:
      return 2980;
    case 3:
      return 3600;
    case 4:
      return 4200;
    case 5:
      return 4800;
    default:
      return 4800 + Math.max(0, size - 5) * 600;
  }
};

export const SurplusSimulatorView: React.FC<SurplusSimulatorViewProps> = ({
  profile,
  activeReport,
  onNavigateToReports,
  onNavigateToPathway,
}) => {
  // Derive baseline numbers from the user's active Monthly Report when available
  const baseline = useMemo(() => {
    const defaultSize = Math.min(6, Math.max(1, profile.householdSize || 2));
    if (!activeReport) {
      return {
        householdSize: defaultSize,
        income: 6680,
        receipts: 1200,
      };
    }

    const debtorIncome = Object.values(activeReport.income.debtor).reduce(
      (sum, val) => sum + Number(val || 0),
      0
    );
    const spouseIncome = Object.values(activeReport.income.spouse).reduce(
      (sum, val) => sum + Number(val || 0),
      0
    );
    const reportReceipts = Object.values(activeReport.nonDiscretionary)
      .filter((val) => typeof val === 'number')
      .reduce((sum, val) => sum + Number(val || 0), 0);

    return {
      householdSize: defaultSize,
      income: Math.round(debtorIncome + spouseIncome),
      receipts: Math.round(reportReceipts),
    };
  }, [activeReport, profile.householdSize]);

  const [householdSize, setHouseholdSize] = useState<number>(baseline.householdSize);
  const [monthlyIncome, setMonthlyIncome] = useState<number>(baseline.income);
  const [deductibleReceipts, setDeductibleReceipts] = useState<number>(baseline.receipts);
  const [activePresetId, setActivePresetId] = useState<string>('baseline');

  // Baseline calculation for clear side-by-side comparison
  const baselineFreeLimit = getHouseholdFreeLimit(baseline.householdSize);
  const baselineAfterReceipts = Math.max(0, baseline.income - baseline.receipts);
  const baselinePayment = Math.max(0, (baselineAfterReceipts - baselineFreeLimit) * 0.5);

  // Live predicted calculation
  const freeLimit = getHouseholdFreeLimit(householdSize);
  const afterReceipts = Math.max(0, monthlyIncome - deductibleReceipts);
  const extraOverLimit = Math.max(0, afterReceipts - freeLimit);
  const predictedPayment = extraOverLimit * 0.5;
  const totalYouKeep = Math.max(0, monthlyIncome - predictedPayment);

  const paymentDiff = predictedPayment - baselinePayment;
  const incomeDiff = monthlyIncome - baseline.income;
  const receiptsDiff = deductibleReceipts - baseline.receipts;

  const isUnder200Track = predictedPayment < 200;
  const amountAbove200Trigger = Math.max(0, predictedPayment - 199.99);

  // Dollar bar visual percentages (always relative to monthlyIncome, safe against 0)
  const barSegments = useMemo(() => {
    if (monthlyIncome <= 0) {
      return { protectedPct: 100, yourExtraPct: 0, paymentPct: 0 };
    }
    const protectedDollars = Math.min(monthlyIncome, deductibleReceipts + freeLimit);
    const yourHalfExtraDollars = Math.max(0, totalYouKeep - protectedDollars);
    const paymentDollars = predictedPayment;

    const total = Math.max(1, protectedDollars + yourHalfExtraDollars + paymentDollars);
    return {
      protectedDollars,
      yourHalfExtraDollars,
      protectedPct: (protectedDollars / total) * 100,
      yourExtraPct: (yourHalfExtraDollars / total) * 100,
      paymentPct: (paymentDollars / total) * 100,
    };
  }, [monthlyIncome, deductibleReceipts, freeLimit, totalYouKeep, predictedPayment]);

  const scenarios = [
    {
      id: 'baseline',
      label: 'Current Month',
      hint: 'Your baseline',
      income: baseline.income,
      receipts: baseline.receipts,
    },
    {
      id: 'overtime',
      label: '+$400 Overtime',
      hint: 'Extra shift pay',
      income: Math.min(12000, baseline.income + 400),
      receipts: baseline.receipts,
    },
    {
      id: 'fewer-hours',
      label: '-$500 Fewer Hours',
      hint: 'Slower pay month',
      income: Math.max(0, baseline.income - 500),
      receipts: baseline.receipts,
    },
    {
      id: 'medical',
      label: '+$250 Medical / Rx',
      hint: 'Added receipt deduction',
      income: baseline.income,
      receipts: Math.min(5000, baseline.receipts + 250),
    },
    {
      id: 'bonus',
      label: '+$1,000 Bonus',
      hint: 'See what you still keep',
      income: Math.min(12000, baseline.income + 1000),
      receipts: baseline.receipts,
    },
  ];

  const handleApplyScenario = (scenario: (typeof scenarios)[number]) => {
    setActivePresetId(scenario.id);
    setHouseholdSize(baseline.householdSize);
    setMonthlyIncome(scenario.income);
    setDeductibleReceipts(scenario.receipts);
  };

  const handleReset = () => {
    setActivePresetId('baseline');
    setHouseholdSize(baseline.householdSize);
    setMonthlyIncome(baseline.income);
    setDeductibleReceipts(baseline.receipts);
  };

  const clampIncome = (val: number) => Math.min(12000, Math.max(0, Math.round(val)));
  const clampReceipts = (val: number) => Math.min(5000, Math.max(0, Math.round(val)));

  return (
    <div className="px-4 sm:px-8 py-4 space-y-6 max-w-[1440px] mx-auto animate-in fade-in duration-200">
      {/* Top Scenario Bar */}
      <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 sm:p-7 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#8c93fc]/25">
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold text-[#101010] tracking-tight">
              Monthly Payment Predictor
            </h2>
            <p className="text-xs sm:text-sm text-[#4b4856] max-w-2xl leading-relaxed">
              Move the sliders or tap a real-life scenario to see your estimated monthly payment and exactly how much money stays in your pocket.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <CleanSlateButton
              variant="white"
              size="md"
              leftIcon={RefreshIcon}
              onClick={handleReset}
            >
              Reset to Current
            </CleanSlateButton>
          </div>
        </div>

        {/* One-Tap What-If Scenarios */}
        <div className="space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6e6b7b]">
            Try a Real-Life &ldquo;What If?&rdquo;
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {scenarios.map((sc) => {
              const isSelected = activePresetId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleApplyScenario(sc)}
                  className={`text-left px-3.5 py-3 rounded-2xl border-[1.5px] transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#F9F45D] text-[#101010] border-[#101010] shadow-[2px_3px_0px_#000000]'
                      : 'bg-white text-[#101010] border-[#d8d9f8] hover:border-[#101010]'
                  }`}
                >
                  <div className="text-xs font-extrabold leading-tight">{sc.label}</div>
                  <div className="text-[11px] text-[#4b4856] mt-0.5 truncate">{sc.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Split: 3 Simple Controls (Left) + Visual Prediction & Money Split (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: 3 Easy Interactive Controls */}
        <div className="lg:col-span-6 space-y-5">
          {/* Card 1: Household Size */}
          <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6e6b7b]">
                  Step 1 of 3
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#101010] mt-0.5">
                  How many people live in your home?
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#46e3a5] text-[#102a1f] text-xs font-extrabold tabular-nums shrink-0">
                {formatCurrency(freeLimit)} free
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((count) => {
                const active = householdSize === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      setActivePresetId('custom');
                      setHouseholdSize(count);
                    }}
                    className={`min-h-[46px] rounded-2xl border-[1.5px] font-extrabold text-sm transition cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#1d1a27] text-[#F9F45D] border-[#101010] shadow-[2px_3px_0px_#000000]'
                        : 'bg-white text-[#101010] border-[#d8d9f8] hover:border-[#101010]'
                    }`}
                    aria-pressed={active}
                  >
                    {count === 6 ? '6+' : count}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#4b4856] bg-white rounded-2xl px-3.5 py-2.5 border border-[#d8d9f8]">
              A home of <strong className="text-[#101010]">{householdSize}{householdSize === 6 ? '+' : ''}</strong> keeps{' '}
              <strong className="text-[#101010] tabular-nums">{formatCurrency(freeLimit)}/month</strong> completely payment-free for everyday living.
            </p>
          </div>

          {/* Card 2: Money Coming In */}
          <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6e6b7b]">
                  Step 2 of 3
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#101010] mt-0.5">
                  Money coming in this month (after tax)
                </h3>
                <p className="text-xs text-[#4b4856] mt-0.5">
                  Include paycheques, overtime, tips, or spouse&rsquo;s take-home pay.
                </p>
              </div>
              {incomeDiff !== 0 && (
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${
                    incomeDiff > 0
                      ? 'bg-[#AEBBFD]/40 text-[#101010]'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {incomeDiff > 0 ? '+' : ''}
                  {formatCurrency(incomeDiff)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-2xl p-3.5 border border-[#d8d9f8]">
              <button
                type="button"
                onClick={() => {
                  setActivePresetId('custom');
                  setMonthlyIncome((v) => clampIncome(v - 100));
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#fbf9f5] hover:bg-[#F9F45D] text-[#101010] border border-[#101010]/25 text-xs font-extrabold transition cursor-pointer tabular-nums shrink-0"
              >
                -$100
              </button>

              <div className="flex items-baseline justify-center gap-1 min-w-0">
                <span className="text-lg font-extrabold text-[#6e6b7b]">$</span>
                <input
                  type="number"
                  min={0}
                  max={12000}
                  step={50}
                  aria-label="Money coming in this month"
                  value={monthlyIncome}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setMonthlyIncome(clampIncome(Number(e.target.value) || 0));
                  }}
                  className="w-28 sm:w-32 text-center text-2xl sm:text-3xl font-extrabold text-[#101010] bg-transparent focus:outline-none tabular-nums"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setActivePresetId('custom');
                  setMonthlyIncome((v) => clampIncome(v + 100));
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#fbf9f5] hover:bg-[#46e3a5] text-[#101010] border border-[#101010]/25 text-xs font-extrabold transition cursor-pointer tabular-nums shrink-0"
              >
                +$100
              </button>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={12000}
                step={50}
                aria-label="Adjust monthly income"
                value={monthlyIncome}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setMonthlyIncome(Number(e.target.value));
                }}
                className="w-full h-3 rounded-full accent-[#1d1a27] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-semibold text-[#6e6b7b] tabular-nums">
                <span>$0</span>
                <span>$3,000</span>
                <span>$6,000</span>
                <span>$9,000</span>
                <span>$12,000</span>
              </div>
            </div>
          </div>

          {/* Card 3: Approved Receipts That Lower Your Payment */}
          <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6e6b7b]">
                  Step 3 of 3
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#101010] mt-0.5">
                  Approved receipts subtracted first
                </h3>
                <p className="text-xs text-[#4b4856] mt-0.5">
                  Prescriptions, child care, court support, or required work tools/travel.
                </p>
              </div>
              {receiptsDiff !== 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#46e3a5]/45 text-[#102a1f] text-[11px] font-bold tabular-nums shrink-0">
                  {receiptsDiff > 0 ? '+' : ''}
                  {formatCurrency(receiptsDiff)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-2xl p-3.5 border border-[#d8d9f8]">
              <button
                type="button"
                onClick={() => {
                  setActivePresetId('custom');
                  setDeductibleReceipts((v) => clampReceipts(v - 50));
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#fbf9f5] hover:bg-[#F9F45D] text-[#101010] border border-[#101010]/25 text-xs font-extrabold transition cursor-pointer tabular-nums shrink-0"
              >
                -$50
              </button>

              <div className="flex items-baseline justify-center gap-1 min-w-0">
                <span className="text-lg font-extrabold text-[#6e6b7b]">$</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={25}
                  aria-label="Approved receipts amount"
                  value={deductibleReceipts}
                  onChange={(e) => {
                    setActivePresetId('custom');
                    setDeductibleReceipts(clampReceipts(Number(e.target.value) || 0));
                  }}
                  className="w-28 sm:w-32 text-center text-2xl sm:text-3xl font-extrabold text-[#101010] bg-transparent focus:outline-none tabular-nums"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setActivePresetId('custom');
                  setDeductibleReceipts((v) => clampReceipts(v + 50));
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#fbf9f5] hover:bg-[#46e3a5] text-[#101010] border border-[#101010]/25 text-xs font-extrabold transition cursor-pointer tabular-nums shrink-0"
              >
                +$50
              </button>
            </div>

            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={5000}
                step={25}
                aria-label="Adjust approved receipts"
                value={deductibleReceipts}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setDeductibleReceipts(Number(e.target.value));
                }}
                className="w-full h-3 rounded-full accent-[#1d1a27] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-semibold text-[#6e6b7b] tabular-nums">
                <span>$0</span>
                <span>$1,250</span>
                <span>$2,500</span>
                <span>$3,750</span>
                <span>$5,000</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#102a1f] bg-[#46e3a5]/25 rounded-2xl px-3.5 py-2.5 font-medium">
              <InfoCircleIcon className="w-4 h-4 shrink-0 text-[#102a1f]" />
              <span>Every $100 in approved receipts lowers your payment by $50.</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Instant Visual Result & Plain-English Breakdown */}
        <div className="lg:col-span-6 space-y-5">
          {/* Hero Payment Prediction Card */}
          <div className="bg-[#1d1a27] text-white rounded-3xl p-6 sm:p-8 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-6">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#b6b3ff]">
                  Your Predicted Monthly Payment
                </div>
                <div className="flex items-baseline gap-2 mt-1.5">
                  <span className="text-4xl sm:text-5xl font-extrabold text-[#F9F45D] tracking-tight tabular-nums">
                    {formatCurrency(predictedPayment)}
                  </span>
                  <span className="text-sm font-bold text-slate-300">/ month</span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                  isUnder200Track
                    ? 'bg-[#46e3a5] text-[#102a1f]'
                    : 'bg-[#F9F45D] text-[#101010]'
                }`}
              >
                {isUnder200Track ? (
                  <>
                    <CheckIcon className="w-3.5 h-3.5" />
                    <span>9-Month Track (Under $200)</span>
                  </>
                ) : (
                  <>
                    <TrophyIcon className="w-3.5 h-3.5" />
                    <span>21-Month Track ($200+)</span>
                  </>
                )}
              </span>
            </div>

            {/* Difference vs Baseline */}
            <div className="rounded-2xl bg-white/8 border border-white/15 px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3 flex-wrap">
              <span className="text-slate-200">
                Compared to your current month ({formatCurrency(baselinePayment)}):
              </span>
              <span
                className={`font-extrabold tabular-nums ${
                  Math.abs(paymentDiff) < 0.01
                    ? 'text-slate-200'
                    : paymentDiff < 0
                    ? 'text-[#46e3a5]'
                    : 'text-[#F9F45D]'
                }`}
              >
                {Math.abs(paymentDiff) < 0.01
                  ? 'Same payment'
                  : `${paymentDiff > 0 ? '+' : ''}${formatCurrency(paymentDiff)} / mo`}
              </span>
            </div>

            {/* Visual Stacked Money Meter */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">Where every dollar goes this month</span>
                <span className="text-slate-300 tabular-nums font-semibold">
                  Total: {formatCurrency(monthlyIncome)}
                </span>
              </div>

              {/* 100% Proportional Bar */}
              <div
                className="w-full h-11 rounded-2xl overflow-hidden flex border-[1.5px] border-white/25 bg-[#2a2538]"
                role="img"
                aria-label={`Out of ${formatCurrency(monthlyIncome)}, you keep ${formatCurrency(totalYouKeep)} and pay ${formatCurrency(predictedPayment)}.`}
              >
                {barSegments.protectedPct > 0 && (
                  <div
                    style={{ width: `${barSegments.protectedPct}%` }}
                    className="bg-[#46e3a5] text-[#102a1f] flex items-center justify-center text-[11px] font-extrabold transition-all duration-300 overflow-hidden px-1"
                    title={`Protected Free Limit & Receipts: ${formatCurrency(barSegments.protectedDollars || 0)}`}
                  >
                    {barSegments.protectedPct >= 18 && 'Protected'}
                  </div>
                )}
                {barSegments.yourExtraPct > 0 && (
                  <div
                    style={{ width: `${barSegments.yourExtraPct}%` }}
                    className="bg-[#AEBBFD] text-[#101010] flex items-center justify-center text-[11px] font-extrabold transition-all duration-300 overflow-hidden px-1 border-l border-[#101010]/30"
                    title={`Your 50% Extra Share: ${formatCurrency(barSegments.yourHalfExtraDollars || 0)}`}
                  >
                    {barSegments.yourExtraPct >= 15 && 'Your 50%'}
                  </div>
                )}
                {barSegments.paymentPct > 0 && (
                  <div
                    style={{ width: `${barSegments.paymentPct}%` }}
                    className="bg-[#F9F45D] text-[#101010] flex items-center justify-center text-[11px] font-extrabold transition-all duration-300 overflow-hidden px-1 border-l border-[#101010]/30"
                    title={`Estimated Monthly Payment: ${formatCurrency(predictedPayment)}`}
                  >
                    {barSegments.paymentPct >= 14 && 'Payment'}
                  </div>
                )}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#46e3a5] inline-block" />
                  <span>Protected (100% yours)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#AEBBFD] inline-block" />
                  <span>Extra half you keep (50%)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F9F45D] inline-block" />
                  <span>Estimated payment (50% of extra)</span>
                </span>
              </div>
            </div>

            {/* Side-by-Side Clear Takeaway Tiles */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#46e3a5] text-[#102a1f] p-4 border border-[#101010]">
                <div className="text-[11px] font-extrabold uppercase tracking-wider">
                  You Keep For Your Home
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold mt-1 tabular-nums">
                  {formatCurrency(totalYouKeep)}
                </div>
                <div className="text-[11px] font-bold mt-1 tabular-nums">
                  {monthlyIncome > 0
                    ? `${Math.round((totalYouKeep / monthlyIncome) * 100)}% of your income`
                    : '100% protected'}
                </div>
              </div>

              <div className="rounded-2xl bg-[#F9F45D] text-[#101010] p-4 border border-[#101010]">
                <div className="text-[11px] font-extrabold uppercase tracking-wider">
                  Monthly Payment
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold mt-1 tabular-nums">
                  {formatCurrency(predictedPayment)}
                </div>
                <div className="text-[11px] font-bold mt-1 tabular-nums">
                  {monthlyIncome > 0
                    ? `${Math.round((predictedPayment / monthlyIncome) * 100)}% of your income`
                    : '$0 owed'}
                </div>
              </div>
            </div>

            {!isUnder200Track && amountAbove200Trigger <= 300 && (
              <div className="rounded-2xl bg-[#AEBBFD]/20 border border-[#AEBBFD]/40 px-4 py-3 text-xs text-slate-100 flex items-start gap-2.5">
                <SparklesIcon className="w-4 h-4 text-[#F9F45D] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-white">Good to know:</strong> You&rsquo;re only{' '}
                  <strong className="text-[#F9F45D] tabular-nums">
                    {formatCurrency(amountAbove200Trigger)}
                  </strong>{' '}
                  over the $200/month mark. Adding{' '}
                  <strong className="text-white tabular-nums">
                    {formatCurrency(amountAbove200Trigger * 2)}
                  </strong>{' '}
                  in qualifying receipts would move you back to the shorter 9-month track.
                </span>
              </div>
            )}
          </div>

          {/* Simple 4-Step Math Receipt Card */}
          <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#8c93fc]/25">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#101010]">
                How This Number Was Calculated
              </h3>
              <span className="text-[11px] font-bold text-[#6e6b7b]">Plain Math</span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-1">
                <span className="text-[#4b4856]">1. Money coming in this month</span>
                <span className="font-bold text-[#101010] tabular-nums">
                  {formatCurrency(monthlyIncome)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-[#4b4856]">2. Minus approved receipts</span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  - {formatCurrency(deductibleReceipts)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-[#4b4856]">
                  3. Minus free limit ({householdSize} {householdSize === 1 ? 'person' : 'people'})
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  - {formatCurrency(freeLimit)}
                </span>
              </div>

              <div className="border-t border-[#d8d9f8] pt-2.5 flex items-center justify-between">
                <span className="font-semibold text-[#101010]">
                  Amount above your free limit
                </span>
                <span className="font-extrabold text-[#101010] tabular-nums">
                  {formatCurrency(extraOverLimit)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 border border-[#d8d9f8]">
                <span className="font-bold text-[#101010]">
                  4. Split in half (you keep 50%, you pay 50%)
                </span>
                <span className="font-extrabold text-base text-[#101010] tabular-nums">
                  {formatCurrency(predictedPayment)}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <CleanSlateButton
                variant="yellow"
                size="md"
                leftIcon={ClipboardIcon}
                rightIcon={ChevronRightIcon}
                onClick={onNavigateToReports}
                className="flex-1"
              >
                Open Monthly Report
              </CleanSlateButton>
              <CleanSlateButton
                variant="dark"
                size="md"
                leftIcon={ShieldCheckeredIcon}
                onClick={onNavigateToPathway}
                className="flex-1"
              >
                View Discharge Timeline
              </CleanSlateButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
