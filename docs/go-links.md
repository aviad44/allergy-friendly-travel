# Short links: /go/&lt;slug&gt;

Short, readable links for posts, bios, chats, print and talks, e.g.
`allergy-free-travel.com/go/card`. Added 2026-12-31 (owner asked for it).

## How it works

- Slug map: `netlify/go-links.mjs` (`GO_LINKS`). One line per link: slug,
  destination path, UTM tags, date added, note. This is the only place slugs
  live.
- The edge function `netlify/edge-functions/go-links.js` (path `/go/*`)
  answers each request with a **302** to the destination, plus
  `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store` (so a changed
  destination applies at once). Edge functions run before `netlify.toml`'s
  redirect rules; an unknown slug falls through to the site's real 404.
- Any production host (apex, www, the old domain, the netlify.app name) goes
  straight to `https://www.allergy-free-travel.com` with the trailing slash,
  so there is one hop, not two. A deploy preview stays on its preview host.
- `scripts/test-go-links.mjs` runs in the "Deploy site" workflow before the
  build and fails it on: a bad or duplicate slug, a destination that isn't a
  page on this site with its trailing slash (no external URLs, so no open
  redirect), missing UTM source/medium/campaign, a `/go/` path in the sitemap,
  or a `/go/` link anywhere in the site's own code (internal links go to the
  real page).

## Query strings

The destination's UTM tags always win. Anything else on the short link is
kept:

| Short link | Lands on |
|---|---|
| `/go/nye-fb` | `/destinations/new-years-eve-food-allergies/?utm_source=facebook&utm_medium=social&utm_campaign=nye_2026` |
| `/go/nye-fb?fbclid=abc` | same, plus `&fbclid=abc` |
| `/go/nye-fb?utm_source=x` | same as the first row (`utm_source=x` dropped) |
| `/go/nye-fb?utm_content=post1` | same, plus `&utm_content=post1` (the slug sets no content) |

So for a paid ad, link straight to the page and let Meta's URL parameters
tag it: a short link would replace Meta's dynamic `utm_source` /
`utm_campaign` with its own. Short links are for organic places. For one
placement per link (e.g. the Instagram bio vs. a Facebook group), add a slug
per placement.

## Not in robots.txt on purpose

`/go/` is not disallowed: a disallowed URL can still appear in Google
without content (Google can't see the noindex), and link-preview crawlers
(Facebook, WhatsApp) must follow the redirect to read the destination's OG
tags. The 302 plus the noindex header keeps the short URL itself out of
search; the destination keeps its own canonical.

## Adding a link

Add a line to `GO_LINKS`, run `node scripts/test-go-links.mjs` (it needs the
repo's dependencies, or the workflow runs it), open a PR. Changing a
destination is the same one-line edit; old shared links follow it.

## Slugs (2026-12-31)

| Slug | Destination | UTMs |
|---|---|---|
| `nye-fb` | `/destinations/new-years-eve-food-allergies/` | facebook / social / nye_2026 |
| `card` | `/allergy-translation-card/` | shortlink / referral / allergy_card |
| `london-pack` | `/destinations/london/` (the London hotels guide, where the free London trip pack is offered) | shortlink / referral / london_trip_pack |
| `airlines` | `/destinations/airlines/` | shortlink / referral / airline_policies |
