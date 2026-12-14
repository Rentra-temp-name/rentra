import Link from "next/link";

type AnimatedLinkButtonProps = {
  href?: string | null;
  icon?: React.ReactNode;
  children: React.ReactNode;
  variant?: "primary" | "outline";
  size?: "default" | "contact";
  className?: string;
  target?: "_blank" | "_self";
  rel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

export function AnimatedLinkButton({
  href,
  icon,
  children,
  variant = "primary",
  size = "default",
  className = "",
  target,
  rel,
  ariaLabel,
  disabled = false,
  type = "button",
  onClick,
}: AnimatedLinkButtonProps) {
  const classes = ["tenant-button", `tenant-button--${variant}`, `tenant-button--${size}`, className]
    .filter(Boolean)
    .join(" ");
  const content = <span className="tenant-button__content">{icon}{children}</span>;

  if (!href) {
    return (
      <button
        className={classes}
        type={type}
        disabled={disabled}
        aria-disabled={disabled || (!onClick && type !== "submit") ? "true" : undefined}
        aria-label={ariaLabel}
        onClick={disabled ? undefined : onClick ?? (type === "submit" ? undefined : (event) => event.preventDefault())}
      >
        {content}
      </button>
    );
  }

  if (/^(https?:|tel:|mailto:)/i.test(href)) {
    return <a className={classes} href={href} target={target} rel={rel} aria-label={ariaLabel}>{content}</a>;
  }

  return (
    <Link className={classes} href={href} target={target} rel={rel} aria-label={ariaLabel}>
      {content}
    </Link>
  );
}
