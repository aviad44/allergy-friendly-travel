// London trip pack: a free PDF for new email subscribers (owner, 2026-12-26).
//
// A pack signup is an ordinary newsletter signup (same double opt-in, same
// list) with one of the two sources below. The PDF itself is a static file on
// the site; after the confirmation click the visitor lands on the site's
// thank-you page, which has the download link. No Kit automation is involved.

import { REMINDER_NOTICE } from "./reminder-email.ts";

const SITE_URL = "https://www.allergy-free-travel.com";

/** Shared Kit tag for everyone who asked for the pack. */
export const TRIP_PACK_TAG = "london-trip-pack";

// Signup source -> the guide it came from (the site's `page_source`).
// Must match TRIP_PACK_SIGNUP_SOURCE in src/constants/tripPack.ts.
const PAGE_BY_SOURCE = new Map<string, string>([
  ["london-trip-pack-hotels", "london-hotels"],
  ["london-trip-pack-restaurants", "london-restaurants"],
]);

/** The guide a pack signup came from, or null when the source isn't a pack one. */
export function tripPackPage(source: string | null | undefined): string | null {
  return PAGE_BY_SOURCE.get(source ?? "") ?? null;
}

/** Kit tags for a pack signup: the shared one and the one naming the guide. */
export function tripPackTags(source: string | null | undefined): string[] {
  return source && PAGE_BY_SOURCE.has(source) ? [TRIP_PACK_TAG, source] : [];
}

export function tripPackThanksUrl(page: string): string {
  return `${SITE_URL}/trip-pack/london/?from=${page}`;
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
export function tripPackConfirmEmail(confirmUrl: string) {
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

/** Sent once to someone already on the list who asks for the pack: just the link. */
export function tripPackLinkEmail(page: string) {
  const url = tripPackThanksUrl(page);
  const subject = "Your London trip pack";
  const text =
    `You asked for our free London trip pack. Download it here:\n${url}\n\n` +
    `You're already on our email list, so there's nothing to confirm.\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const html = wrap(
    "Your London trip pack",
    `  <p>You asked for our free London trip pack.</p>
${button(url, "Get the pack")}
  <p style="font-size:13px;color:#6b7280">You're already on our email list, so there's nothing to confirm.</p>`,
  );
  return { subject, text, html };
}
