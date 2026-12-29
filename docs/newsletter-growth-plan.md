# Newsletter growth plan (2026-12-28)

Owner asked: make the signup more prominent, send one more confirmation email
3-4 days after signup, and keep a subscriber list that can always be exported
and targeted.

## Where things stand (database, 2026-12-28 22:10 UTC)

- Confirmed: 8 (footer 7, London trip pack 1). All 8 are in Kit.
- Pending: 10. Nine are "Email me my card" requests from 20-25.12, made before
  the card's opt-in box existed (PR 164): they asked only for a card. One asked
  for the London trip pack (26.12).
- Unsubscribed: 1.
- Every first email so far promised: "if you don't confirm, we won't email you
  again". So the reminder only goes to signups made after this change, whose
  first email says one reminder may follow. The current 10 get none.

## Signup forms today

Footer (compact), end of every hotel and restaurant guide, Gluten-free,
New Year's Eve and Airlines pages, the card page after a card is made, and the
London trip pack offer (top and end of the two London guides). Nothing on the
home page, nothing in the middle of a guide, no menu link, no newsletter page.

## Placements, best first

| # | Placement | Why | Work |
|---|---|---|---|
| 1 | Box right under the home page hero | Most ad traffic lands on the home page, and it has no form above the footer | Small: reuse `NewsletterSignup`, source `home` |
| 2 | Box inside guides after the 3rd place | Google visitors land on guides and few scroll to the end form | Small: one spot in `ArticleDetail` + `RestaurantDetail`, source `<city>-guide-mid` |
| 3 | Bigger opt-in on the card page (still unticked) | The card is the biggest email source (9 in 6 days) | Small: wording and layout in `CardEmailAndShare` |
| 4 | "Newsletter" in the top menu + a `/newsletter/` page saying what arrives and how often | A place to link from posts, WhatsApp and emails | Medium: new prerendered route, sitemap |
| 5 | Small closable bar on guides after 60% scroll, once per visitor | Catches readers who finished the guide | Medium. No full-screen popup: Google ranks pages with intrusive mobile popups lower |
| 6 | More trip packs (Paris, Rome) like London | The London pack brought 2 requests in 2 days | Larger: data file and PDF per city |

Each placement gets its own `source`, so the export view below shows which one
brings confirmed subscribers.

## Built in this PR

1. **One confirmation reminder.** Daily (Site Agent), to `pending` rows that
   asked for the newsletter (`newsletter_requested_at`), 3+ days after their
   confirmation email and while its link still works, once per address
   (`confirm_reminder_sent_at`). Same confirm link. Never to confirmed or
   unsubscribed rows, or to someone who only asked for a card. Off until the
   Supabase secret `NEWSLETTER_REMINDERS_LIVE` is `true`.
2. **Export view** `newsletter_subscribers_export` (no tokens): email, status,
   `can_email`, `signup_type`, `source`, `interest` (city), `card_language`,
   dates, `in_kit`. Export: Supabase dashboard -> Table Editor ->
   `newsletter_subscribers_export` -> Export -> CSV, or SQL editor ->
   `select * from newsletter_subscribers_export where can_email` -> Download.
   Email only `can_email = true` rows. For sending, Kit already has the
   confirmed list with a tag per guide or card language.

## Not built

- Allergies are not stored for subscribers. They are health data; storing
  them needs explicit consent and a privacy-policy change, so it waits for the
  owner to ask.
