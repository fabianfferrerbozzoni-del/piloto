import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="172 162 740 740" aria-hidden className={cn("size-8", className)}>
      <rect x="172" y="162" width="740" height="740" rx="170" fill="#0b1633" />
      <rect x="230" y="320" width="620" height="350" rx="70" fill="#fff" />
      <path d="M470 668V790L600 668Z" fill="#fff" />
      <path
        d="M410 620L540 360L670 620M468 540H612"
        fill="none"
        stroke="#0b1633"
        strokeWidth="52"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="800" cy="330" r="48" fill="#ff4757" stroke="#0b1633" strokeWidth="14" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-display text-2xl leading-none", className)}>Atendia</span>;
}
