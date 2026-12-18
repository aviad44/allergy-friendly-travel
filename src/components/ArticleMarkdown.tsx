import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import { GuideCityButton } from "@/components/GuideCtaBlock";

// Article bodies (seo_articles.content_markdown) often start with their own
// "# Heading", which rendered a second <h1> under the page's real title (the
// SEO + GEO agent flagged 2 <h1> tags on 11 guide pages, 2026-12-04). The page
// already owns the one <h1>, so body-level H1s render as <h2>. The stored
// markdown is not changed.
const components: Components = {
  h1: ({ node: _node, ...props }) => <h2 {...props} />,
};

interface ArticleMarkdownProps {
  markdown: string;
  /** Rendered right after the "Quick answer" paragraph, if the article has one. */
  afterQuickAnswer?: ReactNode;
  /** Links to these paths render as "See allergy-friendly hotels in <city>" buttons (path -> city). */
  cityButtons?: Record<string, string>;
}

// Splits the stored markdown after the paragraph that starts with
// "**Quick answer:**", so a box can sit between it and the next section.
function splitAfterQuickAnswer(markdown: string): [string, string] | null {
  const m = /(^|\n)\s*\*\*Quick answer:?\*\*/i.exec(markdown);
  if (!m) return null;
  const end = markdown.indexOf("\n\n", m.index + m[0].length);
  if (end === -1) return null;
  return [markdown.slice(0, end), markdown.slice(end)];
}

export function ArticleMarkdown({ markdown, afterQuickAnswer, cityButtons }: ArticleMarkdownProps) {
  const comps: Components = cityButtons
    ? {
        ...components,
        a: ({ node: _node, href, children, ...props }) => {
          const city = href ? cityButtons[href] : undefined;
          if (city && href) return <GuideCityButton to={href} city={city} />;
          return <a href={href} {...props}>{children}</a>;
        },
      }
    : components;

  const parts = afterQuickAnswer ? splitAfterQuickAnswer(markdown) : null;
  if (!parts) return <ReactMarkdown components={comps}>{markdown}</ReactMarkdown>;
  return (
    <>
      <ReactMarkdown components={comps}>{parts[0]}</ReactMarkdown>
      {afterQuickAnswer}
      <ReactMarkdown components={comps}>{parts[1]}</ReactMarkdown>
    </>
  );
}
