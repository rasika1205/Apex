const compact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 });

/** Salaries come in rupees a year: 1250000 gives "₹12.5L" (lakh), 12500000 gives "₹1.3Cr" (crore). */
export const rupees = (value: number) => compact.format(value);

/** The API sends days as midnight in Greenwich, so they are read back there: "19 Dec 2026". */
export const shortDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

/** Today on this computer, as a date field wants it: "2026-12-26". */
export const today = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};
