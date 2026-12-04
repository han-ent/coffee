import {
  calculateAbsorptionRate,
  calculateEliminationRate,
  concentrationAt,
  estimatePkParameters,
  type CaffeineIntake,
  type PersonProfile,
} from './domain';
import { fill, messagesFor, type Locale } from './i18n';

export interface DrinkPreset {
  id: 'americano-tall' | 'americano-grande' | 'espresso' | 'cold-brew' | 'latte' | 'energy' | 'green-tea';
  caffeineMg: number;
}

/** Planning defaults, not measured medical doses. Names live in the i18n catalogs. */
export const DRINK_PRESETS: DrinkPreset[] = [
  { id: 'americano-tall', caffeineMg: 150 },
  { id: 'americano-grande', caffeineMg: 225 },
  { id: 'espresso', caffeineMg: 75 },
  { id: 'cold-brew', caffeineMg: 155 },
  { id: 'latte', caffeineMg: 75 },
  { id: 'energy', caffeineMg: 80 },
  { id: 'green-tea', caffeineMg: 30 },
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

export function formatWhen(target: Date, now: Date, locale: Locale = 'ko'): string {
  const copy = messagesFor(locale).when;
  const time = target.toLocaleTimeString(locale === 'ko' ? 'ko-KR' : 'en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const startOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayDiff = Math.round((startOf(target) - startOf(now)) / 86_400_000);
  if (dayDiff === 0) return fill(copy.today, { time });
  if (dayDiff === 1) return fill(copy.tomorrow, { time });
  if (dayDiff === -1) return fill(copy.yesterday, { time });
  return fill(copy.other, { date: `${target.getMonth() + 1}/${target.getDate()}`, time });
}

export function formatKoreanWhen(target: Date, now: Date): string {
  return formatWhen(target, now, 'ko');
}

export function formatConcentration(mgPerL: number, locale: Locale = 'ko'): string {
  return fill(messagesFor(locale).concentration, { value: mgPerL.toFixed(1) });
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

export function comfortableSipLabel(result: ComfortableSip, now: Date, locale: Locale = 'ko'): string {
  const copy = messagesFor(locale).sip;
  if (result.kind === 'already-over') return copy.alreadyOver;
  if (result.kind === 'not-yet') return copy.notYet;
  if (result.kind === 'clear-through-night') return copy.clearThroughNight;
  return fill(copy.until, { when: formatWhen(result.at, now, locale) });
}
