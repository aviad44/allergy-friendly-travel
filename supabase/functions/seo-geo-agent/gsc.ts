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

export interface Inspection { url: string; verdict: string; coverageState?: string; lastCrawlTime?: string }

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
    return { url, verdict: r?.verdict || 'UNKNOWN', coverageState: r?.coverageState, lastCrawlTime: r?.lastCrawlTime };
  } catch (err) {
    return { url, verdict: `ERROR: ${err instanceof Error ? err.message : String(err)}` };
  }
}
