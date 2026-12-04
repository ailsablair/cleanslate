import React, { useRef, useState } from 'react';
import {
  CancelIcon,
  ClipboardIcon,
  CloseIcon,
  SparklesIcon,
  UploadIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { MonthlyReport, Transaction, UserProfile } from '../types';
import { parseCsvStatement, parseOfxStatement } from '../lib/statementParser';
import { parsePdfStatementInBrowser } from '../lib/pdfStatementParser';
import { applyTransactionsToMonthlyReport } from '../lib/form65ReportUpdater';

interface StatementUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeReport: MonthlyReport;
  profile: UserProfile;
  onUpdateReport: (updatedReport: MonthlyReport) => void;
  onImportStatementTransactions?: (
    reportId: string,
    transactions: Array<Omit<Transaction, 'id'>>
  ) => void;
  onSuccess?: (message: string) => void;
}

export const StatementUploadModal: React.FC<StatementUploadModalProps> = ({
  isOpen,
  onClose,
  activeReport,
  profile,
  onUpdateReport,
  onImportStatementTransactions,
  onSuccess,
}) => {
  const [isUploadingStatement, setIsUploadingStatement] = useState<boolean>(false);
  const [selectedStatementFile, setSelectedStatementFile] = useState<File | null>(null);
  const [isDraggingStatement, setIsDraggingStatement] = useState<boolean>(false);
  const [statementError, setStatementError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleSelectStatementFile = (file: File | null | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isSupported =
      ['pdf', 'csv', 'ofx', 'qfx'].includes(ext) ||
      file.type.startsWith('image/') ||
      file.type === 'application/pdf' ||
      file.type === 'text/csv';

    if (!isSupported) {
      setStatementError(
        'Unsupported file format. Please select a PDF, CSV, OFX/QFX, or image statement.'
      );
      setSelectedStatementFile(null);
      return;
    }

    setStatementError(null);
    setSelectedStatementFile(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleSelectStatementFile(file);
    e.target.value = '';
  };

  const handleClose = () => {
    if (isUploadingStatement) return;
    setStatementError(null);
    setIsDraggingStatement(false);
    onClose();
  };

  const handleProcessBankStatement = async (fileOverride?: File) => {
    const file = fileOverride || selectedStatementFile;
    if (!file) {
      fileInputRef.current?.click();
      return;
    }

    setStatementError(null);
    setIsUploadingStatement(true);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const userId = profile.uid || 'demo-user-chad-001';
      let parsedTransactions: Array<Omit<Transaction, 'id'>> = [];

      if (ext === 'csv' || file.type === 'text/csv') {
        const text = await file.text();
        const parsed = parseCsvStatement(text, userId);
        parsedTransactions = parsed.transactions;
        if (parsedTransactions.length === 0) {
          throw new Error(
            parsed.warnings[0] || 'No valid transactions were found in this CSV statement.'
          );
        }
      } else if (ext === 'ofx' || ext === 'qfx') {
        const text = await file.text();
        const parsed = parseOfxStatement(text, ext as 'ofx' | 'qfx', userId);
        parsedTransactions = parsed.transactions;
        if (parsedTransactions.length === 0) {
          throw new Error(
            parsed.warnings[0] || `No transactions were found in this ${ext.toUpperCase()} file.`
          );
        }
      } else if (
        ext === 'pdf' ||
        file.type === 'application/pdf' ||
        file.type.startsWith('image/')
      ) {
        const isPdf = ext === 'pdf' || file.type === 'application/pdf';
        let usedBrowserPdfParser = false;

        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Could not read the selected file.'));
            reader.readAsDataURL(file);
          });

          const res = await fetch('/api/bank/parse-statement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileBase64: base64,
              mimeType: file.type || 'application/pdf',
              userId,
            }),
          });

          if (res.status === 404 || res.status === 405 || res.status === 503) {
            if (isPdf) {
              usedBrowserPdfParser = true;
            } else {
              throw new Error(
                'Image statement OCR requires the live CleanSlate backend server. On static hosting, please upload a PDF bank statement.'
              );
            }
          } else if (!res.ok) {
            const errPayload = await res.json().catch(() => null);
            throw new Error(
              errPayload?.error ||
                `Statement parsing failed (HTTP ${res.status}). Please verify your statement file and try again.`
            );
          } else {
            const data = await res.json();
            if (data.success && Array.isArray(data.transactions) && data.transactions.length > 0) {
              parsedTransactions = data.transactions;
            } else if (isPdf && (data.code === 'NO_AI_KEY' || !data.success)) {
              usedBrowserPdfParser = true;
            } else {
              throw new Error(
                data.error ||
                  'Could not extract transactions from this statement. Please ensure it is a readable bank or credit card PDF.'
              );
            }
          }
        } catch (apiErr: any) {
          if (
            isPdf &&
            !usedBrowserPdfParser &&
            /Failed to fetch|NetworkError|Load failed/i.test(String(apiErr?.message || ''))
          ) {
            usedBrowserPdfParser = true;
          } else if (!usedBrowserPdfParser) {
            throw apiErr;
          }
        }

        if (usedBrowserPdfParser && isPdf) {
          const localPdf = await parsePdfStatementInBrowser(file, userId);
          if (localPdf.transactions.length === 0) {
            throw new Error(
              localPdf.warnings[0] ||
                'Could not extract transactions from this PDF statement. Please ensure it is a digital bank or credit card statement PDF.'
            );
          }
          parsedTransactions = localPdf.transactions;
        }
      } else {
        throw new Error(
          'Unsupported file format. Please choose a PDF bank statement or image file.'
        );
      }

      const certainTransactions = parsedTransactions.filter(
        (t) => t.isCategorized && !t.needsConfirmation
      );
      const uncertainTransactions = parsedTransactions.filter(
        (t) => !t.isCategorized || t.needsConfirmation
      );

      if (certainTransactions.length > 0) {
        const updatedReport = applyTransactionsToMonthlyReport(
          activeReport,
          certainTransactions
        );
        onUpdateReport(updatedReport);
      }

      if (onImportStatementTransactions) {
        onImportStatementTransactions(activeReport.id, parsedTransactions);
      }

      setSelectedStatementFile(null);
      onClose();

      onSuccess?.(
        uncertainTransactions.length > 0
          ? `Statement "${file.name}": ${certainTransactions.length} item(s) applied; ${uncertainTransactions.length} queued for quick confirmation!`
          : `Statement "${file.name}" (${parsedTransactions.length} transactions) auto-categorized into ${activeReport.month} Form 65!`
      );
    } catch (err: any) {
      setStatementError(err?.message || 'Unable to process the selected statement file.');
    } finally {
      setIsUploadingStatement(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150"
      onClick={handleClose}
    >
      <div
        className="bg-white text-[#101010] border-[1.5px] border-[#101010] rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-[6px_8px_0px_#000000] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf,image/*,.csv,.ofx,.qfx"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <div className="flex items-center justify-between pb-3 border-b border-[#b4b1fc]/35">
          <div className="flex items-center gap-2">
            <ClipboardIcon className="w-5 h-5 text-[#8c93fc]" />
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#101010]">
              Upload Statement (Jan 1 – Jan 30)
            </h3>
          </div>
          <CleanSlateButton
            variant="white"
            size="icon"
            onClick={handleClose}
            disabled={isUploadingStatement}
            aria-label="Close upload statement modal"
          >
            <CloseIcon className="w-3.5 h-3.5" />
          </CleanSlateButton>
        </div>

        <p className="text-xs text-[#4b4856] leading-relaxed">
          Upload your bank or credit card statement for the period of{' '}
          <strong className="text-[#101010]">Jan 1 to Jan 30</strong>. CleanSlate will
          automatically extract transactions, populate your Form 65 line items, and queue any
          uncertain items for review.
        </p>

        {/* Periwinkle Dropzone matching ReceiptsView */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => !isUploadingStatement && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isUploadingStatement) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingStatement(true);
          }}
          onDragLeave={() => setIsDraggingStatement(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingStatement(false);
            if (!isUploadingStatement) {
              handleSelectStatementFile(e.dataTransfer.files?.[0]);
            }
          }}
          className={`rounded-2xl bg-[#b6c0fb] p-3 transition cursor-pointer ${
            isDraggingStatement
              ? 'ring-2 ring-[#101010] brightness-95'
              : 'hover:brightness-[0.98]'
          }`}
        >
          <div className="border border-dashed border-[#242031]/55 rounded-xl p-6 text-center space-y-2">
            <UploadIcon
              className={`w-7 h-7 text-[#1d1a27] mx-auto ${
                isUploadingStatement ? 'animate-bounce' : ''
              }`}
            />
            <div className="text-xs font-extrabold text-[#101010] break-all">
              {isUploadingStatement
                ? `Reading ${selectedStatementFile?.name || 'your statement'}...`
                : selectedStatementFile
                ? `Selected: ${selectedStatementFile.name} (Click to replace)`
                : 'Click to browse or drop your PDF bank statement'}
            </div>
            <div className="text-[11px] text-[#242031]/80 font-medium">
              {selectedStatementFile
                ? `${Math.max(1, Math.round(selectedStatementFile.size / 1024))} KB · Ready to auto-populate ${activeReport.month} Form 65`
                : 'Extracts & auto-categorizes transactions from PDF, CSV, or OFX statements'}
            </div>
          </div>
        </div>

        {statementError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium">
            {statementError}
          </div>
        )}

        <div className="pt-2 space-y-2.5">
          <CleanSlateButton
            variant="yellow"
            size="md"
            fullWidth
            leftIcon={selectedStatementFile ? SparklesIcon : UploadIcon}
            disabled={isUploadingStatement}
            onClick={() => handleProcessBankStatement()}
          >
            {isUploadingStatement
              ? 'Parsing & Categorizing Statement...'
              : selectedStatementFile
              ? 'Import & Auto-Categorize Statement'
              : 'Choose Statement File...'}
          </CleanSlateButton>
          <CleanSlateButton
            variant="white"
            size="md"
            fullWidth
            leftIcon={CancelIcon}
            disabled={isUploadingStatement}
            onClick={handleClose}
          >
            Cancel
          </CleanSlateButton>
        </div>
      </div>
    </div>
  );
};
