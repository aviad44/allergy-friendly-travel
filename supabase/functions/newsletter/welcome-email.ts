// Welcome emails for the gluten-free hotels pack (owner approved, 2026-12-29).
//
// Four emails over 9 days after the confirmation click, sent by the daily
// action `welcome_sequence` (index.ts). Only to confirmed addresses that asked
// for this pack; the signup form and the confirmation email say they come.
//   1. day 0: the PDF link and how to use it
//   2. day 2: how to email a hotel before booking, and the allergy card
//   3. day 5: 3 more hotels from our guides, summed up in our own words
//   4. day 9: one question: which city would a full pack be useful for?
//      They answer by replying. Nothing is sold; nothing is stored about them.
//
// Rules, the same as the PDF: no review text (Google Maps Platform Terms), only
// summaries in our own words with a link to the guide that quotes the guest; no
// "safe" in our own voice; links go to our pages (the Booking buttons and their
// disclosure are there), each with utm_source=gf_pack&utm_medium=email.
// Every email has the unsubscribe link and the postal address (CAN-SPAM).

const SITE_URL = "https://www.allergy-free-travel.com";

/**
 * When each email is due: email 1 right after the confirmation click, then each
 * next one this many days after the previous one was sent (days 0, 2, 5, 9).
 */
export const WELCOME_GAP_DAYS = [0, 2, 3, 4] as const;
export const WELCOME_STEPS = WELCOME_GAP_DAYS.length;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The email number (1-4) due for a row, or null when none is due yet.
 * sentSteps = welcome_step, lastSentAt = welcome_sent_at.
 */
export function dueWelcomeStep(
  sentSteps: number,
  confirmedAt: string | null,
  lastSentAt: string | null,
  now = Date.now(),
): number | null {
  if (sentSteps >= WELCOME_STEPS) return null;
  const from = sentSteps === 0 ? confirmedAt : lastSentAt;
  if (!from) return null;
  return now - new Date(from).getTime() >= WELCOME_GAP_DAYS[sentSteps] * DAY_MS ? sentSteps + 1 : null;
}

const site = (path: string, step: number) =>
  `${SITE_URL}${path}?utm_source=gf_pack&utm_medium=email&utm_campaign=welcome-${step}`;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface Block {
  text: string;
  html: string;
}

const para = (t: string): Block => ({ text: t, html: `  <p>${esc(t)}</p>` });
const linkLine = (label: string, url: string): Block => ({
  text: `${label}: ${url}`,
  html: `  <p><a href="${esc(url)}" style="color:#0d9488;font-weight:bold">${esc(label)}</a></p>`,
});
const button = (label: string, url: string): Block => ({
  text: `${label}: ${url}`,
  html: `  <p style="margin:24px 0"><a href="${esc(url)}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">${esc(label)}</a></p>`,
});
const list = (items: string[]): Block => ({
  text: items.map((i) => `- ${i}`).join("\n"),
  html: `  <ul>${items.map((i) => `<li style="margin-bottom:6px">${esc(i)}</li>`).join("")}</ul>`,
});

const AFFILIATE_LINE =
  "Our hotel guides link to Booking.com. If you book through them we may earn a commission, at no extra cost to you. It never affects which hotels we list.";
const CHECK_LINE = "These are what individual guests reported, not a safety guarantee. Confirm your needs with the hotel before you book.";

// The 3 hotels in email 3: on the positive list of /gluten-free-hotels/ on
// 2026-12-29, each with a coeliac guest review and a Booking button on its guide.
// Summaries in our own words; re-check them if a guide changes.
export const EMAIL3_HOTELS = [
  {
    name: "Secret Garden Chiang Mai",
    area: "Chiang Mai, Thailand",
    summary: "A guest with coeliac disease wrote that the staff made sure their food had no gluten or wheat.",
    path: "/destinations/chiang-mai-allergy-friendly-food-options/",
  },
  {
    name: "Home Hotel Katajanokka",
    area: "Helsinki, Finland",
    summary: "A parent wrote that their coeliac daughter found plenty to eat at breakfast, with clear labels and care taken over cross-contact.",
    path: "/destinations/helsinki-food-allergies-travel-guide/",
  },
  {
    name: "Berkeley Hotel",
    area: "Dubrovnik, Croatia",
    summary: "A guest's coeliac wife had gluten-free choices at the breakfast included in their stay, every morning.",
    path: "/destinations/dubrovnik-food-allergy-hotels/",
  },
] as const;

function content(step: number): { subject: string; heading: string; blocks: Block[] } {
  switch (step) {
    case 1:
      return {
        subject: "Your gluten-free hotels PDF",
        heading: "Here's your PDF",
        blocks: [
          para("Thanks for confirming. Here's the PDF of hotels where coeliac guests reported gluten-free meals."),
          button("Download the PDF", site("/trip-pack/gluten-free-hotels/", 1)),
          para("Three ways to get the most out of it:"),
          list([
            "Pick two or three hotels in the places you're thinking of, and send each one the question under its name.",
            "Before you book, send the email you can copy from the PDF. Keep the reply and show it when you check in.",
            "Read the guest's own words on the guide. The link is under each hotel.",
          ]),
          para("Looking for somewhere else? Every hotel where a guest reported gluten-free food is on one page, by country."),
          linkLine("All gluten-free hotels", site("/gluten-free-hotels/", 1)),
          para("In two days we'll send you a short guide to writing to a hotel before you book."),
          para(CHECK_LINE),
        ],
      };
    case 2:
      return {
        subject: "How to ask a hotel about coeliac disease before you book",
        heading: "Before you book: write to the hotel",
        blocks: [
          para("A hotel's answer to one short email tells you more than any review. A useful reply says what the kitchen does and who to speak to. A vague one is a reason to ask again or choose another hotel."),
          para("Three questions worth asking:"),
          list([
            "What can I eat at breakfast, and is it prepared and served apart from other bread?",
            "Is there a separate toaster, and can the kitchen avoid cross-contact for my meals?",
            "Who should I speak to when I arrive?",
          ]),
          para("Say that you have coeliac disease, not only that you eat gluten-free. Some staff hear \"gluten-free\" as a preference."),
          para("For restaurants, a card in the local language helps: you show it, and the kitchen reads exactly what you can't eat. It's free and there's no signup."),
          button("Make your free allergy card", site("/allergy-translation-card/", 2)),
          para(CHECK_LINE),
        ],
      };
    case 3:
      return {
        subject: "3 more hotels where coeliac guests reported gluten-free food",
        heading: "3 more hotels for your list",
        blocks: [
          para("These weren't in the PDF. In each one, a guest with coeliac disease, or travelling with someone who has it, described the gluten-free food they were given."),
          ...EMAIL3_HOTELS.flatMap((h) => [
            {
              text: `${h.name} (${h.area})\n${h.summary}`,
              html: `  <p><b>${esc(h.name)}</b><br><span style="color:#6b7280;font-size:13px">${esc(h.area)}</span><br>${esc(h.summary)}</p>`,
            },
            linkLine("Read the guest's own words on the guide", site(h.path, 3)),
          ]),
          para(CHECK_LINE),
          para(AFFILIATE_LINE),
        ],
      };
    default:
      return {
        subject: "One question: where are you travelling next?",
        heading: "Which city would help you most?",
        blocks: [
          para("This is the last of these welcome emails."),
          para("We're thinking about making a fuller pack for one city at a time: hotels and restaurants where guests with coeliac disease reported eating well, with questions to ask each one."),
          para("Would that be useful to you, and for which city? Just reply to this email with the name of the city. One word is enough."),
          linkLine("Gluten-free guides, city by city", site("/gluten-free/", 4)),
          para(CHECK_LINE),
        ],
      };
  }
}

export interface WelcomeEmailOptions {
  unsubscribeUrl: string;
  postalAddress: string;
  /** The address also asked for the weekly guides (told in the footer). */
  weeklyOptIn: boolean;
}

/** Email `step` (1-4) of the welcome sequence. */
export function welcomeEmail(step: number, opts: WelcomeEmailOptions) {
  const { subject, heading, blocks } = content(step);
  const why = opts.weeklyOptIn
    ? "You're receiving this because you asked for our gluten-free hotels PDF and our weekly guides."
    : `You're receiving this because you asked for our gluten-free hotels PDF. This is email ${step} of 4, and then these emails stop.`;
  const text =
    blocks.map((b) => b.text).join("\n\n") +
    `\n\nAllergy-Free Travel\n${SITE_URL}/\n\n${why}\nUnsubscribe: ${opts.unsubscribeUrl}\n${opts.postalAddress}`;
  const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px;line-height:1.5">
  <h2 style="color:#115e59;margin:0 0 16px">${esc(heading)}</h2>
${blocks.map((b) => b.html).join("\n")}
  <p style="font-size:13px;color:#6b7280;margin-top:32px">Allergy-Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
  <p style="font-size:12px;color:#6b7280">${esc(why)} <a href="${esc(opts.unsubscribeUrl)}" style="color:#6b7280">Unsubscribe</a><br>${esc(opts.postalAddress)}</p>
</body></html>`;
  return { subject, text, html };
}
