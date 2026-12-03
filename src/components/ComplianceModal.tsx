import React, { useState } from 'react';
import {
  CheckIcon,
  CloseIcon,
  DownloadIcon,
  LockIcon,
  ShieldCheckeredIcon,
  TrashIcon,
  WarningTriangleIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import {
  BankAccount,
  MonthlyReport,
  Receipt,
  Transaction,
  UserProfile,
} from '../types';

interface ComplianceModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  reports: MonthlyReport[];
  bankAccounts: BankAccount[];
  transactions: Transaction[];
  receipts: Receipt[];
  onPurgeData: () => void;
}

export const ComplianceModal: React.FC<ComplianceModalProps> = ({
  isOpen,
  onClose,
  profile,
  reports,
  bankAccounts,
  transactions,
  receipts,
  onPurgeData,
}) => {
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      standard: 'Canadian PIPEDA / BIA Form 65 Estate Backup',
      profile,
      reports,
      bankAccounts,
      transactions,
      receipts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CleanSlate_Estate_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage('Encrypted-ready JSON estate archive downloaded.');
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleConfirmPurge = () => {
    onPurgeData();
    setConfirmPurge(false);
    setStatusMessage('Local browser estate cache reset to clean baseline.');
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#242031] text-white border-[1.5px] border-[#010101] rounded-3xl p-6 sm:p-8 shadow-[6px_8px_0px_#000000] space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#46e3a5]">
              <ShieldCheckeredIcon className="w-5 h-5" />
              <span className="text-[11px] font-black uppercase tracking-widest">
                Canadian PIPEDA &amp; OSB Section 68 Governance
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              Privacy, Data Governance &amp; Estate Controls
            </h2>
          </div>

          <CleanSlateButton
            variant="dark"
            size="icon"
            onClick={onClose}
            aria-label="Close compliance modal"
          >
            <CloseIcon className="w-4 h-4" />
          </CleanSlateButton>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center gap-2">
            <CheckIcon className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Data Inventory */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Form 65 Reports', count: reports.length },
            { label: 'Linked Accounts', count: bankAccounts.length },
            { label: 'Ledger Items', count: transactions.length },
            { label: 'Docs & Receipts', count: receipts.length },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3.5 rounded-2xl bg-[#1b1825] border border-white/10 space-y-1"
            >
              <div className="text-lg font-black text-[#F9F45D] tabular-nums">
                {stat.count}
              </div>
              <div className="text-[11px] font-semibold text-slate-300">
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Compliance Principles */}
        <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="font-bold text-white flex items-center gap-2">
              <LockIcon className="w-3.5 h-3.5 text-[#b6b3ff]" />
              <span>Strict Purpose Limitation (PIPEDA Principle 4.3)</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Your banking feeds, Form 65 calculations, and medical/childcare documents are processed solely to substantiate statutory reporting to{' '}
              <strong className="text-white">{profile.litName || 'your Licensed Insolvency Trustee'}</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="font-bold text-white flex items-center gap-2">
              <ShieldCheckeredIcon className="w-3.5 h-3.5 text-[#46e3a5]" />
              <span>OSB Directive 11R2 Audit Readiness</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Non-discretionary deductions require itemized supporting proof stored in Docs &amp; Receipts for trustee verification.
            </p>
          </div>
        </div>

        {/* Data Portability & Purge Actions */}
        <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CleanSlateButton
            variant="periwinkle"
            size="md"
            leftIcon={DownloadIcon}
            onClick={handleExportBackup}
          >
            Export Estate Archive (.JSON)
          </CleanSlateButton>

          {!confirmPurge ? (
            <CleanSlateButton
              variant="status-error"
              size="md"
              leftIcon={TrashIcon}
              onClick={() => setConfirmPurge(true)}
            >
              Reset Local Cache
            </CleanSlateButton>
          ) : (
            <div className="flex items-center gap-2 bg-rose-950/60 border border-rose-400/40 rounded-xl p-2">
              <WarningTriangleIcon className="w-4 h-4 text-rose-300 shrink-0" />
              <span className="text-[11px] font-bold text-rose-100">Confirm reset?</span>
              <CleanSlateButton
                variant="status-error"
                size="xs"
                onClick={handleConfirmPurge}
              >
                Yes, Reset
              </CleanSlateButton>
              <CleanSlateButton
                variant="white"
                size="xs"
                onClick={() => setConfirmPurge(false)}
              >
                Cancel
              </CleanSlateButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
