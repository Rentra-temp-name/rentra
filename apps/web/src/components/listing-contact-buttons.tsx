import { AnimatedLinkButton } from "@/components/animated-button";
import "./listing-contact-buttons.css";

type ListingContactButtonsProps = {
  callHref?: string | null;
  messageHref?: string | null;
  className?: string;
  labels?: { call: string; message: string };
};

export function ListingContactButtons({ callHref, messageHref, className = "", labels = { call: "Call the landlord", message: "Message the landlord" } }: ListingContactButtonsProps) {
  return (
    <div className={`listing-contact-buttons ${className}`.trim()}>
      <AnimatedLinkButton
        href={callHref}
        icon={<img className="listing-handoff-call-icon" src="/assets/8b294.svg" alt="" aria-hidden="true" />}
        className="listing-handoff-action-button"
        ariaLabel={labels.call}
        disabled={!callHref}
      >Call</AnimatedLinkButton>
      <AnimatedLinkButton
        href={messageHref}
        target="_blank"
        rel="noreferrer"
        variant="outline"
        icon={<img className="listing-handoff-message-icon" src="/assets/18067.svg" alt="" aria-hidden="true" />}
        className="listing-handoff-action-button"
        ariaLabel={labels.message}
        disabled={!messageHref}
      >Message</AnimatedLinkButton>
    </div>
  );
}
