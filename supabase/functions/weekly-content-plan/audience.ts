// Weekly audience dashboard (owner, 2027-01-01; docs/audience-data-plan.md).
//
// Seven days of: visits, email signups, signup and booking conversion by page
// and by source, top destinations and allergen topics, Booking clicks, and the
// other plan events. Built on the Monday reports run by weekly-content-plan,
// stored in content_plan_weekly.inputs.audience and printed in the run summary.
//
// Rules:
//   - No estimates. Every number is a count GA4 or our own database returned,
//     or a ratio of two such counts. Anything we can't read is marked
//     "not_measured" with the reason (a GA4 custom dimension not registered,
//     GA4 not configured, a column not there yet). A GA4 query that returns no
//     rows is "no_events", not 0: the event may simply not be live yet.
//   - GA4 only counts visitors who accepted analytics (consent banner,
//     2026-12-31). The database counts every signup. The two are never mixed
//     into one number.
//   - No email address is read or written here.
//
// Pure apart from the two readers passed in, so scripts/test-audience.mjs can
// run it with fakes.

export type Ga4Request = {
  dimensions: string[];
  metric: "sessions" | "eventCount";
  /** Filter on eventName. */
  event?: string;
  limit?: number;
};
export type Ga4Row = { d: string[]; n: number };
export type Ga4Runner = (req: Ga4Request) => Promise<Ga4Row[]>;

export type SubscriberRow = {
  source: string | null;
  status: string;
  created_at: string;
  confirmed_at: string | null;
  /** Set when the visitor asked for the email list (a ticked box counts on the card form). */
  newsletter_requested_at?: string | null;
  signup_page?: string | null;
  signup_destination?: string | null;
  signup_topic?: string | null;
  signup_campaign?: string | null;
};

export type NotMeasured = { status: "not_measured"; reason: string };
export type NoEvents = { status: "no_events"; reason: string };
export type Count = { status: "ok"; value: number } | NotMeasured | NoEvents;
export type Breakdown = { status: "ok"; rows: Array<{ key: string; value: number; rate?: number | null }> } | NotMeasured | NoEvents;

export const NO_EVENTS_REASON = "GA4 recorded no such event this week (not live yet, or it didn't happen)";

function notMeasured(reason: string): NotMeasured {
  return { status: "not_measured", reason };
}

/** Turns a GA4 error into the reason a reader can act on. */
export function reasonFor(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const dim = msg.match(/customEvent:([a-z0-9_]+)/i);
  if (dim) return `GA4 custom dimension "${dim[1]}" is not registered (GA4 Admin > Custom definitions > event-scoped)`;
  return `GA4 error: ${msg.slice(0, 160)}`;
}

async function count(ga4: Ga4Runner | null, off: string, req: Ga4Request): Promise<Count> {
  if (!ga4) return notMeasured(off);
  try {
    const rows = await ga4({ ...req, dimensions: req.dimensions });
    const total = rows.reduce((n, r) => n + r.n, 0);
    if (req.event && total === 0) return { status: "no_events", reason: NO_EVENTS_REASON };
    return { status: "ok", value: total };
  } catch (e) {
    return notMeasured(reasonFor(e));
  }
}

async function breakdown(ga4: Ga4Runner | null, off: string, req: Ga4Request, top = 10): Promise<Breakdown> {
  if (!ga4) return notMeasured(off);
  try {
    const rows = await ga4(req);
    const by = new Map<string, number>();
    for (const r of rows) {
      const key = r.d.join(" / ") || "(not set)";
      by.set(key, (by.get(key) ?? 0) + r.n);
    }
    const out = [...by.entries()].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value).slice(0, top);
    if (out.length === 0) return req.event ? { status: "no_events", reason: NO_EVENTS_REASON } : { status: "ok", rows: [] };
    // Every value "(not set)" = the parameter exists on no event yet (events
    // before the change, or the dimension was registered after them).
    if (out.every((r) => r.key === "(not set)")) {
      return notMeasured("events have no value for this parameter yet (sent before the change, or before the custom dimension was registered)");
    }
    return { status: "ok", rows: out };
  } catch (e) {
    return notMeasured(reasonFor(e));
  }
}

/** numerator / denominator per key, both measured counts. Keys without a denominator are dropped. */
export function rates(num: Breakdown, den: Breakdown, top = 10): Breakdown {
  if (num.status !== "ok") return num;
  if (den.status !== "ok") return den;
  const d = new Map(den.rows.map((r) => [r.key, r.value]));
  const rows = num.rows
    .filter((r) => (d.get(r.key) ?? 0) > 0)
    .map((r) => ({ key: r.key, value: r.value, rate: Math.round((r.value / (d.get(r.key) as number)) * 1000) / 10 }))
    .slice(0, top);
  return { status: "ok", rows };
}

function inWindow(iso: string | null | undefined, start: string, endExclusive: string): boolean {
  if (!iso) return false;
  return iso >= start && iso < endExclusive;
}

/**
 * A translation-card email with the newsletter box left unticked. The visitor
 * asked for their card, not for the email list, so such a row is never an
 * unconfirmed signup (2027-01-01: 10 of the week's 14 "signup requests" were
 * these, which made the confirmation rate look like 1 in 14). Card rows from
 * before 2026-12-28 carry no newsletter_requested_at even if the box was ticked.
 */
export function isCardOnly(r: Pick<SubscriberRow, "source" | "newsletter_requested_at">): boolean {
  return (r.source ?? "").startsWith("allergy-card") && !r.newsletter_requested_at;
}

/** Our own signup counts (every signup, consent banner or not). */
export function signupStats(rows: SubscriberRow[] | null, window: { start: string; end: string }, columnsReady: boolean) {
  if (!rows) {
    const nm = notMeasured("database read failed");
    return { requests: nm as Count, confirmed: nm as Count, list_requests: nm as Count, list_confirmed: nm as Count, card_only: nm as Count, by_source: nm as Breakdown, by_campaign: nm as Breakdown, by_destination: nm as Breakdown, by_topic: nm as Breakdown };
  }
  // end is the last day of the window (inclusive): compare against the next day.
  const endEx = new Date(new Date(window.end + "T00:00:00Z").getTime() + 86_400_000).toISOString().slice(0, 10);
  const created = rows.filter((r) => inWindow(r.created_at, window.start, endEx));
  const confirmed = rows.filter((r) => inWindow(r.confirmed_at, window.start, endEx));
  const group = (list: SubscriberRow[], key: (r: SubscriberRow) => string | null | undefined): Breakdown => {
    const by = new Map<string, number>();
    for (const r of list) {
      const k = key(r) || "(not recorded)";
      by.set(k, (by.get(k) ?? 0) + 1);
    }
    return { status: "ok", rows: [...by.entries()].map(([k, value]) => ({ key: k, value })).sort((a, b) => b.value - a.value).slice(0, 10) };
  };
  const needColumns = notMeasured("signup columns not in the database yet (migration 20270101090000 not applied)");
  return {
    requests: { status: "ok", value: created.length } as Count,
    confirmed: { status: "ok", value: confirmed.length } as Count,
    // Asked for the email list (newsletter form, trip pack, card with the box ticked).
    list_requests: { status: "ok", value: created.filter((r) => !isCardOnly(r)).length } as Count,
    list_confirmed: { status: "ok", value: confirmed.filter((r) => !isCardOnly(r)).length } as Count,
    // Card emails only: the card was the request, the confirm link is an extra.
    card_only: { status: "ok", value: created.filter(isCardOnly).length } as Count,
    by_source: group(created, (r) => r.source),
    by_campaign: columnsReady ? group(created, (r) => r.signup_campaign) : needColumns,
    by_destination: columnsReady ? group(created, (r) => r.signup_destination) : needColumns,
    // Only filled while KIT_TOPIC_TAGS=true; otherwise always "(not recorded)".
    by_topic: columnsReady ? group(created, (r) => r.signup_topic) : needColumns,
  };
}

export async function buildAudienceDashboard(opts: {
  ga4: Ga4Runner | null;
  ga4Off?: string;
  subscribers: SubscriberRow[] | null;
  columnsReady: boolean;
  topicTagsOn: boolean;
  window: { start: string; end: string };
}) {
  const { ga4, window } = opts;
  const off = opts.ga4Off || "GA4 not configured";
  const ev = (event: string, dimensions: string[] = [], limit = 100): Ga4Request => ({ dimensions, metric: "eventCount", event, limit });

  const [
    sessions, byLanding, byChannel,
    signupEvents, signupByPage, signupByChannel, pageViews,
    guideViews, byDestination, byTopic,
    bookingClicks, bookingByCity, bookingByPage, bookingByChannel,
    restaurantClicks, restaurantByCity, whatsapp, cardDownloads, cardByLanguage, noResult, noResultByDest,
  ] = await Promise.all([
    count(ga4, off, { dimensions: [], metric: "sessions" }),
    breakdown(ga4, off, { dimensions: ["landingPage"], metric: "sessions", limit: 200 }),
    breakdown(ga4, off, { dimensions: ["sessionDefaultChannelGroup"], metric: "sessions", limit: 50 }, 20),
    count(ga4, off, ev("email_signup")),
    breakdown(ga4, off, ev("email_signup", ["pagePath"], 500), 500),
    breakdown(ga4, off, ev("email_signup", ["sessionDefaultChannelGroup"], 50), 50),
    breakdown(ga4, off, ev("page_view", ["pagePath"], 5000), 5000),
    count(ga4, off, ev("guide_view")),
    breakdown(ga4, off, ev("guide_view", ["customEvent:destination"])),
    breakdown(ga4, off, ev("guide_view", ["customEvent:topic"])),
    count(ga4, off, ev("hotel_booking_click")),
    breakdown(ga4, off, ev("hotel_booking_click", ["customEvent:city"])),
    breakdown(ga4, off, ev("hotel_booking_click", ["pagePath"])),
    breakdown(ga4, off, ev("hotel_booking_click", ["sessionDefaultChannelGroup"], 50), 50),
    count(ga4, off, ev("restaurant_click")),
    breakdown(ga4, off, ev("restaurant_click", ["customEvent:city"])),
    count(ga4, off, ev("whatsapp_channel_click")),
    count(ga4, off, ev("card_download")),
    breakdown(ga4, off, ev("card_download", ["customEvent:language"])),
    count(ga4, off, ev("search_no_result")),
    breakdown(ga4, off, ev("search_no_result", ["customEvent:destination"])),
  ]);

  const channelSessions = byChannel;
  const db = signupStats(opts.subscribers, window, opts.columnsReady);

  return {
    window: `${window.start}..${window.end}`,
    note: "GA4 counts only visitors who accepted analytics (consent banner since 2026-12-31). Database counts are every signup. No estimates.",
    visits: { sessions, by_landing_page: byLanding.status === "ok" ? { ...byLanding, rows: byLanding.rows.slice(0, 10) } : byLanding, by_channel: byChannel },
    signups: {
      database: db,
      ga4_email_signup: signupEvents,
      // Signups per 100 page views of the page the form was on.
      conversion_by_page: rates(signupByPage, pageViews),
      // Signups per 100 sessions from each channel.
      conversion_by_channel: rates(signupByChannel, channelSessions),
    },
    top_destinations: byDestination,
    top_topics: {
      ga4_guide_views: byTopic,
      signups: opts.topicTagsOn ? db.by_topic : notMeasured("KIT_TOPIC_TAGS is off: signup topics are not stored (waiting for a lawyer's view)"),
    },
    guide_views: guideViews,
    booking_clicks: {
      total: bookingClicks,
      by_city: bookingByCity,
      by_page: bookingByPage,
      // Booking clicks per 100 sessions from each channel.
      conversion_by_channel: rates(bookingByChannel, channelSessions),
    },
    restaurant_clicks: { total: restaurantClicks, by_city: restaurantByCity },
    whatsapp_clicks: whatsapp,
    card_downloads: { total: cardDownloads, by_language: cardByLanguage },
    search_no_result: { total: noResult, by_destination: noResultByDest },
  };
}

export type AudienceDashboard = Awaited<ReturnType<typeof buildAudienceDashboard>>;

// ------------------------------------------------------------ Hebrew summary

function showCount(c: Count): string {
  if (c.status === "ok") return String(c.value);
  return c.status === "no_events" ? "אין אירועים השבוע" : `לא נמדד (${c.reason})`;
}

function showRows(b: Breakdown, withRate = false, rateLabel = "%"): string[] {
  if (b.status !== "ok") return [`- ${b.status === "no_events" ? "אין אירועים השבוע" : `לא נמדד (${b.reason})`}`];
  if (b.rows.length === 0) return ["- אין נתונים"];
  return b.rows.map((r) => `- ${r.key}: ${r.value}${withRate && r.rate != null ? ` (${r.rate}${rateLabel})` : ""}`);
}

/** Markdown for the GitHub Actions run summary (Site Agent, Monday). */
export function audienceMarkdown(a: AudienceDashboard): string {
  const L: string[] = [];
  L.push(`## דשבורד קהל שבועי (${a.window})`, "");
  L.push("GA4 סופר רק מבקרים שאישרו אנליטיקה (באנר ההסכמה מ-31.12.2026). מסד הנתונים סופר כל הרשמה. אין הערכות: מה שלא נמדד מסומן כך.", "");
  L.push("### ביקורים (GA4)", `- ביקורים: ${showCount(a.visits.sessions)}`, "", "עמודי נחיתה מובילים:", ...showRows(a.visits.by_landing_page), "", "לפי ערוץ:", ...showRows(a.visits.by_channel), "");
  L.push("### הרשמות למייל");
  L.push(`- ביקשו להצטרף לרשימת המייל (מסד נתונים): ${showCount(a.signups.database.list_requests)}`);
  L.push(`- מהם אישרו את המייל השבוע: ${showCount(a.signups.database.list_confirmed)}`);
  L.push(`- ביקשו רק את כרטיס האלרגיה במייל, בלי לסמן את הניוזלטר (לא נספרים כהרשמה): ${showCount(a.signups.database.card_only)}`);
  L.push(`- כל השורות החדשות יחד (מסד נתונים): ${showCount(a.signups.database.requests)}, אישרו: ${showCount(a.signups.database.confirmed)}`);
  L.push(`- אירועי email_signup (GA4): ${showCount(a.signups.ga4_email_signup)}`, "");
  L.push("לפי טופס/מקור (מסד נתונים):", ...showRows(a.signups.database.by_source), "");
  L.push("לפי קמפיין נחיתה (מסד נתונים):", ...showRows(a.signups.database.by_campaign), "");
  L.push("המרה לפי עמוד (הרשמות, ובסוגריים הרשמות ל-100 צפיות בעמוד, GA4):", ...showRows(a.signups.conversion_by_page, true), "");
  L.push("המרה לפי ערוץ (הרשמות, ובסוגריים ל-100 ביקורים, GA4):", ...showRows(a.signups.conversion_by_channel, true), "");
  L.push("### יעדים ונושאים");
  L.push(`- צפיות במדריכים (guide_view): ${showCount(a.guide_views)}`, "", "יעדים מובילים:", ...showRows(a.top_destinations), "");
  L.push("נושאי אלרגיה של המדריכים שנצפו (לפי העמוד, לא לפי המבקר):", ...showRows(a.top_topics.ga4_guide_views), "");
  L.push("נושאי אלרגיה בהרשמות:", ...showRows(a.top_topics.signups), "");
  L.push("### קליקים לבוקינג");
  L.push(`- סה"כ: ${showCount(a.booking_clicks.total)}`, "", "לפי עיר:", ...showRows(a.booking_clicks.by_city), "", "לפי עמוד:", ...showRows(a.booking_clicks.by_page), "");
  L.push("לפי ערוץ (ובסוגריים ל-100 ביקורים):", ...showRows(a.booking_clicks.conversion_by_channel, true), "");
  L.push("### שאר האירועים");
  L.push(`- קליקים למסעדות: ${showCount(a.restaurant_clicks.total)}`);
  L.push(`- קליקים לערוץ הווטסאפ: ${showCount(a.whatsapp_clicks)}`);
  L.push(`- הורדות כרטיס אלרגיה: ${showCount(a.card_downloads.total)}`);
  L.push(`- חיפושים בלי תוצאות: ${showCount(a.search_no_result.total)}`, "");
  L.push("כרטיס לפי שפה:", ...showRows(a.card_downloads.by_language), "");
  L.push("חיפושים בלי תוצאות לפי יעד:", ...showRows(a.search_no_result.by_destination), "");
  return L.join("\n") + "\n";
}
