import { JWT } from "npm:google-auth-library@9";

// Read-only Search Console access for the SEO + GEO agent. Same service
// account, secret and property identifier as gsc-report (see CLAUDE.md:
// the verified property is the Domain property, not a URL prefix). Only the
// URL Inspection API is used here; Google's Indexing API is never called
// (its terms restrict it to JobPosting/BroadcastEvent pages).
export const GSC_PROPERTY_ID = 'sc-domain:allergy-free-travel.com';

export async function getGscAccessToken(credentialsJson: string): Promise<string> {
  let credentials: { client_email?: string; private_key?: string };
  try {
    credentials = JSON.parse(credentialsJson);
  } catch {
    throw new Error('GOOGLE_SEARCH_CONSOLE_CREDENTIALS is not valid JSON');
  }
  if (!credentials.client_email || !credentials.private_key) {
    throw new Error('GOOGLE_SEARCH_CONSOLE_CREDENTIALS is missing client_email/private_key');
  }
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/webmasters.readonly'],
  });
  const token = await client.authorize();
  if (!token.access_token) throw new Error('Google did not return an access token');
  return token.access_token;
}

export interface Inspection { url: string; verdict: string; coverageState?: string; lastCrawlTime?: string; googleCanonical?: string }

// One failed inspection never stops the run: it comes back as an ERROR verdict.
export async function inspectUrl(accessToken: string, url: string): Promise<Inspection> {
  try {
    const res = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ inspectionUrl: url, siteUrl: GSC_PROPERTY_ID }),
    });
    if (!res.ok) return { url, verdict: `ERROR ${res.status}: ${(await res.text()).slice(0, 160)}` };
    const r = (await res.json()).inspectionResult?.indexStatusResult;
    return { url, verdict: r?.verdict || 'UNKNOWN', coverageState: r?.coverageState, lastCrawlTime: r?.lastCrawlTime, googleCanonical: r?.googleCanonical };
  } catch (err) {
    return { url, verdict: `ERROR: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export interface SitemapStatus { path: string; lastSubmitted?: string; lastDownloaded?: string; isPending?: boolean; errors: number; warnings: number }

// Read-only list of the sitemaps Search Console knows for this property, with
// when Google last downloaded each and its error/warning counts. Added after
// the first live run found ~30 published guides "URL is unknown to Google"
// although they are in sitemap.xml: this tells whether Google is reading the
// sitemap at all.
export async function listSitemaps(accessToken: string): Promise<SitemapStatus[]> {
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_PROPERTY_ID)}/sitemaps`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Sitemaps API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  // deno-lint-ignore no-explicit-any
  return (data.sitemap || []).map((s: any) => ({
    path: s.path, lastSubmitted: s.lastSubmitted, lastDownloaded: s.lastDownloaded, isPending: s.isPending,
    errors: Number(s.errors) || 0, warnings: Number(s.warnings) || 0,
  }));
}
