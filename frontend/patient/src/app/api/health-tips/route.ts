// Server route for the home hero tips: English summaries from MedlinePlus (US National Library of Medicine).
// Called by the browser when the home page opens. The server fetches from NLM and caches the result for 12 hours
// (NLM asks for 12 to 24 h). No key is needed. Only English text and a source link come from here.
// Arabic is never taken from this source: it always comes from the approved list in health-tips.ts.
// Non-diagnostic terms only. Wording of each summary is NLM's, so the app shows one sentence with a link to the full page.

export const revalidate = 43200;

const ENDPOINT = 'https://wsearch.nlm.nih.gov/ws/query';
const CACHE_SECONDS = 43200;

// One MedlinePlus search term per approved tip id. Check on the clinic's machine that each term returns a general topic.
const SEARCH_TERMS: Record<string, string> = {
  water: 'water',
  walk: 'exercise',
  sleep: 'sleep',
  checkup: 'preventive health care',
};

export type TipSummary = {
  id: string;
  summaryEn: string | null;
  sourceUrl: string | null;
};

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function firstSentence(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const match = clean.match(/^.*?[.!?](\s|$)/);
  const sentence = (match ? match[0] : clean).trim();
  return sentence.length > 220 ? `${sentence.slice(0, 217).trimEnd()}...` : sentence;
}

async function fetchSummary(id: string, term: string): Promise<TipSummary> {
  const empty: TipSummary = { id, summaryEn: null, sourceUrl: null };
  const url = `${ENDPOINT}?db=healthTopics&term=${encodeURIComponent(term)}&retmax=1&tool=clinic-reservation`;
  try {
    const res = await fetch(url, { next: { revalidate: CACHE_SECONDS } });
    if (!res.ok) return empty;
    const xml = await res.text();
    const link = xml.match(/<document[^>]*\burl="([^"]+)"/);
    const full = xml.match(/<content name="FullSummary">([\s\S]*?)<\/content>/);
    const summary = full ? firstSentence(decodeEntities(full[1]).replace(/<[^>]+>/g, ' ')) : null;
    return { id, summaryEn: summary || null, sourceUrl: link ? link[1] : null };
  } catch {
    return empty;
  }
}

export async function GET() {
  const results = await Promise.all(
    Object.entries(SEARCH_TERMS).map(([id, term]) => fetchSummary(id, term)),
  );
  return Response.json(results, {
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=43200' },
  });
}
