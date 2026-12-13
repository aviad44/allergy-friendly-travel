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
      <div className="mb-8 space-y-2 rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm print:hidden">
        <p>
          <strong>This is a sample.</strong> The family is an example, not a customer. Every hotel, restaurant and quote is
          real: the quotes are excerpts from Google reviews, linked to their source.
        </p>
        <p>
          <strong>What the $19 Rome Celiac Shortlist includes:</strong> the hotels and restaurants below, each with its
          guest report, what that report doesn't confirm, warnings from other guests, and questions to ask before you book.
          The day-by-day plan at the end is <strong>not</strong> included in the $19 shortlist.{" "}
          <Link to="/trip-planning/" className="font-medium underline">
            Request a shortlist
          </Link>
          .
        </p>
      </div>
      <TripPlanView plan={ROME_SAMPLE_PLAN} placement="trip-plan-sample" />
      <div className="mt-12 rounded-xl border p-6 text-center print:hidden">
        <h2 className="text-xl font-semibold">Planning Rome with celiac disease?</h2>
        <p className="mt-2 text-muted-foreground">Sending a request is free. You only get a payment link once we've checked we have enough matching places.</p>
        <Link to="/trip-planning/" className="mt-4 inline-block rounded-md bg-primary px-5 py-2 font-medium text-primary-foreground">
          Request a shortlist
        </Link>
      </div>
    </div>
  );
}
