import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronRightIcon,
  ClipboardIcon,
  CloseIcon,
  ExternalLinkIcon,
  MagicWandIcon,
  SendIcon,
  SparklesIcon,
  UploadIcon,
} from './ui/CleanSlateIcons';
import { CleanSlateButton } from './ui/CleanSlateButton';
import { FloatingInput } from './FloatingInput';
import {
  BankAccount,
  MonthlyReport,
  Receipt,
  Transaction,
  UserProfile,
} from '../types';
import {
  buildLitBotContextSummary,
  getFallbackLitBotResponse,
} from '../lib/litbotFallback';
import { formatCurrency } from '../lib/formatters';

interface LitBotViewProps {
  profile: UserProfile;
  activeReport?: MonthlyReport;
  receipts: Receipt[];
  transactions?: Transaction[];
  accounts?: BankAccount[];
  onNavigateToReports?: () => void;
}

interface PendingAttachment {
  fileName: string;
  mimeType: string;
  base64: string;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  time: string;
  sources?: Array<{ title: string; url: string }>;
  attachments?: string[];
}

const DEFAULT_PROMPTS = [
  'How do I count cash gifts from family for birthdays or holidays?',
  'What are the current OSB Directive 11R2 surplus income limits for my household?',
  'Which Form 65 categories do NOT count toward my monthly payment?',
  'How do I avoid double-counting internal transfers and credit card payments?',
];

export const LitBotView: React.FC<LitBotViewProps> = ({
  profile,
  activeReport,
  receipts,
  transactions = [],
  accounts = [],
  onNavigateToReports,
}) => {
  const [sessionId] = useState(() => `litbot-main-${Date.now()}`);
  const [iceBreakers, setIceBreakers] = useState<string[]>(DEFAULT_PROMPTS);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'bot',
      text: `Hi ${profile.firstName || 'there'}! I'm **LITbot**, your CleanSlate Virtual Licensed Insolvency Trustee Assistant & Service Agent. I can look up current Canadian bankruptcy rules, check live OSB Directive 11R2 limits, inspect your Form 65 figures, or answer practical questions—even searching live web sources when needed.`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [isSending, setIsSending] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const contextSummary = buildLitBotContextSummary(
    profile,
    activeReport,
    receipts,
    transactions,
    accounts
  );

  useEffect(() => {
    fetch('/api/litbot/agent-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg && Array.isArray(cfg.iceBreakers) && cfg.iceBreakers.length > 0) {
          setIceBreakers(cfg.iceBreakers.slice(0, 4));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPendingAttachments((prev) => [
          ...prev.slice(0, 2),
          {
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            base64: String(reader.result || ''),
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const renderMarkdownText = (content: string) => {
    return content.split('\n').map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={idx} className="h-1.5" />;

      const renderInline = (txt: string) =>
        txt.split(/(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*)/g).map((part, pIdx) => {
          const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
          if (linkMatch) {
            return (
              <a
                key={pIdx}
                href={linkMatch[2]}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#b6b3ff] underline underline-offset-2 hover:text-[#fbf050]"
              >
                {linkMatch[1]}
              </a>
            );
          }
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-bold text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return part;
        });

      if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
        return (
          <div key={idx} className="font-extrabold text-[#F9F45D] text-sm mt-2 mb-1">
            {trimmed.replace(/^#{2,3}\s+/, '')}
          </div>
        );
      }
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return (
          <div key={idx} className="pl-3 flex items-start gap-2">
            <span className="text-[#b6b3ff] shrink-0">•</span>
            <span>{renderInline(trimmed.slice(2))}</span>
          </div>
        );
      }
      return <p key={idx}>{renderInline(line)}</p>;
    });
  };

  const handleSend = async (promptOverride?: string) => {
    const queryText = (promptOverride ?? input).trim();
    if ((!queryText && pendingAttachments.length === 0) || isSending) return;

    const attachmentsToSend = [...pendingAttachments];
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: queryText || 'Please review the attached file(s).',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: attachmentsToSend.map((a) => a.fileName),
    };

    const historyForApi = messages.map((m) => ({
      role: (m.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!promptOverride) setInput('');
    setPendingAttachments([]);
    setIsSending(true);

    try {
      const response = await fetch('/api/litbot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userMsg.text,
          messages: historyForApi,
          attachments: attachmentsToSend,
          contextProfile: contextSummary,
          sessionId,
        }),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      const verifiedSources = Array.isArray(data?.sources)
        ? data.sources.filter(
            (s: any) => s && typeof s.url === 'string' && /^https?:\/\//i.test(s.url)
          )
        : undefined;

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text:
            data.text ||
            getFallbackLitBotResponse(userMsg.text, contextSummary).text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          sources: verifiedSources && verifiedSources.length > 0 ? verifiedSources : undefined,
        },
      ]);
    } catch {
      const fallback = getFallbackLitBotResponse(userMsg.text, contextSummary);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          sender: 'bot',
          text: fallback.text,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="px-4 sm:px-8 py-4 space-y-6 max-w-[1440px] mx-auto animate-in fade-in duration-200">
      {/* Top Estate Service Context Banner */}
      <div className="bg-[#fbf9f5] text-[#101010] rounded-3xl p-6 sm:p-7 border-[1.5px] border-[#101010] shadow-[5px_6px_0px_#000000] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#AEBBFD] border border-[#010101] flex items-center justify-center shrink-0">
              <MagicWandIcon className="w-5 h-5 text-[#1d1a27]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-[#101010]">
                LITBOT · VIRTUAL TRUSTEE &amp; SERVICE AGENT
              </h2>
              <p className="text-xs text-[#4b4856]">
                Grounded in your live Form 65 estate context and web research for Canadian insolvency guidance.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#101010]">
              Household: {contextSummary.householdSize || 2}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#101010] tabular-nums">
              OSB Allowance: {formatCurrency(contextSummary.activeThreshold || 2980)}/mo
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#101010] tabular-nums">
              Docs &amp; Receipts: {receipts.length}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#101010] tabular-nums">
              Needs Review: {contextSummary.needsReviewCount || 0}
            </span>
          </div>
        </div>

        {onNavigateToReports && (
          <CleanSlateButton
            variant="dark-yellow"
            size="md"
            rightIcon={ChevronRightIcon}
            onClick={onNavigateToReports}
            className="shrink-0 self-start lg:self-center"
          >
            Open Monthly Report
          </CleanSlateButton>
        )}
      </div>

      {/* Main Chat Container */}
      <div className="bg-[#1b1825] text-white rounded-3xl border-[1.5px] border-[#010101] shadow-[5px_6px_0px_#000000] overflow-hidden flex flex-col min-h-[540px] max-h-[72vh]">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.pdf,.csv,.txt"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Quick Questions Bar */}
        <div className="px-5 py-3.5 bg-[#242031] border-b border-white/10 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#b6b3ff] mr-1">
            Ask LITbot:
          </span>
          {iceBreakers.map((q, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isSending}
              onClick={() => handleSend(q)}
              className="px-3 py-1 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-slate-200 transition cursor-pointer text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-3xl rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed space-y-1.5 ${
                  msg.sender === 'user'
                    ? 'bg-[#F9F45D] text-[#101010] border border-[#010101] font-semibold shadow-[2px_3px_0px_#010101]'
                    : 'bg-[#2c273c] text-slate-100 border border-white/10'
                }`}
              >
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {msg.attachments.map((name, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/15 text-[10px] font-bold"
                      >
                        <ClipboardIcon className="w-3 h-3" />
                        {name}
                      </span>
                    ))}
                  </div>
                )}

                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div className="space-y-1">{renderMarkdownText(msg.text)}</div>
                )}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="pt-2 mt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                    {msg.sources.map((src, sIdx) => (
                      <a
                        key={sIdx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1b1825] hover:bg-[#34314C] border border-[#b6b3ff]/35 text-[11px] font-semibold text-[#b6b3ff] hover:text-[#F9F45D] transition"
                      >
                        <span className="truncate max-w-[200px]">{src.title || src.url}</span>
                        <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
            </div>
          ))}

          {isSending && (
            <div className="flex items-start">
              <div className="bg-[#2c273c] border border-white/10 rounded-2xl px-4 py-3 text-xs text-[#b6b3ff] flex items-center gap-2">
                <SparklesIcon className="w-4 h-4 animate-spin" />
                <span>Researching your question &amp; verifying Canadian sources...</span>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Composer */}
        <div className="p-4 sm:p-5 bg-[#242031] border-t border-white/10 space-y-2.5">
          {pendingAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {pendingAttachments.map((att, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-xs text-white border border-white/15"
                >
                  <ClipboardIcon className="w-3.5 h-3.5 text-[#b6b3ff]" />
                  <span className="truncate max-w-[180px]">{att.fileName}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPendingAttachments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-slate-300 hover:text-white cursor-pointer"
                    aria-label={`Remove ${att.fileName}`}
                  >
                    <CloseIcon className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <FloatingInput
              label="Ask LITbot anything about bankruptcy, surplus limits, receipts, or Canadian services..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              wrapperClassName="flex-1"
            />

            <div className="flex items-center gap-2 shrink-0">
              <CleanSlateButton
                variant="white"
                size="lg"
                leftIcon={UploadIcon}
                onClick={() => fileInputRef.current?.click()}
                title="Attach statement, receipt, or document"
              >
                Attach
              </CleanSlateButton>

              <CleanSlateButton
                variant="yellow"
                size="lg"
                rightIcon={SendIcon}
                onClick={() => handleSend()}
                disabled={isSending || (!input.trim() && pendingAttachments.length === 0)}
              >
                Send
              </CleanSlateButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
