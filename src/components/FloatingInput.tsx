import React, { useId, useState } from 'react';
import { HelpCircleIcon } from './ui/CleanSlateIcons';

interface FloatingInputProps {
  label: string;
  value: string | number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: string;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  prefix?: string;
  helpText?: string;
  showHelp?: boolean;
  onHelpClick?: () => void;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  placeholder?: string;
  wrapperClassName?: string;
  className?: string;
  name?: string;
  id?: string;
  autoComplete?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
}

export const FloatingInput: React.FC<FloatingInputProps> = ({
  label,
  value,
  onChange,
  type = 'text',
  step,
  min,
  max,
  prefix,
  helpText,
  showHelp = false,
  onHelpClick,
  required = false,
  disabled = false,
  readOnly = false,
  placeholder,
  wrapperClassName = '',
  className = '',
  name,
  id,
  autoComplete,
  onKeyDown,
  onFocus,
  onBlur,
}) => {
  const autoId = useId();
  const inputId = id || autoId;
  const [isFocused, setIsFocused] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);

  const hasHelpIcon = Boolean(helpText || showHelp || onHelpClick);
  const hasValue = value !== undefined && value !== null && String(value) !== '';
  const isFloating = isFocused || hasValue;

  return (
    <div className={`relative flex items-center gap-2.5 w-full ${wrapperClassName}`}>
      <div className="relative flex-1 min-w-0">
        {prefix && (
          <span
            aria-hidden="true"
            className={`absolute left-3.5 pointer-events-none select-none text-xs sm:text-sm font-medium text-[#101010] transition-all duration-150 ${
              isFloating ? 'bottom-2' : 'top-1/2 -translate-y-1/2 text-[#5e646b]'
            }`}
            style={{ fontFamily: "'Google Sans Flex', sans-serif" }}
          >
            {prefix}
          </span>
        )}

        <input
          id={inputId}
          name={name}
          type={type}
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          autoComplete={autoComplete}
          placeholder={isFocused ? placeholder : undefined}
          style={{
            fontFamily: "'Google Sans Flex', sans-serif",
            fontWeight: 400,
            color: '#101010',
          }}
          className={`w-full bg-white border border-[#2d2d2d] rounded-xl text-xs sm:text-sm font-normal text-[#101010] min-h-[52px] transition-all shadow-[0_2px_0_rgba(0,0,0,0.22)] focus:outline-none focus:ring-2 focus:ring-[#b4b1fc] focus:border-[#2d2d2d] pr-3.5 ${
            prefix ? 'pl-7' : 'pl-3.5'
          } ${isFloating ? 'pt-5 pb-1.5' : 'py-3.5'} ${
            disabled ? 'opacity-60 cursor-not-allowed bg-slate-50' : ''
          } ${className}`}
        />

        <label
          htmlFor={inputId}
          title={label}
          className={`absolute pointer-events-none transition-all duration-150 select-none truncate right-3.5 ${
            isFloating
              ? 'top-2 left-3.5 text-[10px] leading-tight font-bold italic text-[#5e646b]'
              : `top-4 ${prefix ? 'left-7' : 'left-3.5'} text-xs sm:text-sm text-[#767676] italic font-light`
          }`}
          style={{ fontFamily: "'Google Sans Flex', sans-serif" }}
        >
          {label}
          {required && <span className="text-rose-500 ml-0.5 not-italic">*</span>}
        </label>
      </div>

      {hasHelpIcon && (
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={onHelpClick}
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            onFocus={() => setShowTooltip(true)}
            onBlur={() => setShowTooltip(false)}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[#7a8288] hover:text-[#5b56d6] hover:bg-[#8c93fc]/15 transition-colors cursor-help focus:outline-none focus:ring-2 focus:ring-[#b4b1fc]"
            aria-label={`Help information for ${label}`}
            title={helpText || 'Help information'}
          >
            <HelpCircleIcon className="w-5 h-5" />
          </button>
          {helpText && showTooltip && (
            <div className="absolute right-0 bottom-full mb-2 z-50 w-64 p-2.5 rounded-xl bg-[#1d1a27] text-white text-xs shadow-xl border border-white/10 animate-in fade-in leading-relaxed pointer-events-none">
              <div className="font-semibold text-[#b6b3ff] mb-0.5">{label}</div>
              <div className="text-[11px] text-slate-300 leading-tight">{helpText}</div>
              <div className="absolute right-2 top-full w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-[#1d1a27]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
