// deno test supabase/functions/newsletter/reminder-email_test.ts
import assert from "node:assert/strict";
import { confirmReminderEmail, REMINDER_NOTICE } from "./reminder-email.ts";
import { tripPackConfirmEmail } from "./trip-pack.ts";
import { cardEmail } from "./card-email.ts";

const url = "https://www.allergy-free-travel.com/newsletter/confirm/?token=00000000-0000-4000-8000-000000000000&pack=london";

Deno.test("reminder: newsletter version says it is the only one", () => {
  const m = confirmReminderEmail(url.replace("&pack=london", ""), false);
  assert.match(m.subject, /^Reminder: please confirm/);
  assert.match(m.text, /only reminder/);
  assert.match(m.html, /Confirm my subscription/);
  assert.doesNotMatch(m.html, /trip pack/);
});

Deno.test("reminder: trip pack version escapes & in the link", () => {
  const m = confirmReminderEmail(url, true);
  assert.match(m.subject, /London trip pack/);
  assert.ok(m.html.includes("&amp;pack=london"));
  assert.ok(!m.html.includes("&pack=london\""));
  assert.ok(m.text.includes(url));
});

Deno.test("first emails that allow a reminder say so", () => {
  assert.ok(tripPackConfirmEmail(url).text.includes(REMINDER_NOTICE));
  const card = { language: "es", languageName: "Spanish", allergies: ["peanuts"], translatedText: "x", guidePath: "/restaurants/" };
  assert.ok(cardEmail(card, url, true).text.includes(REMINDER_NOTICE));
  // No tick = no reminder, so the card email doesn't mention one.
  assert.ok(!cardEmail(card, url, false).text.includes(REMINDER_NOTICE));
});
