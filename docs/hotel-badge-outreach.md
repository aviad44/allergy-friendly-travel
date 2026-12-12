# Hotel badge outreach: approved email wording

Owner-approved wording for the hotel invitations (2026-12-12). Only rows the
owner approved (`badge_outreach.status = 'approved'`) are sent. No recipient
addresses belong in this file.

## How sending works

- Edge Function `badge-outreach` (verify_jwt false), called once a day at
  08:00 UTC by the pg_cron job `badge-outreach-daily`
  (`public.trigger_badge_outreach()`, key in Vault `badge_outreach_key`).
- From: `The Allergy Free Travel team <hotels@news.allergy-free-travel.com>`.
  Signed by the site team, not by the owner (owner's request).
- Reply-To: `contact@allergy-free-travel.com` (root domain, ImprovMX forwards
  it; `news.` has no MX and can't receive mail).
- At most 5 new invitations a UTC day (owner-approved pacing; raising it is
  the owner's decision). One follow-up 7+ days later, at most 5 a day, only
  if the hotel hasn't opted out and no questionnaire came from its invite.
- Opt-out: a "no thanks" reply reaches the owner's inbox; mark that row
  `status = 'opted_out'`, `opted_out_at = now()`. The List-Unsubscribe link
  shows a confirmation button on GET and opts out only on POST (RFC 8058
  one-click POST or the button): mail security scanners open every link in
  a message seconds after delivery, and on the first batch a GET opt-out
  wrongly opted out 4 of 5 hotels (reverted).

Rules for this copy:
- Every claim must be true. Don't call the site large, and don't promise traffic.
- Don't mention Booking.com or any booking channel: hotels pay commission there.
  Don't promise a "direct link" to the hotel or its website either; `/verified/`
  shows our Booking.com affiliate button to travelers.
- The first line ("guest reviews mention...") is only for hotels whose stored
  Google review excerpts actually mention allergy handling. For other hotels,
  drop that sentence.
- The 220 million figure is the FAO's ("Approximately 220 million people
  worldwide have food allergies").

## Invitation

Subject: {Hotel} is in our {City} food allergy guide: your free badge

Hi {Hotel} team,

Guest reviews mention how {Hotel} handles food allergies, so your hotel is in our {City} food allergy guide on Allergy Free Travel.

About 220 million people worldwide have food allergies (FAO), and when they travel, the first thing they look for is a place where they can eat safely.

We'd like to give {Hotel} a free Allergy Free Travel badge:
- A badge to show on your own website.
- A listing on our page of badged hotels, where allergy travelers look for a safe place to stay.
- The allergens you can cater for, shown next to your hotel's name.

It's free and takes about 3 minutes: 8 yes/partly/no questions about your kitchen, buffet labels and staff training. If someone else handles this, you can forward this email to your F&B or kitchen manager.

{Questionnaire link}

We're starting with a small group of hotels in each destination.

The Allergy Free Travel team

If you'd rather not hear from us, reply "no thanks" and we won't write again.

## Follow-up (once, about a week later, only if the questionnaire wasn't filled in)

Subject: Re: {Hotel} is in our {City} food allergy guide: your free badge

Hi {Hotel} team,

The free badge questionnaire for {Hotel} is still open. It takes about 3 minutes, and anyone on your kitchen or F&B team can fill it in.

{Questionnaire link}

The Allergy Free Travel team

If you'd rather not hear from us, reply "no thanks" and we won't write again.
