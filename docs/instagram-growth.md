# Instagram growth (allergy_free_travel)

Updated 2026-12-10. Starting point: 8 followers, 120 posts, ~0.2 likes per
post over the last 45 days (all single images, posted 19:00-23:00 UTC).

## What runs automatically

- **Daily post** (`social-poster`, Site Agent 14:47 UTC): a **carousel** of
  up to 4 destination photos cropped to 4:5 portrait (falls back to one
  photo), a caption built for Instagram (hook, the real places in the
  guide, "save this", "link in bio", photo credits) and **exactly 5
  hashtags** (Instagram's limit since Dec 2025): `#AllergyFriendlyTravel`,
  a diet tag matched to the article, a destination tag, `#FoodAllergyTravel`,
  and one rotating/trending niche tag. Off switch for carousels:
  Supabase secret `INSTAGRAM_CAROUSEL_ENABLED=false`.
- **Weekly research** (`weekly-content-plan/instagram.ts`, Monday): our own
  account's posts by format and hour, saved in
  `content_plan_weekly.instagram`. Competitor research (top posts,
  hashtags and destinations of leading allergy/celiac accounts, via
  Business Discovery) is built in but **blocked by Meta**: the app returns
  `(#10) Application does not have permission` until it gets Advanced
  Access for `instagram_basic` + `instagram_manage_insights` through Meta
  App Review. Once approved it starts working with no code change, and
  destinations those accounts post about feed the plan's city picks.
  Off switch: `INSTAGRAM_RESEARCH_ENABLED=false`.
- **Link in bio**: `/latest/` lists the newest guides with a city search,
  links tagged `utm_campaign=bio`. Set the profile's website to
  `https://www.allergy-free-travel.com/latest/` (Instagram's API can't
  change the bio; today it points to the homepage).

## What is deliberately NOT automated

Likes, comments, follows, DMs on other accounts. Automating them breaks
Meta's Platform Terms and Instagram's rules on inauthentic behavior, and
gets accounts restricted or banned. They stay manual.

## Optional manual routine (10 minutes, 3-5 times a week)

1. Search 2 of these hashtags and open "Recent": `#celiactravel`,
   `#foodallergytravel`, `#glutenfreetravel`, `#allergymom`,
   `#nutfreetravel`.
2. Leave 3-5 real comments (a useful tip or question, not "great post!")
   on posts from people traveling with allergies. Mention a guide only if
   someone asks.
3. Reply to every comment and DM on our own posts within a day.
4. Follow 3-5 accounts you'd genuinely want in your feed (allergy parents,
   celiac travelers, allergy organisations). Never follow/unfollow in bulk.
5. Once a week, share the newest post to Stories with a link sticker to
   the guide (Stories link stickers ARE clickable).
