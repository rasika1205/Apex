import type { Tones } from './tones';

/** The plain numbers behind the charts. No Three.js here: the flat drawings use the same shapes. */

export type Point = [x: number, y: number];

export interface Solid {
  key: string;
  /** Corners in pixels of the design, y pointing down. For a bar: bottom left, top left, top right, bottom right. */
  points: Point[];
  color: Tones;
  /** Data grows out of its base line. Without it, the block belongs to the frame of the chart. */
  grows?: 'up' | 'right';
  /** The area below a line, instead of a block. */
  area?: boolean;
  /** Distance behind the front plane, and thickness, in pixels. */
  back?: number;
  depth?: number;
}

/** How far the depth leans to the right and up while the pointer is elsewhere. */
export const REST = { x: 0.52, y: 0.42 };

/** Where the front of a solid is seen, for the flat drawing. */
export const frontOf = ({ points, back = 0 }: Solid): Point[] => points.map(([x, y]) => [x + back * REST.x, y - back * REST.y]);

export const block = (left: number, top: number, width: number, height: number): Point[] => [
  [left, top + height], [left, top], [left + width, top], [left + width, top + height],
];

/** Round steps for the axis: 0, 5, 10 and so on. Counts have no halves. */
export const createTicks = (highest: number, wanted = 4) => {
  const raw = Math.max(1, highest) / wanted;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= raw && (n % 1 === 0 || n < 1)) ?? raw);
  return Array.from({ length: Math.ceil(highest / step - 0.001) + 1 }, (_, i) => i * step);
};

/** A smooth line through the points that never rises above or falls below the data between two points. */
export const smoothLine = (points: Point[], pieces = 10): Point[] => {
  if (points.length < 3) return points;
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === points.length - 1) return slopes[i - 1];
    const [a, b] = [slopes[i - 1], slopes[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const line: Point[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const width = x1 - x0;
    for (let piece = 1; piece <= pieces; piece++) {
      const t = piece / pieces;
      const [t2, t3] = [t * t, t * t * t];
      line.push([
        x0 + width * t,
        (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * width * tangents[i - 1] + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * width * tangents[i],
      ]);
    }
  }
  return line;
};

/** In a radar chart below this width the names stand above and below their corners instead of beside them. */
export const NARROW = 420;
