import React, { useState } from 'react';
import {
  CheckIcon,
  CloseIcon,
  LockIcon,
  ShieldCheckeredIcon,
  SparklesIcon,
  WarningTriangleIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { BrandLogo } from './BrandLogo';
import { loginAsDemoUser, loginWithGoogle } from '../lib/authService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const user = await loginWithGoogle();
      if (user) {
        onLoginSuccess();
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('popup-closed-by-user')
          ? 'Sign-in popup was closed before finishing. Try again or continue with Demo Access.'
          : err?.message || 'Unable to sign in with Google right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoAccess = async () => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      await loginAsDemoUser();
      onLoginSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Demo sign-in encountered an issue.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#242031] text-white border-[1.5px] border-[#010101] rounded-3xl p-6 sm:p-8 shadow-[6px_8px_0px_#000000] space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="space-y-2">
            <BrandLogo variant="brand-white" className="h-5 w-auto object-contain" />
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
              Sign in to Your Estate Portal
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Access your encrypted Form 65 monthly filings, bank sync ledger, and Docs &amp; Receipts vault.
            </p>
          </div>

          <CleanSlateButton
            variant="dark"
            size="icon"
            onClick={onClose}
            aria-label="Close sign in modal"
          >
            <CloseIcon className="w-4 h-4" />
          </CleanSlateButton>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs flex items-start gap-2">
            <WarningTriangleIcon className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <CleanSlateButton
            variant="yellow"
            size="lg"
            fullWidth
            leftIcon={ShieldCheckeredIcon}
            onClick={handleGoogleSignIn}
            disabled={isLoading}
          >
            {isLoading ? 'Signing in...' : 'Continue with Google'}
          </CleanSlateButton>

          <CleanSlateButton
            variant="dark-periwinkle"
            size="lg"
            fullWidth
            leftIcon={SparklesIcon}
            onClick={handleDemoAccess}
            disabled={isLoading}
          >
            Enter Instant Demo Estate
          </CleanSlateButton>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#1b1825] border border-white/10 text-[11px] text-slate-300 flex items-start gap-2.5 leading-relaxed">
          <LockIcon className="w-4 h-4 text-[#46e3a5] shrink-0 mt-0.5" />
          <span>
            Protected under Canadian PIPEDA &amp; OSB Directive privacy controls. Your financial disclosures are shared strictly with your designated Licensed Insolvency Trustee.
          </span>
        </div>

        <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <CheckIcon className="w-3.5 h-3.5 text-[#b6b3ff]" />
          <span>Firebase Authentication &amp; Encrypted Local Persistence</span>
        </div>
      </div>
    </div>
  );
};
