/**
 * JKS Learning's social media profiles. Set the NEXT_PUBLIC_*_URL variables to
 * change them without a code change; the defaults are the official handles.
 */
export const SOCIAL_LINKS = [
  {
    key: "instagram",
    label: "Instagram",
    href: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/jkslearning/",
    hover: "hover:bg-gradient-to-br hover:from-[#f58529] hover:via-[#dd2a7b] hover:to-[#8134af] hover:border-transparent",
  },
  {
    key: "youtube",
    label: "YouTube",
    href: process.env.NEXT_PUBLIC_YOUTUBE_URL || "https://www.youtube.com/@jkslearning",
    hover: "hover:bg-[#FF0000] hover:border-transparent",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    href: process.env.NEXT_PUBLIC_LINKEDIN_URL || "https://www.linkedin.com/company/jkslearning/",
    hover: "hover:bg-[#0A66C2] hover:border-transparent",
  },
] as const;

type Key = (typeof SOCIAL_LINKS)[number]["key"];

function Icon({ name, className }: { name: Key; className?: string }) {
  const common = { className, viewBox: "0 0 24 24", "aria-hidden": true as const };
  if (name === "instagram") {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
    );
  }
  if (name === "youtube") {
    return (
      <svg {...common} fill="currentColor">
        <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28 28 0 0 0 2 12a28 28 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-4.8ZM10 15.1V8.9l5.2 3.1L10 15.1Z" />
      </svg>
    );
  }
  return (
    <svg {...common} fill="currentColor">
      <path d="M4.5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM3 9h3v12H3V9Zm6 0h2.9v1.7h.1c.4-.8 1.4-1.9 3.1-1.9 3.3 0 3.9 2.2 3.9 5V21h-3v-6.2c0-1.5 0-3.3-2-3.3s-2.3 1.6-2.3 3.2V21H9V9Z" />
    </svg>
  );
}

/** Clickable Instagram, YouTube and LinkedIn icons; each opens in a new tab. */
export function SocialLinks({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const base =
    tone === "dark"
      ? "border-slate-700 bg-slate-800/60 text-slate-300 hover:text-white"
      : "border-slate-200 bg-white text-slate-600 hover:text-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
  return (
    <ul className={`flex items-center gap-2.5 ${className}`} aria-label="JKS Learning on social media">
      {SOCIAL_LINKS.map((s) => (
        <li key={s.key}>
          <a
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`JKS Learning on ${s.label} (opens in a new tab)`}
            title={s.label}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${base} ${s.hover}`}
          >
            <Icon name={s.key} className="h-[18px] w-[18px]" />
          </a>
        </li>
      ))}
    </ul>
  );
}
