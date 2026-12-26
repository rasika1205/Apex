/*
 * The agents write their answers themselves, so a field can be missing or come in another form than agreed.
 * These functions turn whatever comes into something the pages can show.
 */
import type { Row } from '../three/charts/charts';

type Fields = Record<string, unknown>;

/** The fields of an object, or none if it is something else. */
export const readFields = (value: unknown): Fields => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Fields) : {});

/** A text. Of an object or a list it takes all the texts inside, without web addresses. */
export const readText = (value: unknown): string => {
  if (value === null || value === undefined || typeof value === 'boolean') return '';
  if (typeof value !== 'object') return String(value).trim();
  return Object.values(value).map(readText).filter((text) => text && !/^https?:/.test(text)).join(', ');
};

/** An address on the web, or an empty text. */
export const readLink = (value: unknown) => (typeof value === 'string' && /^https?:\/\//i.test(value.trim()) ? value.trim() : '');

/** A list, also when a single entry came without one. */
const readList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value ? [value] : []);

export const readTexts = (value: unknown) => readList(value).map(readText).filter(Boolean);

const isEmpty = (value: unknown): boolean =>
  value === null || value === '' || (typeof value === 'object' && Object.values(value as object).every(isEmpty));

/** An answer without any content counts as no answer, so that the page offers another try instead of empty cards. */
export const need = <T>(content: T): T => {
  if (isEmpty(content)) throw new Error('The answer has no content');
  return content;
};

/** Entries with several fields. An entry that came as a mere text stands for its main field. */
export const readEntries = <T>(value: unknown, main: string, read: (fields: Fields) => T): T[] =>
  readList(value)
    .map((entry) => read(entry && typeof entry === 'object' ? readFields(entry) : { [main]: entry }))
    .filter((entry) => !isEmpty(entry));

const UNITS: Record<string, number> = { l: 1e5, c: 1e7 };

/** A number, also out of a text: "85%", "₹12,00,000", "12.5 LPA" (lakh a year) or "1.2 crore". */
export const readNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const [, digits, unit = ''] = value.replace(/,/g, '').match(/(-?\d+(?:\.\d+)?)\s*(l(?:pa|akhs?)?\b|cr(?:ores?)?\b)?/i) ?? [];
  return digits === undefined ? null : Number(digits) * (UNITS[unit.charAt(0).toLowerCase()] ?? 1);
};

const outOfHundred = (score: number, full: number) => Math.round(Math.min(100, Math.max(0, (score / full) * 100)));

/** One score out of 100. The agent may also mean 0.8 of 1 or 8 of 10. */
export const readPercent = (value: unknown) => {
  const score = readNumber(value);
  return score === null ? null : outOfHundred(score, score <= 1 ? 1 : score <= 10 ? 10 : 100);
};

/** Named scores for a chart, all out of 100. The agents choose their scale themselves, so the highest score tells which one it is. */
export const readScores = (value: unknown, name: string, ...keys: string[]): Row[] => {
  const rows = readList(value).flatMap((entry) => {
    const fields = readFields(entry);
    const label = readText(fields[name]);
    const values = keys.map((key) => readNumber(fields[key]));
    return label && values.every((score): score is number => score !== null) ? [{ label, values }] : [];
  });
  const highest = Math.max(...rows.flatMap(({ values }) => values));
  const full = [1, 5, 10].find((top) => highest <= top) ?? 100;
  return rows.map(({ label, values }) => ({ label, values: values.map((score) => outOfHundred(score, full)) }));
};
