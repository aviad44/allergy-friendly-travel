import { Link } from "react-router-dom";
import { MetaManager } from "@/components/MetaManager";
import { TripPlanView } from "@/components/tripPlan/TripPlanView";
import { ROME_SAMPLE_PLAN } from "@/data/tripPlanSampleRome";

// /trip-planning/sample-rome/: the sample plan for the paid service. The
// family is illustrative; every place and quote is real (see the data file).
export default function TripPlanSample() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <MetaManager routeKey="/trip-planning/sample-rome" />
      <div className="mb-8 rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm print:hidden">
        <p>
          <strong>This is a sample plan.</strong> The family is an example, not a customer. Every hotel, restaurant and
          quote is real: the quotes are excerpts from Google reviews, linked to their source.{" "}
          <Link to="/trip-planning/" className="font-medium underline">
            Get a plan like this for your trip
          </Link>
          .
        </p>
      </div>
      <TripPlanView plan={ROME_SAMPLE_PLAN} placement="trip-plan-sample" />
      <div className="mt-12 rounded-xl border p-6 text-center print:hidden">
        <h2 className="text-xl font-semibold">Want one for your own trip?</h2>
        <p className="mt-2 text-muted-foreground">Tell us where you're going and what you need to avoid. You only pay once we've confirmed we can help.</p>
        <Link to="/trip-planning/" className="mt-4 inline-block rounded-md bg-primary px-5 py-2 font-medium text-primary-foreground">
          Request a plan
        </Link>
      </div>
    </div>
  );
}
