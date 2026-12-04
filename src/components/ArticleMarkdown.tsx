import ReactMarkdown, { type Components } from "react-markdown";

// Article bodies (seo_articles.content_markdown) often start with their own
// "# Heading", which rendered a second <h1> under the page's real title (the
// SEO + GEO agent flagged 2 <h1> tags on 11 guide pages, 2026-12-04). The page
// already owns the one <h1>, so body-level H1s render as <h2>. The stored
// markdown is not changed.
const components: Components = {
  h1: ({ node: _node, ...props }) => <h2 {...props} />,
};

export function ArticleMarkdown({ markdown }: { markdown: string }) {
  return <ReactMarkdown components={components}>{markdown}</ReactMarkdown>;
}
