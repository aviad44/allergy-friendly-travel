import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { MetaManager } from "@/components/MetaManager";
import { supabase } from "@/integrations/supabase/client";

/**
 * "Link in bio" page for Instagram (2026-12-10). Instagram captions can't
 * carry clickable links, so every post says "link in bio, look for <city>"
 * and the profile's website points here: the newest guides first, with a
 * city filter. noindex and not in STATIC_PATHS (sitemap/prerender), like the
 * newsletter landing pages; the guides themselves are the indexable pages.
 *
 * Links carry utm_source=instagram&utm_medium=social&utm_campaign=bio so GA4
 * can count Instagram bio traffic separately from tagged post links.
 * Google Places photos are not shown here: they are only licensed next to
 * their contributor credit, which this list doesn't carry.
 */

interface Guide {
  slug: string;
  title: string;
  meta_description: string | null;
  content_type: string | null;
  hero_image_url: string | null;
  published_at: string | null;
}

const BIO_UTM = "utm_source=instagram&utm_medium=social&utm_campaign=bio";

const isPlacesPhoto = (url: string | null) => !!url && /maps\.googleapis\.com\/maps\/api\/place\/photo/i.test(url);

export default function LatestGuides() {
  const [guides, setGuides] = useState<Guide[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("seo_articles")
        .select("slug, title, meta_description, content_type, hero_image_url, published_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(200);
      if (!cancelled) {
        setGuides((data as Guide[]) || []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? guides.filter((g) => `${g.title} ${g.slug.replace(/-/g, " ")}`.toLowerCase().includes(q))
      : guides;
    return list.slice(0, q ? 30 : 12);
  }, [guides, query]);

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <MetaManager
        routeKey="/latest"
        dynamicData={{
          title: "Latest allergy-friendly guides | Allergy-Free Travel",
          description: "The newest allergy-friendly hotel and restaurant guides from our Instagram posts.",
          robots: "noindex, follow",
        }}
      />
      <h1 className="font-display text-3xl font-bold mb-2">Latest guides</h1>
      <p className="text-muted-foreground mb-6">
        Saw a post on Instagram? Search the city below. Every guide lists places with real guest reviews about their
        allergy experience.
      </p>

      <label className="relative block mb-6">
        <span className="sr-only">Search a city</span>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a city, e.g. Rome"
          className="w-full rounded-lg border border-input bg-background py-3 pl-10 pr-3 text-base"
        />
      </label>

      {loading ? (
        <p className="text-muted-foreground" role="status">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground">
          No guide for that city yet. <Link to="/destinations/" className="underline text-teal-700">See all destinations</Link>
        </p>
      ) : (
        <ul className="space-y-4">
          {shown.map((g) => {
            const base = g.content_type === "restaurant" ? "restaurants" : "destinations";
            const img = g.hero_image_url && !isPlacesPhoto(g.hero_image_url) && g.hero_image_url.startsWith("https://")
              ? g.hero_image_url
              : null;
            return (
              <li key={g.slug}>
                <Link
                  to={`/${base}/${g.slug}/?${BIO_UTM}`}
                  className="flex gap-4 items-center rounded-xl border border-border p-3 hover:bg-muted transition-colors"
                >
                  {img ? (
                    <img src={img} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-20 w-20 shrink-0 rounded-lg bg-teal-50" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{g.title}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {g.content_type === "restaurant" ? "Restaurant guide" : "Hotel guide"}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
