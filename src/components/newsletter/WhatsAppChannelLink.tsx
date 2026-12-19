import { MessageCircle } from "lucide-react";
import { WHATSAPP_CHANNEL_URL } from "@/constants/whatsapp";
import { trackGAEvent } from "@/utils/googleAnalytics";

interface WhatsAppChannelLinkProps {
  /** Where the line sits ('footer', 'guide', ...), sent with the GA click event. */
  placement: string;
  className?: string;
}

/**
 * One quiet line inviting visitors to the WhatsApp channel. Deliberately not a
 * popup or banner (owner, 2026-12-19): it sits under the email signup and
 * matches the muted small text around it.
 */
export function WhatsAppChannelLink({ placement, className = "" }: WhatsAppChannelLinkProps) {
  return (
    <p className={`text-sm text-muted-foreground ${className}`}>
      <MessageCircle className="inline h-4 w-4 mr-1.5 -mt-0.5 text-teal-600" aria-hidden="true" />
      <a
        href={WHATSAPP_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-primary transition-colors"
        onClick={() => trackGAEvent("whatsapp_channel_click", { placement })}
      >
        Get one allergy-friendly travel tip a week on WhatsApp
      </a>
    </p>
  );
}
