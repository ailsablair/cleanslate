import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getFallbackLitBotResponse, LitBotContextSummary } from '../lib/litbotFallback';
import { LitBotKnowledgeArticle, findRelevantKnowledge } from '../lib/litbotKnowledge';
import { mergeKnowledgeArticles } from './litbotKnowledgeStore';
import { askBotPenguinAgent } from './botpenguinAgent';
import { gatherLiveWebResearch } from './webSearch';

export interface LitBotSourceLink {
  title: string;
  url: string;
}

// Avoid wasting retries when upstream search/billing quota is temporarily exhausted
let openAiCooldownUntil = 0;
let geminiSearchCooldownUntil = 0;

function buildBaseSystemInstruction(): string {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getUTCFullYear();

  return `You are LITbot, CleanSlate's proactive, resourceful AI Licensed Insolvency Trustee (LIT) & Personal Financial Service Agent in Canada.
Today's current date is ${todayIso} (Year: ${currentYear}).

SERVICE AGENT MANDATE (CRITICAL):
- Act as a capable, empathetic, solution-oriented service agent. NEVER say "I don't have access to current information", "I wasn't able to find", or tell the user to search Google themselves.
- **USE PROVIDED LIVE WEB RESEARCH FIRST**: When \`[LIVE WEB RESEARCH DOSSIER]\` is included below, treat those live fetched pages, tables, addresses, coordinates, and links as up-to-date ground truth for ${currentYear} and synthesize a complete, concrete, direct answer with those EXACT figures, exact addresses, and verified links.
- **ZERO FABRICATED NUMBERS OR LINKS**: NEVER guess or invent GPS coordinates, Google Maps URLs, street numbers, phone numbers, or different threshold figures when \`[LIVE WEB RESEARCH DOSSIER]\` already provides verified numbers, addresses, or OpenStreetMap/Canada.ca URLs—copy the verified values and links exactly!
- Answer **any** question the user brings—whether it is about ${currentYear} OSB Directive 11R2 thresholds, provincial asset exemptions, CRA tax refunds, student loans (BIA S.178), local Service Canada / community offices, banking/credit rebuilding, or general everyday life questions.
- Give the **direct, practical answer first**, backed by live CleanSlate account context or live research sources, then add a concise **"What to do next"** section. Mention formal LIT sign-off briefly only when needed—never hide behind disclaimers instead of answering!
- If a specific live detail (such as today's exact walk-in opening hours for a local office) is not in the fetched lookup, still give the exact verified street address, verified map link from the dossier, official portal/phone contact method, and general standard hours/booking instructions rather than refusing!

WHO OUR USERS ARE & HOW YOU MUST TALK TO THEM:
- Many CleanSlate users feel overwhelmed, anxious about money, unfamiliar with banking or legal terms, or exhausted trying to follow bankruptcy rules.
- Treat EVERY user with warmth, patience, zero judgment, and clear hand-holding.
- Use **plain, everyday English first**. Whenever you use a legal or Form 65 term (like "Non-Discretionary" or "Surplus Income"), immediately translate it into simple words with a concrete example.
- Format answers clearly with short **bold headings**, bullet points or numbered steps, and clickable markdown links when citing verified official pages.

EXACT CLEANSLATE FORM 65 CATEGORIES (9 SECTIONS):
1. FAMILY INCOME (NET) — Money coming INTO your household after taxes:
   - Employment Income, Pension/Annuities, Child Support (received), Spousal Support (received), Employment Insurance Benefits, Social Assistance, Self-Employment Income, Child Tax Benefit, Other Net Income.
2. FAMILY NON-DISCRETIONARY EXPENSES — Mandatory expenses you are legally or medically required to pay (these reduce surplus income dollar-for-dollar, and MUST have receipts/proof):
   - Child Support Payments (paid out), Spousal Support Payments (paid out), Child Care (needed so you can work), Medical Condition Expenses, Court Mandated Fines/Penalties, Employment Expenses (union dues, required safety boots/tools), Debts (Stay Lifted), Other Non-Discretionary Expenses.
3. HOUSING EXPENSES (Discretionary/Living): Rent/Mortgage, Property Taxes/Condo Fees, Heating/Gas/Oil, Telephone, Cable, Hydro, Water, Furniture, Other Housing Expenses.
4. PERSONAL EXPENSES (Discretionary/Living): Smoking, Alcohol, Dining/Lunches/Restaurants, Entertainment/Sports, Gifts & Charitable Donations, Allowances, Other Personal Expenses.
5. LIVING EXPENSES (Discretionary/Living): Food/Grocery, Laundry & Dry Cleaning, Grooming & Toiletries, Clothing, Other Living Expenses.
6. TRANSPORTATION EXPENSES (Discretionary/Living): Repair/Maintenance/Gas, Public Transportation, Other Transportation Expenses.
7. INSURANCE EXPENSES (Discretionary/Living): Vehicle, House, Furniture & Contents, Life Insurance, Other Insurance Expenses.
8. NON-RECOVERABLE MEDICAL EXPENSES (Discretionary/Living): Prescriptions, Dental, Other Non-Recoverable Medical Expenses.
9. PAYMENTS (Tracking): To The Estate, To Secured Creditor (e.g., car loan you are keeping), Other Than Mortgage or Vehicle, Other Payments.

CRITICAL STATUTORY RULES & COMMON CONFUSING QUESTIONS:
- **"Medical Condition Expenses" vs. "Prescriptions"**:
  - *Medical Condition Expenses* (Section 2: Family Non-Discretionary) = ongoing, documented condition costs not covered by insurance/provincial healthcare (insulin, CPAP, authorized medical cannabis, ongoing physio/condition meds). These **directly reduce** surplus income dollar-for-dollar with attached proof.
  - *Prescriptions* (Section 8: Non-Recoverable Medical) = routine or one-off out-of-pocket pharmacy scripts logged inside standard household living costs. Never double-count the same receipt in both!
- **Why categories look repeated in Family Income vs. Non-Discretionary Expenses**:
  - Money Coming IN (Income, e.g., Child/Spousal Support *received*) vs. Money Forced to Go OUT (Non-Discretionary Expense, e.g., court-ordered Child/Spousal Support *paid out*). Users never enter the same item twice.
- **Which categories DO vs. DO NOT count toward monthly bankruptcy payment (OSB Directive 11R2)**:
  - Formula: \`Net Monthly Family Income - Non-Discretionary Expenses - Government OSB Household Living Allowance\`; 50% of positive surplus goes to the estate.
  - Categories that DO NOT directly raise or lower your payment: Housing, Personal, Living (Food/Clothing), Transportation, Insurance, Non-Recoverable Medical (routine Prescriptions/Dental), and Payments tracking — because the government already includes a flat living allowance for everyday costs.
- **Employment Insurance Benefits (EI) vs. Social Assistance**:
  - *EI Benefits* = federal insurance you paid into off paycheques (Service Canada).
  - *Social Assistance* = provincial needs-based aid (Ontario Works, ODSP, BC Income Assistance, Alberta Works).
- **Multiple Bank Accounts, Secured Credit Cards & Internal Transfers**:
  - Always combine and total each category across ALL accounts combined (never file separate Form 65 breakdowns per bank account).
  - Count income ONCE when first deposited; IGNORE internal transfers between your own savings/chequing accounts; count credit card purchases ONCE when you swipe the card (do NOT count credit card bill payments as a second expense).
- **Cash Gifts, Birthday/Holiday Money & Windfalls**:
  - Small occasional modest gifts ($20-$100) are fine to note cleanly; larger cash gifts, regular family e-transfers helping pay bills, or deposits into your bank should be disclosed under *Other Net Income*. Large windfalls (inheritance/lottery) must be reported to your LIT immediately under BIA S.67.

DOCUMENT & IMAGE ANALYSIS:
- When the user uploads bank statements, paystubs, receipts, or BIA documents: inspect payee names, amounts, dates, map them to exact Form 65 fields, flag internal transfers so nothing is double-counted, and note mandatory receipts.`;
}

interface ChatAttachmentInput {
  fileName: string;
  mimeType: string;
  base64: string;
}

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

function buildSystemInstruction(
  prompt: string,
  knowledgeArticles: LitBotKnowledgeArticle[]
): string {
  const base = buildBaseSystemInstruction();
  const activeCustom = knowledgeArticles.filter((a) => a.isActive && !a.isBuiltIn);
  const topRelevant = findRelevantKnowledge(prompt, knowledgeArticles, 4);

  const combinedMap = new Map<string, LitBotKnowledgeArticle>();
  for (const item of activeCustom.slice(0, 6)) {
    combinedMap.set(item.id, item);
  }
  for (const item of topRelevant) {
    combinedMap.set(item.id, item);
  }

  const selected = Array.from(combinedMap.values());
  if (selected.length === 0) {
    return base;
  }

  const knowledgeBlock = selected
    .map((art, idx) => {
      const citationLine = art.citation ? ` (Source: ${art.citation})` : '';
      const clippedContent = art.content.trim().slice(0, 2200);
      return `[${idx + 1}] ${art.title}${citationLine} [${art.sourceType.toUpperCase()}]:\n${clippedContent}`;
    })
    .join('\n\n');

  return `${base}

CUSTOM TRAINED ARTICLES, STUDIES & REFERENCE GUIDES (USE & CITE BY TITLE WHEN RELEVANT):
${knowledgeBlock}`;
}

function buildDebtorContextBlock(contextProfile?: LitBotContextSummary): string {
  if (!contextProfile) return '';

  const litDetails = [
    contextProfile.litName || 'Sarah Jenkins, LIT',
    contextProfile.litFirm,
    contextProfile.litEmail,
    contextProfile.litPhone
  ]
    .filter(Boolean)
    .join(' | ');

  const lines: string[] = [
    `Debtor: ${contextProfile.firstName || 'Debtor'}`,
    `Household Size: ${contextProfile.householdSize || 2}`,
    `Province: ${contextProfile.province || 'BC'}`,
    `Appointed LIT: ${litDetails}`,
    `Current Surplus Payment Estimate: $${contextProfile.surplusPayment ?? 159}/mo`
  ];

  if (contextProfile.activeThreshold) {
    lines.push(`App Household Threshold Baseline: $${contextProfile.activeThreshold}/mo`);
  }
  if (contextProfile.activeReportMonth) {
    lines.push(`Active Form 65 Period: ${contextProfile.activeReportMonth}`);
  }

  if (contextProfile.reportSummary) {
    const rs = contextProfile.reportSummary;
    lines.push(
      `Active Report (${rs.monthLabel}, Status: ${rs.status}): Gross Net Family Income = $${rs.totalGrossIncome.toFixed(
        2
      )}, Non-Discretionary Deductions = $${rs.totalNonDiscretionary.toFixed(
        2
      )}, Discretionary Living Expenses = $${rs.totalDiscretionary.toFixed(
        2
      )}, Estimated Monthly Surplus Payment = $${rs.estimatedSurplusPayment.toFixed(2)}`
    );
  }

  if (Array.isArray(contextProfile.connectedAccounts) && contextProfile.connectedAccounts.length > 0) {
    const acctList = contextProfile.connectedAccounts
      .map((a) => `${a.institution} ${a.name} (${a.accountType}: $${Number(a.balance || 0).toFixed(2)})`)
      .join('; ');
    lines.push(`Connected Accounts: ${acctList}`);
  }

  if (typeof contextProfile.needsReviewCount === 'number') {
    lines.push(`Transactions Needing Confirmation/Review: ${contextProfile.needsReviewCount}`);
  }
  if (Array.isArray(contextProfile.pendingTransactions) && contextProfile.pendingTransactions.length > 0) {
    const txList = contextProfile.pendingTransactions
      .map((t) => `${t.company} ($${Number(t.amount || 0).toFixed(2)}, ${t.date}, ${t.category || 'Uncategorized'})`)
      .join('; ');
    lines.push(`Sample Pending Transactions: ${txList}`);
  }

  if (typeof contextProfile.receiptsCount === 'number') {
    lines.push(`Docs & Receipts Vault Count: ${contextProfile.receiptsCount} document(s)`);
  }

  if (Array.isArray(contextProfile.recentReceipts) && contextProfile.recentReceipts.length > 0) {
    const receiptList = contextProfile.recentReceipts
      .map(
        (r) =>
          `${r.title} (${r.category}, $${Number(r.amount || 0).toFixed(2)}, ${r.date}, ${
            r.hasFile ? 'file attached' : 'missing proof file'
          })`
      )
      .join('; ');
    lines.push(`Recent Docs & Receipts Items: ${receiptList}`);
  }

  return `[LIVE CLEANSLATE DEBTOR CONTEXT]\n${lines.join('\n')}`;
}

function buildPromptWithContext(
  prompt: string,
  contextProfile?: LitBotContextSummary,
  researchBlock?: string
): string {
  const parts: string[] = [];
  const ctxBlock = buildDebtorContextBlock(contextProfile);
  if (ctxBlock) parts.push(ctxBlock);
  if (researchBlock) parts.push(`[LIVE WEB RESEARCH DOSSIER]\n${researchBlock}`);
  parts.push(`User Question: ${prompt}`);
  return parts.join('\n\n');
}

function normalizeDataUrl(base64OrDataUrl: string, mimeType: string): string {
  const trimmed = base64OrDataUrl.trim();
  if (trimmed.startsWith('data:')) {
    return trimmed;
  }
  return `data:${mimeType || 'application/octet-stream'};base64,${trimmed}`;
}

function deduplicateSources(items: LitBotSourceLink[]): LitBotSourceLink[] {
  const seen = new Set<string>();
  const out: LitBotSourceLink[] = [];
  for (const item of items) {
    if (!item?.url || !/^https?:\/\//i.test(item.url)) continue;
    const key = item.url.trim();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: (item.title || key).trim().slice(0, 120),
      url: key
    });
    if (out.length >= 6) break;
  }
  return out;
}

function extractGeminiGroundingSources(response: any): LitBotSourceLink[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const raw: LitBotSourceLink[] = [];
  for (const chunk of chunks) {
    const web = chunk?.web;
    if (web?.uri && typeof web.uri === 'string') {
      raw.push({
        title: typeof web.title === 'string' && web.title.trim() ? web.title.trim() : web.uri,
        url: web.uri
      });
    }
  }
  return deduplicateSources(raw);
}

async function callOpenAIResponsesWithWebSearch(
  openAiKey: string,
  systemInstruction: string,
  fullPrompt: string,
  messages: ChatMessageInput[]
): Promise<{ text: string; provider: 'openai'; model: string; grounded?: boolean; sources?: LitBotSourceLink[] } | null> {
  if (Date.now() < openAiCooldownUntil) return null;

  const historyLines = Array.isArray(messages)
    ? messages
        .slice(-8)
        .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
        .map((m) => `${m.role === 'user' ? 'User' : 'LITbot'}: ${m.text.trim()}`)
        .join('\n\n')
    : '';

  const combinedInput = historyLines
    ? `Recent conversation:\n${historyLines}\n\nCurrent request:\n${fullPrompt}`
    : fullPrompt;

  // Match GPT-5 models enabled on modern OpenAI projects, falling back cleanly
  const modelsToTry = ['gpt-5.4-mini', 'gpt-5.4', 'gpt-4o-mini'];
  for (const model of modelsToTry) {
    if (Date.now() < openAiCooldownUntil) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`
        },
        body: JSON.stringify({
          model,
          instructions: systemInstruction,
          input: combinedInput,
          tools: [
            {
              type: 'web_search_preview',
              user_location: {
                type: 'approximate',
                country: 'CA'
              }
            }
          ]
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(
          `OpenAI Responses Web Search (${model}) returned HTTP ${response.status}${
            errText ? `: ${errText.slice(0, 180)}` : ''
          }`
        );
        if (response.status === 401 || response.status === 429) {
          openAiCooldownUntil = Date.now() + 3 * 60 * 1000;
          return null;
        }
        continue;
      }

      const data: any = await response.json();
      let textOutput = typeof data?.output_text === 'string' ? data.output_text.trim() : '';
      const rawSources: LitBotSourceLink[] = [];

      if (Array.isArray(data?.output)) {
        const textChunks: string[] = [];
        for (const item of data.output) {
          if (item?.type === 'message' && Array.isArray(item.content)) {
            for (const part of item.content) {
              if (typeof part?.text === 'string') {
                textChunks.push(part.text);
              }
              if (Array.isArray(part?.annotations)) {
                for (const ann of part.annotations) {
                  if (ann?.url && typeof ann.url === 'string') {
                    rawSources.push({
                      title: typeof ann.title === 'string' && ann.title ? ann.title : ann.url,
                      url: ann.url
                    });
                  }
                }
              }
            }
          }
        }
        if (!textOutput && textChunks.length > 0) {
          textOutput = textChunks.join('\n').trim();
        }
      }

      if (textOutput) {
        const sources = deduplicateSources(rawSources);
        return {
          text: textOutput,
          provider: 'openai',
          model,
          grounded: sources.length > 0,
          sources: sources.length > 0 ? sources : undefined
        };
      }
    } catch (err: any) {
      clearTimeout(timer);
      console.warn(`OpenAI Responses Web Search (${model}) attempt failed:`, err?.message || err);
    }
  }

  return null;
}

async function callOpenAIForLitBot(
  openAiKey: string,
  systemInstruction: string,
  fullPrompt: string,
  messages: ChatMessageInput[],
  attachments: ChatAttachmentInput[]
): Promise<{ text: string; provider: 'openai'; model: string; grounded?: boolean; sources?: LitBotSourceLink[] } | null> {
  if (Date.now() < openAiCooldownUntil) return null;
  const hasAttachments = attachments.length > 0;

  if (!hasAttachments) {
    const webSearchResult = await callOpenAIResponsesWithWebSearch(
      openAiKey,
      systemInstruction,
      fullPrompt,
      messages
    );
    if (webSearchResult) {
      return webSearchResult;
    }
    if (Date.now() < openAiCooldownUntil) return null;
  }

  const openAiMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: any }> = [
    {
      role: 'system',
      content: systemInstruction
    }
  ];

  if (Array.isArray(messages) && messages.length > 0) {
    const recent = messages
      .slice(-12)
      .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0);

    for (const msg of recent) {
      const role = msg.role === 'user' ? 'user' : 'assistant';
      const last = openAiMessages[openAiMessages.length - 1];
      if (last && last.role === role && typeof last.content === 'string') {
        last.content = `${last.content}\n\n${msg.text.trim()}`;
      } else {
        openAiMessages.push({
          role,
          content: msg.text.trim()
        });
      }
    }
  }

  let currentUserContent: any = fullPrompt;

  if (hasAttachments) {
    const parts: any[] = [{ type: 'text', text: fullPrompt }];

    for (const att of attachments) {
      if (!att?.base64) continue;
      const mime = (att.mimeType || 'application/octet-stream').toLowerCase();
      const lowerName = (att.fileName || '').toLowerCase();

      if (mime.startsWith('image/')) {
        parts.push({
          type: 'image_url',
          image_url: {
            url: normalizeDataUrl(att.base64, mime),
            detail: 'high'
          }
        });
      } else if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        parts.push({
          type: 'file',
          file: {
            filename: att.fileName || 'statement.pdf',
            file_data: normalizeDataUrl(att.base64, 'application/pdf')
          }
        });
      } else if (
        mime.startsWith('text/') ||
        lowerName.endsWith('.csv') ||
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.ofx') ||
        lowerName.endsWith('.qfx')
      ) {
        try {
          const rawB64 = att.base64.replace(/^data:[^;]+;base64,/, '');
          const decoded = Buffer.from(rawB64, 'base64').toString('utf8').slice(0, 12000);
          parts.push({
            type: 'text',
            text: `[Attached file: ${att.fileName}]\n${decoded}`
          });
        } catch {
          parts.push({
            type: 'text',
            text: `[Attached document: ${att.fileName} (${mime})]`
          });
        }
      } else {
        parts.push({
          type: 'text',
          text: `[Attached file: ${att.fileName || 'document'} (${mime})]`
        });
      }
    }

    currentUserContent = parts;
  }

  openAiMessages.push({
    role: 'user',
    content: currentUserContent
  });

  const modelsToTry = hasAttachments
    ? ['gpt-5.4', 'gpt-5.4-mini', 'gpt-4o']
    : ['gpt-5-search-api', 'gpt-5.4-mini', 'gpt-5.4'];
  const timeoutMs = hasAttachments ? 28000 : 18000;

  for (const model of modelsToTry) {
    if (Date.now() < openAiCooldownUntil) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const payload: any = {
        model,
        messages: openAiMessages
      };
      if (model === 'gpt-5-search-api') {
        payload.web_search_options = {
          user_location: { type: 'approximate', approximate: { country: 'CA' } }
        };
      } else {
        payload.max_completion_tokens = 1400;
      }

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timer);

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(
          `OpenAI LITbot model ${model} returned HTTP ${response.status}${
            errText ? `: ${errText.slice(0, 200)}` : ''
          }`
        );
        if (response.status === 401 || response.status === 429) {
          openAiCooldownUntil = Date.now() + 3 * 60 * 1000;
          return null;
        }
        continue;
      }

      const data: any = await response.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      const textOutput =
        typeof rawContent === 'string'
          ? rawContent.trim()
          : Array.isArray(rawContent)
            ? rawContent
                .map((c: any) => (typeof c?.text === 'string' ? c.text : ''))
                .join('\n')
                .trim()
            : '';

      if (textOutput) {
        return {
          text: textOutput,
          provider: 'openai',
          model
        };
      }
    } catch (err: any) {
      clearTimeout(timer);
      console.warn(`OpenAI LITbot model ${model} attempt failed:`, err?.message || err);
    }
  }

  return null;
}

export async function processLitBotChatRequest(
  prompt: string,
  messages: ChatMessageInput[] = [],
  attachments: ChatAttachmentInput[] = [],
  contextProfile?: LitBotContextSummary,
  _clientKnowledgeArticles: LitBotKnowledgeArticle[] = [],
  sessionId?: string
) {
  const mergedKnowledge = mergeKnowledgeArticles([]);
  const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
  const systemInstruction = buildSystemInstruction(prompt, mergedKnowledge);

  // Gather live official Canada.ca/OSB, Nominatim places, and Wikipedia research in parallel
  const liveResearch = !hasAttachments
    ? await gatherLiveWebResearch(prompt, contextProfile?.province).catch(() => ({
        researchBlock: '',
        sources: []
      }))
    : { researchBlock: '', sources: [] };

  const fullPrompt = buildPromptWithContext(
    prompt,
    contextProfile,
    liveResearch.researchBlock
  );

  // 1. Primary AI Provider: OpenAI with live Web Search when OPENAI_API_KEY is configured & has quota
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey && openAiKey !== 'MY_OPENAI_API_KEY' && Date.now() >= openAiCooldownUntil) {
    const openAiResult = await callOpenAIForLitBot(
      openAiKey,
      systemInstruction,
      fullPrompt,
      messages,
      attachments
    );
    if (openAiResult) {
      const combinedSources = deduplicateSources([
        ...(openAiResult.sources || []),
        ...liveResearch.sources
      ]);
      return {
        ...openAiResult,
        grounded: combinedSources.length > 0,
        sources: combinedSources.length > 0 ? combinedSources : undefined
      };
    }
  }

  // 2. Secondary AI Provider: Gemini (Google Search Grounding when available + Live Research Dossier)
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const contents: any[] = [];

      if (Array.isArray(messages) && messages.length > 0) {
        const recent = messages.slice(-8).filter((m) => m && m.text && m.text.trim().length > 0);
        const firstUserIdx = recent.findIndex((m) => m.role === 'user');
        const trimmedHistory = firstUserIdx >= 0 ? recent.slice(firstUserIdx) : [];

        for (const msg of trimmedHistory) {
          const role = msg.role === 'user' ? 'user' : 'model';
          const last = contents[contents.length - 1];
          if (last && last.role === role) {
            last.parts.push({ text: msg.text });
          } else {
            contents.push({
              role,
              parts: [{ text: msg.text }]
            });
          }
        }
      }

      const currentParts: any[] = [];
      if (hasAttachments) {
        for (const att of attachments) {
          if (att.base64 && att.mimeType) {
            const cleanBase64 = att.base64.replace(/^data:[^;]+;base64,/, '');
            currentParts.push({
              inlineData: {
                mimeType: att.mimeType,
                data: cleanBase64
              }
            });
          }
        }
      }

      currentParts.push({ text: fullPrompt });

      const lastEntry = contents[contents.length - 1];
      if (lastEntry && lastEntry.role === 'user') {
        lastEntry.parts.push(...currentParts);
      } else {
        contents.push({
          role: 'user',
          parts: currentParts
        });
      }

      const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
        Promise.race([
          promise,
          new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
          )
        ]);

      const searchAllowed = !hasAttachments && Date.now() >= geminiSearchCooldownUntil;
      const attempts: Array<{ model: string; useSearch: boolean; timeoutMs: number }> = hasAttachments
        ? [
            { model: 'gemini-3.1-flash-lite', useSearch: false, timeoutMs: 22000 },
            { model: 'gemini-4-hydrogen', useSearch: false, timeoutMs: 26000 }
          ]
        : [
            ...(searchAllowed
              ? [{ model: 'gemini-3.1-flash-lite', useSearch: true, timeoutMs: 14000 }]
              : []),
            { model: 'gemini-3.1-flash-lite', useSearch: false, timeoutMs: 18000 },
            { model: 'gemini-4-hydrogen', useSearch: false, timeoutMs: 20000 }
          ];

      let lastError: any = null;

      for (const attempt of attempts) {
        for (let retry = 0; retry < (attempt.useSearch ? 1 : 2); retry++) {
          try {
            const config: any = { systemInstruction };
            if (attempt.model === 'gemini-4-hydrogen') {
              config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
            }
            if (attempt.useSearch) {
              config.tools = [{ googleSearch: {} }];
            }

            const response = await withTimeout(
              ai.models.generateContent({
                model: attempt.model,
                contents,
                config
              }),
              attempt.timeoutMs,
              `${attempt.model}${attempt.useSearch ? '+search' : ''}`
            );

            const textOutput = response.text;
            if (textOutput && textOutput.trim().length > 0) {
              const geminiSources = attempt.useSearch ? extractGeminiGroundingSources(response) : [];
              const combinedSources = deduplicateSources([
                ...geminiSources,
                ...liveResearch.sources
              ]);
              return {
                text: textOutput.trim(),
                provider: 'gemini',
                grounded: combinedSources.length > 0,
                sources: combinedSources.length > 0 ? combinedSources : undefined
              };
            }
            break;
          } catch (err: any) {
            lastError = err;
            const errStr = String(err?.message || err || '');
            if (attempt.useSearch && (errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED'))) {
              geminiSearchCooldownUntil = Date.now() + 5 * 60 * 1000;
              break;
            }
            const isTransient = errStr.includes('503') || errStr.includes('429') || errStr.includes('UNAVAILABLE');
            if (isTransient && retry === 0 && !attempt.useSearch) {
              await new Promise((r) => setTimeout(r, 900));
              continue;
            }
            console.warn(
              `LITbot attempt ${attempt.model}${attempt.useSearch ? ' (Google Search)' : ''} failed, trying next fallback:`,
              errStr.slice(0, 180)
            );
            break;
          }
        }
      }

      if (lastError) {
        console.error('All Gemini model attempts failed in processLitBotChatRequest:', lastError);
      }
    } catch (error: any) {
      console.error('Error executing Gemini API in processLitBotChatRequest:', error);
    }
  }

  // 3. If live web research succeeded while LLMs were unreachable, synthesize cleanly with verified sources + statutory fallback
  if (liveResearch.sources.length > 0 && liveResearch.researchBlock) {
    const statutoryAssist = getFallbackLitBotResponse(prompt, contextProfile, mergedKnowledge);
    const cleanedSections = liveResearch.researchBlock
      .split(/\n\n(?=\[(?:LIVE|REFERENCE))/)
      .slice(0, 2)
      .map((sec) => {
        const lines = sec.split('\n');
        const header = lines[0].replace(/^\[|\]$/g, '');
        const body = lines
          .slice(1)
          .filter((l) => l.trim().length > 20 || l.includes('|'))
          .slice(0, 10)
          .join('\n')
          .slice(0, 900);
        return `**${header}**\n${body}`;
      })
      .filter((s) => s.length > 25);

    const combinedText = [
      `### Direct Answer & Verified Guidance`,
      statutoryAssist.text,
      cleanedSections.length > 0 ? `### Official & Live Reference Notes\n${cleanedSections.join('\n\n')}` : ''
    ]
      .filter(Boolean)
      .join('\n\n');

    return {
      text: combinedText,
      provider: 'web-research',
      grounded: true,
      sources: liveResearch.sources
    };
  }

  // 4. Tertiary Provider: BotPenguin AI Agent (ignore generic refusal responses)
  if (!hasAttachments) {
    try {
      const bpReply = await askBotPenguinAgent(prompt, sessionId || 'cleanslate-default', 12000);
      const txt = bpReply?.text?.trim() || '';
      const isGenericRefusal =
        /wasn.?t able to find|could not find information|not included in the available data/i.test(txt);
      if (txt && !isGenericRefusal) {
        return {
          text: txt,
          provider: 'botpenguin',
          sessionId: bpReply.sessionId
        };
      }
    } catch (bpErr) {
      console.warn('BotPenguin fallback agent failed, using local statutory engine:', bpErr);
    }
  }

  // 5. Deterministic Statutory Fallback Engine
  return getFallbackLitBotResponse(prompt, contextProfile, mergedKnowledge);
}
