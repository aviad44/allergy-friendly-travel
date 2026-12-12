import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// RETIRED 2026-12-12 — the owner cancelled the Tripadvisor API plan.
//
// Tripadvisor gave the site ratings on ~215 hotel cards but only ~9 actual
// review quotes (the Terra API tier returns 3 reviews per place, and most
// aren't about allergies), against ~2,400 Google review excerpts. The quotes
// are what matters for this site, so the plan wasn't worth paying for.
// Nothing calls this function any more (the site, hotel-search,
// restaurants-search and content-pipeline were all cut over in the same
// change); it is kept as a stub so an old cached page or a stray manual call
// gets a clean answer instead of a live Tripadvisor request. It never reads
// TRIPADVISOR_API_KEY, so that secret can be deleted. Full history:
// CHANGELOG.md 2026-12-12 and git history of this file.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve((req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  return new Response(JSON.stringify({ available: false, retired: true }), {
    status: 410,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
