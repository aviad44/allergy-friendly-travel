// Embeds the data a guide was rendered with in its saved HTML, as an inert
// JSON script tag read by src/utils/guideSnapshot.ts. See there for why.
export function embedGuideSnapshot(html, snapshot) {
  if (!snapshot) return html;
  // `<` escaped so article text can never close the script tag.
  const json = JSON.stringify(snapshot).replace(/</g, '\\u003c');
  const end = html.lastIndexOf('</body>');
  if (end === -1) return html;
  return `${html.slice(0, end)}<script type="application/json" id="guide-snapshot">${json}</script>${html.slice(end)}`;
}
