import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function formatLongDate(iso: string): string {
  return format(parseISO(iso), "EEEE, d 'de' MMMM", { locale: es });
}

export function formatShortDate(iso: string): string {
  return format(parseISO(iso), "d MMM yyyy", { locale: es });
}

/** Current date (yyyy-MM-dd) in the given IANA time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Current time (HH:mm) in the given IANA time zone. */
export function nowTimeIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}
