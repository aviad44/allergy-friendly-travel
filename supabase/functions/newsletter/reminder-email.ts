// The one confirmation reminder (owner, 2026-12-28).
//
// Sent once, about 3-4 days after the confirmation email, to an address that
// asked for the newsletter (or the London trip pack) and hasn't clicked the
// link yet. It reuses the same confirm token, so the first link keeps working
// too. Only signups whose first email said a reminder may follow ever get one
// (newsletter_requested_at, see migration 20261228220000). This email says
// plainly that it's the last one.

const SITE_URL = "https://www.allergy-free-travel.com";

/** Line added to every first email that can be followed by this reminder. */
export const REMINDER_NOTICE =
  "If you don't confirm, we'll send you one reminder in a few days, and then nothing more.";

const wrap = (heading: string, body: string) => `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">${heading}</h2>
${body}
  <p style="font-size:13px;color:#6b7280">Allergy-Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
</body></html>`;

const button = (url: string, label: string) =>
  `  <p style="margin:24px 0"><a href="${url}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">${label}</a></p>`;

const GF_MORE_WEEKLY =
  "After that you'll get 4 short emails over 9 days with tips for booking, and our travel guides about once a week. You can unsubscribe anytime.";
const GF_MORE =
  "After that you'll get 4 short emails over 9 days with tips for booking. You can unsubscribe anytime.";

/**
 * tripPack: true = the address asked for the London trip pack, "gluten-free-hotels"
 * = the gluten-free hotels pack (2026-12-29; weeklyOptIn = the weekly newsletter
 * box was ticked). The link continues to the download either way.
 */
export function confirmReminderEmail(
  confirmUrl: string,
  tripPack: boolean | "gluten-free-hotels",
  weeklyOptIn = true,
) {
  const gf = tripPack === "gluten-free-hotels";
  const subject = gf
    ? "Reminder: confirm your email to get the gluten-free hotels PDF"
    : tripPack
    ? "Reminder: confirm your email to get the London trip pack"
    : "Reminder: please confirm your Allergy-Free Travel subscription";
  const intro = gf
    ? "A few days ago you asked for our free PDF of hotels where coeliac guests reported gluten-free meals, but your email isn't confirmed yet. Confirm it and you can download the PDF right away."
    : tripPack
    ? "A few days ago you asked for our free London trip pack, but your email isn't confirmed yet. Confirm it and you can download the pack right away."
    : "A few days ago you signed up for the Allergy-Free Travel newsletter, but your email isn't confirmed yet, so we can't send you our guides.";
  const label = gf ? "Confirm and get the PDF" : tripPack ? "Confirm and get the pack" : "Confirm my subscription";
  const more = gf
    ? (weeklyOptIn ? GF_MORE_WEEKLY : GF_MORE)
    : tripPack
    ? "You'll also get our travel guides by email, about once a week. You can unsubscribe anytime."
    : "";
  const closing =
    "This is the only reminder. The link works for 7 days. If you don't confirm, " +
    "you won't be subscribed and we won't email you again.";
  const text =
    `${intro}\n\nConfirm here:\n${confirmUrl}\n\n` +
    (more ? `${more}\n\n` : "") +
    `${closing}\n\nAllergy-Free Travel\n${SITE_URL}/`;
  const href = confirmUrl.replace(/&/g, "&amp;");
  const html = wrap(
    gf ? "Your gluten-free hotels PDF is waiting" : tripPack ? "Your London trip pack is waiting" : "One click left",
    `  <p>${intro}</p>
${button(href, label)}
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${href}" style="color:#0d9488;word-break:break-all">${href}</a></p>
${more ? `  <p style="font-size:13px;color:#6b7280">${more}</p>\n` : ""}  <p style="font-size:13px;color:#6b7280">${closing}</p>`,
  );
  return { subject, text, html };
}
