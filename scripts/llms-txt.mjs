// Builds dist/llms.txt at deploy time: the hand-written public/llms.txt
// (site description, methodology, hubs) plus an auto-generated list of every
// published hotel and restaurant guide, newest first. Before 2026-12-04 the
// file was static and only linked the hub pages, so AI answer engines that
// read llms.txt never saw the ~150 individual guides. Each Netlify rebuild
// (triggered after every publish) refreshes the list, with no manual edits.
// Titles come straight from seo_articles; nothing is written or invented.

export const SITE = 'https://www.allergy-free-travel.com';
export const AUTO_MARKER = '<!-- auto-generated below at build time: do not edit by hand -->';

function clean(text) {
  return String(text || '').replace(/[\r\n]+/g, ' ').replace(/[\[\]]/g, '').trim();
}

export function articleUrl(a) {
  return `${SITE}/${a.content_type === 'restaurant' ? 'restaurants' : 'destinations'}/${a.slug}/`;
}

export function buildLlmsTxt(base, articles) {
  // Drop any section a previous build appended, so rebuilding is idempotent.
  const head = base.split(AUTO_MARKER)[0].trimEnd();
  const published = [...articles]
    .filter((a) => a.slug && a.title)
    .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')));
  const section = (heading, intro, list) => list.length === 0 ? '' : [
    `## ${heading}`,
    intro,
    '',
    ...list.map((a) => `- [${clean(a.title)}](${articleUrl(a)})${a.meta_description ? `: ${clean(a.meta_description)}` : ''}`),
    '',
  ].join('\n');
  return [
    head,
    '',
    AUTO_MARKER,
    '',
    section('All hotel guides', 'Every published destination guide, newest first.', published.filter((a) => a.content_type !== 'restaurant')),
    section('All restaurant guides', 'Every published restaurant guide, newest first.', published.filter((a) => a.content_type === 'restaurant')),
  ].join('\n').trimEnd() + '\n';
}
