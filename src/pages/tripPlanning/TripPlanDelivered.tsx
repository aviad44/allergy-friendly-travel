import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { MetaManager } from "@/components/MetaManager";
import { TripPlanView } from "@/components/tripPlan/TripPlanView";
import { callTripPlan, type TripPlan } from "@/lib/tripPlan";

// /trip-planning/plan/?token=...: a delivered plan. Private link emailed to
// the traveler; noindex and not in the sitemap. The Edge Function only
// returns a plan the owner has delivered.
export default function TripPlanDelivered() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [plan, setPlan] = useState<TripPlan | null>(null);
  const [isDraft, setIsDraft] = useState(false);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");

  useEffect(() => {
    if (!token) {
      setState("missing");
      return;
    }
    callTripPlan({ action: "view", token }).then((r) => {
      if (r.ok && r.plan) {
        setPlan(r.plan as TripPlan);
        setIsDraft(r.draft === true);
        setState("ok");
      } else setState("missing");
    });
  }, [token]);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <MetaManager
        routeKey="/trip-planning/plan"
        dynamicData={{ title: "Your trip plan | Allergy-Free Travel", robots: "noindex, nofollow" }}
      />
      {state === "loading" && (
        <p className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading your plan
        </p>
      )}
      {state === "missing" && (
        <p>
          We couldn't find this plan. Please use the link from your email exactly as sent, or reply to that email and
          we'll help.
        </p>
      )}
      {state === "ok" && isDraft && (
        <p className="mb-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm print:hidden">
          Draft preview for the owner. Not sent to the traveler yet.
        </p>
      )}
      {state === "ok" && plan && <TripPlanView plan={plan} placement="trip-plan-paid" />}
    </div>
  );
}
