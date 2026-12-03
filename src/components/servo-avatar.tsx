// سيرفو, the assistant's robot. Painted only with tenant theme variables.

type ServoAvatarProps = {
  size: number;
  className?: string;
};

export function ServoAvatar({ size, className }: ServoAvatarProps) {
  return (
    <svg
      role="img"
      aria-label="سيرفو"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      focusable="false"
    >
      <path
        d="M32 14V9"
        style={{ fill: "none", stroke: "var(--color-brand-dark)" }}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <circle cx="32" cy="6.5" r="3.5" style={{ fill: "var(--color-gold)" }} />
      <rect x="2" y="26" width="7" height="14" rx="3.5" style={{ fill: "var(--color-brand-dark)" }} />
      <rect x="55" y="26" width="7" height="14" rx="3.5" style={{ fill: "var(--color-brand-dark)" }} />
      <rect x="8" y="14" width="48" height="40" rx="16" style={{ fill: "var(--color-brand)" }} />
      <rect x="16" y="22" width="32" height="18" rx="9" style={{ fill: "var(--color-cream-50)" }} />
      <circle cx="25" cy="31" r="2.5" style={{ fill: "var(--color-brand-dark)" }} />
      <circle cx="39" cy="31" r="2.5" style={{ fill: "var(--color-brand-dark)" }} />
      <path
        d="M26 38Q32 42 38 38"
        style={{ fill: "none", stroke: "var(--color-brand-dark)" }}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <rect x="26" y="46.5" width="12" height="3" rx="1.5" style={{ fill: "var(--color-brand-dark)" }} />
    </svg>
  );
}
