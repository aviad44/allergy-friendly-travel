// Offline test for content-pipeline's pre-publish quality gate.
//   node --experimental-strip-types scripts/test-article-quality.mjs
// Network calls (OpenAI judge, link checks, CJ redirect) go through an
// injected fake fetch, so this runs without keys or internet.
import assert from 'node:assert/strict';
import {
  scoreArticle, scoreStructure, scoreLinks, scoreAllergen, findAbsoluteSafetyClaims, hasConfirmReminder,
  extractLinks, parseJudgeResponse, classifyStatus, summarize,
} from '../supabase/functions/content-pipeline/quality.ts';

const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
const entities = [
  { name: 'Hotel Alpha', booking_url: 'https://www.booking.com/searchresults.html?ss=Hotel%20Alpha', evidence: 'The staff were very careful with my celiac disease and the chef made separate gluten-free breakfast.' },
  { name: 'Beta Inn', booking_url: 'https://www.booking.com/searchresults.html?ss=Beta%20Inn', evidence: 'They had gluten-free bread at breakfast.' },
  { name: 'Gamma Suites', booking_url: 'https://www.booking.com/searchresults.html?ss=Gamma', evidence: 'Kitchen accommodated my nut allergy without fuss.' },
];
const goodMd = `# Food-Allergy-Friendly Hotels in Vienna

Travelers with food allergies can stay comfortably in Vienna: real guests report careful gluten-free and nut-free handling at Hotel Alpha, Beta Inn and Gamma Suites.

## Hotel Alpha
One guest wrote that staff were very careful with their celiac disease. ${words(140)}

## Beta Inn
A guest mentioned gluten-free bread at breakfast. ${words(140)}

## Gamma Suites
One reviewer said the kitchen accommodated their nut allergy. ${words(140)}

## Practical tips
Always confirm your allergy needs directly with the hotel before booking. ${words(60)}`;
const good = {
  title: 'Vienna Hotels for Food Allergies: Real Guest Reviews',
  meta_description: 'Hotels in Vienna where real guests with celiac disease and nut allergies reported careful handling, from verified Google reviews, with booking links.',
  content_markdown: goodMd,
};

function fakeFetch({ judge, statuses = {}, cj = { status: 302, location: 'https://www.booking.com/x' } }) {
  return async (url, init) => {
    const headers = (h) => ({ get: (k) => h[k.toLowerCase()] ?? null });
    if (url.startsWith('https://api.openai.com')) {
      if (judge === 'error') return { ok: false, status: 500, text: async () => 'boom', headers: headers({}) };
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(judge) } }] }), headers: headers({}) };
    }
    if (url.includes('jdoqocy.com')) return { status: cj.status, headers: headers({ location: cj.location }) };
    if (statuses[url] === 'dns') throw new Error('dns error: failed to lookup address information: Name or service not known');
    return { status: statuses[url] ?? 200, headers: headers({}) };
  };
}
const cleanJudge = { claims: [{ claim: 'careful with celiac', entity: 'Hotel Alpha', supported: true, severity: 'high' }], has_confirm_reminder: true };

// --- a clean article passes ---
{
  const r = await scoreArticle({ article: good, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k', fetchImpl: fakeFetch({ judge: cleanJudge }) });
  assert.equal(r.blockers.length, 0, summarize(r));
  assert.equal(r.parts.allergen.score, 50, summarize(r));
  assert.equal(r.parts.links.score, 20, summarize(r));
  assert.equal(r.parts.structure.score, 30, summarize(r));
  assert.equal(r.passed, true);
}

// --- fail closed: judge down → held, even if everything else is perfect ---
{
  const r = await scoreArticle({ article: good, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k', fetchImpl: fakeFetch({ judge: 'error' }) });
  assert.equal(r.passed, false);
  assert.ok(r.blockers.some((b) => b.code === 'judge-unavailable'));
  const r2 = await scoreArticle({ article: good, contentType: 'hotel', entities, city: 'Vienna', openaiKey: undefined, fetchImpl: fakeFetch({ judge: cleanJudge }) });
  assert.equal(r2.passed, false, 'no OpenAI key must hold');
}

// --- unsupported high-severity allergen claim → blocker ---
{
  const judge = { claims: [{ claim: 'Beta Inn is safe for nut allergies', entity: 'Beta Inn', supported: false, severity: 'high', reason: 'review only mentions gluten-free bread' }], has_confirm_reminder: true };
  const r = await scoreArticle({ article: good, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k', fetchImpl: fakeFetch({ judge }) });
  assert.equal(r.passed, false);
  assert.ok(r.blockers.some((b) => b.code === 'unsupported-allergen-claim'));
}

// --- low-severity overstatements cost points; two + no reminder drops under 80 ---
{
  const judge = { claims: [
    { claim: 'a haven for allergy sufferers', supported: false, severity: 'low' },
    { claim: 'everyone loves it', supported: false, severity: 'low' },
  ], has_confirm_reminder: false };
  const art = { ...good, content_markdown: goodMd.replace('Always confirm your allergy needs directly with the hotel before booking.', 'Enjoy Vienna.') };
  const r = await scoreArticle({ article: art, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k', fetchImpl: fakeFetch({ judge }) });
  assert.equal(r.parts.allergen.score, 50 - 16 - 10);
  assert.equal(r.blockers.length, 0);
  assert.equal(r.passed, false, summarize(r));
}

// --- invented / dead links in the text → blocker (the real 2026-12-08 Austin case) ---
{
  const md = goodMd.replace('## Beta Inn', '## Beta Inn\n[Beta Inn](https://goo.gl/maps/WuyKPc5RoC12) is central.');
  const r = await scoreArticle({ article: { ...good, content_markdown: md }, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k',
    fetchImpl: fakeFetch({ judge: cleanJudge, statuses: { 'https://goo.gl/maps/WuyKPc5RoC12': 404 } }) });
  assert.equal(r.passed, false);
  assert.ok(r.blockers.some((b) => b.code === 'broken-link'));
  const r2 = await scoreArticle({ article: { ...good, content_markdown: md.replace('goo.gl/maps/WuyKPc5RoC12', 'nope.invalid/x') }, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k',
    fetchImpl: fakeFetch({ judge: cleanJudge, statuses: { 'https://nope.invalid/x': 'dns' } }) });
  assert.ok(r2.blockers.some((b) => b.code === 'broken-link'), 'DNS failure = broken');
  // a bot wall (403) is not broken
  const r3 = await scoreArticle({ article: { ...good, content_markdown: md }, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k',
    fetchImpl: fakeFetch({ judge: cleanJudge, statuses: { 'https://goo.gl/maps/WuyKPc5RoC12': 403 } }) });
  assert.equal(r3.blockers.length, 0);
}
assert.deepEqual(extractLinks('a [x](https://a.com/b) and <https://c.com> [y](https://a.com/b)'), ['https://a.com/b', 'https://c.com']);
assert.equal(classifyStatus(404), false);
assert.equal(classifyStatus(429), true);
assert.equal(classifyStatus(null), null);

// --- affiliate: missing booking URL and a broken CJ redirect cost points but don't block ---
{
  const ents = entities.map((e, i) => (i === 0 ? { ...e, booking_url: 'https://hotel-alpha.example' } : e));
  const l = scoreLinks('hotel', ents, [], { url: 'cj', status: 200, ok: false });
  assert.equal(l.score, 20 - 3 - 5); // 2/3 entities → 7/10, CJ broken → 0/5, inline 5
  assert.equal(l.blockers.length, 0);
  // restaurants: website is enough, no CJ check
  const lr = scoreLinks('restaurant', [{ name: 'R', website_url: 'https://r.example', evidence: '' }], [], null);
  assert.equal(lr.score, 20);
}

// --- absolute safety promises are blockers regardless of the judge ---
assert.equal(findAbsoluteSafetyClaims('Hotel Alpha is 100% safe for celiacs.').length, 1);
assert.equal(findAbsoluteSafetyClaims('The kitchen is completely safe for nut allergies.').length, 1);
assert.equal(findAbsoluteSafetyClaims('Dining here is risk-free.').length, 1);
assert.equal(findAbsoluteSafetyClaims("You don't need to carry an EpiPen here.").length, 1);
assert.equal(findAbsoluteSafetyClaims('It offers a safe dining experience, one guest said.').length, 0, 'hedged everyday wording is the judge’s call');
{
  const a = scoreAllergen({ ...good, content_markdown: goodMd + '\nBeta Inn guarantees no cross-contamination.' }, { ok: true, claims: [], has_confirm_reminder: true, model: 'x' });
  assert.ok(a.blockers.some((b) => b.code === 'absolute-safety-claim'));
}
assert.equal(hasConfirmReminder('Always confirm your allergy needs directly with the restaurant.'), true);
assert.equal(hasConfirmReminder('Let the staff know about your allergy when you arrive.'), true);
assert.equal(hasConfirmReminder('Enjoy the food.'), false);

// --- judge parsing fails closed ---
assert.equal(parseJudgeResponse('not json', 'm').ok, false);
assert.equal(parseJudgeResponse('{"foo":1}', 'm').ok, false);
{
  const p = parseJudgeResponse('{"claims":[{"claim":"x","supported":"yes","severity":"medium"}],"has_confirm_reminder":true}', 'm');
  assert.equal(p.claims[0].supported, false, 'only literal true counts as supported');
  assert.equal(p.claims[0].severity, 'high', 'unknown severity treated as high');
}

// --- structure (AEO/GEO) ---
{
  const s = scoreStructure(good, entities, 'Vienna');
  assert.equal(s.score, 30, JSON.stringify(s.findings));
  const thin = { title: 'Short', meta_description: 'too short', content_markdown: `# T\n\n${words(120)}\n\n## Hotel Alpha\n${words(50)}` };
  const t = scoreStructure(thin, entities, 'Vienna');
  const codes = t.findings.map((f) => f.code);
  for (const c of ['too-short', 'few-sections', 'entity-without-section', 'long-intro', 'intro-missing-city', 'title-length', 'title-missing-city', 'meta-length']) {
    assert.ok(codes.includes(c), `expected ${c}, got ${codes}`);
  }
  // A real 2026-12 guide's layout: "# Introduction" heading, intro on the line right after it
  const paris = { title: 'Navigating Food Allergies in Paris: Top Gluten-Free Spots', meta_description: 'x'.repeat(141),
    content_markdown: `# Introduction\nParis is known for its culinary scene. Here is a guide to gluten-free spots.\n\n## Loulou\n${words(200)}\n\n## Tasca\n${words(200)}\n\n## Little Nonna\n${words(200)}` };
  const ps = scoreStructure(paris, [{ name: 'Loulou' }, { name: 'Tasca' }, { name: 'Little Nonna' }], 'Paris');
  assert.equal(ps.score, 30, JSON.stringify(ps.findings));
}

console.log('article quality gate: all tests passed');

// --- deterministic link unwrapping + revision prompt ---
{
  const { stripInlineLinks, buildRevisionPrompt } = await import('../supabase/functions/content-pipeline/quality.ts');
  assert.equal(stripInlineLinks('Visit [Corinne](https://goo.gl/maps/x) today, see <https://a.com> or https://b.com/x.'), 'Visit Corinne today, see or .');
  assert.deepEqual(extractLinks(stripInlineLinks(goodMd + '\n[Beta Inn](https://goo.gl/maps/y)')), []);
  const r = await scoreArticle({ article: good, contentType: 'hotel', entities, city: 'Vienna', openaiKey: 'k',
    fetchImpl: fakeFetch({ judge: { claims: [{ claim: 'nut-safe', entity: 'Beta Inn', supported: false, severity: 'high' }], has_confirm_reminder: true } }) });
  const p = buildRevisionPrompt(good, entities, 'Vienna', r);
  assert.ok(p.includes('MUST FIX') && p.includes('nut-safe') && p.includes('Hotel Alpha; Beta Inn; Gamma Suites'));
}
{
  const { checkCjRedirect } = await import('../supabase/functions/content-pipeline/quality.ts');
  const f = (loc) => async () => ({ status: 302, headers: { get: () => loc } });
  assert.equal((await checkCjRedirect('https://www.booking.com/x', f('https://cj.dotomi.com/4d81gv32L/v16/abc'))).ok, true, 'live 2026-12-09 CJ hop');
  assert.equal((await checkCjRedirect('https://www.booking.com/x', f('https://www.booking.com/searchresults.html'))).ok, true);
  assert.equal((await checkCjRedirect('https://www.booking.com/x', f('https://example.com/parked'))).ok, false);
}
console.log('link unwrapping + revision prompt + CJ redirect: passed');

// --- re-audit: whole-sentence edits on published articles ---
{
  const { applyClaimEdits, parseClaimEdits, allergenProblems, sentenceSpans } = await import('../supabase/functions/content-pipeline/quality.ts');
  const md = `## Hotel Alpha\nThe kitchen is completely safe for nut allergies. Staff were careful with celiac disease, allowing guests to eat without fear of cross-contamination.\n\n## Beta Inn\n- They use a separate fryer for gluten-free food.\n- Gluten-free bread at breakfast.\n- **Tip:** The chef caters to all manner of dietary needs.`;
  assert.equal(sentenceSpans(md).length, 5);
  const edits = parseClaimEdits(JSON.stringify({ edits: [
    // exact whole sentence, delete
    { find: 'The kitchen is completely safe for nut allergies.', replace: '' },
    // paraphrased find (not in text) -> fuzzy match to the real bullet, softened
    { find: 'They use a dedicated separate fryer for gluten free food', replace: 'One guest mentioned gluten-free options.' },
    // fragment + first-person replacement -> whole sentence deleted instead
    { find: 'allowing guests to eat without fear of cross-contamination.', replace: 'As someone with celiac disease, I loved it.' },
    // nothing like this in the article
    { find: 'The rooftop pool is open all year round for everyone', replace: '' },
    // heading
    { find: '## Hotel Alpha', replace: '## Hotel A' },
    // bold label kept when the sentence is rewritten
    { find: '**Tip:** The chef caters to all manner of dietary needs.', replace: 'A reviewer said the chef caters to dietary needs.' },
  ] }));
  const r = applyClaimEdits(md, edits);
  assert.equal(r.applied.length, 4, JSON.stringify(r, null, 1));
  assert.equal(r.skipped.length, 2);
  assert.ok(!r.markdown.includes('completely safe'));
  assert.ok(!r.markdown.includes('cross-contamination'));
  assert.ok(!r.markdown.includes(' I loved'));
  assert.ok(r.markdown.includes('- One guest mentioned gluten-free options.'), r.markdown);
  assert.ok(r.markdown.includes('- **Tip:** A reviewer said the chef caters to dietary needs.'), r.markdown);
  assert.ok(r.markdown.includes('## Hotel Alpha\n'), r.markdown);
  assert.ok(!/^\s*-\s*$/m.test(r.markdown));
  // link in a replacement -> sentence deleted, link never added
  const r2 = applyClaimEdits('Intro.\n\nGluten-free bread was always on offer here.', [{ find: 'Gluten-free bread was always on offer here.', replace: 'See https://example.com' }]);
  assert.ok(!r2.markdown.includes('http'));
  assert.deepEqual(parseClaimEdits('not json'), []);
  const rep = parseJudgeResponse(JSON.stringify({ claims: [{ claim: 'nut safe', entity: 'Hotel Alpha', supported: false, severity: 'high' }], has_confirm_reminder: false }), 'm');
  assert.equal(allergenProblems({ judge: rep, blockers: [] }).length, 1);
}
console.log('re-audit edit tests passed');
{
  const { parseClaimEdits, applyClaimEdits, numberedArticle } = await import('../supabase/functions/content-pipeline/quality.ts');
  const md = '# Title\n\nIntro sentence here. Second intro sentence.\n\n## Place\n- Bullet one is long enough.\n- Bullet two is long enough.';
  const num = numberedArticle(md);
  assert.ok(num.includes('[2] Second intro sentence.') && num.includes('## Place') && num.includes('[4] - Bullet two is long enough.'), num);
  const edits = parseClaimEdits(JSON.stringify({ edits: [{ id: 2, replace: '' }, { id: 3, replace: 'Bullet one is long, softened.' }, { id: 4, replace: 'Bullet one is long, softened.' }, { id: 99, replace: '' }] }), md);
  assert.equal(edits.length, 3);
  const r = applyClaimEdits(md, edits);
  assert.ok(!r.markdown.includes('Second intro'));
  assert.ok(r.markdown.includes('- Bullet one is long, softened.'), r.markdown);
  assert.ok(!r.markdown.includes('Bullet two'), r.markdown); // duplicate rewrite -> deleted
  console.log('numbered-sentence edits: passed');
}
{
  const { applyClaimEdits } = await import('../supabase/functions/content-pipeline/quality.ts');
  const md = 'Intro.\n\nIn this guide, we will focus on essential tips and one outstanding hotel.';
  const r = applyClaimEdits(md, [{ find: 'In this guide, we will focus on essential tips and one outstanding hotel.', replace: 'The buffet was excellent, catering to all manner of dietary needs.' }]);
  assert.ok(!r.markdown.includes('buffet'), r.markdown);
  const r2 = applyClaimEdits('Intro.\n\nThe Pinnacle Hotel is an excellent choice for travelers with food allergies.', [{ find: 'The Pinnacle Hotel is an excellent choice for travelers with food allergies.', replace: 'The Pinnacle Hotel can cater for gluten-free travelers.' }]);
  assert.ok(r2.markdown.includes('can cater for gluten-free'), r2.markdown);
  console.log('softening guard: passed');
}
{
  const { isAdviceSentence, applyClaimEdits } = await import('../supabase/functions/content-pipeline/quality.ts');
  for (const t of [
    "- Ask specifically about cross-contact at the buffet — shared serving spoons are a common gap.",
    "- Confirm your resort's proximity to a hospital or clinic before booking if you're traveling with a severe allergy.",
    "- For a food allergy (rather than a vegetarian diet), always confirm ingredient details directly with kitchen staff.",
    "**Ask about cross-contamination**: As the Conrad Bangkok review shows, the best hotels discuss it.",
    "- If you're combining a gluten and a dairy restriction, this hotel's approach is a useful sign.",
    "- Carry a translated allergy card; German kitchen staff are generally accommodating.",
  ]) assert.ok(isAdviceSentence(t), t);
  for (const t of [
    "The Pinnacle Hotel Harbourfront is an excellent choice for travelers with food allergies.",
    "This restaurant stands out for its commitment to high-quality, safe food.",
    "**Hotel Alpha**: staff are trained in allergen handling.",
  ]) assert.ok(!isAdviceSentence(t), t);
  const md = 'Intro.\n\n- Ask about cross-contact at the buffet before you eat anything.';
  assert.equal(applyClaimEdits(md, [{ find: '- Ask about cross-contact at the buffet before you eat anything.', replace: '' }]).markdown, md);
  console.log('advice protection: passed');
}
{
  // Same gluten-free evidence rule as /gluten-free-hotels/ (evidence.ts, 2026-12-11).
  const { findGlutenEvidenceProblems } = await import('../supabase/functions/content-pipeline/quality.ts');
  const ents = [
    { name: 'Sapphire House Antwerp', evidence: 'I would have loved gluten-free toast or other bread in the morning so would recommend that to their team.' },
    { name: 'Scandic St. Olavs plass', evidence: 'Everything is marked with allergens, and there’s a gluten-free and dairy free section. I wouldn’t use the dedicated gluten-free toaster though as I’ve seen it used on regular bread.' },
    { name: 'Scandic Ørnen', evidence: 'We also really appreciated the dedicated gluten-free section, which even included a separate toaster.' },
  ];
  const bad = '## Sapphire House Antwerp\nGuests can enjoy gluten-free toast at breakfast.\n\n## Scandic St. Olavs plass\nThere is a gluten-free section at breakfast.\n\n## Scandic Ørnen\nA dedicated gluten-free section with its own toaster.\n';
  const p = findGlutenEvidenceProblems(bad, ents);
  assert.equal(p.length, 2, p.join('\n'));
  assert.ok(p[0].startsWith('Sapphire House') && p[1].startsWith('Scandic St. Olavs'));
  const good = '## Sapphire House Antwerp\nOne guest wished there had been gluten-free toast at breakfast.\n\n## Scandic St. Olavs plass\nThere is a gluten-free section, but one guest warns the gluten-free toaster was used for regular bread.\n\n## Scandic Ørnen\nA dedicated gluten-free section with its own toaster.\n';
  assert.deepEqual(findGlutenEvidenceProblems(good, ents), []);
  console.log('gluten evidence rule: passed');
}
