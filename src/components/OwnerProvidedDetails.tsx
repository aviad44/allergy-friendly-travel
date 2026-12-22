import type { OwnerDetails } from "@/data/ownerProvidedDetails";

/** What the owner told us, kept visibly apart from the guest review above it. */
export const OwnerProvidedDetails = ({ details }: { details: OwnerDetails }) => (
  <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-xs text-gray-800">
    <p className="mb-0 text-xs font-semibold">From the owner, not verified by guests</p>
    <p className="mt-0.5 mb-2 text-xs text-gray-600">Sent to us by the owner on {details.receivedOn}.</p>
    <ul className="space-y-1">
      {details.items.map((item) => (
        <li key={item.label}>
          <span className="font-medium">{item.label}:</span> {item.text}
        </li>
      ))}
      {details.instagram && (
        <li>
          <span className="font-medium">Instagram:</span>{" "}
          <a
            href={`https://www.instagram.com/${details.instagram}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 underline"
          >
            @{details.instagram}
          </a>
        </li>
      )}
    </ul>
    <p className="mt-2 mb-0 text-xs text-gray-600">
      We haven't checked these details ourselves, and they are not a safety guarantee. Confirm your
      allergy needs with the restaurant before you eat.
    </p>
  </div>
);
