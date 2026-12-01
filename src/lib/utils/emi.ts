/**
 * Client-side preview of the EMI schedule. Mirrors the backend
 * (payments/installment-schedule.ts and installments.service.ts); the server is
 * the authority and recalculates on save.
 */

/** The only EMI plans offered: this many monthly installments. */
export const EMI_DURATIONS = [1, 2, 3];

export function addMonths(from: Date, months: number): Date {
  const day = from.getUTCDate();
  const target = new Date(from.getTime());
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

export function previewEmi(opts: {
  agreedRupees: number;
  paidRupees: number;
  downPaymentRupees: number;
  durationMonths: number;
  firstDueDate?: string;
  existingItems: { number: number; paidRupees: number; amountRupees: number; status: string }[];
}) {
  const cents = (r: number) => Math.round(r * 100);
  const kept = opts.existingItems.filter((i) => i.status === "PAID" || i.paidRupees > 0);
  const keptCents = kept.reduce((s, i) => s + cents(i.paidRupees || i.amountRupees), 0);
  const agreed = cents(opts.agreedRupees);
  const requested = cents(opts.downPaymentRupees);
  const empty = { items: [] as { number: number; amountRupees: number; dueDate: Date }[], keptCount: kept.length };

  if (requested + keptCents > agreed) {
    return { ...empty, error: "Down payment plus installments already paid cannot exceed the agreed fee." };
  }
  if (!EMI_DURATIONS.includes(opts.durationMonths)) {
    return { ...empty, error: "The EMI duration must be 1, 2 or 3 months." };
  }
  const down = Math.min(Math.max(requested, cents(opts.paidRupees) - keptCents, 0), Math.max(0, agreed - keptCents));
  const toSchedule = agreed - keptCents - down;
  if (toSchedule <= 0) return { ...empty, error: null };

  const count = opts.durationMonths;
  if (toSchedule < count * 100) return { ...empty, error: "The balance is too small for that many installments." };

  const first = opts.firstDueDate ? new Date(`${opts.firstDueDate}T10:00:00.000Z`) : addMonths(new Date(), 1);
  const base = Math.floor(toSchedule / count);
  const start = kept.reduce((m, i) => Math.max(m, i.number), 0) + 1;

  return {
    keptCount: kept.length,
    error: null,
    items: Array.from({ length: count }, (_, i) => ({
      number: start + i,
      amountRupees: (i === 0 ? base + (toSchedule - base * count) : base) / 100,
      dueDate: addMonths(first, i),
    })),
  };
}
