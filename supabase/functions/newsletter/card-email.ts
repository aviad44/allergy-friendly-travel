// "Email me my card" (owner, 2026-12-20): the email a visitor gets after
// making an allergy translation card on /allergy-translation-card/.
//
// Short on purpose: the card itself, one line to the guide for the card's
// language, the WhatsApp channel line and (for addresses that aren't
// confirmed subscribers yet) the double opt-in link for our travel guides.
// No sales text.
//
// The card is written into the email as text (HTML + plain text), not as an
// attached image: this endpoint is public and sends to any address typed in,
// so it never relays a file or image the browser uploaded. Every piece of
// visitor-supplied text is length-capped and HTML-escaped, and every link
// points at our own site or our WhatsApp channel.

import { REMINDER_NOTICE } from "./reminder-email.ts";

const SITE_URL = "https://www.allergy-free-travel.com";
const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029VbEBxOf8vd1IejJMPx00";
/** WhatsApp logo (PNG, mail clients don't show SVG), served by the site from public/email/. */
const WHATSAPP_ICON_URL = `${SITE_URL}/email/whatsapp-icon.png`;

export const CARD_MAX_ALLERGIES = 25;
export const CARD_MAX_ALLERGY_LEN = 60;
export const CARD_MAX_TRANSLATION_LEN = 4000;

const GUIDE_PATH_RE = /^\/(?:destinations|restaurants)\/(?:[a-z0-9-]{1,120}\/)?$/;
const LANG_RE = /^[a-z]{2}$/;

/** Same list as the site's language picker (translationService.ts). */
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian",
  ja: "Japanese", ko: "Korean", zh: "Chinese", ru: "Russian", ar: "Arabic",
  hi: "Hindi", pt: "Portuguese", nl: "Dutch", tr: "Turkish", pl: "Polish",
  vi: "Vietnamese", th: "Thai", sv: "Swedish", da: "Danish", fi: "Finnish",
  no: "Norwegian", el: "Greek", he: "Hebrew", cs: "Czech", hu: "Hungarian",
  ka: "Georgian", ro: "Romanian", sk: "Slovak",
};

/** Languages written right to left: the translated block gets dir="rtl". */
const RTL = new Set(["ar", "he"]);

export interface CardInput {
  language: string;
  languageName: string;
  allergies: string[];
  translatedText: string;
  guidePath: string;
}

/** Validates the browser's card payload. Returns null when it isn't usable. */
export function parseCardInput(body: Record<string, unknown>): CardInput | null {
  const language = typeof body.language === "string" ? body.language : "";
  if (!LANG_RE.test(language) || !LANGUAGE_NAMES[language]) return null;

  if (!Array.isArray(body.allergies)) return null;
  const allergies = body.allergies
    .filter((a): a is string => typeof a === "string")
    .map((a) => a.replace(/\s+/g, " ").trim())
    .filter((a) => a.length > 0 && a.length <= CARD_MAX_ALLERGY_LEN);
  if (allergies.length === 0 || allergies.length > CARD_MAX_ALLERGIES) return null;

  const translatedText =
    typeof body.translated_text === "string" ? body.translated_text.trim() : "";
  if (!translatedText || translatedText.length > CARD_MAX_TRANSLATION_LEN) return null;

  const guidePath =
    typeof body.guide_path === "string" && GUIDE_PATH_RE.test(body.guide_path)
      ? body.guide_path
      : "/restaurants/";

  return { language, languageName: LANGUAGE_NAMES[language], allergies, translatedText, guidePath };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const escBr = (s: string) => esc(s).replace(/\r?\n/g, "<br>");

/** Same English wording as the card itself (generateCardText, minus emojis). */
function englishCardText(allergies: string[]): string {
  return (
    `FOOD ALLERGY NOTIFICATION\n\n` +
    `I have severe allergies to the following foods:\n${allergies.join(", ")}\n\n` +
    `Cross-contamination can cause a serious allergic reaction. Please ensure that my meal is ` +
    `prepared without these allergens and that all cooking utensils and surfaces are thoroughly ` +
    `cleaned before preparing my food.\n\n` +
    `Thank you for your assistance in this important health matter.`
  );
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * optIn: the visitor ticked "Also send me new allergy-friendly travel guides"
 * on the form (2026-12-26). Their email then opens with a clear confirm
 * button. Before this, the only ask was one small line at the bottom, and
 * none of the first 9 card emails (2026-12-20..25) led to a confirmation.
 * Without the tick the email keeps that one quiet line. Either way nobody is
 * added unless they click the link.
 */
export function cardEmail(card: CardInput, confirmUrl: string | null, optIn = false) {
  const leadConfirm = optIn && confirmUrl !== null;
  const guideUrl =
    `${SITE_URL}${card.guidePath}?utm_source=allergy_card&utm_medium=email&utm_campaign=${slug(card.languageName)}`;
  const english = englishCardText(card.allergies);
  const dir = RTL.has(card.language) ? "rtl" : "ltr";
  const subject = leadConfirm
    ? `Your allergy translation card (${card.languageName}) + confirm your subscription`
    : `Your allergy translation card (${card.languageName})`;

  const text =
    (leadConfirm
      ? `You asked for our allergy-friendly travel guides too. Confirm your subscription with one click ` +
        `(you're only added if you do, and you can unsubscribe anytime):\n${confirmUrl}\n${REMINDER_NOTICE}\n\n`
      : "") +
    `Here is your allergy translation card. Keep this email for your trip.\n\n` +
    `--- ENGLISH ---\n${english}\n\n` +
    `--- ${card.languageName.toUpperCase()} ---\n${card.translatedText}\n\n` +
    `Made free at allergy-free-travel.com\n\n` +
    `Traveling soon? See restaurants other guests with food allergies rated well:\n${guideUrl}\n\n` +
    `Get one allergy-friendly travel tip a week on WhatsApp:\n${WHATSAPP_CHANNEL_URL}\n` +
    (confirmUrl && !leadConfirm
      ? `\nWant our allergy-friendly travel guides by email too? Confirm here (you're only added if you do):\n${confirmUrl}\n`
      : "") +
    `\nYou got this email because someone asked for this card to be sent to this address on ` +
    `${SITE_URL}/allergy-translation-card/. If it wasn't you, just ignore it.\n`;

  const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:600px;margin:0 auto;padding:20px">
  ${
    leadConfirm
      ? `<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:16px;margin:0 0 20px">
    <p style="margin:0 0 12px;font-weight:bold;color:#115e59">One more step: confirm your subscription</p>
    <p style="margin:0 0 16px;font-size:14px">You asked for our allergy-friendly travel guides too. You're only added if you click the button, and you can unsubscribe anytime. ${REMINDER_NOTICE}</p>
    <p style="margin:0"><a href="${esc(confirmUrl as string)}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">Confirm my subscription</a></p>
  </div>`
      : ""
  }
  <p style="margin:0 0 16px">Here is your allergy translation card. Keep this email for your trip.</p>
  <div style="border:2px solid #cccccc;border-radius:12px;padding:20px;background:#ffffff">
    <h1 style="color:#1e40af;font-size:22px;text-align:center;margin:0 0 20px">Allergy Translation Card</h1>
    <div style="background:#fef3c7;border:2px solid #f59e0b;border-radius:8px;padding:16px;color:#92400e;font-size:15px;line-height:1.6">
      ${escBr(english)}
    </div>
    <div style="background:#eff6ff;border:2px solid #3b82f6;border-radius:8px;padding:16px;margin-top:16px;color:#1e40af;font-size:17px;line-height:1.7" dir="${dir}" lang="${card.language}">
      <div style="font-weight:bold;font-size:14px;margin-bottom:8px" dir="ltr">${esc(card.languageName)}:</div>
      ${escBr(card.translatedText)}
    </div>
    <p style="color:#9ca3af;font-size:11px;text-align:center;margin:16px 0 0">Made free at allergy-free-travel.com</p>
  </div>
  <p style="margin:24px 0 8px">Traveling soon? <a href="${esc(guideUrl)}" style="color:#0d9488">See restaurants other guests with food allergies rated well.</a></p>
  <p style="margin:0 0 8px"><a href="${WHATSAPP_CHANNEL_URL}" style="color:#0d9488;text-decoration:underline"><img src="${WHATSAPP_ICON_URL}" width="24" height="24" alt="WhatsApp" style="width:24px;height:24px;border:0;vertical-align:middle;margin-right:8px">Get one allergy-friendly travel tip a week on WhatsApp</a></p>
  ${
    confirmUrl && !leadConfirm
      ? `<p style="margin:20px 0 8px;font-size:14px">Want our allergy-friendly travel guides by email too? <a href="${esc(confirmUrl)}" style="color:#0d9488">Confirm here</a>. You're only added if you click it.</p>`
      : ""
  }
  <p style="font-size:12px;color:#6b7280;margin-top:24px">You got this email because someone asked for this card to be sent to this address on <a href="${SITE_URL}/allergy-translation-card/" style="color:#0d9488">allergy-free-travel.com</a>. If it wasn't you, just ignore it.</p>
</body></html>`;

  return { subject, text, html };
}
