import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURATED_COFFEE_CATALOG,
  findCatalogItem,
  getCatalogBrands,
  getCatalogProducts,
  getCatalogSystems,
} from './catalog/vertuo';
import { CaffeineGraph, type GraphInspection, type GraphSeries } from './components/CaffeineGraph';
import { CoffeeCup, type CupTone } from './components/CoffeeCup';
import { concentrationAt, simulateScenario } from './domain';
import { fill, localizeDrinkLabel } from './i18n';
import { useLocale } from './i18n/useLocale';
import { SITE_CREDIT, officialBlogUrl } from './site';
import {
  DRINK_PRESETS,
  bedtimeVerdict,
  comfortableSipLabel,
  firstDropBelow,
  formatConcentration,
  formatWhen,
  latestComfortableSip,
} from './planner';
import {
  activeBedtimeClock,
  referenceForSensitivity,
  addCatalogIntake,
  addManualIntake,
  isClockTime,
  loadScenarioState,
  nextClockTime,
  removeIntake,
  saveScenarioState,
  toScenario,
  updateProfile,
  updateSleepSettings,
  type AppScenarioState,
} from './state';
import './styles/tokens.css';
import './styles/global.css';

function DrinkMark({ id }: { id: string }) {
  const shared = {
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    className: 'chip-mark',
  };
  if (id === 'espresso') {
    return <svg {...shared}><path d="M9 9h5.2v5.2a2.6 2.6 0 0 1-5.2 0V9z" /><path d="M14.2 10.4h1.6a1.4 1.4 0 0 1 0 2.8h-1.6" /><path d="M7.5 18.5h8" /></svg>;
  }
  if (id === 'cold-brew') {
    return <svg {...shared}><path d="M8.5 6.5h7v12.2a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V6.5z" /><path d="M8.5 10.5h7" /></svg>;
  }
  if (id === 'latte') {
    return <svg {...shared}><path d="M7.5 8h7.2v8.2a3.2 3.2 0 0 1-6.4 0V8z" /><path d="M14.7 10h1.8a1.6 1.6 0 0 1 0 3.2h-1.8" /><path d="M8.4 11.2h5.2" /></svg>;
  }
  if (id === 'energy') {
    return <svg {...shared}><path d="M9 4.5h6l-.6 15H9.6L9 4.5z" /><path d="M9.4 9h5.2" /></svg>;
  }
  if (id === 'green-tea') {
    return <svg {...shared}><path d="M5 15.5c3.2-6 7.2-8 14-8-1.2 6.4-5.2 10-10.4 10C6.6 17.5 5.4 16.6 5 15.5z" /><path d="M12 13.2c.4-2.2 1.6-3.8 3.4-4.8" /></svg>;
  }
  if (id === 'custom') {
    return <svg {...shared}><circle cx="12" cy="12" r="7" /><path d="M12 8.5v7M8.5 12h7" /></svg>;
  }
  const tall = id === 'americano-grande';
  return <svg {...shared}><path d={tall ? 'M7 6.5h8v10.2a3.4 3.4 0 0 1-6.8 0V6.5z' : 'M8 8h7v8.4a3 3 0 0 1-6 0V8z'} /><path d={tall ? 'M15 8.4h2.1a1.8 1.8 0 0 1 0 3.6H15' : 'M15 10h1.8a1.5 1.5 0 0 1 0 3H15'} /></svg>;
}

function SiteFooter({ credit, blog }: { credit: string; blog: string }) {
  const blogUrl = officialBlogUrl();
  return (
    <footer className="site-footer">
      <p>
        {credit}{' '}
        <a href={SITE_CREDIT.repositoryUrl}>{SITE_CREDIT.author}</a>
        {blogUrl ? (
          <>
            {' · '}
            <a href={blogUrl}>{blog}</a>
          </>
        ) : null}
      </p>
    </footer>
  );
}

function pregnancySelectValue(status: AppScenarioState['profile']['pregnancyStatus']) {
  if (
    status === 'first-trimester'
    || status === 'second-trimester'
    || status === 'third-trimester'
    || status === 'postpartum-12-weeks'
    || status === 'not-pregnant'
  ) return status;
  return status === 'pregnant-or-postpartum' ? 'second-trimester' : 'not-pregnant';
}

function toLocalInputValue(date: Date) {
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return offsetDate.toISOString().slice(0, 16);
}

function fromLocalInputValue(value: string) {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : new Date();
}

function parsePositiveNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function clockToMinutes(clock: string) {
  const [hours, minutes] = clock.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 23 * 60;
  return hours * 60 + minutes;
}

function minutesToClock(total: number) {
  const wrapped = ((Math.round(total) % 1440) + 1440) % 1440;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function dayPhase(date: Date): 'dawn' | 'day' | 'dusk' | 'night' {
  const hour = date.getHours();
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 16) return 'day';
  if (hour >= 16 && hour < 20) return 'dusk';
  return 'night';
}

function formatResidualMg(mg: number) {
  if (!Number.isFinite(mg) || mg < 0.05) return '0';
  if (mg < 10) return mg.toFixed(1);
  return String(Math.round(mg));
}

type NoticeKey = 'saveFailed' | 'weightEmpty' | 'weightRange' | 'customMg';

export function App() {
  const { locale, setLocale, messages } = useLocale();
  const initialState = useMemo(() => loadScenarioState().state, []);
  const [state, setState] = useState<AppScenarioState>(initialState);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [capsulesOpen, setCapsulesOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMg, setCustomMg] = useState('');
  const [consumedAt, setConsumedAt] = useState(() => new Date());
  const [lastPresetId, setLastPresetId] = useState<string | null>(null);
  const [noticeKey, setNoticeKey] = useState<NoticeKey | null>(null);
  const [weightDraft, setWeightDraft] = useState(String(initialState.profile.weightKg));
  const [catalogBrand, setCatalogBrand] = useState(CURATED_COFFEE_CATALOG[0].brand);
  const [catalogSystem, setCatalogSystem] = useState(CURATED_COFFEE_CATALOG[0].system);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogId, setCatalogId] = useState(CURATED_COFFEE_CATALOG[0].id);

  useEffect(() => {
    const saved = saveScenarioState(state);
    if (!saved.ok) setNoticeKey('saveFailed');
  }, [state]);

  useEffect(() => {
    setWeightDraft(String(state.profile.weightKg));
  }, [state.profile.weightKg]);

  const catalogBrands = useMemo(() => getCatalogBrands(), []);
  const catalogSystems = useMemo(() => getCatalogSystems(catalogBrand), [catalogBrand]);
  const filteredCatalog = useMemo(
    () => getCatalogProducts(catalogBrand, catalogSystem, catalogSearch),
    [catalogBrand, catalogSystem, catalogSearch],
  );

  useEffect(() => {
    const systems = getCatalogSystems(catalogBrand);
    if (systems[0] && !systems.includes(catalogSystem)) setCatalogSystem(systems[0]);
  }, [catalogBrand, catalogSystem]);

  useEffect(() => {
    if (filteredCatalog.some((coffee) => coffee.id === catalogId)) return;
    const fallback = filteredCatalog[0] ?? CURATED_COFFEE_CATALOG[0];
    setCatalogId(fallback.id);
  }, [catalogBrand, catalogId, catalogSystem, filteredCatalog]);

  const minuteNow = Math.floor(Date.now() / 60_000) * 60_000;
  const now = useMemo(() => new Date(minuteNow), [minuteNow]);
  const clock = activeBedtimeClock(state.sleep);
  const bedtime = useMemo(() => nextClockTime(now, clock), [now, clock]);
  const reference = state.sleep.referenceLineMgPerL ?? 0.7;
  const log = state.scenarios[0];
  const scenario = useMemo(() => toScenario(state, log.id), [state, log.id]);
  const window = useMemo(() => {
    const doseTimes = scenario.intakes.map((intake) => intake.consumedAt.getTime());
    const startMs = Math.min(now.getTime(), ...(doseTimes.length ? doseTimes : [now.getTime()]));
    let endMs = startMs + 24 * 60 * 60_000;
    if (bedtime.getTime() + 6 * 60 * 60_000 > endMs) endMs = bedtime.getTime() + 6 * 60 * 60_000;
    const lastDose = doseTimes.length ? Math.max(...doseTimes) : startMs;
    if (lastDose + 18 * 60 * 60_000 > endMs) endMs = lastDose + 18 * 60 * 60_000;
    return { startAt: new Date(startMs), endAt: new Date(endMs) };
  }, [scenario.intakes, now, bedtime]);
  const simulation = useMemo(
    () => simulateScenario(scenario, { startAt: window.startAt, endAt: window.endAt, stepMinutes: 1 }),
    [scenario, window.startAt, window.endAt],
  );
  const hasDoses = scenario.intakes.length > 0;
  const currentSample = hasDoses ? concentrationAt(state.profile, scenario.intakes, now) : null;
  const bedtimeSample = hasDoses ? concentrationAt(state.profile, scenario.intakes, bedtime) : null;
  const currentMg = currentSample?.concentrationMgPerL ?? null;
  const bedtimeMg = bedtimeSample?.concentrationMgPerL ?? null;
  const verdict = bedtimeMg === null ? null : bedtimeVerdict(bedtimeMg, reference);
  const drop = currentMg === null ? null : firstDropBelow(simulation.points, now, reference);
  const graphSeries = useMemo<GraphSeries[]>(() => [{
    id: log.id,
    label: messages.graph.today,
    points: simulation.points,
    tone: 'gold',
  }], [log.id, messages.graph.today, simulation.points]);
  const doses = useMemo(() => scenario.intakes.map((intake) => ({
    id: intake.id,
    label: localizeDrinkLabel(intake.label, locale),
    consumedAt: intake.consumedAt,
  })), [scenario.intakes, locale]);
  const pointsRef = useRef(simulation.points);
  pointsRef.current = simulation.points;
  const [viewAtMs, setViewAtMs] = useState<number | null>(null);
  const viewAt = useMemo(() => {
    const raw = viewAtMs ?? now.getTime();
    const clamped = Math.min(window.endAt.getTime(), Math.max(window.startAt.getTime(), raw));
    return new Date(clamped);
  }, [viewAtMs, now, window.endAt, window.startAt]);
  const viewSample = hasDoses ? concentrationAt(state.profile, scenario.intakes, viewAt) : null;
  const visualPeak = useMemo(() => {
    const curveMax = simulation.points.reduce((max, point) => Math.max(max, point.concentrationMgPerL), 0);
    return Math.max(reference * 2.2, curveMax, 1.2);
  }, [simulation.points, reference]);
  const cupLevel = viewSample ? Math.min(0.96, Math.max(0.04, viewSample.concentrationMgPerL / visualPeak)) : 0;
  const cupTone: CupTone = !viewSample ? 'empty' : viewSample.concentrationMgPerL <= reference ? 'calm' : 'high';
  const phase = dayPhase(viewAt);
  const listed = [...log.intakes].sort((a, b) => new Date(b.consumedAt).getTime() - new Date(a.consumedAt).getTime());
  const planDoseMg = listed[0]?.caffeineMg ?? 75;
  const planDoseLabel = listed[0] ? localizeDrinkLabel(listed[0].label, locale) : messages.presets.espresso;
  const comfortable = useMemo(
    () => latestComfortableSip(state.profile, scenario.intakes, now, bedtime, reference, planDoseMg),
    [state.profile, scenario.intakes, now, bedtime, reference, planDoseMg],
  );
  const inspectGraph = useCallback((inspection: GraphInspection) => {
    const point = pointsRef.current[inspection.index];
    if (point) setViewAtMs(point.timestamp.getTime());
  }, []);
  const nearNow = Math.abs(consumedAt.getTime() - Date.now()) < 60_000;
  const selectedCoffee = findCatalogItem(catalogId);
  const notice = noticeKey ? messages.notice[noticeKey] : '';
  const levelText = (mgPerL: number) => formatConcentration(mgPerL, locale);
  const whenText = (target: Date) => formatWhen(target, now, locale);
  const verdictWord = verdict === '여유 있음' ? messages.verdict.ok : messages.verdict.caution;

  function commitWeight() {
    if (weightDraft.trim() === '') {
      setNoticeKey('weightEmpty');
      setWeightDraft(String(state.profile.weightKg));
      return;
    }
    const weightKg = Number(weightDraft);
    if (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 250) {
      setNoticeKey('weightRange');
      setWeightDraft(String(state.profile.weightKg));
      return;
    }
    setNoticeKey(null);
    setState((current) => updateProfile(current, { weightKg }));
  }

  function setBedtimeClock(value: string) {
    if (!isClockTime(value)) return;
    setState((current) => updateSleepSettings(current, {
      bedtimeClock: value,
      bedtime: nextClockTime(new Date(), value).toISOString(),
    }));
  }

  function setBedtimeMinutes(minutes: number) {
    const nextClock = minutesToClock(minutes);
    setBedtimeClock(nextClock);
    setViewAtMs(nextClockTime(new Date(), nextClock).getTime());
  }

  function revealSip(at: Date) {
    setViewAtMs(at.getTime() + 50 * 60_000);
  }

  function addPreset(presetId: string, label: string, caffeineMg: number) {
    setState((current) => addManualIntake(current, log.id, label, caffeineMg, consumedAt));
    setLastPresetId(presetId);
    revealSip(consumedAt);
    setNoticeKey(null);
  }

  function addCustom() {
    const caffeineMg = parsePositiveNumber(customMg);
    if (!caffeineMg) {
      setNoticeKey('customMg');
      return;
    }
    setState((current) => addManualIntake(current, log.id, customName.trim() || messages.custom.fallback, caffeineMg, consumedAt));
    setCustomMg('');
    setCustomName('');
    setLastPresetId('custom');
    revealSip(consumedAt);
    setNoticeKey(null);
  }

  function addCapsule() {
    if (!selectedCoffee) return;
    setState((current) => addCatalogIntake(current, log.id, catalogId, consumedAt));
    setLastPresetId(null);
    revealSip(consumedAt);
    setNoticeKey(null);
  }

  function shiftTime(minutes: number) {
    setConsumedAt((current) => new Date(current.getTime() + minutes * 60_000));
  }

  const dropText = !hasDoses
    ? messages.drop.none
    : drop === 'below'
      ? messages.drop.below
      : drop === 'above-through-window'
        ? messages.drop.above
        : whenText(drop ?? now);

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <p className="brand-kicker">{messages.brand.kicker}</p>
          <h1>{messages.meta.title}</h1>
          <p className="lede">{messages.brand.lede}</p>
        </div>
        <div className="lang-toggle" role="group" aria-label={messages.lang.group}>
          <button type="button" aria-pressed={locale === 'ko'} aria-label={messages.lang.koName} onClick={() => setLocale('ko')}>{messages.lang.ko}</button>
          <button type="button" aria-pressed={locale === 'en'} aria-label={messages.lang.enName} onClick={() => setLocale('en')}>{messages.lang.en}</button>
        </div>
        <button
          type="button"
          className="settings-toggle"
          aria-expanded={settingsOpen}
          aria-controls="settings-panel"
          onClick={() => setSettingsOpen((open) => !open)}
        >
          {messages.brand.settings}
        </button>
      </header>

      {settingsOpen ? (
        <section className="panel" id="settings-panel" aria-label={messages.settings.panel}>
          <h2>{messages.settings.panel}</h2>
          <p className="hint">{messages.settings.hint}</p>
          <div className="settings-row">
            <label htmlFor="weight-kg">{messages.settings.weight}</label>
            <span>
              <input
                id="weight-kg"
                inputMode="decimal"
                value={weightDraft}
                onChange={(event) => setWeightDraft(event.target.value)}
                onBlur={commitWeight}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitWeight();
                }}
              />
              {' '}kg
            </span>
          </div>
          <label className="settings-row">
            {messages.settings.sensitivity}
            <select
              aria-label={messages.settings.sensitivity}
              value={state.profile.sensitivity ?? 'typical'}
              onChange={(event) => {
                const sensitivity = event.target.value as AppScenarioState['profile']['sensitivity'];
                setState((current) => {
                  const next = updateProfile(current, { sensitivity });
                  if (current.sleep.referenceLineManual) return next;
                  return updateSleepSettings(next, {
                    referenceLineMgPerL: referenceForSensitivity(sensitivity),
                    referenceLineManual: false,
                  });
                });
              }}
            >
              <option value="low">{messages.settings.low}</option>
              <option value="typical">{messages.settings.typical}</option>
              <option value="high">{messages.settings.high}</option>
            </select>
          </label>
          <label className="settings-row">
            {messages.settings.smoking}
            <select
              aria-label={messages.settings.smoking}
              value={state.profile.smokingStatus ?? 'non-smoker'}
              onChange={(event) => setState((current) => updateProfile(current, { smokingStatus: event.target.value as AppScenarioState['profile']['smokingStatus'] }))}
            >
              <option value="non-smoker">{messages.settings.no}</option>
              <option value="smoker">{messages.settings.yes}</option>
            </select>
          </label>
          <label className="settings-row">
            {messages.settings.pregnancy}
            <select
              aria-label={messages.settings.pregnancy}
              value={pregnancySelectValue(state.profile.pregnancyStatus)}
              onChange={(event) => setState((current) => updateProfile(current, { pregnancyStatus: event.target.value as AppScenarioState['profile']['pregnancyStatus'] }))}
            >
              <option value="not-pregnant">{messages.settings.none}</option>
              <option value="first-trimester">{messages.settings.firstTrimester}</option>
              <option value="second-trimester">{messages.settings.secondTrimester}</option>
              <option value="third-trimester">{messages.settings.thirdTrimester}</option>
              <option value="postpartum-12-weeks">{messages.settings.postpartum}</option>
            </select>
          </label>
          <label className="settings-row">
            {messages.settings.pill}
            <span className="settings-check">
              <input
                type="checkbox"
                checked={Boolean(state.profile.takesOralContraceptives)}
                onChange={(event) => setState((current) => updateProfile(current, { takesOralContraceptives: event.target.checked }))}
              />
              {state.profile.takesOralContraceptives ? messages.settings.yes : messages.settings.no}
            </span>
          </label>
          <label className="settings-row">
            {messages.settings.bedtime}
            <input
              aria-label={messages.settings.bedtime}
              type="time"
              value={clock}
              onChange={(event) => setBedtimeClock(event.target.value)}
            />
          </label>
          <label className="settings-row">
            {messages.settings.reference}
            <input
              aria-label={messages.settings.reference}
              type="number"
              min="0.1"
              step="0.1"
              value={reference}
              onChange={(event) => {
                const referenceLineMgPerL = parsePositiveNumber(event.target.value);
                if (referenceLineMgPerL && referenceLineMgPerL <= 10) {
                  setState((current) => updateSleepSettings(current, { referenceLineMgPerL, referenceLineManual: true }));
                }
              }}
            />
          </label>
          <p className="hint">{messages.settings.note}</p>
        </section>
      ) : null}

      <section className="hero-stage" data-phase={phase} aria-labelledby="sleep-readiness-title">
        <div className="cup-column">
          <p className="phase-kicker">{fill(messages.phase.cup, { phase: messages.phase[phase] })}</p>
          <CoffeeCup
            level={cupLevel}
            referenceRatio={reference / visualPeak}
            tone={cupTone}
            label={viewSample
              ? fill(messages.cup.withLevel, { level: levelText(viewSample.concentrationMgPerL) })
              : messages.cup.empty}
          />
          <p className="cup-readout">
            {viewSample ? fill(messages.cup.readout, { level: levelText(viewSample.concentrationMgPerL) }) : messages.cup.readoutEmpty}
          </p>
          <label className="slider-block" htmlFor="view-time">
            <span className="slider-label">
              <span id="view-time-caption">{messages.cup.viewTime}</span>
              <strong>{whenText(viewAt)}</strong>
            </span>
            <input
              id="view-time"
              className="range"
              type="range"
              min={window.startAt.getTime()}
              max={window.endAt.getTime()}
              step={60_000}
              value={viewAt.getTime()}
              aria-labelledby="view-time-caption"
              aria-valuetext={fill(messages.cup.valueText, {
                when: whenText(viewAt),
                level: viewSample ? levelText(viewSample.concentrationMgPerL) : messages.drop.none,
              })}
              onChange={(event) => setViewAtMs(Number(event.target.value))}
            />
          </label>
          <label className="slider-block" htmlFor="bedtime-slider">
            <span className="slider-label">
              <span id="bedtime-slider-caption">{messages.cup.bedtimeAdjust}</span>
              <strong>{clock}</strong>
            </span>
            <input
              id="bedtime-slider"
              className="range range-bed"
              type="range"
              min={0}
              max={1439}
              step={1}
              value={clockToMinutes(clock)}
              aria-labelledby="bedtime-slider-caption"
              aria-valuetext={fill(messages.cup.bedtimeValue, { clock })}
              onChange={(event) => setBedtimeMinutes(Number(event.target.value))}
            />
          </label>
          <button type="button" className="now-cup" onClick={() => setViewAtMs(now.getTime())}>{messages.cup.now}</button>
        </div>

        <article className="verdict-plate">
          <p className="eyebrow">{fill(messages.sleep.eyebrow, { clock })}</p>
          <h2 id="sleep-readiness-title">{messages.sleep.title}</h2>
          <p className={`stamp ${!hasDoses ? 'stamp-empty' : verdict === '주의' ? 'stamp-caution' : 'stamp-clear'}`}>
            {!hasDoses ? messages.sleep.beforeLog : verdict === '여유 있음' ? messages.sleep.canSleep : messages.sleep.hard}
          </p>
          <p className="residual-readout">
            <span>{messages.sleep.residual}</span>
            <strong>{bedtimeSample ? formatResidualMg(bedtimeSample.centralMg) : messages.sleep.none}</strong>
            <em>mg</em>
          </p>
          <div className="safe-block">
            <p>{messages.sleep.safeUntil}</p>
            <strong>{comfortableSipLabel(comfortable, now, locale)}</strong>
            <span className={locale === 'en' ? 'sip-basis sip-basis-wrap' : 'sip-basis'}>{fill(messages.sleep.sipBasis, { label: planDoseLabel, mg: planDoseMg })}</span>
          </div>
          <div className="safe-block">
            <p>{messages.sleep.clears}</p>
            <strong>{dropText}</strong>
          </div>
        </article>
      </section>

      <p className="reference-note">{messages.note.tall}</p>
      <div className="chips" aria-label={messages.chips.label}>
        {DRINK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="chip"
            aria-label={`${messages.presets[preset.id]} ${preset.caffeineMg} mg`}
            aria-pressed={lastPresetId === preset.id}
            onClick={() => addPreset(preset.id, messages.presets[preset.id], preset.caffeineMg)}
          >
            <DrinkMark id={preset.id} />
            <span className="chip-text">
              <span className="chip-name">{messages.presets[preset.id]}</span>
              <span className="chip-mg"> {preset.caffeineMg} mg</span>
            </span>
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={customOpen} aria-expanded={customOpen} onClick={() => setCustomOpen((open) => !open)}>
          <DrinkMark id="custom" />
          <span className="chip-text">
            <span className="chip-name">{messages.custom.open}</span>
          </span>
        </button>
      </div>

      {customOpen ? (
        <form
          className="custom-entry"
          onSubmit={(event) => {
            event.preventDefault();
            addCustom();
          }}
        >
          <label>
            {messages.custom.name}
            <input value={customName} maxLength={80} placeholder={messages.custom.namePlaceholder} onChange={(event) => setCustomName(event.target.value)} />
          </label>
          <label>
            {messages.custom.mg}
            <input type="number" min="1" inputMode="decimal" value={customMg} onChange={(event) => setCustomMg(event.target.value)} />
          </label>
          <button type="submit" className="solid-button">{messages.custom.add}</button>
        </form>
      ) : null}

      <div className="time-row">
        <label className="time-field">
          {messages.time.label}
          <input
            type="datetime-local"
            value={toLocalInputValue(consumedAt)}
            onChange={(event) => setConsumedAt(fromLocalInputValue(event.target.value))}
          />
        </label>
        {nearNow ? <strong className="now-flag">{messages.time.now}</strong> : null}
        <button type="button" className="time-shift" onClick={() => shiftTime(-30)}>{messages.time.minus30}</button>
        <button type="button" className="time-shift" onClick={() => shiftTime(-15)}>{messages.time.minus15}</button>
        <button type="button" className="time-shift" onClick={() => shiftTime(15)}>{messages.time.plus15}</button>
      </div>

      {notice ? <p className="notice" role="status">{notice}</p> : null}

      <section className="summary" aria-label={messages.summary.label}>
        <article className="summary-card summary-hero" aria-label={messages.summary.current}>
          <p>{messages.summary.current}</p>
          <strong>{currentMg === null ? messages.drop.none : levelText(currentMg)}</strong>
          {currentMg !== null && currentMg < 0.05 ? <span className="hint">{messages.summary.barely}</span> : null}
        </article>
        <article className="summary-card" aria-label={messages.summary.under}>
          <p>{fill(messages.summary.underLine, { value: reference.toFixed(1) })}</p>
          <strong>{dropText}</strong>
        </article>
        <article className={`summary-card summary-verdict${verdict === '주의' ? ' caution' : ''}`} aria-label={messages.summary.verdict}>
          <p>{fill(messages.summary.bedtime, { clock })}</p>
          <strong>{verdict ? fill(messages.summary.verdictLine, { clock, verdict: verdictWord }) : messages.drop.none}</strong>
          {bedtimeMg !== null ? <span className="hint">{fill(messages.summary.bedtimeLevel, { value: bedtimeMg.toFixed(1) })}</span> : null}
        </article>
      </section>
      <p className="reference-caption">{messages.summary.referenceCaption}</p>

      <ul className="dose-list" aria-label={messages.log.label}>
        {listed.length === 0 ? <li className="empty">{messages.log.empty}</li> : listed.map((intake) => (
          <li key={intake.id}>
            <span>{whenText(new Date(intake.consumedAt))} {localizeDrinkLabel(intake.label, locale)}</span>
            <span>
              {intake.caffeineMg} mg
              {' · '}
              <button type="button" className="delete-button" onClick={() => setState((current) => removeIntake(current, log.id, intake.id))}>
                {messages.log.delete}
              </button>
            </span>
          </li>
        ))}
      </ul>

      <CaffeineGraph series={graphSeries} bedtime={bedtime} referenceLineMgPerL={reference} doses={doses} onInspect={inspectGraph} locale={locale} />

      <section className="disclosure">
        <button type="button" className="quiet-button" aria-expanded={capsulesOpen} onClick={() => setCapsulesOpen((open) => !open)}>
          {messages.capsules.more}
        </button>
        {capsulesOpen ? (
          <form
            className="capsule-fields"
            aria-label={messages.capsules.more}
            onSubmit={(event) => {
              event.preventDefault();
              addCapsule();
            }}
          >
            <label>
              {messages.capsules.brand}
              <select value={catalogBrand} onChange={(event) => setCatalogBrand(event.target.value as typeof catalogBrand)}>
                {catalogBrands.map((brand) => <option key={brand} value={brand}>{brand}</option>)}
              </select>
            </label>
            <label>
              {messages.capsules.system}
              <select value={catalogSystem} onChange={(event) => setCatalogSystem(event.target.value as typeof catalogSystem)}>
                {catalogSystems.map((system) => <option key={system} value={system}>{system}</option>)}
              </select>
            </label>
            <label>
              {messages.capsules.search}
              <input value={catalogSearch} placeholder={messages.capsules.searchPlaceholder} onChange={(event) => setCatalogSearch(event.target.value)} />
            </label>
            <label>
              {messages.capsules.product}
              <select value={catalogId} onChange={(event) => setCatalogId(event.target.value)}>
                {filteredCatalog.map((coffee) => (
                  <option key={coffee.id} value={coffee.id}>
                    {coffee.name} · {coffee.caffeineMg} mg · {messages.doseGroup[coffee.doseGroup]}
                  </option>
                ))}
              </select>
            </label>
            <p className="hint">{messages.capsules.hint}</p>
            <button type="submit" className="solid-button">{messages.capsules.add}</button>
          </form>
        ) : null}
      </section>

      <p className="disclaimer">{messages.disclaimer}</p>
      <SiteFooter credit={messages.footer.credit} blog={messages.footer.blog} />
    </main>
  );
}
