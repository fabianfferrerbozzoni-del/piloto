import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <circle
        cx="16"
        cy="16"
        r="15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.5"
      />
      <path d="M16 4 L19.5 16 L16 28 L12.5 16 Z" fill="currentColor" />
      <circle cx="16" cy="16" r="2.2" className="fill-sidebar" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-display text-2xl leading-none", className)}>Atendia</span>;
}
