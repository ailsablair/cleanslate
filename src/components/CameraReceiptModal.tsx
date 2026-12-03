import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraIcon,
  CancelIcon,
  CheckIcon,
  CloseIcon,
  SaveIcon,
  SparklesIcon,
  UploadIcon,
  WarningTriangleIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { FloatingInput } from './FloatingInput';
import { FloatingSelect, SelectOption } from './FloatingSelect';
import { FORM_65_SECTIONED_CATEGORIES, normalizeForm65Category } from '../lib/form65Categories';
import { Receipt } from '../types';

interface CameraReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReceiptCaptured: (receipt: Omit<Receipt, 'id'>) => void;
}

export const CameraReceiptModal: React.FC<CameraReceiptModalProps> = ({
  isOpen,
  onClose,
  onReceiptCaptured,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedFileName, setCapturedFileName] = useState<string>('Captured_Receipt.jpg');
  const [isScanning, setIsScanning] = useState(false);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
  );
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');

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

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setCapturedUrl(null);
      setCameraError(null);
      return;
    }

    let cancelled = false;
    async function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live webcam preview is unavailable in this browser. Upload a photo instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraActive(true);
        setCameraError(null);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Camera permission declined or unavailable. Use "Choose Photo File" below to scan a receipt.'
          );
        }
      }
    }

    initCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isOpen]);

  const analyzeImageWithAI = async (dataUrl: string, mimeType: string) => {
    setIsScanning(true);
    try {
      const response = await fetch('/api/parse-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
        }),
      });
      if (response.ok) {
        const parsed = await response.json();
        if (parsed.merchant || parsed.title) {
          setTitle(parsed.merchant || parsed.title);
        }
        if (typeof parsed.amount === 'number') {
          setAmount(String(parsed.amount));
        }
        if (parsed.date) {
          setDate(parsed.date);
        }
        if (parsed.category) {
          setCategory(normalizeForm65Category(parsed.category));
        }
        if (parsed.title) {
          setNotes(parsed.title);
        }
      }
    } catch {
      // Allow manual entry seamlessly if AI scan endpoint is offline
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1024;
    canvas.height = videoRef.current.videoHeight || 768;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedUrl(dataUrl);
    setCapturedFileName(`Receipt_Scan_${Date.now()}.jpg`);
    stopCameraStream();
    analyzeImageWithAI(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCapturedFileName(file.name);
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      setCapturedUrl(dataUrl);
      stopCameraStream();
      if (file.type.startsWith('image/')) {
        analyzeImageWithAI(dataUrl, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || 'Scanned Receipt';
    onReceiptCaptured({
      userId: 'demo-user-chad-001',
      title: cleanTitle,
      vendorName: cleanTitle,
      category: category || 'Other Non-Discretionary Expenses',
      amount: parseFloat(amount) || 0,
      date: date.trim() || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
      notes: notes.trim() || `Scanned via CleanSlate AI Camera`,
      fileUrl: capturedUrl || undefined,
      fileName: capturedFileName,
      reportMonth: 'September 2022',
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white text-[#101010] border-[1.5px] border-[#101010] rounded-3xl p-6 sm:p-7 shadow-[6px_8px_0px_#000000] space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileUpload}
          className="hidden"
        />

        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#b4b1fc]/40">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#101010] flex items-center gap-2">
              <CameraIcon className="w-5 h-5 text-[#5b56d6]" />
              <span>AI RECEIPT &amp; PRESCRIPTION SCANNER</span>
            </h3>
            <p className="text-xs text-[#6e6b7b] mt-0.5">
              Snap a clear photo or choose an image to auto-extract vendor, amount, date, and Form 65 category.
            </p>
          </div>
          <CleanSlateButton
            variant="white"
            size="icon"
            onClick={onClose}
            aria-label="Close camera scanner"
          >
            <CloseIcon className="w-4 h-4" />
          </CleanSlateButton>
        </div>

        {/* Camera Viewport / Preview */}
        <div className="rounded-2xl bg-[#1d1a27] border border-[#101010] overflow-hidden relative min-h-[220px] flex items-center justify-center">
          {capturedUrl ? (
            <img
              src={capturedUrl}
              alt="Captured document preview"
              className="max-h-64 w-auto object-contain"
            />
          ) : cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-64 object-cover"
            />
          ) : (
            <div className="p-6 text-center space-y-2 text-slate-300 text-xs max-w-sm">
              <WarningTriangleIcon className="w-6 h-6 text-[#F9F45D] mx-auto" />
              <p>{cameraError || 'Initializing camera...'}</p>
            </div>
          )}

          {isScanning && (
            <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-2 text-white text-xs font-bold">
              <SparklesIcon className="w-6 h-6 text-[#F9F45D] animate-spin" />
              <span>Reading receipt details with AI...</span>
            </div>
          )}
        </div>

        {/* Capture / Upload Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {cameraActive && !capturedUrl && (
            <CleanSlateButton
              variant="yellow"
              size="md"
              leftIcon={CameraIcon}
              onClick={handleCaptureFrame}
              className="flex-1"
            >
              Capture Photo
            </CleanSlateButton>
          )}
          <CleanSlateButton
            variant="dark-yellow"
            size="md"
            leftIcon={UploadIcon}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1"
          >
            {capturedUrl ? 'Replace Photo' : 'Choose Photo File'}
          </CleanSlateButton>
        </div>

        {/* Review Form */}
        <form onSubmit={handleSave} className="space-y-3.5 pt-2 border-t border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FloatingInput
              label="Vendor / Document Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <FloatingInput
              label="Date of Transaction"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <FloatingInput
              type="number"
              step="0.01"
              prefix="$"
              label="Amount ($ CAD)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <FloatingSelect
              label="Form 65 Category"
              value={category}
              clearable
              onChange={(e) => setCategory(e.target.value)}
              options={categoryOptions}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <CleanSlateButton
              variant="white"
              size="md"
              leftIcon={CancelIcon}
              onClick={onClose}
            >
              Cancel
            </CleanSlateButton>
            <CleanSlateButton
              type="submit"
              variant="yellow"
              size="md"
              leftIcon={CheckIcon}
              disabled={isScanning}
            >
              Save to Docs &amp; Receipts
            </CleanSlateButton>
          </div>
        </form>
      </div>
    </div>
  );
};
