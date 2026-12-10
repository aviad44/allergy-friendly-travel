// Instagram research for the weekly content plan (2026-12-10, owner asked to
// grow the Instagram account without being involved).
//
// READ-ONLY. Uses the same Page token social-poster already publishes with:
//   - our own account: profile (username, bio link, followers) and recent
//     posts with like/comment counts, to see which format and posting time
//     works for us
//   - Business Discovery (GET /{our-ig-id}?fields=business_discovery...):
//     public profile + recent posts of a short list of leading food-allergy /
//     celiac travel accounts (only Business/Creator accounts answer; others
//     are reported as skipped)
// From that it derives: trending niche hashtags, destinations and themes
// those accounts post about, which post format earns the most engagement,
// and a short list of their recent top posts for the owner's optional manual
// engagement routine.
//
// It NEVER likes, comments, follows or messages anyone. Automating that is
// against Meta's Platform Terms and gets accounts restricted; engagement with
// other accounts stays a manual routine (see docs/instagram-growth.md).

const GRAPH = 'https://graph.facebook.com/v19.0';
const LOOKBACK_DAYS = 45;
const ENGAGE_DAYS = 14;

// Leading food-allergy / celiac / allergy-travel accounts (sources: Spokin's
// "Food Allergy Instagrams We Love", mygfguide's coeliac bloggers list, plus
// the main allergy and celiac organisations). Handles that are personal
// accounts, renamed or gone simply come back as skipped.
export const IG_WATCHLIST = [
  'allergy_girl_eats', 'have_epi_will_travel', 'allergytravels', 'spokininc',
  'thesightseeingcoeliac', 'legalnomads', 'gfblogger', 'myglutenfreeguide',
  'refrainfromthegrain', 'glutenfreefi', 'howtocoeliac', 'nonutsformethanks',
  'theallergychef', 'foodallergyfare', 'beyondceliac', 'celiacdiseasefoundation',
  'coeliacuk', 'allergyuk', 'findmeglutenfree', 'allergyfreetummynz',
];

// Hashtags that say nothing about the niche (or are disclosure tags).
const HASHTAG_STOPLIST = new Set([
  'ad', 'ads', 'sponsored', 'gifted', 'giveaway', 'partner', 'paidpartnership', 'collab', 'pr',
  'reels', 'reel', 'instagood', 'explore', 'explorepage', 'fyp', 'foryou', 'viral', 'trending',
  'love', 'photooftheday', 'instadaily', 'follow', 'like4like', 'food', 'foodie', 'travel',
]);

// Themes worth knowing about for an allergy-travel audience.
const THEMES: Record<string, RegExp> = {
  flying: /\b(flight|flying|airline|airport|plane|cabin crew)\b/i,
  epipen: /\b(epi-?pens?|auvi-?q|adrenaline|epinephrine|anaphyla)/i,
  hotels: /\b(hotel|resort|airbnb|stay|accommodation)\b/i,
  restaurants: /\b(restaurant|dining|menu|chef|bakery|cafe|café)\b/i,
  cruise: /\bcruise\b/i,
  theme_parks: /\b(disney|universal|theme park)\b/i,
  translation_cards: /\b(translation card|chef card|allergy card)\b/i,
  holidays: /\b(christmas|holiday|festive|new year|thanksgiving|hanukkah|easter)\b/i,
  markets_street_food: /\b(market|street food)\b/i,
  snacks_packing: /\b(snack|packing|pack list|what i pack)\b/i,
  kids_family: /\b(kids?|family|toddler|mom|mum|parent)\b/i,
};

interface IgMedia {
  id?: string;
  caption?: string;
  like_count?: number;
  comments_count?: number;
  timestamp?: string;
  permalink?: string;
  media_type?: string;
}

async function graphGet(path: string, token: string): Promise<any> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${GRAPH}/${path}${sep}access_token=${encodeURIComponent(token)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.error) {
    throw new Error(body?.error?.message ? `${body.error.message} (code ${body.error.code})` : `HTTP ${res.status}`);
  }
  return body;
}

const engagement = (m: IgMedia) => (m.like_count || 0) + 2 * (m.comments_count || 0);
const hashtagsOf = (caption = '') =>
  [...caption.matchAll(/#([\p{L}\p{N}_]{3,40})/gu)].map((x) => x[1].toLowerCase());

function formatStats(posts: { m: IgMedia; rate: number }[]) {
  const by: Record<string, { posts: number; avg_rate: number }> = {};
  for (const { m, rate } of posts) {
    const t = m.media_type || 'UNKNOWN';
    by[t] ??= { posts: 0, avg_rate: 0 };
    by[t].avg_rate += rate;
    by[t].posts += 1;
  }
  for (const t of Object.keys(by)) by[t].avg_rate = Math.round((by[t].avg_rate / by[t].posts) * 10000) / 10000;
  return by;
}

export interface InstagramResearch {
  own: Record<string, unknown> | null;
  accounts_ok: { username: string; followers: number; posts_scanned: number }[];
  accounts_skipped: { username: string; reason: string }[];
  hashtags: { tag: string; accounts: number; posts: number; score: number }[];
  cities: { city: string; country: string; mentions: number; accounts: number }[];
  themes: { theme: string; posts: number; avg_rate: number }[];
  formats: Record<string, { posts: number; avg_rate: number }>;
  engage: { username: string; permalink: string; caption: string; rate: number; timestamp: string }[];
}

export async function instagramResearch(
  igUserId: string,
  token: string,
  countryOf: Map<string, string>,
): Promise<InstagramResearch> {
  const since = Date.now() - LOOKBACK_DAYS * 86400000;
  const engageSince = Date.now() - ENGAGE_DAYS * 86400000;

  // --- our own account ---
  let own: Record<string, unknown> | null = null;
  try {
    const profile = await graphGet(`${igUserId}?fields=username,website,followers_count,follows_count,media_count`, token);
    const media = await graphGet(`${igUserId}/media?fields=id,caption,media_type,like_count,comments_count,timestamp,permalink&limit=50`, token);
    const posts = ((media.data || []) as IgMedia[]).filter((m) => m.timestamp && Date.parse(m.timestamp) >= since);
    const followers = Math.max(profile.followers_count || 0, 1);
    const scored = posts.map((m) => ({ m, rate: engagement(m) / followers }));
    const byHour: Record<string, { posts: number; avg_engagement: number }> = {};
    for (const m of posts) {
      const h = String(new Date(m.timestamp!).getUTCHours()).padStart(2, '0');
      byHour[h] ??= { posts: 0, avg_engagement: 0 };
      byHour[h].posts += 1;
      byHour[h].avg_engagement += engagement(m);
    }
    for (const h of Object.keys(byHour)) byHour[h].avg_engagement = Math.round((byHour[h].avg_engagement / byHour[h].posts) * 10) / 10;
    own = {
      username: profile.username, website: profile.website || null,
      followers: profile.followers_count ?? null, following: profile.follows_count ?? null, media_count: profile.media_count ?? null,
      posts_last_45d: posts.length,
      avg_engagement: posts.length ? Math.round((posts.reduce((n, m) => n + engagement(m), 0) / posts.length) * 10) / 10 : 0,
      formats: formatStats(scored),
      by_utc_hour: byHour,
      top_posts: [...posts].sort((a, b) => engagement(b) - engagement(a)).slice(0, 3)
        .map((m) => ({ permalink: m.permalink, likes: m.like_count || 0, comments: m.comments_count || 0, caption: (m.caption || '').slice(0, 80) })),
    };
  } catch (e) {
    own = { error: e instanceof Error ? e.message : String(e) };
  }

  // --- leading accounts, via Business Discovery ---
  const accountsOk: InstagramResearch['accounts_ok'] = [];
  const skipped: InstagramResearch['accounts_skipped'] = [];
  const all: { username: string; m: IgMedia; rate: number }[] = [];
  for (const username of IG_WATCHLIST) {
    try {
      const body = await graphGet(
        `${igUserId}?fields=business_discovery.username(${username}){username,followers_count,media.limit(15){caption,like_count,comments_count,timestamp,permalink,media_type}}`,
        token,
      );
      const bd = body.business_discovery;
      const followers = Math.max(bd?.followers_count || 0, 1);
      const posts = ((bd?.media?.data || []) as IgMedia[]).filter((m) => m.timestamp && Date.parse(m.timestamp) >= since);
      for (const m of posts) all.push({ username: bd.username || username, m, rate: engagement(m) / followers });
      accountsOk.push({ username: bd.username || username, followers: bd?.followers_count || 0, posts_scanned: posts.length });
    } catch (e) {
      const reason = (e instanceof Error ? e.message : String(e)).slice(0, 160);
      // "(#10) Application does not have permission for this action": the
      // Meta app has no Business Discovery access (confirmed 2026-12-10). It
      // fails the same for every account, so stop after the first one.
      if (/\(code 10\)/.test(reason)) {
        skipped.push({ username: '*', reason: `${reason}. Business Discovery needs the Meta app's instagram_basic + instagram_manage_insights Advanced Access (App Review); competitor research stays off until then.` });
        break;
      }
      skipped.push({ username, reason });
    }
  }

  // --- hashtags: weighted by engagement RATE so one huge account can't dominate ---
  const tagAgg = new Map<string, { accounts: Set<string>; posts: number; score: number }>();
  for (const p of all) {
    for (const tag of new Set(hashtagsOf(p.m.caption))) {
      if (HASHTAG_STOPLIST.has(tag)) continue;
      const a = tagAgg.get(tag) || { accounts: new Set<string>(), posts: 0, score: 0 };
      a.accounts.add(p.username); a.posts += 1; a.score += p.rate;
      tagAgg.set(tag, a);
    }
  }
  const hashtags = [...tagAgg.entries()]
    .filter(([, a]) => a.accounts.size >= 2 || a.posts >= 3)
    .map(([tag, a]) => ({ tag, accounts: a.accounts.size, posts: a.posts, score: Math.round(a.score * 10000) / 10000 }))
    .sort((x, y) => y.accounts - x.accounts || y.score - x.score)
    .slice(0, 15);

  // --- destinations they post about (only cities we have places for) ---
  const cityNames = [...countryOf.keys()].filter((c) => c.length >= 4);
  const cityAgg = new Map<string, { mentions: number; accounts: Set<string> }>();
  for (const p of all) {
    const text = ` ${(p.m.caption || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    for (const c of cityNames) {
      if (!text.includes(` ${c} `)) continue;
      const a = cityAgg.get(c) || { mentions: 0, accounts: new Set<string>() };
      a.mentions += 1; a.accounts.add(p.username);
      cityAgg.set(c, a);
    }
  }
  const cities = [...cityAgg.entries()]
    .map(([c, a]) => ({ city: c.replace(/\b\w/g, (ch) => ch.toUpperCase()), country: countryOf.get(c) || '', mentions: a.mentions, accounts: a.accounts.size }))
    .sort((x, y) => y.accounts - x.accounts || y.mentions - x.mentions)
    .slice(0, 10);

  // --- themes ---
  const themes = Object.entries(THEMES).map(([theme, re]) => {
    const hits = all.filter((p) => re.test(p.m.caption || ''));
    return { theme, posts: hits.length, avg_rate: hits.length ? Math.round((hits.reduce((n, p) => n + p.rate, 0) / hits.length) * 10000) / 10000 : 0 };
  }).filter((t) => t.posts > 0).sort((x, y) => y.avg_rate * Math.sqrt(y.posts) - x.avg_rate * Math.sqrt(x.posts));

  // --- recent top posts, for the owner's optional MANUAL engagement ---
  const perAccount = new Map<string, number>();
  const engage = all
    .filter((p) => p.m.permalink && p.m.timestamp && Date.parse(p.m.timestamp) >= engageSince)
    .sort((x, y) => y.rate - x.rate)
    .filter((p) => { const n = perAccount.get(p.username) || 0; perAccount.set(p.username, n + 1); return n < 2; })
    .slice(0, 8)
    .map((p) => ({ username: p.username, permalink: p.m.permalink!, caption: (p.m.caption || '').slice(0, 100), rate: Math.round(p.rate * 10000) / 10000, timestamp: p.m.timestamp! }));

  return {
    own, accounts_ok: accountsOk, accounts_skipped: skipped, hashtags, cities, themes,
    formats: formatStats(all), engage,
  };
}
