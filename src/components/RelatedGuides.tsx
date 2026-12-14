import { Link } from "react-router-dom";
import type { RelatedGuide } from "@/utils/guideData";

// "More guides" block at the end of every hotel and restaurant guide. See
// pickRelatedGuides() for how the links are chosen (same place first, then a
// stable spread over all guides so no guide is left without internal links).
export function RelatedGuides({ guides }: { guides: RelatedGuide[] }) {
  if (guides.length === 0) return null;
  return (
    <div className="border-t pt-8 mb-6">
      <h2 className="text-lg font-semibold text-blue-800 mb-4">More Guides</h2>
      <ul className="space-y-2">
        {guides.map((g) => (
          <li key={g.href}>
            <Link to={g.href} className="text-blue-600 hover:text-blue-800">
              {g.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
