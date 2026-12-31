import { Link } from "react-router-dom";
import { isAffiliateActive } from "@/utils/bookingAffiliate";

// Short affiliate notice shown BEFORE the first Booking.com link on a page
// (2026-12-31, privacy/legal fix): regulators (FTC, EU/UK consumer rules)
// expect a disclosure the reader sees before clicking, not only in the
// footer. Renders nothing when Booking tracking is switched off.
export const AffiliateNotice = ({ className = "" }: { className?: string }) => {
  if (!isAffiliateActive()) return null;
  return (
    <p className={`text-xs text-gray-600 ${className}`}>
      Booking.com buttons on this page are affiliate links: if you book through one we may earn a commission, at no
      extra cost to you. It never decides which places we list.{" "}
      <Link to="/affiliate-disclosure/" className="underline hover:text-blue-800">
        How we earn money
      </Link>
    </p>
  );
};
