import {
  calculateAbsorptionRate,
  calculateEliminationRate,
  concentrationAt,
  estimatePkParameters,
  type CaffeineIntake,
  type PersonProfile,
} from './domain';

export interface DrinkPreset {
  id: string;
  label: string;
  caffeineMg: number;
}

/** Planning defaults, not measured medical doses. */
export const DRINK_PRESETS: DrinkPreset[] = [
  { id: 'americano-tall', label: '아메리카노 톨', caffeineMg: 150 },
  { id: 'americano-grande', label: '아메리카노 그란데', caffeineMg: 225 },
  { id: 'espresso', label: '에스프레소 1샷', caffeineMg: 75 },
  { id: 'cold-brew', label: '콜드브루', caffeineMg: 155 },
  { id: 'latte', label: '카페라테', caffeineMg: 75 },
  { id: 'energy', label: '에너지드링크', caffeineMg: 80 },
  { id: 'green-tea', label: '녹차', caffeineMg: 30 },
];

export type BedtimeVerdict = '여유 있음' | '주의';

export function bedtimeVerdict(concentrationMgPerL: number, referenceMgPerL: number): BedtimeVerdict {
  return concentrationMgPerL <= referenceMgPerL ? '여유 있음' : '주의';
}

export interface ConcentrationSample {
  timestamp: Date;
  concentrationMgPerL: number;
}

/**
 * First time the curve is back under the reference after its last excursion above it.
 * A sip at t=0 is still near zero, so this waits for the later fall instead of reporting "already below".
 */
export function firstDropBelow(
  points: ConcentrationSample[],
  now: Date,
  referenceMgPerL: number,
): 'below' | 'above-through-window' | Date {
  const upcoming = points.filter((point) => point.timestamp.getTime() >= now.getTime());
  let lastAboveIndex = -1;
  upcoming.forEach((point, index) => {
    if (point.concentrationMgPerL > referenceMgPerL) lastAboveIndex = index;
  });
  if (lastAboveIndex === -1) return 'below';
  const after = upcoming.slice(lastAboveIndex + 1).find((point) => point.concentrationMgPerL <= referenceMgPerL);
  return after ? after.timestamp : 'above-through-window';
}

export function formatKoreanWhen(target: Date, now: Date): string {
  const time = target.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOf(target) - startOf(now)) / 86_400_000);
  if (dayDiff === 0) return `오늘 ${time}`;
  if (dayDiff === 1) return `내일 ${time}`;
  if (dayDiff === -1) return `어제 ${time}`;
  return `${target.getMonth() + 1}/${target.getDate()} ${time}`;
}

export function formatConcentration(mgPerL: number): string {
  return `약 ${mgPerL.toFixed(1)} mg/L`;
}

export type ComfortableSip =
  | { kind: 'at'; at: Date }
  | { kind: 'already-over' }
  | { kind: 'clear-through-night' }
  | { kind: 'not-yet' };

const NIGHT_WINDOW_MINUTES = 8 * 60;
const NIGHT_SAMPLE_MINUTES = 10;

/**
 * Latest moment a new drink can be finished and still leave the whole night
 * (bedtime through the next 8 hours) at or under the reference line.
 * Sampling only the bedtime instant would make a last-minute cup look safe,
 * because absorption has not started yet.
 */
export function latestComfortableSip(
  profile: PersonProfile,
  intakes: CaffeineIntake[],
  now: Date,
  bedtime: Date,
  referenceMgPerL: number,
  doseMg: number,
): ComfortableSip {
  if (!(doseMg > 0) || !Number.isFinite(now.getTime()) || !Number.isFinite(bedtime.getTime())) {
    return { kind: 'not-yet' };
  }

  const nightStart = bedtime.getTime();
  const nightEnd = nightStart + NIGHT_WINDOW_MINUTES * 60_000;
  const parameters = estimatePkParameters(profile);
  const absorptionRate = calculateAbsorptionRate(parameters.absorptionHalfLifeMinutes);
  const eliminationRate = calculateEliminationRate(parameters.halfLifeMinutes);
  const peakMinutes = Math.abs(absorptionRate - eliminationRate) < 1e-6
    ? parameters.absorptionHalfLifeMinutes
    : Math.log(absorptionRate / eliminationRate) / (absorptionRate - eliminationRate);

  const staysUnder = (sipAt?: number) => {
    const doses = sipAt === undefined
      ? intakes
      : [...intakes, { id: 'plan-sip', label: 'plan', caffeineMg: doseMg, consumedAt: new Date(sipAt) }];
    const times = [nightStart];
    for (let t = nightStart; t <= nightEnd; t += NIGHT_SAMPLE_MINUTES * 60_000) times.push(t);
    times.push(nightEnd);
    if (sipAt !== undefined && Number.isFinite(peakMinutes)) {
      const peak = sipAt + peakMinutes * 60_000;
      if (peak >= nightStart && peak <= nightEnd) times.push(peak);
    }
    return times.every((time) => concentrationAt(profile, doses, new Date(time)).concentrationMgPerL <= referenceMgPerL + 1e-6);
  };

  if (!staysUnder()) return { kind: 'already-over' };

  const earliest = Math.min(now.getTime(), nightStart);
  if (!staysUnder(earliest)) return { kind: 'not-yet' };
  if (staysUnder(nightStart)) return { kind: 'clear-through-night' };

  let lo = earliest;
  let hi = nightStart;
  while (hi - lo > 60_000) {
    const mid = Math.floor((lo + hi) / 2);
    if (staysUnder(mid)) lo = mid;
    else hi = mid;
  }
  return { kind: 'at', at: new Date(lo) };
}

export function comfortableSipLabel(result: ComfortableSip, now: Date): string {
  if (result.kind === 'already-over') return '이미 밤사이 참고선을 넘습니다';
  if (result.kind === 'not-yet') return '지금은 더 마시면 밤사이 참고선을 넘습니다';
  if (result.kind === 'clear-through-night') return '취침 직전까지 마셔도 밤사이 참고선 아래';
  return `${formatKoreanWhen(result.at, now)}까지`;
}
