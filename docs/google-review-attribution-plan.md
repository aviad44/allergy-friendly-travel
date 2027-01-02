# Google review quotes: attribution now, own-words summaries next

Status 2026-12-31. Owner's decision (2026-12-30): keep the existing quotes for
now; prepare a plan and 10 own-words examples first (examples doc from the
Google Places cost task). Nothing in this plan is applied yet.

## The gap

Google Maps Platform terms for Places content shown outside a Google map ask
for: Google attribution, the review author's name (linking to their profile
where given), and no storage of review text beyond what the caching rules
allow (the place ID may be kept; most other content only briefly).
What we have today:

| Requirement | Today, after this PR |
| --- | --- |
| Google as the source | Yes: "Excerpt from a guest review on Google" under each quote |
| Link to the source | Yes: the place's Google Maps page (`source_url`) |
| Date | Our retrieval month, not the review's own date (not stored) |
| Author name | No: never stored |
| Storage age | 1,047 of 1,215 hotel and 1,117 of 1,357 restaurant excerpts are older than 30 days |

## Plan

1. **Now (this PR):** source line and Google Maps link on every card quote.
2. **Own-words summaries (needs the owner's go-ahead):** replace each stored
   excerpt with a one-sentence summary in our words ("One guest with celiac
   disease reported a separate gluten-free breakfast") plus our own tags,
   keep the Google Maps link from the place ID, and delete the stored
   review text. Pilot on 5 low-traffic guides for 28 days and compare
   clicks to Booking.com and Search Console before rolling out. Caveat: the
   Maps terms also restrict content "based on" Maps content, so a lawyer
   should look at the summary approach before the full rollout.
3. **Where a quote stays:** fetch it fresh (within the caching window) with
   the author's name and the review's relative time from Place Details, show
   both, and stop storing the text long term. This costs Google calls and
   must fit the ₪450 monthly ceiling; size it against `place_checks` first.
4. **Legacy hand-written quotes (25 in 13 `src/data/destination-*.ts`
   files):** no source is recorded. Trace each one or replace it with a
   summary from a stored, sourced review; remove any that can't be traced.

Visitor reviews written on our own site (`place_reviews`) are first-party and
not affected.
