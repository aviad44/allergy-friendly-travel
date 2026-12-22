# "Listed on Allergy-Free Travel" badge

A plain badge any hotel or restaurant listed in one of our guides can put on its
own site. It says only "Listed on": no safety claim, no score, no level. It is
separate from the questionnaire badge (`/get-the-badge/`, `/badges/<slug>.svg`,
`docs/hotel-badge-outreach.md`), which this doesn't touch.

- Image (the same for every place): `https://www.allergy-free-travel.com/listed-on/allergy-free-travel.png`
- 780x240 PNG, shown at 260x80, rounded corners transparent.
- Design source: `scripts/listed-on-badge.html`. PNGs are cached for 7 days as
  immutable, and places embed this URL: never delete or rename the file.

## Template

Replace only the two placeholders:

- `{GUIDE_URL}`: the guide that lists the place, with the trailing slash, e.g.
  `https://www.allergy-free-travel.com/restaurants/athens/`
- `{CAMPAIGN}`: `<place>_<city>`, lowercase letters, digits and underscores, e.g. `olyn_athens`

```html
<a href="{GUIDE_URL}?utm_source=badge&amp;utm_medium=referral&amp;utm_campaign={CAMPAIGN}" target="_blank" rel="noopener"><img src="https://www.allergy-free-travel.com/listed-on/allergy-free-travel.png" alt="Listed on Allergy-Free Travel" width="260" height="80" style="max-width:100%;height:auto;border:0"></a>
```

## OLYN, Athens

```html
<a href="https://www.allergy-free-travel.com/restaurants/athens/?utm_source=badge&amp;utm_medium=referral&amp;utm_campaign=olyn_athens" target="_blank" rel="noopener"><img src="https://www.allergy-free-travel.com/listed-on/allergy-free-travel.png" alt="Listed on Allergy-Free Travel" width="260" height="80" style="max-width:100%;height:auto;border:0"></a>
```

Clicks show in GA4 under source / medium `badge / referral`, by campaign.
