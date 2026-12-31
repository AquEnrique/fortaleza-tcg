const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Gold, silver and bronze, by position. */
export const MEDALS = ['bg-[#e6b422] text-black', 'bg-[#c0c0c0] text-black', 'bg-[#cd7f32] text-black'];

/** "2026-12" (or a full date) -> "Diciembre 2026" */
export const monthLabel = (month: string): string => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** "2026-12-17" -> "17-Dic" */
export const dayLabel = (date: string): string => `${date.slice(8, 10)}-${MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3)}`;

/** Today on this device, as yyyy-MM-dd. */
export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

/** Name without case, accents or extra spaces, which is how the backend tells players apart. */
export const nameKey = (name: string): string =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
