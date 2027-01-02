// Free PDF packs for new email subscribers: the London trip pack (owner,
// 2026-12-26) and the gluten-free hotels pack (owner, 2026-12-29).
//
// A pack signup is an ordinary newsletter signup (same double opt-in, same
// table) with one of the sources below. The PDF itself is a static file on
// the site; after the confirmation click the visitor lands on the site's
// thank-you page, which has the download link. No Kit automation is involved.
//
// The gluten-free hotels pack asks for the weekly newsletter with a separate,
// unticked box: without it the address gets the PDF and the 4 welcome emails
// (welcome-email.ts) but never reaches Kit (`pack_only`, see index.ts).

import { REMINDER_NOTICE } from "./reminder-email.ts";

const SITE_URL = "https://www.allergy-free-travel.com";

export type PackId = "london" | "gluten-free-hotels";

/** Shared Kit tag for everyone who asked for the London pack. */
export const TRIP_PACK_TAG = "london-trip-pack";
/** Shared Kit tag for everyone who asked for the gluten-free hotels pack (and joined the weekly list). */
export const GF_PACK_TAG = "gluten-free-hotels-pack";

// Signup source -> the page it came from (the site's `page_source`).
// Must match TRIP_PACK_SIGNUP_SOURCE / GF_PACK_SIGNUP_SOURCE in src/constants/tripPack.ts.
const PAGE_BY_SOURCE = new Map<string, string>([
  ["london-trip-pack-hotels", "london-hotels"],
  ["london-trip-pack-restaurants", "london-restaurants"],
  ["gf-hotels-pack", "gluten-free-hotels"],
  ["gf-hotels-pack-hub", "gluten-free-hub"],
]);

const PACK_BY_PAGE = new Map<string, PackId>([
  ["london-hotels", "london"],
  ["london-restaurants", "london"],
  ["gluten-free-hotels", "gluten-free-hotels"],
  ["gluten-free-hub", "gluten-free-hotels"],
]);

/** The page a pack signup came from, or null when the source isn't a pack one. */
export function tripPackPage(source: string | null | undefined): string | null {
  return PAGE_BY_SOURCE.get(source ?? "") ?? null;
}

/** Which pack a page (from tripPackPage) belongs to. */
export function packOf(page: string | null | undefined): PackId | null {
  return PACK_BY_PAGE.get(page ?? "") ?? null;
}

/** True for a gluten-free hotels pack signup source. */
export function isGfPackSource(source: string | null | undefined): boolean {
  return packOf(tripPackPage(source)) === "gluten-free-hotels";
}

/** Kit tags for a pack signup: the shared one and the one naming the page. */
export function tripPackTags(source: string | null | undefined): string[] {
  const pack = packOf(tripPackPage(source));
  if (!source || !pack) return [];
  return [pack === "london" ? TRIP_PACK_TAG : GF_PACK_TAG, source];
}

export function tripPackThanksUrl(page: string): string {
  return `${SITE_URL}/trip-pack/${packOf(page) ?? "london"}/?from=${page}`;
}

/** Value of `&pack=` on the confirm link, so the confirm page shows the pack's wording. */
export function packParam(page: string | null | undefined): string {
  return packOf(page) ?? "london";
}

/** Name of the pack in emails. */
export function packName(page: string | null | undefined): string {
  return packOf(page) === "gluten-free-hotels" ? "gluten-free hotels PDF" : "London trip pack";
}

const wrap = (heading: string, body: string) => `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">${heading}</h2>
${body}
  <p style="font-size:13px;color:#6b7280">Allergy-Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
</body></html>`;

const button = (url: string, label: string) =>
  `  <p style="margin:24px 0"><a href="${url}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">${label}</a></p>`;

/** Confirmation email for someone who isn't a confirmed subscriber yet. */
export function tripPackConfirmEmail(confirmUrl: string, page = "london-hotels", weeklyOptIn = true) {
  if (packOf(page) === "gluten-free-hotels") return gfPackConfirmEmail(confirmUrl, weeklyOptIn);
  const subject = "Confirm your email to get the London trip pack";
  const text =
    `You asked for our free London trip pack.\n\n` +
    `Confirm your email and you can download it right away:\n${confirmUrl}\n\n` +
    `You'll also get our travel guides by email, about once a week. You can unsubscribe anytime.\n\n` +
    `The link works for 7 days. If you didn't ask for this, just ignore this email. ` +
    `You won't be subscribed. ${REMINDER_NOTICE}\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const href = confirmUrl.replace(/&/g, "&amp;");
  const html = wrap(
    "Your London trip pack",
    `  <p>You asked for our free London trip pack. Confirm your email and you can download it right away.</p>
${button(href, "Confirm and get the pack")}
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${href}" style="color:#0d9488;word-break:break-all">${href}</a></p>
  <p style="font-size:13px;color:#6b7280">You'll also get our travel guides by email, about once a week. You can unsubscribe anytime.</p>
  <p style="font-size:13px;color:#6b7280">The link works for 7 days. If you didn't ask for this, just ignore this email. You won't be subscribed. ${REMINDER_NOTICE}</p>`,
  );
  return { subject, text, html };
}

/** What a gluten-free pack signup gets after confirming, in the confirm and reminder emails. */
export function gfPackWhatYouGet(weeklyOptIn: boolean): string {
  return weeklyOptIn
    ? "After that you'll get 4 short emails over 9 days with tips for booking, and our travel guides about once a week. You can unsubscribe anytime."
    : "After that you'll get 4 short emails over 9 days with tips for booking. You can unsubscribe anytime.";
}

function gfPackConfirmEmail(confirmUrl: string, weeklyOptIn: boolean) {
  const subject = "Confirm your email to get the gluten-free hotels PDF";
  const more = gfPackWhatYouGet(weeklyOptIn);
  const text =
    `You asked for our free PDF of hotels where coeliac guests reported gluten-free meals.\n\n` +
    `Confirm your email and you can download it right away:\n${confirmUrl}\n\n` +
    `${more}\n\n` +
    `The link works for 7 days. If you didn't ask for this, just ignore this email. ` +
    `You won't be subscribed. ${REMINDER_NOTICE}\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const href = confirmUrl.replace(/&/g, "&amp;");
  const html = wrap(
    "Your gluten-free hotels PDF",
    `  <p>You asked for our free PDF of hotels where coeliac guests reported gluten-free meals. Confirm your email and you can download it right away.</p>
${button(href, "Confirm and get the PDF")}
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${href}" style="color:#0d9488;word-break:break-all">${href}</a></p>
  <p style="font-size:13px;color:#6b7280">${more}</p>
  <p style="font-size:13px;color:#6b7280">The link works for 7 days. If you didn't ask for this, just ignore this email. You won't be subscribed. ${REMINDER_NOTICE}</p>`,
  );
  return { subject, text, html };
}

/** Sent once to someone already on the list who asks for a pack: just the link. */
export function tripPackLinkEmail(page: string) {
  const url = tripPackThanksUrl(page);
  const name = packName(page);
  const subject = `Your ${name}`;
  const text =
    `You asked for our free ${name}. Download it here:\n${url}\n\n` +
    `You're already on our email list, so there's nothing to confirm.\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const html = wrap(
    `Your ${name}`,
    `  <p>You asked for our free ${name}.</p>
${button(url, packOf(page) === "gluten-free-hotels" ? "Get the PDF" : "Get the pack")}
  <p style="font-size:13px;color:#6b7280">You're already on our email list, so there's nothing to confirm.</p>`,
  );
  return { subject, text, html };
}
