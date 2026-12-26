import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMode } from '../../lib/mode';
import { rem, unit } from '../../lib/unit';
import { usePictures } from '../Model';
import type { RadarHandle, SolidsHandle } from '../pictures';
import { NARROW, REST, block, createTicks, frontOf, smoothLine } from './shapes';
import type { Point, Solid } from './shapes';
import { BOARDS, TONES, swatch } from './tones';
import type { Tone, Tones } from './tones';
import '../../styles/charts.css';

export const MAIN: Tone = 'main';
export const SECOND: Tone = 'second';
const DEPTH = 14;

const useTones = () => TONES[useMode()];

export interface Series {
  name: string;
  color: Tone;
}

export interface Row {
  label: string;
  /** One value for each series. */
  values: number[];
}

interface ChartProps {
  title: string;
  note?: React.ReactNode;
  series: Series[];
  data: Row[];
}

/* ---------- The frame: title, legend, and a table with the same numbers ---------- */

interface FrameProps {
  title: string;
  note?: React.ReactNode;
  legend?: Series[];
  head: string[];
  rows: (string | number)[][];
  children: React.ReactNode;
}

const Frame = ({ title, note, legend = [], head, rows, children }: FrameProps) => {
  const tones = useTones();
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className="chart">
      <figcaption className="chart__head">
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        <button type="button" className="chart__switch" onClick={() => setAsTable(!asTable)}>
          {asTable ? 'Show chart' : 'Show table'}<span className="unseen">: {title}</span>
        </button>
      </figcaption>
      {asTable ? (
        <div className="chart__table">
          <table>
            <thead><tr>{head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>
              {rows.map(([name, ...values], i) => (
                <tr key={i}><th scope="row">{name}</th>{values.map((value, k) => <td key={k}>{value}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend.length > 1 && (
            <ul className="chart__legend">
              {legend.map(({ name, color }) => <li key={name}><i style={{ background: swatch(tones[color]) }} />{name}</li>)}
            </ul>
          )}
          {children}
        </>
      )}
    </figure>
  );
};

/* ---------- What all plots share ---------- */

/** Width of an element in pixels of the design, and whether it has been on the screen. */
const usePlace = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current!;
    const sizes = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width / unit())));
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      sight.disconnect();
    }, { threshold: Math.min(0.3, (window.innerHeight * 0.3) / (element.clientHeight || 1)) }); // Long charts never show a third at once.
    sizes.observe(element);
    sight.observe(element);
    return () => {
      sizes.disconnect();
      sight.disconnect();
    };
  }, []);
  return { ref, width, seen };
};

/** Which entry is read out, by pointer or arrow keys. A finger always leaves a chart, so its values stay until it taps elsewhere. */
const useReading = (ref: React.RefObject<HTMLElement | null>) => {
  const [focus, setFocus] = useState<number | null>(null);
  const reading = focus !== null;
  useEffect(() => {
    if (!reading) return;
    const away = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setFocus(null);
    };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [reading]);
  return [focus, setFocus] as const;
};

const step = (event: React.KeyboardEvent, focus: number | null, count: number, move: (next: number | null) => void) => {
  const next = {
    ArrowRight: focus === null ? 0 : Math.min(count - 1, focus + 1),
    ArrowDown: focus === null ? 0 : Math.min(count - 1, focus + 1),
    ArrowLeft: focus === null ? count - 1 : Math.max(0, focus - 1),
    ArrowUp: focus === null ? count - 1 : Math.max(0, focus - 1),
    Home: 0,
    End: count - 1,
    Escape: null,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  move(next);
};

interface Label {
  x: number;
  y: number;
  text: string;
  kind: 'tick' | 'name' | 'value' | 'row' | 'big';
}

interface Layout {
  solids: Solid[];
  labels: Label[];
  /** Heights of the grid lines, and where they start and end. */
  grid?: { from: number; to: number; lines: number[] };
  /** The space that belongs to each entry, along the direction in which the entries follow each other. */
  slots?: { from: number; to: number; keys: string[]; tip?: Point; dots?: { at: Point; color: Tone }[] }[];
  along?: 'x' | 'y';
}

interface PlotProps {
  label: string;
  height: number;
  layout: (width: number, height: number) => Layout;
  /** What the pointer and the arrow keys read out. */
  entries?: { name: string; values: { name: string; color: Tone; value: string }[] }[];
}

const Plot = ({ label, height, layout, entries = [] }: PlotProps) => {
  const pictures = usePictures();
  const tones = useTones();
  const { ref, width, seen } = usePlace();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [handle, setHandle] = useState<SolidsHandle | null>(null);
  const [focus, setFocus] = useReading(ref);
  const plan = useMemo(() => (width ? layout(width, height) : null), [layout, width, height]);
  const slot = focus === null ? undefined : plan?.slots?.[focus];
  const entry = focus === null ? undefined : entries[focus];

  useEffect(() => {
    if (!pictures || !canvasRef.current) return;
    const created = pictures.createSolids(canvasRef.current);
    setHandle(created);
    return () => {
      created.remove();
      setHandle(null);
    };
  }, [pictures]);
  useEffect(() => { if (plan) handle?.set(plan.solids, { width, height }); }, [handle, plan, width, height]);
  useEffect(() => { if (seen) handle?.start(); }, [handle, seen]);
  useEffect(() => handle?.highlight(slot?.keys ?? null), [handle, slot]);

  const point = (event: React.PointerEvent) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const [x, y] = [(event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height];
    const place = plan?.along === 'y' ? y * height : x * width;
    const next = plan?.slots?.findIndex((part) => place >= part.from && place < part.to) ?? -1;
    setFocus(next < 0 ? null : next);
    if (event.pointerType !== 'touch') handle?.look(x * 2 - 1, y * 2 - 1);
  };
  const leave = (event: React.PointerEvent) => {
    if (event.pointerType !== 'touch') setFocus(null);
    handle?.look(0, 0);
  };

  // Screen readers skip everything inside an "img", so a chart whose values can be read with the arrow keys is none.
  return (
    <div
      ref={ref}
      className="chart__plot"
      data-along={plan?.along}
      data-seen={seen || undefined}
      style={{ height: rem(height) }}
      role={entries.length ? 'application' : 'img'}
      aria-roledescription="chart"
      aria-label={label}
      tabIndex={entries.length ? 0 : undefined}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={leave}
      onPointerCancel={() => setFocus(null)}
      onBlur={() => setFocus(null)}
      onKeyDown={(event) => step(event, focus, entries.length, setFocus)}
    >
      {plan && (
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: rem(width), height: rem(height) }} aria-hidden="true">
          {plan.grid?.lines.map((y) => (
            <line key={y} x1={plan.grid!.from} x2={plan.grid!.to} y1={Math.round(y) + 0.5} y2={Math.round(y) + 0.5} />
          ))}
          {slot?.dots && <line className="chart__cross" x1={slot.dots[0].at[0]} x2={slot.dots[0].at[0]} y1={plan.grid!.lines.at(-1)} y2={plan.grid!.lines[0]} />}
          {/* A flat drawing where WebGL is missing. */}
          {pictures === null && plan.solids.map((solid) => <polygon key={solid.key} points={frontOf(solid).join(' ')} fill={solid.color.body} />)}
        </svg>
      )}
      {pictures && <canvas ref={canvasRef} style={{ width: rem(width) }} />}
      {plan?.labels.map(({ x, y, text, kind }, i) => (
        <span key={i} className={`chart__label chart__label--${kind}`} style={{ left: rem(x), top: rem(y) }}>{text}</span>
      ))}
      {slot?.dots?.map(({ at, color }, i) => <i key={i} className="chart__dot" style={{ left: rem(at[0]), top: rem(at[1]), background: tones[color].lit }} />)}
      {slot?.tip && entry && (
        <div className="chart__tip" style={{ left: rem(Math.min(width - 84, Math.max(84, slot.tip[0]))), top: rem(slot.tip[1]) }}>
          <b>{entry.name}</b>
          {entry.values.map(({ name, color, value }) => <span key={name}><i style={{ background: tones[color].lit }} /><strong>{value}</strong> {name}</span>)}
        </div>
      )}
      <p className="unseen" aria-live="polite">
        {entry && `${entry.name}: ${entry.values.map(({ name, value }) => `${name} ${value}`).join(', ')}`}
      </p>
    </div>
  );
};

const table = ({ series, data }: ChartProps, first: string) => ({
  head: [first, ...series.map(({ name }) => name)],
  rows: data.map(({ label, values }) => [label, ...values]),
});

const readings = ({ series, data }: ChartProps, unit = '') =>
  data.map(({ label, values }) => ({
    name: label,
    values: series.map(({ name, color }, k) => ({ name, color, value: `${values[k]}${unit}` })),
  }));

const describe = (kind: string, { title, series, data }: ChartProps) =>
  `${title}, ${kind} of ${series.map(({ name }) => name.toLowerCase()).join(' and ')} for ${data.length} entries. Use the arrow keys to read the values.`;

/* ---------- Upright bars and ridges, on one floor with an axis ---------- */

const axis = (data: Row[], width: number, height: number, floorDepth: number, ground: Tones) => {
  const across = width - 32 - 18;
  const slot = across / data.length;
  // When neighbours would touch, the names stand in two rows.
  const crowded = data.some(({ label }, i) => i > 0 && (label.length + data[i - 1].label.length) * 3.3 + 8 > slot);
  const space = { left: 32, top: 30, bottom: crowded ? 53 : 36 };
  const base = height - space.bottom;
  const ticks = createTicks(Math.max(...data.flatMap(({ values }) => values)));
  const top = ticks.at(-1)! || 1;
  const rise = (value: number) => base - (value / top) * (base - space.top);
  const middle = (i: number) => space.left + slot * (i + 0.5);
  const floor: Solid = { key: 'floor', points: block(space.left - 4, base, across + 8, 9), color: ground, back: -8, depth: floorDepth + 16 };
  return {
    slot, middle, rise, base, floor,
    grid: { from: space.left, to: space.left + across + REST.x * (floorDepth + 8), lines: ticks.map(rise) },
    labels: [
      ...ticks.map((tick): Label => ({ x: space.left - 13, y: rise(tick), text: String(tick), kind: 'tick' })),
      ...data.map(({ label }, i): Label => ({ x: middle(i), y: base + (crowded && i % 2 ? 41 : 24), text: label, kind: 'name' })),
    ],
  };
};

export const Bars3D = ({ height = 250, unit, first = 'Name', ...chart }: ChartProps & { height?: number; unit?: string; first?: string }) => {
  const { data, series, title, note } = chart;
  const tones = useTones();

  const layout = useCallback((width: number, high: number): Layout => {
    const { slot, middle, rise, base, floor, grid, labels } = axis(data, width, high, DEPTH, tones.ground);
    const gap = 5;
    const thick = Math.min(24, (slot * 0.74 - gap * (series.length - 1)) / series.length);
    const solids: Solid[] = [floor];
    const slots = data.map(({ values }, i) => {
      const start = middle(i) - (thick * series.length + gap * (series.length - 1)) / 2;
      const keys = values.map((value, k) => {
        const key = `${i} ${k}`;
        const left = start + k * (thick + gap);
        if (value > 0) solids.push({ key, points: block(left, rise(value), thick, base - rise(value)), color: tones[series[k].color], grows: 'up', depth: DEPTH });
        if (series.length === 1) labels.push({ x: left + (thick + REST.x * DEPTH) / 2, y: rise(value) - REST.y * DEPTH - 12, text: String(value), kind: 'value' });
        return key;
      });
      const tip: Point = [middle(i), rise(Math.max(...values)) - 16];
      return { from: middle(i) - slot / 2, to: middle(i) + slot / 2, keys, tip: series.length > 1 ? tip : undefined };
    });
    return { solids, labels, grid, slots, along: 'x' };
  }, [data, series, tones]);

  return (
    <Frame title={title} note={note} legend={series} {...table(chart, first)}>
      <Plot label={describe('bar chart', chart)} height={height} layout={layout} entries={readings(chart, unit)} />
    </Frame>
  );
};

export const Ridges3D = ({ height = 250, first = 'Day', ...chart }: ChartProps & { height?: number; first?: string }) => {
  const { data, series, title, note } = chart;
  const tones = useTones();

  const layout = useCallback((width: number, high: number): Layout => {
    const layer = 12;
    const { slot, middle, rise, base, floor, grid, labels } = axis(data, width, high, layer * series.length, tones.ground);
    // The highest ridge stands at the back, moved so that its front lies exactly on the grid while the pointer is away.
    const order = series.map((_, k) => k).sort((a, b) => Math.max(...data.map((row) => row.values[a])) - Math.max(...data.map((row) => row.values[b])));
    const ridges = order.map((k, place): Solid => {
      const back = place * layer;
      const line = smoothLine(data.map(({ values }, i): Point => [middle(i), rise(values[k])]));
      const corners: Point[] = [[line[0][0], base], ...line, [line.at(-1)![0], base]];
      return {
        key: `ridge ${k}`, color: tones[series[k].color], grows: 'up', area: true, back, depth: layer - 2,
        points: corners.map(([x, y]) => [x - back * REST.x, y + back * REST.y]),
      };
    });
    return {
      solids: [floor, ...ridges.reverse()], labels, grid, along: 'x',
      slots: data.map(({ values }, i) => ({
        from: middle(i) - slot / 2, to: middle(i) + slot / 2, keys: ridges.map(({ key }) => key),
        tip: [middle(i), rise(Math.max(...values)) - 18],
        dots: values.map((value, k) => ({ at: [middle(i), rise(value)] as Point, color: series[k].color })),
      })),
    };
  }, [data, series, tones]);

  return (
    <Frame title={title} note={note} legend={series} {...table(chart, first)}>
      <Plot label={describe('area chart', chart)} height={height} layout={layout} entries={readings(chart)} />
    </Frame>
  );
};

/* ---------- Bars that lie on shelves, for long names. A shelf is as long as the highest possible value. ---------- */

const SHELF = 21;

export const Rows3D = ({ full = 100, first = 'Name', ...chart }: ChartProps & { full?: number; first?: string }) => {
  const { data, series, title, note } = chart;
  const tones = useTones();
  const rowHeight = 38 + series.length * SHELF + 14;

  const layout = useCallback((width: number): Layout => {
    const across = width - 52;
    const labels: Label[] = [];
    const solids: Solid[] = [];
    const slots = data.map(({ label, values }, i) => {
      const top = i * rowHeight;
      labels.push({ x: 0, y: top + 5, text: label, kind: 'row' });
      const keys = values.map((value, k) => {
        const key = `${i} ${k}`;
        const y = top + 38 + k * SHELF;
        const long = Math.min(1, value / full) * across;
        solids.push({ key: `shelf ${key}`, points: block(0, y + 12, across, 4), color: tones.ground, back: -3, depth: 15 });
        if (long > 1) solids.push({ key, points: block(0, y, long, 12), color: tones[series[k].color], grows: 'right', depth: 10 });
        labels.push({ x: across + 14, y: y + 7, text: String(value), kind: 'tick' });
        return key;
      });
      return { from: top, to: top + rowHeight, keys };
    });
    return { solids, labels, slots, along: 'y' };
  }, [data, series, full, rowHeight, tones]);

  return (
    <Frame title={title} note={note} legend={series} {...table(chart, first)}>
      <Plot label={describe('bar chart', chart)} height={data.length * rowHeight} layout={layout} entries={readings(chart)} />
    </Frame>
  );
};

/* ---------- From lowest to highest, with the middle half as a block and the median as a post ---------- */

interface RangeProps {
  title: string;
  note?: React.ReactNode;
  /** Lowest, lower quarter, median, upper quarter, highest. */
  values: [number, number, number, number, number];
  names: [string, string, string, string, string];
  format: (value: number) => string;
}

export const Range3D = ({ title, note, values, names, format }: RangeProps) => {
  const tones = useTones();
  const layout = useCallback((width: number): Layout => {
    const [lowest, low, middle, high, highest] = values;
    const across = width - 12;
    const at = (value: number) => ((value - lowest) / Math.max(1, highest - lowest)) * across;
    const base = 84;
    return {
      labels: [{ x: Math.min(width - 60, Math.max(60, at(middle) + 5)), y: 14, text: format(middle), kind: 'big' }],
      solids: [
        { key: 'track', points: block(0, base, across, 9), color: tones.ground, back: -5, depth: 26 },
        { key: 'half', points: block(at(low), base - 24, Math.max(6, at(high) - at(low)), 24), color: tones.main, grows: 'right', back: 3, depth: 12 },
        { key: 'median', points: block(at(middle) - 3, base - 50, 7, 50), color: tones.mark, grows: 'up', back: 0, depth: 18 },
      ],
    };
  }, [values, format, tones]);

  return (
    <Frame title={title} note={note} head={['Salary', 'Amount']} rows={values.map((value, i) => [names[i], format(value)])}>
      <Plot label={`${title}: ${values.map((value, i) => `${names[i]} ${format(value)}`).join(', ')}`} height={104} layout={layout} />
      <dl className="chart__range">
        {values.map((value, i) => (
          <div key={names[i]}><dt>{i > 0 && i < 4 && <i style={{ background: swatch(i === 2 ? tones.mark : tones.main) }} />}{names[i]}</dt><dd>{format(value)}</dd></div>
        ))}
      </dl>
    </Frame>
  );
};

/* ---------- Radar ---------- */

type RadarProps = ChartProps & { full?: number; first?: string; large?: boolean };

/** Two values make no area, and many names need more room than a small screen has. */
export const Radar3D = (props: RadarProps) => {
  const [most] = useState(() => (window.innerWidth < 560 ? 6 : 10));
  const count = props.data.length;
  return count < 3 || count > most ? <Rows3D first="Skill" {...props} /> : <Radar {...props} />;
};

/** The board is a component of its own, so that it starts anew when it comes back after the table. */
const Radar = (props: RadarProps) => (
  <Frame title={props.title} note={props.note} {...table(props, props.first ?? 'Skill')}>
    <RadarBoard {...props} />
  </Frame>
);

const RadarBoard = ({ full = 100, large = false, title, data, series: [series] }: RadarProps) => {
  const mode = useMode();
  const color = TONES[mode][series.color];
  const pictures = usePictures();
  const { ref, width, seen } = usePlace();
  const narrow = width < NARROW;
  const height = narrow ? 300 : large ? Math.min(430, width * 0.8) : Math.min(360, width * 0.68);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const places = useRef<Point[]>([]);
  const [handle, setHandle] = useState<RadarHandle | null>(null);
  const [placed, setPlaced] = useState(false);
  const [focus, setFocus] = useReading(ref);

  useEffect(() => {
    if (!pictures || !canvasRef.current) return;
    const created = pictures.createRadar(canvasRef.current, (next) => {
      places.current = next;
      setPlaced(true);
      next.forEach(([x, y], i) => labelRefs.current[i]?.style.setProperty('translate', `${x.toFixed(1)}px ${y.toFixed(1)}px`));
    });
    setHandle(created);
    return () => {
      created.remove();
      setHandle(null);
    };
  }, [pictures]);
  useEffect(() => handle?.set(data.map(({ values }) => Math.min(1, Math.max(0, values[0] / full))), color, BOARDS[mode]), [handle, data, full, color, mode]);
  useEffect(() => { if (seen) handle?.start(); }, [handle, seen]);
  useEffect(() => handle?.highlight(focus), [handle, focus]);

  const point = (event: React.PointerEvent) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - bounds.left, event.clientY - bounds.top];
    const distances = places.current.map((place) => Math.hypot(place[0] - x, place[1] - y));
    setFocus(distances.length ? distances.indexOf(Math.min(...distances)) : null);
    if (event.pointerType !== 'touch') handle?.look((x / bounds.width) * 2 - 1, (y / bounds.height) * 2 - 1);
  };
  const read = focus === null ? undefined : data[focus];
  const corner = (i: number, part: number): Point => {
    const turn = (i / data.length) * Math.PI * 2;
    return [50 + Math.sin(turn) * 30 * part, 50 - Math.cos(turn) * 34 * part];
  };

  return (
    <div
      ref={ref}
      className="chart__plot"
      data-narrow={narrow || undefined}
      style={{ height: rem(height) }}
      role="application"
      aria-roledescription="chart"
      aria-label={`${title}, radar chart. Use the arrow keys to read the values.`}
      tabIndex={0}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setFocus(null);
        handle?.look(0, 0);
      }}
      onPointerCancel={() => setFocus(null)}
      onBlur={() => setFocus(null)}
      onKeyDown={(event) => step(event, focus, data.length, setFocus)}
    >
      {pictures === null && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
          {[0.25, 0.5, 0.75, 1].map((part) => <polygon key={part} className="chart__ring" points={data.map((_, i) => corner(i, part)).join(' ')} />)}
          <polygon points={data.map(({ values }, i) => corner(i, Math.min(1, values[0] / full))).join(' ')} fill={color.body} />
        </svg>
      )}
      {pictures && <canvas ref={canvasRef} />}
      {data.map(({ label, values }, i) => {
        const turn = (i / data.length) * Math.PI * 2;
        const side = narrow ? 0 : Math.sin(turn);
        const [x, y] = corner(i, 1.16);
        return (
          <span
            key={i}
            ref={(element) => { labelRefs.current[i] = element; }}
            className="chart__skill"
            data-side={side > 0.3 ? 'right' : side < -0.3 ? 'left' : Math.cos(turn) > 0 ? 'top' : 'bottom'}
            data-lit={focus === i || undefined}
            style={pictures === null ? { left: `${x}%`, top: `${y}%` } : placed ? undefined : { visibility: 'hidden' }}
          >
            <span><strong>{values[0]}</strong> {label}</span>
          </span>
        );
      })}
      <p className="unseen" aria-live="polite">{read && `${read.label}: ${read.values[0]}`}</p>
    </div>
  );
};
