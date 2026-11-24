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

export function nowTime(): string {
  return format(new Date(), "HH:mm");
}

export function plural(n: number, singular: string, pluralForm: string): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}
