import { memo, useMemo, useState, type PointerEvent } from 'react';
import type { ConcentrationPoint } from '../domain';
import { fill, messagesFor, type Locale } from '../i18n';

export interface GraphSeries {
  id: string;
  label: string;
  points: ConcentrationPoint[];
  tone: 'gold' | 'blue';
}

export interface GraphInspection {
  index: number;
  elapsedMinutes: number;
}

export interface GraphDose {
  id: string;
  label: string;
  consumedAt: Date;
}

export interface CaffeineGraphProps {
  series: GraphSeries[];
  bedtime: Date;
  referenceLineMgPerL: number;
  doses?: GraphDose[];
  onInspect?: (inspection: GraphInspection) => void;
  locale?: Locale;
}

const width = 920;
const height = 360;
const padding = { top: 24, right: 34, bottom: 42, left: 58 };
const plotWidth = width - padding.left - padding.right;
const plotHeight = height - padding.top - padding.bottom;

export const CaffeineGraph = memo(function CaffeineGraph({ series, bedtime, referenceLineMgPerL, doses = [], onInspect, locale = 'ko' }: CaffeineGraphProps) {
  const copy = messagesFor(locale).graph;
  const chart = useMemo(() => buildChartModel(series, bedtime, referenceLineMgPerL, doses), [series, bedtime, referenceLineMgPerL, doses]);
  const [inspection, setInspection] = useState<GraphInspection>(() => ({ index: 0, elapsedMinutes: chart.elapsedDomain[0] }));
  const inspected = useMemo(() => inspectSeriesAt(series, inspection.index), [series, inspection.index]);

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    if (event.type === 'pointerdown') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a touch convenience; inspection still follows the event.
      }
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = pointerRatio(event.clientX, rect.left, rect.width);
    const index = indexFromRatio(ratio, chart.maxPointCount);
    const elapsedMinutes = chart.elapsedDomain[0] + ratio * (chart.elapsedDomain[1] - chart.elapsedDomain[0]);
    const next = { index, elapsedMinutes };
    setInspection(next);
    onInspect?.(next);
  }

  return (
    <section className="graph-card" aria-label={copy.section}>
      <div className="graph-header">
        <div>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2>{copy.title}</h2>
        </div>
        {series.length > 1 ? (
          <div className="legend" aria-label={copy.legend}>
            {series.map((item) => <span key={item.id} className={`legend-dot ${item.tone}`}>{item.label}</span>)}
          </div>
        ) : null}
      </div>

      <svg
        className="caffeine-graph"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={copy.chart}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
      >
        <defs>
          <linearGradient id="areaGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c4a36a" stopOpacity="0.42" />
            <stop offset="72%" stopColor="#c4a36a" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#c4a36a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8d7352" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8d7352" stopOpacity="0" />
          </linearGradient>
        </defs>

        {chart.yTicks.map((tick) => (
          <g key={tick.value}>
            <line x1={padding.left} x2={width - padding.right} y1={tick.y} y2={tick.y} className="grid-line" />
            <text x={padding.left - 12} y={tick.y + 4} textAnchor="end" className="axis-label">{tick.value.toFixed(1)}</text>
          </g>
        ))}

        {chart.xTicks.map((tick) => (
          <g key={tick.value}>
            <line x1={tick.x} x2={tick.x} y1={padding.top} y2={height - padding.bottom} className="grid-line subtle" />
            <text x={tick.x} y={height - 14} textAnchor="middle" className="axis-label">+{Math.round(tick.value / 60)}h</text>
          </g>
        ))}

        <line x1={padding.left} x2={width - padding.right} y1={chart.thresholdY} y2={chart.thresholdY} className="threshold-line" />
        <text x={width - padding.right} y={chart.thresholdY - 8} textAnchor="end" className="marker-label">{fill(copy.reference, { value: referenceLineMgPerL.toFixed(1) })}</text>

        <line x1={chart.bedtimeX} x2={chart.bedtimeX} y1={padding.top} y2={height - padding.bottom} className="bedtime-line" />
        <text x={chart.bedtimeX - 8} y={padding.top + 16} textAnchor="end" className="marker-label">{copy.bedtime}</text>

        {chart.paths.map((path) => (
          path.areaD ? <path key={`${path.id}-area`} d={path.areaD} className={`series-area ${path.tone}`} /> : null
        ))}

        {chart.paths.map((path) => (
          <path key={`${path.id}-band`} d={path.bandD} className={`uncertainty-band ${path.tone}`} aria-label={fill(copy.uncertainty, { label: path.label })} />
        ))}

        {chart.paths.map((path) => (
          <path key={path.id} d={path.d} className={`series-line ${path.tone}`} fill="none" />
        ))}

        {chart.doseMarkers.map((marker) => (
          <g key={marker.id} role="img" aria-label={fill(copy.dose, { label: marker.label })}>
            <line x1={marker.x} x2={marker.x} y1={marker.y} y2={height - padding.bottom} className="dose-stem" />
            <circle cx={marker.x} cy={marker.y} r="4.2" className="dose-dot" />
          </g>
        ))}

        <line x1={chart.inspectX(inspection.index)} x2={chart.inspectX(inspection.index)} y1={padding.top} y2={height - padding.bottom} className="inspect-line" />
        {inspected.map((item) => (
          <circle key={item.id} cx={chart.inspectX(inspection.index)} cy={chart.yScale(item.concentrationMgPerL)} r="5" className={`inspect-dot ${item.tone}`} />
        ))}
      </svg>

      <div className="inspection-sheet" aria-live="polite">
        <strong>{formatTimestamp(inspected[0]?.timestamp, locale)}</strong>
        {inspected.map((item) => (
          <span key={item.id}>
            {fill(copy.reading, {
              label: item.label,
              value: item.concentrationMgPerL.toFixed(2),
              low: item.lowMgPerL.toFixed(2),
              high: item.highMgPerL.toFixed(2),
            })}
            {item.topContributor ? fill(copy.contributor, { label: item.topContributor.label }) : ''}
          </span>
        ))}
      </div>
    </section>
  );
});

export function buildChartModel(series: GraphSeries[], bedtime: Date, referenceLineMgPerL: number, doses: GraphDose[] = []) {
  const allPoints = series.flatMap((item) => item.points);
  const elapsedMin = Math.min(...allPoints.map((point) => point.elapsedMinutes), 0);
  const elapsedMax = Math.max(...allPoints.map((point) => point.elapsedMinutes), 1);
  const concentrationMax = Math.max(referenceLineMgPerL, ...allPoints.map((point) => point.bounds.highMgPerL), 0.5) * 1.15;
  const startTimestamp = allPoints[0]?.timestamp.getTime() ?? bedtime.getTime();
  const bedtimeElapsed = (bedtime.getTime() - startTimestamp) / 60_000;

  const xScale = (elapsedMinutes: number) => padding.left + ((elapsedMinutes - elapsedMin) / (elapsedMax - elapsedMin || 1)) * plotWidth;
  const yScale = (mgPerL: number) => padding.top + plotHeight - (mgPerL / concentrationMax) * plotHeight;
  const inspectX = (index: number) => {
    const point = series[0]?.points[index] ?? series[0]?.points.at(-1);
    return xScale(point?.elapsedMinutes ?? 0);
  };

  return {
    elapsedDomain: [elapsedMin, elapsedMax] as const,
    maxPointCount: Math.max(...series.map((item) => item.points.length), 1),
    yScale,
    inspectX,
    thresholdY: yScale(referenceLineMgPerL),
    bedtimeX: xScale(bedtimeElapsed),
    doseMarkers: doses.map((dose) => {
      const elapsed = (dose.consumedAt.getTime() - startTimestamp) / 60_000;
      return { id: dose.id, label: dose.label, x: xScale(elapsed), y: yOnCurve(series[0]?.points ?? [], elapsed, yScale) };
    }).filter((marker) => marker.x >= padding.left - 4 && marker.x <= width - padding.right + 4),
    yTicks: [0, concentrationMax / 3, (concentrationMax * 2) / 3, concentrationMax].map((value) => ({ value, y: yScale(value) })),
    xTicks: [elapsedMin, elapsedMin + (elapsedMax - elapsedMin) / 3, elapsedMin + ((elapsedMax - elapsedMin) * 2) / 3, elapsedMax].map((value) => ({ value, x: xScale(value) })),
    paths: series.map((item) => ({
      id: item.id,
      tone: item.tone,
      d: pathForPoints(item.points, xScale, yScale),
      areaD: areaPathForPoints(item.points, xScale, yScale),
      bandD: bandPathForPoints(item.points, xScale, yScale),
      label: item.label,
    })),
  };
}

export function indexFromRatio(ratio: number, pointCount: number) {
  return Math.max(0, Math.min(pointCount - 1, Math.round(ratio * Math.max(pointCount - 1, 0))));
}

export function pointerRatio(clientX: number, left: number, rectWidth: number) {
  if (rectWidth <= 0) return 0;
  return Math.max(0, Math.min(1, (clientX - left) / rectWidth));
}

function yOnCurve(
  points: ConcentrationPoint[],
  elapsedMinutes: number,
  yScale: (mgPerL: number) => number,
) {
  if (!points.length) return yScale(0);
  let nearest = points[0];
  let best = Infinity;
  for (const point of points) {
    const delta = Math.abs(point.elapsedMinutes - elapsedMinutes);
    if (delta < best) {
      best = delta;
      nearest = point;
    }
  }
  return yScale(nearest.concentrationMgPerL);
}

function areaPathForPoints(
  points: ConcentrationPoint[],
  xScale: (elapsedMinutes: number) => number,
  yScale: (mgPerL: number) => number,
) {
  if (!points.length) return '';
  const line = pathForPoints(points, xScale, yScale);
  const first = points[0];
  const last = points[points.length - 1];
  const base = yScale(0);
  return `${line} L ${xScale(last.elapsedMinutes).toFixed(2)} ${base.toFixed(2)} L ${xScale(first.elapsedMinutes).toFixed(2)} ${base.toFixed(2)} Z`;
}

function pathForPoints(
  points: ConcentrationPoint[],
  xScale: (elapsedMinutes: number) => number,
  yScale: (mgPerL: number) => number,
) {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${xScale(point.elapsedMinutes).toFixed(2)} ${yScale(point.concentrationMgPerL).toFixed(2)}`)
    .join(' ');
}

function bandPathForPoints(
  points: ConcentrationPoint[],
  xScale: (elapsedMinutes: number) => number,
  yScale: (mgPerL: number) => number,
) {
  const upper = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${xScale(point.elapsedMinutes).toFixed(2)} ${yScale(point.bounds.highMgPerL).toFixed(2)}`)
    .join(' ');
  const lower = [...points]
    .reverse()
    .map((point) => `L ${xScale(point.elapsedMinutes).toFixed(2)} ${yScale(point.bounds.lowMgPerL).toFixed(2)}`)
    .join(' ');
  return `${upper} ${lower} Z`;
}

function inspectSeriesAt(series: GraphSeries[], index: number) {
  return series.map((item) => {
    const point = item.points[Math.min(index, item.points.length - 1)] ?? item.points.at(-1);
    const topContributor = point?.contributors.reduce<typeof point.contributors[number] | null>(
      (best, contributor) => !best || contributor.centralMg > best.centralMg ? contributor : best,
      null,
    );
    return {
      id: item.id,
      label: item.label,
      tone: item.tone,
      timestamp: point?.timestamp,
      concentrationMgPerL: point?.concentrationMgPerL ?? 0,
      lowMgPerL: point?.bounds.lowMgPerL ?? 0,
      highMgPerL: point?.bounds.highMgPerL ?? 0,
      topContributor,
    };
  });
}

function formatTimestamp(timestamp: Date | undefined, locale: Locale) {
  if (!timestamp) return messagesFor(locale).graph.noData;
  return timestamp.toLocaleString(locale === 'ko' ? 'ko-KR' : 'en-GB', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}
