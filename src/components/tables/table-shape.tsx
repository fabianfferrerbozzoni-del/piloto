import type { DiningTable, TableStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const STATUS_STYLE: Record<TableStatus, { top: string; chair: string }> = {
  libre: { top: "bg-card border-free/40 text-foreground", chair: "bg-free/40" },
  ocupada: { top: "bg-occupied-soft border-occupied text-occupied", chair: "bg-occupied/60" },
  reservada: { top: "bg-reserved-soft border-reserved text-reserved", chair: "bg-reserved/60" },
};

/** Visual table with chairs around it; size scales with capacity. */
export function TableShape({
  table,
  status,
  caption,
  selected,
  onClick,
}: {
  table: DiningTable;
  status: TableStatus;
  caption?: string | undefined;
  selected?: boolean;
  onClick?: () => void;
}) {
  const style = STATUS_STYLE[status];
  const cap = Math.max(1, Math.min(table.capacity, 14));
  const round = table.shape === "redonda";
  const base = 64 + Math.min(cap, 10) * 4;
  const width = table.shape === "rectangular" ? base + Math.max(0, cap - 4) * 14 : base;
  const height = base;
  const pad = 14;

  const chairs: Array<{ x: number; y: number; r: number }> = [];
  if (round) {
    const R = width / 2 + 7;
    for (let i = 0; i < cap; i++) {
      const a = (i / cap) * Math.PI * 2 - Math.PI / 2;
      chairs.push({
        x: width / 2 + pad + Math.cos(a) * R,
        y: height / 2 + pad + Math.sin(a) * R,
        r: (a * 180) / Math.PI + 90,
      });
    }
  } else {
    const top = Math.ceil(cap / 2);
    const bottom = cap - top;
    for (let i = 0; i < top; i++)
      chairs.push({ x: pad + ((i + 0.5) * width) / top, y: pad - 7, r: 0 });
    for (let i = 0; i < bottom; i++)
      chairs.push({ x: pad + ((i + 0.5) * width) / bottom, y: pad + height + 7, r: 0 });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative shrink-0 rounded-2xl outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "scale-105" : "hover:-translate-y-0.5",
        !table.active && "opacity-40",
      )}
      style={{ width: width + pad * 2, height: height + pad * 2 }}
      aria-label={`${table.name}, ${table.capacity} plazas, ${status}`}
    >
      {chairs.map((c, i) => (
        <span
          key={i}
          className={cn(
            "absolute h-2 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full",
            style.chair,
          )}
          style={{ left: c.x, top: c.y, transform: `translate(-50%, -50%) rotate(${c.r}deg)` }}
        />
      ))}
      <span
        className={cn(
          "absolute flex flex-col items-center justify-center border-2 shadow-card transition-shadow group-hover:shadow-float",
          round ? "rounded-full" : "rounded-xl",
          style.top,
          selected && "ring-2 ring-primary ring-offset-2 ring-offset-muted",
        )}
        style={{ left: pad, top: pad, width, height }}
      >
        <span className="text-sm font-semibold leading-none">{table.name}</span>
        <span className="mt-1 text-[0.65rem] tabular opacity-80">{table.capacity} pax</span>
        {caption && <span className="mt-0.5 font-mono text-[0.65rem] tabular">{caption}</span>}
      </span>
    </button>
  );
}
