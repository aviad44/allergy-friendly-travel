import { Link } from "react-router-dom";

// Shown when a guide's data could not be loaded after retries (network or
// Supabase error), as opposed to the guide not existing. Deliberately sets
// NO robots meta: a temporary error must never tell Google to drop a real
// guide (see src/utils/guideData.ts). The data attribute lets prerender.mjs
// refuse to save this state as the page's static HTML.
export function GuideLoadFailed({ backTo, backLabel }: { backTo: string; backLabel: string }) {
  return (
    <div data-guide-load-failed="true" className="min-h-screen flex flex-col items-center justify-center text-center px-4 gap-4">
      <p className="text-gray-700">This guide could not be loaded right now.</p>
      <div className="flex gap-3">
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          Try again
        </button>
        <Link to={backTo} className="px-4 py-2 border border-primary text-primary rounded-lg text-sm font-medium hover:bg-primary/10">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
