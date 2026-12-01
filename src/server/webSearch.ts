export interface LiveWebSource {
  title: string;
  url: string;
}

interface OfficialDocDescriptor {
  title: string;
  url: string;
  keywords: string[];
  focusTerms?: string[];
}

const OFFICIAL_CANADIAN_DOCS: OfficialDocDescriptor[] = [
  {
    title: 'OSB Directive No. 11R2-2026: Surplus Income (Official 2026 Standards)',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/directive-no-11r2-2026-surplus-income',
    keywords: ['surplus', '11r2', 'threshold', 'standard', 'standards', '2026', '2025', 'income', 'allowance', 'family', 'household', 'non-discretionary'],
    focusTerms: ['2,716', "Superintendent's Standards - 2026", 'Appendix A']
  },
  {
    title: 'OSB: Bankruptcy and Surplus Income Payments',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/you-owe-money/bankruptcy-and-surplus-income-payments',
    keywords: ['surplus', 'payment', 'calculate', 'calculation', 'formula', '50%', 'directive', 'form 65']
  },
  {
    title: 'Office of the Superintendent of Bankruptcy (OSB) — Contact & Ask a Question',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/ask-osb-a-question',
    keywords: ['osb', 'contact', 'phone', 'telephone', 'call', 'number', 'email', 'website', 'superintendent', 'service centre', 'ask']
  },
  {
    title: 'OSB: Considering Bankruptcy (Bankruptcy Assistance Program & Basics)',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/you-owe-money/you-owe-money-considering-bankruptcy',
    keywords: ['bankruptcy', 'consider', 'discharge', 'creditors', 'lit', 'trustee', 'assistance program', 'duties', 'assets', 'exempt']
  },
  {
    title: 'OSB: Consumer Proposals',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/you-owe-money/you-owe-money-consumer-proposals',
    keywords: ['proposal', 'consumer proposal', 'alternative', 'settlement', 'renegotiate']
  },
  {
    title: 'OSB: Student Loans and Bankruptcy (7-Year & 5-Year Hardship Rules)',
    url: 'https://ised-isde.canada.ca/site/office-superintendent-bankruptcy/en/you-owe-money/you-owe-money-student-loans-and-bankruptcy',
    keywords: ['student', 'loan', 'osap', 'nslsc', '178', 'hardship', 'school', 'tuition']
  },
  {
    title: 'Service Canada — Main Portal & Services',
    url: 'https://www.canada.ca/en/employment-social-development/corporate/portfolio/service-canada.html',
    keywords: ['service canada', 'ei', 'employment insurance', 'sin', 'cpp', 'oas', 'passport', 'hours', 'centre', 'office']
  },
  {
    title: 'CRA: Canada Child Benefit (CCB)',
    url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/canada-child-benefit-overview.html',
    keywords: ['ccb', 'child benefit', 'child tax']
  },
  {
    title: 'CRA: GST/HST Credit & Eligibility',
    url: 'https://www.canada.ca/en/revenue-agency/services/child-family-benefits/goods-services-tax-harmonized-sales-tax-gst-hst-credit.html',
    keywords: ['gst', 'hst', 'rebate', 'gst credit', 'tax credit', 'cra']
  }
];

const ALLOWED_FETCH_HOSTS = new Set([
  'ised-isde.canada.ca',
  'www.canada.ca',
  'canada.ca',
  'laws-lois.justice.gc.ca',
  'en.wikipedia.org',
  'nominatim.openstreetmap.org',
  'api.duckduckgo.com'
]);

const pageCache = new Map<string, { text: string; fetchedAt: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.')
  ) {
    return true;
  }
  const m172 = host.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function isAllowedLiveLookupUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (isPrivateOrBlockedHost(parsed.hostname)) return false;
    return ALLOWED_FETCH_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function htmlToStructuredText(html: string): string {
  // Prefer <main>...</main> when available to avoid header navigation & footer menus
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const scopedHtml = mainMatch ? mainMatch[0] : html;

  const noScriptsOrChrome = scopedHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ');

  const withTables = noScriptsOrChrome
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|section|article|blockquote)>/gi, '\n')
    .replace(/<(td|th)[^>]*>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n');

  const stripped = withTables
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|’/gi, "'")
    .replace(/&ndash;|&mdash;|–|—/gi, '-');

  const lines = stripped
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  // Trim Canada.ca "Page details" / "Date modified" trailing block if still present
  const stopIdx = lines.findIndex((line) =>
    /^(Page details|Date modified:|Share this page|Report a problem on this page)/i.test(line)
  );
  const cleanLines = stopIdx > 5 ? lines.slice(0, stopIdx) : lines;

  return cleanLines.join('\n');
}

async function fetchAllowlistedPageText(url: string): Promise<string | null> {
  if (!isAllowedLiveLookupUrl(url)) return null;

  const cached = pageCache.get(url);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.text;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'CleanSlateLITbot/1.0 (+https://canada.ca)',
        Accept: 'text/html,application/xhtml+xml'
      },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    if (res.url && !isAllowedLiveLookupUrl(res.url)) return null;

    const rawHtml = (await res.text()).slice(0, 260000);
    const structured = htmlToStructuredText(rawHtml);
    if (!structured) return null;

    pageCache.set(url, { text: structured, fetchedAt: Date.now() });
    return structured;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function extractRelevantExcerpt(
  fullText: string,
  query: string,
  focusTerms: string[] = [],
  maxChars = 3200
): string {
  const skipIdx = fullText.indexOf('You are here');
  const body = skipIdx >= 0 ? fullText.slice(skipIdx) : fullText;

  for (const term of focusTerms) {
    // Use lastIndexOf when matching headings like "Appendix A" so we jump to the Appendix itself, not an early intro mention
    const lowerBody = body.toLowerCase();
    const lowerTerm = term.toLowerCase();
    const idx =
      lowerTerm === 'appendix a'
        ? lowerBody.lastIndexOf(lowerTerm)
        : lowerBody.indexOf(lowerTerm);
    if (idx >= 0) {
      const start = Math.max(0, idx - 300);
      return body.slice(start, start + maxChars);
    }
  }

  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 4);

  const lines = body.split('\n');
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < lines.length; i++) {
    const lineLower = lines[i].toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (lineLower.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const startLine = Math.max(0, bestIdx - 2);
  return lines.slice(startLine, startLine + 45).join('\n').slice(0, maxChars);
}

async function searchOfficialCanadianSources(
  query: string
): Promise<{ notes: string[]; sources: LiveWebSource[] }> {
  const qLower = query.toLowerCase();

  const scored = OFFICIAL_CANADIAN_DOCS.map((doc) => {
    let score = 0;
    for (const kw of doc.keywords) {
      if (qLower.includes(kw)) score += kw.includes(' ') ? 3 : 2;
    }
    return { doc, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  if (scored.length === 0) {
    return { notes: [], sources: [] };
  }

  const results = await Promise.all(
    scored.map(async ({ doc }) => {
      const pageText = await fetchAllowlistedPageText(doc.url);
      if (!pageText) return null;
      const excerpt = extractRelevantExcerpt(pageText, query, doc.focusTerms);
      return {
        title: doc.title,
        url: doc.url,
        excerpt
      };
    })
  );

  const valid = results.filter((r): r is NonNullable<typeof r> => Boolean(r));
  return {
    notes: valid.map((r) => `[LIVE OFFICIAL SOURCE: ${r.title} (${r.url})]\n${r.excerpt}`),
    sources: valid.map((r) => ({ title: r.title, url: r.url }))
  };
}

async function fetchNominatimCandidates(searchQuery: string): Promise<any[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4&q=${encodeURIComponent(
    searchQuery
  )}`;
  if (!isAllowedLiveLookupUrl(url)) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CleanSlateLITbot/1.0 (https://canada.ca)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function searchPlacesNominatim(
  query: string,
  province?: string
): Promise<{ notes: string[]; sources: LiveWebSource[] }> {
  const qLower = query.toLowerCase();
  const hasLocationIntent =
    /(where|address|location|hours|near|centre|center|office|courthouse|hospital|clinic|service canada|vancouver|toronto|calgary|edmonton|montreal|ottawa|winnipeg|victoria|halifax|downtown)/.test(
      qLower
    );

  if (!hasLocationIntent) {
    return { notes: [], sources: [] };
  }

  const cleanedPlace = query
    .replace(/^(where is|find|what is the address of|address for|hours for|locate)\s+/i, '')
    .replace(/\b(and what are (its|their|the) hours|opening hours|hours of operation)\b/gi, '')
    .replace(/[?.,!]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const condensedPlace = cleanedPlace
    .replace(/\b(the|a|an|main|primary|nearest|closest|local|in|at|near|downtown|centre|center|building|office)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const primaryQuery =
    cleanedPlace.toLowerCase().includes('canada') || !province
      ? cleanedPlace
      : `${cleanedPlace} ${province} Canada`;

  let places = await fetchNominatimCandidates(primaryQuery);
  if (places.length === 0 && condensedPlace) {
    const fallbackQuery =
      condensedPlace.toLowerCase().includes('canada') || !province
        ? condensedPlace
        : `${condensedPlace} ${province} Canada`;
    places = await fetchNominatimCandidates(fallbackQuery);
  }

  if (places.length === 0) {
    return { notes: [], sources: [] };
  }

  // Prefer downtown match if the user asked for downtown
  const wantsDowntown = /\bdowntown\b/i.test(query);
  const sortedPlaces = [...places].sort((a, b) => {
    const aDt = /\bdowntown\b/i.test(String(a.display_name || '')) ? 1 : 0;
    const bDt = /\bdowntown\b/i.test(String(b.display_name || '')) ? 1 : 0;
    return wantsDowntown ? bDt - aDt : 0;
  });

  const formatted = sortedPlaces
    .slice(0, 4)
    .map(
      (p, idx) =>
        `${idx + 1}. ${p.display_name} [lat=${p.lat}, lon=${p.lon}] (${p.type || p.class || 'location'})`
    )
    .join('\n');

  const top = sortedPlaces[0];
  const mapUrl = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(
    String(top.lat)
  )}&mlon=${encodeURIComponent(String(top.lon))}#map=16/${encodeURIComponent(
    String(top.lat)
  )}/${encodeURIComponent(String(top.lon))}`;

  return {
    notes: [
      `[LIVE LOCATION DIRECTORY LOOKUP (OpenStreetMap)]\nVerified Locations:\n${formatted}\nVerified OpenStreetMap Link: ${mapUrl}`
    ],
    sources: [{ title: `Map & Address: ${top.name || condensedPlace || cleanedPlace}`, url: mapUrl }]
  };
}

function buildCompactTopicQuery(query: string): string {
  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'how', 'does', 'did',
    'can', 'could', 'would', 'should', 'will', 'may', 'might', 'is', 'are', 'was', 'were',
    'be', 'been', 'being', 'have', 'has', 'had', 'do', 'the', 'a', 'an', 'and', 'or', 'but',
    'if', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about', 'into',
    'whether', 'explain', 'tell', 'me', 'my', 'your', 'our', 'their', 'this', 'that', 'safe'
  ]);

  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));

  return tokens.slice(0, 5).join(' ').trim();
}

async function searchDuckDuckGoInstant(
  query: string
): Promise<{ notes: string[]; sources: LiveWebSource[] }> {
  const topicQ = buildCompactTopicQuery(query) || query.slice(0, 100);
  if (!topicQ) return { notes: [], sources: [] };

  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
    topicQ
  )}&format=json&no_html=1&skip_disambig=1`;
  if (!isAllowedLiveLookupUrl(url)) return { notes: [], sources: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CleanSlateLITbot/1.0' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return { notes: [], sources: [] };

    const data: any = await res.json();
    const abstract = String(data?.AbstractText || data?.Answer || '').trim();
    const abstractUrl = String(data?.AbstractURL || '').trim();
    if (!abstract) return { notes: [], sources: [] };

    const heading = String(data?.Heading || topicQ);
    const notes = [
      `[REFERENCE SUMMARY: ${heading}${abstractUrl ? ` (${abstractUrl})` : ''}]\n${abstract.slice(0, 1200)}`
    ];
    const sources: LiveWebSource[] =
      abstractUrl && /^https?:\/\//i.test(abstractUrl)
        ? [{ title: `${heading} — ${data?.AbstractSource || 'Reference'}`, url: abstractUrl }]
        : [];
    return { notes, sources };
  } catch {
    clearTimeout(timer);
    return { notes: [], sources: [] };
  }
}

async function searchWikipedia(
  query: string
): Promise<{ notes: string[]; sources: LiveWebSource[] }> {
  const cleanQ = buildCompactTopicQuery(query) || query.replace(/[?]+$/g, '').trim().slice(0, 100);
  if (!cleanQ) return { notes: [], sources: [] };

  const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=2&srsearch=${encodeURIComponent(
    cleanQ
  )}`;
  if (!isAllowedLiveLookupUrl(searchUrl)) return { notes: [], sources: [] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': 'CleanSlateLITbot/1.0' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return { notes: [], sources: [] };

    const data: any = await res.json();
    const hits: any[] = data?.query?.search || [];
    if (hits.length === 0) return { notes: [], sources: [] };

    const topTitles = hits.map((h) => String(h.title || '')).filter(Boolean);
    if (topTitles.length === 0) return { notes: [], sources: [] };

    const extractUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&format=json&titles=${encodeURIComponent(
      topTitles.join('|')
    )}`;
    const extRes = await fetch(extractUrl, {
      headers: { 'User-Agent': 'CleanSlateLITbot/1.0' }
    });
    if (!extRes.ok) return { notes: [], sources: [] };

    const extData: any = await extRes.json();
    const pages = Object.values(extData?.query?.pages || {}) as any[];
    const notes: string[] = [];
    const sources: LiveWebSource[] = [];

    for (const pg of pages.slice(0, 2)) {
      if (!pg?.title || !pg?.extract) continue;
      const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
        String(pg.title).replace(/\s+/g, '_')
      )}`;
      notes.push(
        `[REFERENCE ARTICLE: ${pg.title} (${pageUrl})]\n${String(pg.extract).slice(0, 1400)}`
      );
      sources.push({ title: `${pg.title} — Wikipedia`, url: pageUrl });
    }

    return { notes, sources };
  } catch {
    clearTimeout(timer);
    return { notes: [], sources: [] };
  }
}

export async function gatherLiveWebResearch(
  prompt: string,
  province?: string
): Promise<{ researchBlock: string; sources: LiveWebSource[] }> {
  const [official, places] = await Promise.all([
    searchOfficialCanadianSources(prompt),
    searchPlacesNominatim(prompt, province)
  ]);

  let allNotes = [...official.notes, ...places.notes];
  let allSources = [...official.sources, ...places.sources];

  if (allSources.length === 0) {
    const [wiki, ddg] = await Promise.all([
      searchWikipedia(prompt),
      searchDuckDuckGoInstant(prompt)
    ]);
    allNotes = [...wiki.notes, ...ddg.notes];
    allSources = [...wiki.sources, ...ddg.sources];
  }

  return {
    researchBlock: allNotes.length > 0 ? allNotes.join('\n\n') : '',
    sources: allSources.slice(0, 5)
  };
}
