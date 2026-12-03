import React, { useEffect, useState } from 'react';
import {
  CheckIcon,
  CloseIcon,
  MailIcon,
  SendIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { EmailDispatch } from '../types';

interface EmailDispatchModalProps {
  dispatches: EmailDispatch[];
  isOpen: boolean;
  onClose: () => void;
  activeDispatch?: EmailDispatch | null;
}

export const EmailDispatchModal: React.FC<EmailDispatchModalProps> = ({
  dispatches,
  isOpen,
  onClose,
  activeDispatch,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    activeDispatch?.id || dispatches[0]?.id || null
  );

  useEffect(() => {
    if (!isOpen) return;
    if (activeDispatch?.id) {
      setSelectedId(activeDispatch.id);
    } else if (dispatches[0]?.id) {
      setSelectedId(dispatches[0].id);
    } else {
      setSelectedId(null);
    }
  }, [isOpen, activeDispatch, dispatches]);

  if (!isOpen) return null;

  const selected =
    dispatches.find((d) => d.id === selectedId) ||
    activeDispatch ||
    dispatches[0] ||
    null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#fbf9f5] text-[#101010] border-[1.5px] border-[#101010] rounded-3xl shadow-[6px_8px_0px_#000000] overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-[#242031] text-white flex items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#AEBBFD] text-[#1d1a27] border border-[#010101] flex items-center justify-center shrink-0">
              <MailIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide truncate">
                Automated LIT Dispatch Registry
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Statutory Form 65 filings &amp; debtor updates transmitted to your Licensed Insolvency Trustee.
              </p>
            </div>
          </div>

          <CleanSlateButton
            variant="dark"
            size="icon"
            onClick={onClose}
            aria-label="Close email dispatch log"
          >
            <CloseIcon className="w-4 h-4" />
          </CleanSlateButton>
        </div>

        {/* Body */}
        {dispatches.length === 0 && !selected ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#b6b3ff]/25 border border-[#101010] flex items-center justify-center mx-auto text-[#34314C]">
              <SendIcon className="w-5 h-5" />
            </div>
            <div className="text-sm font-extrabold text-[#101010]">
              No Trustee Dispatches Recorded Yet
            </div>
            <p className="text-xs text-[#6e6b7b] max-w-md mx-auto leading-relaxed">
              Whenever you update your User Profile or submit a Monthly Form 65 Report, CleanSlate logs the full timestamped transmission record here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-hidden">
            {/* Left List */}
            <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200 bg-white overflow-y-auto divide-y divide-slate-100 max-h-60 md:max-h-full">
              {dispatches.map((item) => {
                const isSelected = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-4 py-3.5 space-y-1 transition cursor-pointer ${
                      isSelected ? 'bg-[#f4f1ff] border-l-4 border-[#5b56d6]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#5b56d6]">
                        {item.eventType.replace(/_/g, ' ')}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#46e3a5]/30 text-[#102a1f] text-[10px] font-bold">
                        <CheckIcon className="w-3 h-3" />
                        {item.status}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#101010] line-clamp-1">
                      {item.subject}
                    </div>
                    <div className="text-[11px] text-[#6e6b7b] truncate">
                      To: {item.recipientEmail} · {new Date(item.sentAt).toLocaleString()}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail */}
            <div className="md:col-span-7 p-5 sm:p-6 overflow-y-auto bg-[#fbf9f5] space-y-4">
              {selected && (
                <>
                  <div className="space-y-1.5 pb-3 border-b border-slate-200">
                    <div className="text-xs font-black uppercase tracking-wider text-[#5b56d6]">
                      Transmission Record #{selected.id}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#101010]">
                      {selected.subject}
                    </h3>
                    <div className="text-xs text-[#4b4856] flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        <strong>Recipient:</strong> {selected.recipientName} ({selected.recipientEmail})
                      </span>
                      <span>
                        <strong>Sent:</strong> {new Date(selected.sentAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <pre className="whitespace-pre-wrap font-mono text-[11px] text-[#101010] bg-white border border-slate-200 rounded-2xl p-4 leading-relaxed shadow-xs">
                    {selected.body}
                  </pre>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
