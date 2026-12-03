import React from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { BarChartBoxIcon, ChevronRightIcon } from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { MonthlyReport, UserProfile } from '../types';
import { formatCurrency } from '../lib/formatters';

interface BudgetSummaryProps {
  currentReport?: MonthlyReport;
  profile: UserProfile;
  onNavigateToReports: () => void;
}

const SLICE_COLORS = ['#8c93fc', '#46e3a5', '#F9F45D', '#f59e0b', '#fb7185', '#38bdf8', '#a78bfa'];

export const BudgetSummary: React.FC<BudgetSummaryProps> = ({
  currentReport,
  profile,
  onNavigateToReports,
}) => {
  const sumValues = (obj?: Record<string, any>) =>
    Object.values(obj || {}).reduce((acc: number, v) => acc + Number(v || 0), 0);

  const housing = currentReport ? sumValues(currentReport.discretionary.housing) : 1920;
  const foodAndLiving = currentReport ? sumValues(currentReport.discretionary.dayToDay) : 810;
  const transport = currentReport ? sumValues(currentReport.discretionary.transportation) : 340;
  const insurance = currentReport ? sumValues(currentReport.discretionary.insurance) : 250;
  const personalAndMedical = currentReport
    ? sumValues(currentReport.discretionary.personal) + sumValues(currentReport.discretionary.medical)
    : 215;
  const nonDisc = currentReport
    ? Object.values(currentReport.nonDiscretionary)
        .filter((v) => typeof v === 'number')
        .reduce((acc, v) => acc + Number(v || 0), 0)
    : 225;

  const totalGrossIncome = currentReport
    ? sumValues(currentReport.income.debtor) + sumValues(currentReport.income.spouse)
    : 3523;

  const householdSize = profile.householdSize || 2;
  const osbThreshold =
    householdSize === 1
      ? 2400
      : householdSize === 2
      ? 2980
      : householdSize === 3
      ? 3600
      : householdSize === 4
      ? 4200
      : 4800;

  const netIncome = Math.max(0, totalGrossIncome - nonDisc);
  const surplusPayment = Math.round(Math.max(0, (netIncome - osbThreshold) * 0.5));

  const chartData = [
    { name: 'Housing & Utilities', value: Math.round(housing) },
    { name: 'Food & Living', value: Math.round(foodAndLiving) },
    { name: 'Transportation', value: Math.round(transport) },
    { name: 'Non-Discretionary', value: Math.round(nonDisc) },
    { name: 'Insurance', value: Math.round(insurance) },
    { name: 'Personal & Medical', value: Math.round(personalAndMedical) },
  ].filter((d) => d.value > 0);

  const totalOutgoings = chartData.reduce((acc, d) => acc + d.value, 0);

  return (
    <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 sm:p-7 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#8c93fc]/25">
        <div className="flex items-center gap-2.5">
          <BarChartBoxIcon className="w-5 h-5 text-[#8c93fc] shrink-0" />
          <div>
            <h3 className="text-sm sm:text-base font-extrabold tracking-wide uppercase text-[#101010]">
              MONTHLY BUDGET &amp; FORM 65 SUMMARY
            </h3>
            <p className="text-xs text-[#6e6b7b]">
              {currentReport ? `${currentReport.month} ${currentReport.year}` : 'Current Reporting Period'} · Household of {householdSize}
            </p>
          </div>
        </div>

        <CleanSlateButton
          variant="white"
          size="xs"
          rightIcon={ChevronRightIcon}
          onClick={onNavigateToReports}
          className="self-start sm:self-center"
        >
          Open Form 65
        </CleanSlateButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Doughnut Chart */}
        <div className="md:col-span-5 h-52 w-full relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={78}
                paddingAngle={2.5}
                stroke="#101010"
                strokeWidth={1}
              >
                {chartData.map((entry, idx) => (
                  <Cell key={entry.name} fill={SLICE_COLORS[idx % SLICE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: any) => formatCurrency(Number(value || 0))}
                contentStyle={{
                  backgroundColor: '#1d1a27',
                  borderColor: '#34314C',
                  borderRadius: '12px',
                  color: '#ffffff',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6e6b7b]">
              Outgoings
            </span>
            <span className="text-sm font-extrabold text-[#101010] tabular-nums">
              {formatCurrency(totalOutgoings)}
            </span>
          </div>
        </div>

        {/* Breakdown & Statutory Threshold */}
        <div className="md:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {chartData.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#101010]/40"
                    style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                  />
                  <span className="truncate font-semibold text-[#4b4856]">{item.name}</span>
                </span>
                <span className="font-extrabold text-[#101010] tabular-nums shrink-0">
                  {formatCurrency(item.value)}
                </span>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#2d2a37] shadow-[3px_4px_0px_#a5a7fb] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#6e6b7b]">
                OSB Directive 11R2 Allowance
              </div>
              <div className="font-extrabold text-[#101010] tabular-nums">
                {formatCurrency(osbThreshold)} / mo
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#6e6b7b]">
                Net Family Income
              </div>
              <div className="font-extrabold text-[#101010] tabular-nums">
                {formatCurrency(netIncome)} / mo
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5b56d6]">
                Est. 50% Surplus
              </div>
              <div className="font-extrabold text-[#101010] tabular-nums">
                {formatCurrency(surplusPayment)} / mo
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
