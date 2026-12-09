// Pure scoring for netlify-usage, kept free of Deno/remote imports so
// scripts/test-netlify-usage.mjs can run it under plain Node.

export const GIB = 1024 ** 3;
// A day is "abnormal" when it uses this many times the normal day AND at
// least this much in absolute terms (so 30 MB -> 120 MB isn't an alert).
const SPIKE_FACTOR = 3;
const SPIKE_MIN_BYTES = 1 * GIB;
// Before there is a baseline (first two weeks), only a big day alerts.
const NO_BASELINE_SPIKE_BYTES = 5 * GIB;

// GiB, shown as "GB" like Netlify's own dashboard (100 GB = 107374182400 bytes).
const gb = (b: number) => (b / GIB).toFixed(b >= 10 * GIB ? 0 : 1);

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface Assessment {
  alert_level: 'ok' | 'warn' | 'critical';
  alert_reason: string | null;
  report_line: string;
  projected_bytes: number;
}

// Pure, so it can be unit-tested without Netlify or Supabase.
export function assess(
  used: number, included: number, periodStart: Date, periodEnd: Date, now: Date,
  delta: number | null, baseline: number | null,
): Assessment {
  const span = Math.max(1, periodEnd.getTime() - periodStart.getTime());
  const elapsed = Math.min(1, Math.max(1 / 31, (now.getTime() - periodStart.getTime()) / span));
  const projected = Math.round(used / elapsed);
  const pct = included > 0 ? Math.round((used / included) * 100) : 0;

  const reasons: string[] = [];
  let level: Assessment['alert_level'] = 'ok';
  const raise = (l: 'warn' | 'critical', why: string) => {
    reasons.push(why);
    if (l === 'critical' || level === 'ok') level = l;
  };

  if (included > 0 && used >= 0.9 * included) raise('critical', `נוצלו ${pct}% מהמכסה`);
  else if (included > 0 && projected >= included) raise('critical', `בקצב הנוכחי תהיה חריגה מהמכסה (צפי ${gb(projected)} GB)`);
  else if (included > 0 && projected >= 0.7 * included) raise('warn', `צפי לסוף התקופה ${gb(projected)} GB, ${Math.round(projected / included * 100)}% מהמכסה`);

  if (delta != null) {
    if (baseline != null && baseline > 0) {
      if (delta >= SPIKE_FACTOR * baseline && delta >= SPIKE_MIN_BYTES) {
        raise('warn', `קפיצה חריגה: ${gb(delta)} GB ביממה לעומת ${gb(baseline)} GB ביום רגיל, חשד לבוט סורק`);
      }
    } else if (delta >= NO_BASELINE_SPIKE_BYTES) {
      raise('warn', `${gb(delta)} GB ביממה אחת, חשד לבוט סורק`);
    }
  }

  const head = `Netlify: נוצלו ${gb(used)} מתוך ${gb(included)} GB (${pct}%), צפי לסוף התקופה ${gb(projected)} GB` +
    (delta != null ? `, ביממה האחרונה ${gb(delta)} GB` : '');
  const icon = level === 'critical' ? '🛑' : level === 'warn' ? '⚠️' : '✅';
  return {
    alert_level: level,
    alert_reason: reasons.length ? reasons.join('; ') : null,
    report_line: `${icon} ${head}${reasons.length ? `. ${reasons.join('; ')}` : '. תקין'}`,
    projected_bytes: projected,
  };
}

