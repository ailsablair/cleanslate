import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardIcon,
  CloseIcon,
  HelpCircleIcon,
  SparklesIcon,
  UploadIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { FloatingInput } from './FloatingInput';
import { FloatingSelect, SelectOption } from './FloatingSelect';
import { CameraReceiptModal } from './CameraReceiptModal';
import { DocumentUploadType } from './UploadConfirmationModal';
import { FORM_65_SECTIONED_CATEGORIES, normalizeForm65Category } from '../lib/form65Categories';
import { formatCurrency } from '../lib/formatters';
import { Receipt, Transaction } from '../types';

interface ConfirmTransactionQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  receipts: Receipt[];
  initialTransactionId?: string | null;
  onConfirmTransaction: (
    updatedTx: Transaction,
    newReceipt?: Omit<Receipt, 'id'>
  ) => void;
  onQueueComplete?: (confirmedCount: number) => void;
}

const DOC_TYPES: DocumentUploadType[] = [
  'New Receipt',
  'Prescription',
  'Invoice, Bill, or Purchase Order',
];

export const ConfirmTransactionQueueModal: React.FC<
  ConfirmTransactionQueueModalProps
> = ({
  isOpen,
  onClose,
  transactions,
  receipts,
  initialTransactionId,
  onConfirmTransaction,
  onQueueComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const queueItems = useMemo(() => {
    const unconfirmed = transactions.filter(
      (t) => !t.isCategorized || Boolean(t.needsConfirmation)
    );
    if (
      initialTransactionId &&
      !unconfirmed.some((t) => t.id === initialTransactionId)
    ) {
      const target = transactions.find((t) => t.id === initialTransactionId);
      return target ? [target, ...unconfirmed] : unconfirmed;
    }
    return unconfirmed;
  }, [transactions, initialTransactionId]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmedSessionCount, setConfirmedSessionCount] = useState(0);

  // Per-item editable state
  const [documentType, setDocumentType] = useState<DocumentUploadType>('New Receipt');
  const [existingReceiptId, setExistingReceiptId] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [dateOfTx, setDateOfTx] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState<string | undefined>(undefined);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isNotesFocused, setIsNotesFocused] = useState(false);
  const [showNotesHelp, setShowNotesHelp] = useState(false);

  const categoryOptions: SelectOption[] = useMemo(() => {
    return FORM_65_SECTIONED_CATEGORIES.flatMap((section) =>
      section.options.map((opt) => ({
        value: opt.value,
        label: `${section.shortGroup} > ${opt.label}`,
        sectionHeader: section.group,
        displayGroup: section.shortGroup,
        displayLabel: opt.label,
      }))
    );
  }, []);

  const existingReceiptOptions: SelectOption[] = useMemo(() => {
    return receipts.map((rec) => ({
      value: rec.id,
      label: `${rec.vendorName || rec.title} — ${formatCurrency(rec.amount)} (${rec.date})`,
    }));
  }, [receipts]);

  // Reset queue cursor when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setConfirmedSessionCount(0);
    if (initialTransactionId) {
      const idx = queueItems.findIndex((t) => t.id === initialTransactionId);
      setActiveIndex(idx >= 0 ? idx : 0);
    } else {
      setActiveIndex(0);
    }
  }, [isOpen, initialTransactionId]);

  const safeIndex = Math.min(activeIndex, Math.max(0, queueItems.length - 1));
  const activeTx = queueItems[safeIndex] || null;

  // Populate form state whenever active transaction changes
  useEffect(() => {
    if (!isOpen || !activeTx) return;
    const normalizedCat = normalizeForm65Category(
      activeTx.form65Category || activeTx.category
    );
    const defaultDocType: DocumentUploadType =
      activeTx.documentType ||
      (normalizedCat.toLowerCase().includes('medical') ||
      normalizedCat.toLowerCase().includes('prescription')
        ? 'Prescription'
        : 'New Receipt');

    setDocumentType(defaultDocType);
    setExistingReceiptId(activeTx.receiptId || '');
    setVendorName(activeTx.company || '');
    setDateOfTx(activeTx.date || '');
    setAmount(
      activeTx.amount !== undefined && activeTx.amount !== null
        ? String(activeTx.amount)
        : ''
    );
    setCategory(normalizedCat);
    setNotes(activeTx.notes || '');
    setFileName(activeTx.receiptFileName || '');
    setFileUrl(activeTx.receiptFileUrl);
    setIsParsingFile(false);
  }, [isOpen, activeTx?.id]);

  if (!isOpen || !activeTx) return null;

  const handleSelectExistingReceipt = (recId: string) => {
    setExistingReceiptId(recId);
    if (!recId) {
      setFileName('');
      setFileUrl(undefined);
      return;
    }
    const found = receipts.find((r) => r.id === recId);
    if (found) {
      setFileName(found.fileName || `${found.vendorName || found.title}.pdf`);
      setFileUrl(found.fileUrl);
      if (!category && found.category && found.category !== 'Unknown') {
        setCategory(normalizeForm65Category(found.category));
      }
      if (!notes && found.notes) {
        setNotes(found.notes);
      }
    }
  };

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat);
    if (!newCat && activeTx.isCategorized) {
      onConfirmTransaction({
        ...activeTx,
        form65Category: undefined,
        isCategorized: false,
        needsConfirmation: true,
        confidenceScore: undefined,
      });
    }
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExistingReceiptId('');
    setFileName(file.name);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = String(reader.result || '');
      setFileUrl(dataUrl);

      if (file.type.startsWith('image/')) {
        setIsParsingFile(true);
        try {
          const response = await fetch('/api/parse-receipt', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: dataUrl,
              mimeType: file.type || 'image/jpeg',
            }),
          });
          if (response.ok) {
            const parsed = await response.json();
            if (parsed.merchant && !vendorName) setVendorName(parsed.merchant);
            if (parsed.date && !dateOfTx) setDateOfTx(parsed.date);
            if (typeof parsed.amount === 'number' && !amount) setAmount(String(parsed.amount));
            if (parsed.category && !category) {
              setCategory(normalizeForm65Category(parsed.category));
            }
            if (parsed.title && !notes) setNotes(parsed.title);
          }
        } catch {
          // Graceful fallback
        } finally {
          setIsParsingFile(false);
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const advanceOrFinish = (justConfirmedCount: number) => {
    if (queueItems.length <= 1) {
      onQueueComplete?.(justConfirmedCount);
      onClose();
      return;
    }
    if (safeIndex >= queueItems.length - 1) {
      onQueueComplete?.(justConfirmedCount);
      onClose();
    } else {
      setActiveIndex(safeIndex);
    }
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount) || activeTx.amount || 0;
    const chosenCat = normalizeForm65Category(category);
    const linkedExisting = existingReceiptId
      ? receipts.find((r) => r.id === existingReceiptId)
      : undefined;

    let newReceiptPayload: Omit<Receipt, 'id'> | undefined;
    if (!linkedExisting && (fileName || fileUrl || documentType === 'Prescription')) {
      newReceiptPayload = {
        userId: activeTx.userId,
        title: vendorName.trim() || activeTx.company,
        vendorName: vendorName.trim() || activeTx.company,
        category: chosenCat || 'Other Non-Discretionary Expenses',
        amount: numericAmount,
        date: dateOfTx.trim() || activeTx.date,
        notes: notes.trim() || undefined,
        fileName: fileName || `${(vendorName || activeTx.company).replace(/\s+/g, '_')}.pdf`,
        fileUrl,
        linkedTransactionId: activeTx.id,
        linkedLineItem: chosenCat || undefined,
        reportMonth: 'September 2022',
      };
    }

    const updatedTx: Transaction = {
      ...activeTx,
      company: vendorName.trim() || activeTx.company,
      date: dateOfTx.trim() || activeTx.date,
      amount: numericAmount,
      form65Category: chosenCat || undefined,
      isCategorized: Boolean(chosenCat),
      needsConfirmation: !chosenCat,
      confidenceScore: chosenCat ? 100 : activeTx.confidenceScore,
      documentType,
      notes: notes.trim() || undefined,
      receiptId: linkedExisting?.id || activeTx.receiptId,
      receiptFileName:
        linkedExisting?.fileName || fileName || activeTx.receiptFileName,
      receiptFileUrl:
        linkedExisting?.fileUrl || fileUrl || activeTx.receiptFileUrl,
    };

    const nextCount = confirmedSessionCount + 1;
    setConfirmedSessionCount(nextCount);
    onConfirmTransaction(updatedTx, newReceiptPayload);
    advanceOrFinish(nextCount);
  };

  const handleSkip = () => {
    if (safeIndex < queueItems.length - 1) {
      setActiveIndex(safeIndex + 1);
    } else if (queueItems.length > 1) {
      setActiveIndex(0);
    } else {
      onClose();
    }
  };

  const hasNotesValue = notes !== undefined && notes !== null && notes !== '';
  const isNotesFloating = isNotesFocused || hasNotesValue;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        onClick={onClose}
      >
        <div
          className="w-full max-w-2xl bg-[#fbf9f5] text-[#101010] border-[1.5px] border-[#101010] rounded-3xl p-6 sm:p-7 shadow-[6px_8px_0px_#000000] space-y-5 my-auto relative"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={handleFileSelected}
            className="hidden"
          />

          {/* Modal Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#b4b1fc]/35">
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#101010]">
                CONFIRM TRANSACTION
              </h3>
              <p className="text-xs text-[#6e6b7b] leading-relaxed">
                It&apos;s important we get this right for your monthly reporting, and ultimately, your discharge from bankruptcy.
              </p>
            </div>
            <CleanSlateButton
              variant="white"
              size="icon"
              onClick={onClose}
              aria-label="Close confirm transaction modal"
              className="!p-1.5 shrink-0"
            >
              <CloseIcon className="w-4 h-4" />
            </CleanSlateButton>
          </div>

          {activeTx.confirmationReason && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#AEBBFD]/25 border border-[#8c93fc]/50 text-xs text-[#242031] flex items-center gap-2">
              <SparklesIcon className="w-4 h-4 text-[#5b56d6] shrink-0" />
              <span>{activeTx.confirmationReason}</span>
            </div>
          )}

          {/* Upload / Camera + Select Existing Document */}
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <CleanSlateButton
                variant="yellow"
                size="md"
                fullWidth
                leftIcon={UploadIcon}
                onClick={() => fileInputRef.current?.click()}
              >
                Upload Photo or Document
              </CleanSlateButton>

              <CleanSlateButton
                variant="dark-yellow"
                size="md"
                fullWidth
                leftIcon={CameraIcon}
                onClick={() => setIsCameraOpen(true)}
              >
                <span>
                  <span className="font-bold">Take Photo</span>{' '}
                  <span className="font-normal opacity-90">(AI Scan)</span>
                </span>
              </CleanSlateButton>
            </div>

            <FloatingSelect
              label="Or select an existing prescription or document..."
              value={existingReceiptId}
              clearable
              clearAriaLabel="Clear linked existing document"
              onChange={(e) => handleSelectExistingReceipt(e.target.value)}
              options={existingReceiptOptions}
              helpText="Select a prescription, receipt, or invoice already stored in Docs & Receipts to link it to this transaction."
            />

            {(fileName || isParsingFile) && (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {isParsingFile ? (
                    <SparklesIcon className="w-4 h-4 text-[#5b56d6] animate-spin shrink-0" />
                  ) : (
                    <ClipboardIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                  )}
                  <span className="font-semibold truncate">
                    {isParsingFile ? `Scanning "${fileName}" with CleanSlate AI...` : fileName}
                  </span>
                </div>
                {!isParsingFile && (
                  <CleanSlateButton
                    variant="white"
                    size="xs"
                    onClick={() => {
                      setExistingReceiptId('');
                      setFileName('');
                      setFileUrl(undefined);
                    }}
                    className="!p-1 shrink-0"
                    aria-label="Remove attached file"
                  >
                    <CloseIcon className="w-3.5 h-3.5" />
                  </CleanSlateButton>
                )}
              </div>
            )}
          </div>

          {/* Document Type Pills + Form Fields */}
          <form onSubmit={handleConfirm} className="space-y-4 pt-2 border-t border-[#b4b1fc]/35">
            <div className="flex flex-wrap items-center gap-2.5">
              {DOC_TYPES.map((typeOption) => {
                const isActive = documentType === typeOption;
                return (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => setDocumentType(typeOption)}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer select-none ${
                      isActive
                        ? 'bg-[#2f2c38] text-white border-[#101010]'
                        : 'bg-[#e9e8ee] text-[#101010] border-[#101010]/25 hover:bg-[#dedde6]'
                    }`}
                  >
                    {typeOption}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <FloatingInput
                label="Vendor Name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                helpText="Merchant, pharmacy, clinic, or utility printed on your statement."
                required
              />

              <FloatingInput
                label="Date of Transaction"
                value={dateOfTx}
                onChange={(e) => setDateOfTx(e.target.value)}
                helpText="Transaction date matching your bank statement and Form 65 reporting month."
                required
              />

              <FloatingInput
                type="number"
                step="0.01"
                prefix="$"
                label="Transaction Amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                helpText="Total CAD amount paid including applicable taxes."
                required
              />

              <FloatingSelect
                label="Category"
                value={category}
                clearable
                clearAriaLabel="Clear Form 65 category"
                onChange={(e) => handleCategoryChange(e.target.value)}
                options={categoryOptions}
                helpText="OSB Form 65 statutory category used to compute monthly surplus deductions."
              />
            </div>

            {/* Notes Textarea with Floating Label + ? Help */}
            <div className="relative flex items-center gap-2.5 w-full">
              <div className="relative flex-1 min-w-0">
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onFocus={() => setIsNotesFocused(true)}
                  onBlur={() => setIsNotesFocused(false)}
                  style={{
                    fontFamily: "'Google Sans Flex', sans-serif",
                    fontWeight: 300,
                    color: '#101010',
                  }}
                  className={`w-full bg-white border border-[#2d2d2d] rounded-xl text-sm font-light text-[#101010] min-h-[82px] resize-none transition-all shadow-[0_2px_0_rgba(0,0,0,0.22)] focus:outline-none focus:ring-2 focus:ring-[#b4b1fc] focus:border-[#2d2d2d] px-3.5 ${
                    isNotesFloating ? 'pt-6 pb-2' : 'py-3.5'
                  }`}
                />
                <label
                  className={`absolute pointer-events-none transition-all duration-150 select-none left-3.5 ${
                    isNotesFloating
                      ? 'top-2 text-[10px] leading-tight font-semibold italic text-[#7a8288]'
                      : 'top-3.5 text-sm text-[#767676] italic font-light'
                  }`}
                  style={{ fontFamily: "'Google Sans Flex', sans-serif" }}
                >
                  Notes
                </label>
              </div>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onMouseEnter={() => setShowNotesHelp(true)}
                  onMouseLeave={() => setShowNotesHelp(false)}
                  onFocus={() => setShowNotesHelp(true)}
                  onBlur={() => setShowNotesHelp(false)}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#7a8288] hover:text-[#5b56d6] hover:bg-[#8c93fc]/15 transition-colors cursor-help focus:outline-none focus:ring-2 focus:ring-[#b4b1fc]"
                  aria-label="Help information for Notes"
                  title="Add Rx numbers, trustee notes, or split explanation"
                >
                  <HelpCircleIcon className="w-5 h-5" />
                </button>
                {showNotesHelp && (
                  <div className="absolute right-0 bottom-full mb-2 z-50 w-64 p-2.5 rounded-xl bg-[#1d1a27] text-white text-xs shadow-xl border border-white/10 animate-in fade-in leading-relaxed pointer-events-none">
                    <div className="font-semibold text-[#b6b3ff] mb-0.5">Notes</div>
                    <div className="text-[11px] text-slate-300 leading-tight">
                      Include prescription details, medical necessity context, or split clarification for your trustee.
                    </div>
                    <div className="absolute right-2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-[#1d1a27]" />
                  </div>
                )}
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2.5">
                <CleanSlateButton
                  variant="white"
                  size="icon"
                  disabled={queueItems.length <= 1}
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + queueItems.length) % queueItems.length)
                  }
                  aria-label="Previous transaction"
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </CleanSlateButton>
                <span className="text-xs font-extrabold text-[#101010] tabular-nums px-1">
                  {safeIndex + 1} of {queueItems.length}
                </span>
                <CleanSlateButton
                  variant="white"
                  size="icon"
                  disabled={queueItems.length <= 1}
                  onClick={() =>
                    setActiveIndex((prev) => (prev + 1) % queueItems.length)
                  }
                  aria-label="Next transaction"
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </CleanSlateButton>
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <CleanSlateButton variant="white" size="md" onClick={handleSkip}>
                  Skip
                </CleanSlateButton>
                <CleanSlateButton
                  type="submit"
                  variant="dark-yellow"
                  size="md"
                  leftIcon={CheckIcon}
                  disabled={!category}
                >
                  Confirm Details
                </CleanSlateButton>
              </div>
            </div>
          </form>
        </div>
      </div>

      <CameraReceiptModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onReceiptCaptured={(captured) => {
          setExistingReceiptId('');
          setVendorName(captured.vendorName || captured.title || vendorName);
          if (captured.date) setDateOfTx(captured.date);
          if (captured.amount !== undefined) setAmount(String(captured.amount));
          if (captured.category) setCategory(normalizeForm65Category(captured.category));
          if (captured.fileName) setFileName(captured.fileName);
          if (captured.fileUrl) setFileUrl(captured.fileUrl);
          setIsCameraOpen(false);
        }}
      />
    </>
  );
};
