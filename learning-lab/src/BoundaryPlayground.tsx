import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { boundaryBatchIndices, boundaryBatchProgress, boundaryInputSize, boundaryL2, boundaryMetrics, boundaryParameterCount, boundaryPredictor, boundarySampleId, makeBoundaryDataset, predictBoundary, type BoundaryConfig, type BoundaryKind } from './boundaryNetworkMath';
import { advanceBoundaryExperiment as advance, boundarySettingsDifferences, BoundaryStorageWriter, boundaryStepLimit as stepLimit, boundaryStepsToEpoch, boundaryTrainingSettings, createBoundaryExperiment as createExperiment, encodeBoundaryWorkspace, initialBoundarySettings as initialSettings, readBeforeFilm, readBoundaryImport, readBoundaryStorage, removeBeforeFilm, resizeBoundaryBatch, restoreBoundaryRun, saveBeforeFilm, saveBoundaryRun, type BeforeFilm, type BoundarySettings as Settings, type BoundarySlots, type SavedBoundaryRun } from './boundaryExperiment';
import { BoundaryComparison } from './BoundaryComparison';
import { BoundaryDiagnostics } from './BoundaryDiagnostics';
import { BoundaryLessons } from './BoundaryLessons';
import { BoundaryFinalEvaluation } from './BoundaryFinalEvaluation';
import { freezeBoundaryEvaluation, revealBoundaryEvaluation } from './boundaryEvaluation';
import { mergeBoundaryEvaluationReceipts } from './boundaryExperiment';
import { probabilityGrid } from './decisionBoundaryMath';
import { HiddenRepresentations } from './HiddenRepresentations';
import { ConceptLink, LearningActivity, useLearningActive } from './learning-context';
import { focusLessonSection } from './LessonOutline';
import { explanationHref, networkChapters, openExplanation } from './lesson-routing';
import { type Activation, type OptimizerKind } from './math';
import { Scene3D, type SceneLine, type Vec3 } from './ThreeD';
import { Chart, fmt, plural, Range } from './ui';
import { PracticeSection, usePracticeAccount } from './practice/PracticeCloudProvider';
import './boundary-playground.css';
import { TopicAnimation } from './TopicAnimation';
import { useAnimationExample } from './useAnimationExample';
import boundaryFilm from '../animations/boundary/fixture.json';

const kinds: Record<BoundaryKind, string> = { circles: 'Круги', moons: 'Полумесяцы', spiral: 'Спираль' };
const segments = 32;
const targetColors = ['var(--class-0)', 'var(--class-1)'];
const regionColors = ['var(--region-0)', 'var(--region-1)'];
const boundaryColor = 'var(--c-brown)', probeColor = 'var(--c-violet)';

// Access is lazy: reading window.localStorage itself can throw.
const browserStorage = { getItem: (key: string) => window.localStorage.getItem(key), setItem: (key: string, value: string) => window.localStorage.setItem(key, value), removeItem: (key: string) => window.localStorage.removeItem(key) };

function downloadJson(content: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Steps from the current one to a target step; none when the target is behind. */
export const stepsLeft = (target: number, step: number) => Math.max(0, target - step);

/** The sample nearest to a place on the map, at most `reach` away. The unit of `reach` is the side of the map. */
export function nearestSample<T extends { input: number[] }>(samples: T[], [a, b]: number[], reach: number): T | undefined {
  const distance = ({ input }: T) => Math.hypot(input[0] - a, input[1] - b);
  const nearest = samples.reduce((best, sample) => distance(sample) < distance(best) ? sample : best);
  return distance(nearest) <= reach ? nearest : undefined;
}

/** A closed chapter keeps its state, and its film and 3D scenes stop. */
function Chapter({ open, children }: { open: boolean; children: ReactNode }) {
  return <LearningActivity active={open}><div hidden={!open}>{children}</div></LearningActivity>;
}

/** Chapters 2–4 of #network: one lab with one state. */
export function BoundaryPlayground({ chapter }: { chapter: number }) {
  const filmVideo = useRef<HTMLVideoElement>(null);
  const id = useId(), active = useLearningActive() && chapter === 1;
  const account = usePracticeAccount();
  const lessonScope = account?.user?.id ?? 'guest';
  const [initial] = useState(() => readBoundaryStorage(browserStorage));
  const [experiment, setExperiment] = useState(() => initial.saved ? restoreBoundaryRun(initial.saved.current) : createExperiment(initialSettings));
  const [threshold, setThreshold] = useState(initial.saved?.current.threshold ?? .5);
  const [probe, setProbe] = useState<[number, number]>(initial.saved?.current.probe ?? [.5, .5]);
  const [slots, setSlots] = useState<BoundarySlots>(initial.saved?.slots ?? { A: null, B: null });
  const [evaluationReceipts, setEvaluationReceipts] = useState<string[]>(initial.saved?.evaluationReceipts ?? []);
  const [evaluationError, setEvaluationError] = useState('');
  const [storageWriter] = useState(() => new BoundaryStorageWriter(browserStorage, initial.raw));
  const [damagedRecord, setDamagedRecord] = useState(initial.error ? initial.raw : null);
  const workspaceVersion = useRef(0);
  useLayoutEffect(() => {
    workspaceVersion.current++;
    return () => { workspaceVersion.current++; };
  }, [experiment, threshold, probe, slots, evaluationReceipts]);
  const [saveEnabled, setSaveEnabled] = useState(!initial.error);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const [storageError, setStorageError] = useState(initial.error);
  const [storageStatus, setStorageStatus] = useState(initial.error ? 'Опыт открыт без восстановления. Автосохранение остановлено; прежняя локальная запись не изменена.' : 'Сохранение ещё не выполнено.');
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileStatus, setFileStatus] = useState(initial.saved ? 'Локальный опыт и A/B восстановлены. Обучение на паузе.' : '');
  const [importing, setImporting] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const [probabilityColors, setProbabilityColors] = useState(false);
  const [sceneOpen, setSceneOpen] = useState(false), [sceneVisited, setSceneVisited] = useState(false);
  const [projection, setProjection] = useState(true);
  const [targetEpochs, setTargetEpochs] = useState(10);
  const [filmInitial] = useState(() => ({run:saveBoundaryRun(createExperiment(boundaryFilm.settings as Settings),.5,[.5,.5]),probabilityColors:false,projection:true,targetEpochs:10}));
  const filmExample = useAnimationExample({run:saveBoundaryRun(experiment,threshold,probe),probabilityColors,projection,targetEpochs},value=>{
    const merged = mergeBoundaryEvaluationReceipts({ format: 'rustml-boundary', version: 3, current: value.run, slots: { A: null, B: null } }, evaluationReceipts);
    setExperiment(restoreBoundaryRun(merged.current));setThreshold(value.run.threshold);setProbe([...value.run.probe]);setEvaluationReceipts(merged.evaluationReceipts ?? []);
    setProbabilityColors(value.probabilityColors);setProjection(value.projection);setTargetEpochs(value.targetEpochs);
  },filmInitial);
  // A copy left by an earlier visit; its own button returns it. The film button returns only what was applied in this visit.
  const [beforeFilm, setBeforeFilm] = useState(() => readBeforeFilm(browserStorage));
  const [copyFailed, setCopyFailed] = useState(false);
  // Texts of the copy written in this visit and of the copy that the next successful save makes unnecessary.
  const writtenCopy = useRef<string | null>(null), copyToRemove = useRef<string | null>(null);
  // The film replaced an untouched film run of an earlier visit, so «restore» means the copy that still waits.
  const restoresOlderCopy = useRef(false);
  function returnCopy(copy: BeforeFilm) { loadRun(copy.run, 'Опыт до ролика'); setBeforeFilm(null); copyToRemove.current = copy.text; }
  const filmControls = {
    canRestore: filmExample.canRestore,
    onApply() {
      if (!filmExample.canRestore) {
        const copy = readBeforeFilm(browserStorage), step = experiment.optimizer.step; // another tab may have written it
        const keepCopy = copy !== null && step === 0; // a run without training never replaces a copy
        if (copy && !keepCopy && !window.confirm(`В браузере уже есть копия опыта до примера ролика: шаг ${copy.run.optimizer.step}. Заменить её текущим опытом, шаг ${step}? Прежняя копия будет удалена. Чтобы сохранить оба опыта, откажитесь, запишите текущий в A/B или JSON и верните копию в разделе «Сохранение, файлы и сравнение A/B».`)) { setBeforeFilm(copy); return; }
        copyToRemove.current = null;
        restoresOlderCopy.current = keepCopy && !boundarySettingsDifferences(experiment.settings, filmInitial.run.settings).length;
        writtenCopy.current = keepCopy ? null : saveBeforeFilm(browserStorage, saveBoundaryRun(experiment, threshold, probe));
        setBeforeFilm(keepCopy ? copy : null);
        setCopyFailed(!keepCopy && writtenCopy.current === null);
      }
      filmExample.onApply();
    },
    onRestore() {
      filmExample.onRestore();
      setCopyFailed(false);
      if (restoresOlderCopy.current && beforeFilm) returnCopy(beforeFilm);
      else copyToRemove.current = writtenCopy.current;
    },
  };
  const map = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(400);
  const { settings, dataset, optimizer, history, error } = experiment;
  const { config } = settings;
  const training = boundaryTrainingSettings(settings);
  const budget = boundaryBatchProgress(optimizer.step, training.batchSize, dataset.train.length);
  const stepsToTarget = boundaryStepsToEpoch(experiment, targetEpochs);
  const nextBatch = boundaryBatchIndices(optimizer.step, training.batchSize, training.batchSeed, dataset.train.length);
  const cleanTrain = useMemo(() => makeBoundaryDataset(settings.kind, settings.seed, settings.data ? { ...settings.data, labelNoise: 0 } : undefined).train, [settings.kind, settings.seed, settings.data]);
  const changedLabels = dataset.train.filter((sample, i) => sample.target !== cleanTrain[i].target).length;
  const busy = experiment.auto || experiment.remaining > 0;
  const atLimit = optimizer.step >= stepLimit, stopped = atLimit || !!error;

  useEffect(() => {
    if (!saveEnabled) return;
    let cancelled = false;
    void storageWriter.save(saveBoundaryRun(experiment, threshold, probe), slots, () => !cancelled, evaluationReceipts).then(saved => {
      if (!saved || cancelled) return;
      // The restored run is on disk now, so the copy is no longer the only one.
      if (copyToRemove.current !== null) { removeBeforeFilm(browserStorage, copyToRemove.current); copyToRemove.current = null; }
      setStorageError(null);
      setStorageStatus('Текущий опыт и A/B сохранены в этом браузере. После перезагрузки обучение будет на паузе.');
    }).catch(error => {
      if (cancelled) return;
      setStorageError(error instanceof Error ? error.message : 'Хранилище браузера недоступно.');
      setStorageStatus('Текущие изменения не сохранены локально. Экспорт JSON доступен.');
      setSaveEnabled(false);
    });
    return () => { cancelled = true; };
  }, [experiment, threshold, probe, slots, evaluationReceipts, saveEnabled, saveAttempt, storageWriter]);

  useEffect(() => {
    if (!active) setExperiment(current => current.auto || current.remaining ? { ...current, auto: false, remaining: 0 } : current);
  }, [active]);
  useEffect(() => {
    if (!active || !busy || atLimit || error) return;
    const timer = window.setTimeout(() => setExperiment(current => {
      if (!current.auto && !current.remaining) return current;
      return advance(current, current.auto ? 10 : Math.min(10, current.remaining));
    }), 120);
    return () => window.clearTimeout(timer);
  }, [active, busy, atLimit, error, experiment]);
  useLayoutEffect(() => {
    if (!map.current) return;
    const observer = new ResizeObserver(entries => {
      const measured = entries[0].contentRect.width;
      if (measured > 0) setWidth(measured);
    });
    observer.observe(map.current);
    return () => observer.disconnect();
  }, []);

  function changeSettings(change: Partial<Settings>) {
    setExperiment(current => ({ ...createExperiment({ ...current.settings, ...change }), finalResult: current.finalResult }));
  }
  function changeLayer(index: number, change: Partial<BoundaryConfig['layers'][number]>) {
    changeSettings({ config: { ...config, layers: config.layers.map((layer, i) => i === index ? { ...layer, ...change } : layer) } });
  }
  function train(count: number) {
    if (busy || stopped || count === 0) return;
    setExperiment(current => count === 1 ? advance({ ...current, auto: false, remaining: 0 }, 1)
      : { ...current, auto: false, remaining: Math.min(count, stepLimit - current.optimizer.step) });
  }

  function loadRun(run: SavedBoundaryRun, source: string) {
    const merged = mergeBoundaryEvaluationReceipts({ format: 'rustml-boundary', version: 3, current: run, slots: { A: null, B: null } }, evaluationReceipts);
    setExperiment(restoreBoundaryRun(merged.current));
    setEvaluationReceipts(merged.evaluationReceipts ?? []);
    setThreshold(run.threshold);
    setProbe([...run.probe]);
    setFileError(null);
    setFileStatus(`${source}: восстановлены веса, состояние оптимизатора, история, порог и проба. Обучение на паузе.`);
  }
  function freezeEvaluation(criterion: string, seed: number) {
    try {
      const result = freezeBoundaryEvaluation(experiment, threshold, criterion, seed, evaluationReceipts);
      setExperiment(current => ({ ...current, auto: false, remaining: 0, finalResult: result }));
      setEvaluationError('');
    } catch (reason) { setEvaluationError(reason instanceof Error ? reason.message : 'Не удалось зафиксировать итоговую проверку.'); }
  }
  function revealEvaluation() {
    if (!experiment.finalResult) return;
    try {
      const result = revealBoundaryEvaluation({ ...experiment.finalResult, reused: experiment.finalResult.reused || evaluationReceipts.includes(experiment.finalResult.evaluationId) });
      setEvaluationReceipts(current => [...new Set([...current, result.evaluationId])]);
      setExperiment(current => ({ ...current, auto: false, remaining: 0, finalResult: result }));
      setEvaluationError('');
    } catch (reason) { setEvaluationError(reason instanceof Error ? reason.message : 'Не удалось открыть итоговую проверку.'); }
  }
  function exportFile() {
    try {
      downloadJson(encodeBoundaryWorkspace(saveBoundaryRun(experiment, threshold, probe), slots, evaluationReceipts), `rustml-boundary-step-${optimizer.step}.json`);
      setFileError(null);
      setFileStatus('JSON текущего опыта и A/B подготовлен для скачивания. Завершение сохранения файла зависит от браузера.');
    } catch {
      setFileError('Не удалось подготовить файл экспорта. Текущий опыт и A/B сохранены в памяти страницы.');
    }
  }
  async function replaceDamagedRecord(record: string) {
    try {
      downloadJson(record, 'rustml-boundary-damaged.json');
      await storageWriter.replaceDamaged(saveBoundaryRun(experiment, threshold, probe), slots, evaluationReceipts);
      setDamagedRecord(null);
      setSaveEnabled(true);
      focusLessonSection('boundary-experiment');
    } catch (error) { setStorageError(error instanceof Error ? error.message : 'Хранилище браузера недоступно.'); }
  }
  async function importFile(file: File) {
    const version = workspaceVersion.current;
    setImporting(true);
    setFileError(null);
    try {
      const imported = mergeBoundaryEvaluationReceipts(await readBoundaryImport(file, () => workspaceVersion.current === version), evaluationReceipts);
      loadRun(imported.current, 'Файл импортирован');
      setSlots(imported.slots);
      setEvaluationReceipts(imported.evaluationReceipts ?? []);
      setSaveEnabled(true);
      setSaveAttempt(attempt => attempt + 1);
    } catch (error) {
      setFileError(`Импорт отменён; текущий опыт и A/B не заменены. ${error instanceof Error ? error.message : 'Не удалось прочитать файл.'}`);
    } finally { setImporting(false); }
  }

  const grid = useMemo(() => {
    const predict = boundaryPredictor(optimizer.params, config);
    return probabilityGrid((a, b) => predict([a, b]), threshold, segments);
  }, [optimizer.params, config, threshold]);
  const scores = useMemo(() => ({ train: boundaryMetrics(optimizer.params, config, dataset.train, threshold),
    validation: boundaryMetrics(optimizer.params, config, dataset.validation, threshold) }), [optimizer.params, config, dataset, threshold]);
  const probability = predictBoundary(optimizer.params, config, probe);
  const samples = useMemo(() => [...dataset.train.map((sample, i) => ({ ...sample, sampleId: boundarySampleId('train', i), validation: false })), ...dataset.validation.map((sample, i) => ({ ...sample, sampleId: boundarySampleId('validation', i), validation: true }))], [dataset]);
  const allOnThreshold = grid.onThreshold === (segments + 1) ** 2;
  const contourMessage = allOnThreshold ? 'Во всех узлах сетки p = τ: отдельной разделяющей линии нет, по правилу равенства во всех узлах выбран класс 1.'
    : grid.boundary.length ? 'Коричневая линия p = τ отделяет области решений на этой сетке.'
      : `Линия p = τ на сетке не найдена. ${grid.above === 0 && grid.onThreshold === 0 ? 'Все её узлы дают класс 0.' : grid.below === 0 ? 'Все её узлы дают класс 1.' : 'Отдельное касание порога может не образовывать линию.'}`;
  const left = 34, right = width - 14, top = 27, bottom = top + right - left;
  const x = (value: number) => left + value * (right - left);
  const y = (value: number) => bottom - value * (bottom - top);
  const boundaryPath = grid.boundary.map(([a, b]) => `M${x(a[0])},${y(a[1])}L${x(b[0])},${y(b[1])}`).join(' ');
  function chooseProbe(event: MouseEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - bounds.left) * width / bounds.width;
    const py = (event.clientY - bounds.top) * (bottom + 48) / bounds.height;
    const place = [(px - left) / (right - left), (bottom - py) / (bottom - top)];
    const sample = nearestSample(samples, place, 12 * width / bounds.width / (right - left)); // 12 CSS px
    if (sample) setProbe([...sample.input]);
    else if (place.every(value => value >= 0 && value <= 1)) setProbe([Number(place[0].toFixed(2)), Number(place[1].toFixed(2))]);
  }
  const lines = useMemo<SceneLine[]>(() => [
    ...grid.boundary.map(points => ({ name: 'Сечение p = τ', points, color: boundaryColor })),
    ...(projection ? grid.boundary.map(([a, b]) => ({ name: 'Проекция границы на пол', points: [[a[0], a[1], 0], [b[0], b[1], 0]] as Vec3[], color: boundaryColor, dashed: true })) : []),
    { name: 'Ответ выбранной точки', points: [[probe[0], probe[1], 0], [probe[0], probe[1], probability]], color: probeColor },
  ], [grid, projection, probe, probability]);
  const resetHelp = 'Сброс вернёт начальные веса и шаг 0, очистит историю. Слоты A/B, порог и проба сохранятся.';
  const architecture = [boundaryInputSize(config), ...config.layers.map(layer => layer.width), 1].join(' → ');

  const untrained = optimizer.step === 0 && <p>Сеть ещё не обучена: веса случайные. <a href={explanationHref('network', 'unit.network.split')} onClick={openExplanation}>Обучите её в главе 2</a> и вернитесь: результат сохранится.</p>;

  return <>
  <Chapter open={chapter === 1}>
  <TopicAnimation film={boundaryFilm.lesson} videoRef={filmVideo} example={filmControls} onPlayback={()=>setExperiment(current=>({...current,auto:false,remaining:0}))} />
  <section className="panel boundary-playground" aria-labelledby="boundary-experiment" onFocusCapture={()=>filmVideo.current?.pause()} onPointerDownCapture={()=>filmVideo.current?.pause()}>
    <span className="eyebrow">Лаборатория · данные, сеть, обучение</span>
    <h3 id="boundary-experiment" tabIndex={-1}>Лаборатория границ: данные и сеть</h3>
    <p>Запустите 100 шагов и посмотрите, как меняется граница классов — коричневая линия на карте.</p>
    <p className="note boundary-save-status" role="status">{storageStatus}</p>
    {copyFailed && <p className="boundary-error" role="alert">Копию вашего опыта до ролика не удалось записать в браузер: вернуть его можно только до перезагрузки страницы. Нажмите «Вернуть мои настройки» и сохраните JSON.</p>}
    {storageError && <div className="boundary-error" role="alert"><p>Локальная копия не обновлена: {storageError} Текущий опыт доступен в памяти страницы; сохраните JSON перед закрытием.</p>{damagedRecord === null
      ? <button onClick={() => { setSaveEnabled(true); setSaveAttempt(attempt => attempt + 1); }}>Сохранить текущий опыт локально</button>
      : <><p>Прежняя локальная запись осталась без изменений: автосохранение не заменяет запись, которую нельзя прочитать. Кнопка скачает её файлом и запишет на её место текущий опыт и A/B. История раскрытия итоговых проверок из повреждённой записи будет потеряна.</p>
        <button onClick={() => void replaceDamagedRecord(damagedRecord)}>Скачать повреждённую запись и заменить её</button></>}</div>}
    <details className="boundary-saved">
      <summary id="boundary-lesson-slots">Сохранение, файлы и сравнение A/B<span>A: {slots.A ? `шаг ${slots.A.optimizer.step}` : 'пусто'} · B: {slots.B ? `шаг ${slots.B.optimizer.step}` : 'пусто'}</span></summary>
      <p className="note">Если браузер разрешает хранение, опыт, сравнение A/B, учебный черновик и история помощи остаются в нём. Никуда больше они не отправляются. После перезагрузки обучение стоит на паузе. Опыт — это настройки, точные веса, состояние оптимизатора, история, порог и проба. Опыт и A/B общие для всех, кто пользуется этим браузером: вход в аккаунт их не меняет. Черновик и история помощи у каждого профиля свои; сейчас это {lessonScope === 'guest' ? 'гостевой профиль' : 'отдельный профиль аккаунта'}. JSON переносит опыт и A/B без черновика; импорт заменит их после проверки файла. Очистка данных браузера удалит все эти записи.</p>
      <div className="button-row"><button onClick={exportFile}>Экспорт JSON</button><button disabled={importing} onClick={() => importInput.current?.click()}>{importing ? 'Чтение файла…' : 'Импорт JSON'}</button></div>
      {beforeFilm && <><p className="note">В браузере есть копия вашего опыта до примера ролика, шаг {beforeFilm.run.optimizer.step}. Возврат заменит текущий опыт; A/B останутся прежними.</p>
        <div className="button-row"><button disabled={importing} onClick={() => { filmExample.onRestore(); returnCopy(beforeFilm); focusLessonSection('boundary-experiment'); }}>Вернуть опыт до примера ролика</button></div></>}
      <input ref={importInput} className="boundary-import-input" type="file" accept=".json,application/json" aria-label="JSON текущего опыта и A/B" disabled={importing} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void importFile(file); }} />
      {fileError && <p className="boundary-error" role="alert">{fileError}</p>}
      {fileStatus && <p className="note" role="status">{fileStatus}</p>}
      <div className="boundary-slot-controls">{(['A', 'B'] as const).map(name => <div key={name}><h4>Опыт {name}</h4><p className="note">{slots[name] ? `${kinds[slots[name].settings.kind]} · seed ${slots[name].settings.seed} · шаг ${slots[name].optimizer.step}` : 'Слот пока пуст.'}</p>
        <div className="button-row"><button disabled={importing} onClick={() => { setSlots(current => ({ ...current, [name]: saveBoundaryRun(experiment, threshold, probe) })); setFileError(null); setFileStatus(`В слот ${name} скопирован текущий опыт на шаге ${optimizer.step}. Дальнейшее обучение его не меняет.`); }}>{slots[name] ? `Обновить ${name}` : `Сохранить в ${name}`}</button>
          <button disabled={!slots[name] || importing} onClick={() => { const run = slots[name]; if (run) loadRun(run, `Опыт ${name}`); }}>Загрузить {name}</button>
          <button disabled={!slots[name] || importing} onClick={() => { setSlots(current => ({ ...current, [name]: null })); setFileStatus(`Слот ${name} очищен. Текущий опыт не изменился.`); }}>Очистить {name}</button></div>
      </div>)}</div>
      <BoundaryComparison slots={slots} />
    </details>

    <details className="boundary-setup">
      <summary id="boundary-lesson-settings">Данные и сеть: {kinds[settings.kind]} · {architecture}<span>Изменение настроек начнёт новый опыт</span></summary>
      <p className="note boundary-reset-note">Любая настройка ниже сбрасывает шаг, веса и историю. Три независимых seed задают данные, начальные веса и порядок пакетов. Порог, проба и ракурс сохраняются.</p>
      <div className="boundary-settings">
        <label>Набор данных<select value={settings.kind} onChange={event => changeSettings({ kind: event.target.value as BoundaryKind })}>{Object.entries(kinds).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label>Скрытых слоёв<select value={config.layers.length} onChange={event => changeSettings({ config: { ...config, layers: Array.from({ length: Number(event.target.value) }, (_, i) => config.layers[i] ?? { width: 8, activation: 'tanh' }) } })}>{[0, 1, 2, 3].map(count => <option key={count} value={count}>{count}{count === 0 ? ' · линейный логит' : ''}</option>)}</select></label>
        <label>Оптимизатор<select value={settings.method} onChange={event => changeSettings({ method: event.target.value as OptimizerKind })}><option value="sgd">SGD</option><option value="momentum">Momentum</option><option value="adam">Adam</option></select></label>
      </div>
      <div className="boundary-settings boundary-data-settings">
        <label>Обучающих точек<select value={settings.data?.trainSize ?? 96} onChange={event => { const trainSize = Number(event.target.value) as 24 | 48 | 96; changeSettings({ data: { version: 2, trainSize, labelNoise: settings.data?.labelNoise ?? 0 }, batchSize: resizeBoundaryBatch(training.batchSize, dataset.train.length, trainSize) }); }}><option value={24}>24</option><option value={48}>48</option><option value={96}>96</option></select></label>
        <label>Ошибки обучающих меток<select value={settings.data?.labelNoise ?? 0} onChange={event => changeSettings({ data: { version: 2, trainSize: settings.data?.trainSize ?? 96, labelNoise: Number(event.target.value) } })}><option value={0}>0%</option><option value={.1}>10%</option><option value={.2}>20%</option></select></label>
        <label>Признаки на входе<select value={config.features ?? 'raw'} onChange={event => changeSettings({ config: { ...config, features: event.target.value as 'raw' | 'radial' } })}><option value="raw">u, v · два центрированных входа</option><option value="radial">u, v, u² + v² · радиальный признак</option></select></label>
      </div>
      <p className="note">u = 2x₁ − 1, v = 2x₂ − 1. {config.features === 'radial' ? 'Третий вход u² + v² — квадрат расстояния от центра в этих координатах. Даже без скрытого слоя граница в x₁/x₂ теперь может быть нелинейной.' : 'Без скрытого слоя логит линеен по u и v.'} Карта всегда показывает исходные x₁ и x₂.</p>
      <p className="note">Обучение: {dataset.train.length} {plural(dataset.train.length, 'точка', 'точки', 'точек')}; изменено меток: {changedLabels} (округление до целого). Проверка: {dataset.validation.length} {plural(dataset.validation.length, 'чистая точка', 'чистые точки', 'чистых точек')}. Меньшие train — вложенные подмножества одного пула; validation остаётся той же. Координаты слегка смещены на ±0,018; это отдельный механизм, метки проверочных точек он не меняет.</p>
      <details><summary>Опыт: переобучение на ошибочных метках</summary>
        <p>Сначала предположите: может ли ошибка на знакомых примерах уменьшаться, а на новых — расти? Сохраните текущую работу в A/B или JSON, затем задайте круги, 24 train, 20% ошибок меток (5 точек), два слоя по 16 tanh, Adam 0,02, batch 24, λ=0. Для данных, весов и batch используйте seed 42.</p>
        <p>Сравните обе BCE на шагах 100 и 1000. В проверенном образце train BCE снизилась с 0,13739 до 0,00029, а validation выросла с 1,27687 до 2,41866. Объясните, почему запоминание ошибочных меток не помогло восстановить чистое правило.</p>
        <p>Сохраните опыт в A. Измените только λ на 0,01 и повторите тот же бюджет в B. Сравните BCE без штрафа и objective со штрафом. В этом образце validation BCE на шаге 1000 равна 0,35266. Это результат этих настроек; L2 не гарантирует улучшения любого запуска. После выбора используйте итоговую проверку в главе 4 «Честная проверка».</p>
      </details>
      <details><summary>Опыт: что даёт радиальный признак?</summary>
        <p>Круги, 96 train, исходные метки, без скрытых слоёв: сначала используйте u,v, затем u,v,u²+v². Оставьте те же seed, Adam 0,02, batch 96, λ=0 и одинаковый бюджет — например 700 обновлений.</p>
        <p>До запуска предскажите, может ли линейный выход теперь отделять центр от кольца. Проверьте карту и численный входной вектор в главе 3 «Что видит скрытый слой». Объясните, почему линейность по готовым признакам не означает прямую границу в исходных x₁/x₂. Радиальный признак выбран специально для кругов; на полумесяцах и спирали его польза не гарантирована.</p>
      </details>
      <div className="boundary-seeds">
        <Range label="Seed данных" value={settings.seed} min={0} max={4294967295} step={1} slider={false} onChange={seed => changeSettings({ seed })} />
        <Range label="Seed начальных весов" value={training.initSeed} min={0} max={4294967295} step={1} slider={false} onChange={initSeed => changeSettings({ initSeed })} />
        <Range label="Seed порядка batch" value={training.batchSeed} min={0} max={4294967295} step={1} slider={false} onChange={batchSeed => changeSettings({ batchSeed })} />
      </div>
      <div className="boundary-layers">{config.layers.map((layer, index) => <fieldset key={index}><legend>Скрытый слой {index + 1}</legend>
        <Range label={`Нейронов в слое ${index + 1}`} value={layer.width} min={1} max={16} step={1} onChange={width => changeLayer(index, { width })} />
        <label>Активация слоя {index + 1}<select value={layer.activation} onChange={event => changeLayer(index, { activation: event.target.value as Activation })}><option value="relu">ReLU</option><option value="tanh">tanh</option><option value="sigmoid">sigmoid</option></select></label>
      </fieldset>)}</div>
      <Range label="Скорость обучения η" value={settings.lr} min={.001} max={.2} step={.001} onChange={lr => changeSettings({ lr })} />
      <Range label="Размер batch · train-примеры" value={training.batchSize} min={1} max={dataset.train.length} step={1} onChange={batchSize => changeSettings({ batchSize })} />
      <Range label="L2 λ · штраф весов" value={training.lambda} min={0} max={1} step={.001} onChange={lambda => changeSettings({ lambda })} />
      <p className="note">Полный batch — {dataset.train.length} {plural(dataset.train.length, 'пример', 'примера', 'примеров')}. Меньшие пакеты перемешиваются без повторений внутри эпохи; последний пакет может быть короче. Validation никогда не входит в обновление. Большая η может мешать сходимости. При уходе из урока обучение ставится на паузу.</p>
      <p className="note">Для двух исходных признаков сравните прямую границу без скрытых слоёв с нелинейным скрытым слоем. Затем проверьте, что меняет добавление радиального признака.</p>
    </details>

    <div className="boundary-experiment-layout">
      <div className="boundary-map-cell"><figure className="boundary-map-figure" aria-labelledby={`${id}-map-caption`}>
        <figcaption id={`${id}-map-caption`}>2D · {kinds[settings.kind]} · обучаемая граница</figcaption>
        <div className="boundary-map" ref={map}><svg viewBox={`0 0 ${width} ${bottom + 48}`} role="img" aria-labelledby={`${id}-map-title`} aria-describedby={`${id}-map-description`} onClick={chooseProbe}>
          <title id={`${id}-map-title`}>Карта решений выбранной сети, шаг {optimizer.step}</title>
          <desc id={`${id}-map-description`}>Вход x₁ по горизонтали, x₂ по вертикали, оба от 0 до 1. Кружки — цель 0, треугольники — цель 1; сплошные точки участвуют в обучении, пустые используются для проверки. Фон показывает {probabilityColors ? 'вероятность класса 1' : 'предсказанный класс'}. Коричневая линия: p равно порогу. Фиолетовая проба задаётся мышью или двумя ползунками рядом.</desc>
          <defs><clipPath id={`${id}-map-clip`}><rect x={left} y={top} width={right - left} height={bottom - top} /></clipPath></defs>
          <g clipPath={`url(#${id}-map-clip)`}>
            {grid.rows.flatMap((row, i) => row.map(([a, b, p], j) => <rect key={`${i}-${j}`} data-x={a} data-y={b} data-probability={p} x={x(a - .5 / segments)} y={y(b + .5 / segments)} width={(right - left) / segments + .3} height={(bottom - top) / segments + .3} fill={probabilityColors ? `color-mix(in srgb, var(--p-high) ${100 * p}%, var(--p-low))` : regionColors[Number(p >= threshold)]} />))}
            {[.25, .5, .75].map(t => <g key={t} className="boundary-map-grid"><line x1={x(t)} x2={x(t)} y1={top} y2={bottom} /><line x1={left} x2={right} y1={y(t)} y2={y(t)} /></g>)}
            <path className="boundary-contour" d={boundaryPath} />
            {samples.map(({ input, target, validation, sampleId }) => <g key={sampleId} data-sample-id={sampleId} data-x={input[0]} data-y={input[1]} data-target={target} data-split={validation ? 'validation' : 'train'} fill={validation ? 'var(--card)' : targetColors[target]} stroke={targetColors[target]} strokeWidth={validation ? 1.6 : 1}>
              {target === 0 ? <circle cx={x(input[0])} cy={y(input[1])} r={validation ? 3.7 : 2.8} /> : <path d={`M${x(input[0])},${y(input[1]) - 4}l3.7,6.5h-7.4Z`} />}
              <title>{sampleId} · {validation ? 'Проверка' : 'Обучение'} · цель {target} · вход [{input.map(value => fmt(value, 3)).join('; ')}]</title>
            </g>)}
            <path className="boundary-crosshair" d={`M${left},${y(probe[1])}H${right}M${x(probe[0])},${top}V${bottom}`} />
          </g>
          <rect className="boundary-map-frame" x={left} y={top} width={right - left} height={bottom - top} />
          {[0, .5, 1].map(t => <g key={t}><text x={x(t)} y={bottom + 23} textAnchor="middle">{fmt(t, 1)}</text><text x={left - 9} y={y(t) + 4} textAnchor="end">{fmt(t, 1)}</text></g>)}
          <text x={left} y="13">Вход x₂</text><text x={(left + right) / 2} y={bottom + 44} textAnchor="middle">Вход x₁</text>
          <circle className="boundary-probe-marker" data-x={probe[0]} data-y={probe[1]} data-probability={probability} cx={x(probe[0])} cy={y(probe[1])} r="8"><title>Проба: p = {fmt(probability, 6)}, класс {Number(probability >= threshold)}</title></circle>
        </svg></div>
        <div className="boundary-legend" role="group" aria-label="Легенда карты">
          <span><i className="boundary-key-circle" />Цель 0</span><span><i className="boundary-key-triangle" />Цель 1</span>
          <span><i className="boundary-key-train" />Обучение · {dataset.train.length}</span><span><i className="boundary-key-validation" />Проверка · {dataset.validation.length}</span>
          <span><i className="boundary-key-line" />Граница p = τ</span><span><i className="boundary-key-probe" />Проба</span>
        </div>
        <div className="boundary-legend boundary-background-legend">{probabilityColors ? <span>p = 0 <i className="boundary-key-gradient" /> p = 1</span> : <><span><i style={{ background: regionColors[0] }} />Фон: класс 0</span><span><i style={{ background: regionColors[1] }} />Фон: класс 1</span></>}</div>
      </figure></div>
      <div className="boundary-training" id="boundary-lesson-training" tabIndex={-1}>
        <p className="boundary-architecture"><strong>{architecture}</strong><span>{boundaryParameterCount(config)} {plural(boundaryParameterCount(config), 'параметр', 'параметра', 'параметров')} · выход sigmoid</span></p>
        <p className="note boundary-current-settings">{settings.method === 'adam' ? 'Adam' : settings.method === 'sgd' ? 'SGD' : 'Momentum'} · η = {fmt(settings.lr, 3)} · batch {training.batchSize} · λ = {fmt(training.lambda, 3)} · seed данных {settings.seed}</p>
        <div className="button-row">
          <button aria-disabled={busy || stopped} onClick={() => train(1)}>1 шаг</button>
          <button className="primary" aria-disabled={busy || stopped} onClick={() => train(100)}>100 шагов</button>
          <button aria-disabled={stopped} onClick={() => { if (!stopped) setExperiment(current => ({ ...current, auto: !busy, remaining: 0 })); }}>{busy ? 'Пауза' : 'Авто'}</button>
          <button aria-describedby={`${id}-reset-help`} onClick={() => setExperiment(current => ({ ...createExperiment(current.settings), finalResult: current.finalResult }))}>Сброс</button>
          {/* Chrome reads no description from a closed fold. */}
          <span hidden id={`${id}-reset-help`}>{resetHelp}</span>
        </div>
        <p className="note boundary-run-status" data-step={optimizer.step} data-running={busy}>Обновлений: <strong>{optimizer.step}</strong> / {stepLimit} · обработано train-примеров: <strong>{budget.examples}</strong> · эквивалентных эпох: <strong>{fmt(budget.epochs, 3)}</strong>.{experiment.remaining > 0 && ` Осталось ${experiment.remaining} ${plural(experiment.remaining, 'обновление', 'обновления', 'обновлений')} выбранного запуска.`}</p>
        <p className="note boundary-training-status" role="status">{error ? `Обучение остановлено из-за ошибки на шаге ${optimizer.step}.` : atLimit ? `Достигнут предел: ${optimizer.step} шагов. Сброс начинает новый опыт.` : busy ? experiment.auto ? 'Автообучение идёт.' : 'Выполняется выбранный запуск.' : `Обучение на паузе. Итоговый шаг: ${optimizer.step}.`}</p>
        {error && <p className="boundary-error" role="alert">{error}</p>}
      </div>
      <div className="boundary-scores" role="group" aria-label="Качество выбранной сети">
        <div><h4>Обучение · train</h4><p><strong>{scores.train.correct} / {scores.train.total}</strong> верно · {fmt(100 * scores.train.accuracy, 1)}%</p><p>BCE: <strong>{fmt(scores.train.loss, 6)}</strong></p></div>
        <div><h4>Проверка · validation</h4><p><strong>{scores.validation.correct} / {scores.validation.total}</strong> верно · {fmt(100 * scores.validation.accuracy, 1)}%</p><p>BCE: <strong>{fmt(scores.validation.loss, 6)}</strong></p></div>
      </div>
      <div className="boundary-threshold-row"><div id="boundary-threshold" tabIndex={-1}><Range label="Порог решения τ" value={threshold} min={.05} max={.95} step={.01} onChange={setThreshold} /></div>
        <p className="note">p ≥ τ → класс 1, иначе класс 0. Порог меняет решения и долю верных ответов; веса и потеря BCE остаются прежними.</p>
      </div>
      <div id="boundary-lesson-start" tabIndex={-1}><BoundaryLessons key={lessonScope} scope={lessonScope} settings={settings} step={optimizer.step} threshold={threshold} probe={probe} params={optimizer.params} metrics={scores} busy={busy} controlsId="boundary-lesson-settings"
        onApplySample={changeSettings} onTrainTo={target => train(stepsLeft(target, optimizer.step))} /></div>
      <div className="boundary-map-notes">
        <label className="boundary-check"><input type="checkbox" checked={probabilityColors} onChange={event => setProbabilityColors(event.target.checked)} />Плавный цвет вероятности вместо областей классов</label>
        <p className="note boundary-contour-note">{contourMessage}</p>
      </div>
      <div className="boundary-probe-controls">
        <details className="boundary-exact"><summary>Точные настройки обучения</summary>
          <div className="boundary-budget">
            <Range label="Целевой бюджет · полных эпох" value={targetEpochs} min={1} max={40} step={1} onChange={setTargetEpochs} />
            <button aria-disabled={busy || stopped || stepsToTarget === 0} onClick={() => train(stepsToTarget)}>До {targetEpochs} {plural(targetEpochs, 'эпохи', 'эпох', 'эпох')} · {targetEpochs * dataset.train.length} {plural(targetEpochs * dataset.train.length, 'пример', 'примера', 'примеров')}</button>
            <p className="note">Абсолютная цель от старта опыта: ещё {stepsToTarget} {plural(stepsToTarget, 'обновление', 'обновления', 'обновлений')}. Для A/B сбросьте оба опыта и обучите до одного числа эпох. Равное число шагов при разных batch не означает равный бюджет примеров.</p>
          </div>
          {!atLimit && <details><summary>Следующий пакет: {nextBatch.length} {plural(nextBatch.length, 'train-пример', 'train-примера', 'train-примеров')}</summary><p className="note">Эпоха {budget.epoch + 1}, позиция {budget.cursor + 1}–{budget.cursor + nextBatch.length}. ID: {nextBatch.map(i => boundarySampleId('train', i)).join(', ')}.</p></details>}
          <p className="note boundary-reset-help">{resetHelp}</p>
          <p className="note">L2 = {fmt(boundaryL2(optimizer.params, config, training.lambda).loss, 6)} · objective на всех train = {fmt(scores.train.loss + boundaryL2(optimizer.params, config, training.lambda).loss, 6)}. BCE выше и на графике в главе 4 — без штрафа.</p>
        </details>
        <div className="boundary-probe-card" id="boundary-lesson-probe" tabIndex={-1}><h4>Проверьте свою точку</h4>
          <p className="note">Нажмите на карту или двигайте ползунки, в том числе стрелками клавиатуры.</p>
          <Range label="Вход x₁ выбранной точки" value={probe[0]} min={0} max={1} step={.01} onChange={value => setProbe(current => [value, current[1]])} />
          <Range label="Вход x₂ выбранной точки" value={probe[1]} min={0} max={1} step={.01} onChange={value => setProbe(current => [current[0], value])} />
          <dl className="boundary-readout"><div><dt>p(класс 1)</dt><dd>{fmt(probability, 6)}</dd></div><div><dt>Решение при τ = {fmt(threshold, 2)}</dt><dd>Класс {Number(probability >= threshold)}</dd></div></dl>
          <p className="note">Ответ рассчитан самой сетью. Показанные числа округлены, сравнение с порогом использует полное значение.</p>
        </div>
      </div>
    </div>

    <p className="note">Показан только квадрат [0, 1] × [0, 1]. Цвет и поверхность опираются на сетку {segments} × {segments} ячеек. Контур соединяет найденные точки p = τ: малые петли и отдельные касания между узлами могут быть пропущены; соединение ветвей у седла зависит от разбиения ячейки. Диапазон p в узлах: {fmt(grid.min, 4)}…{fmt(grid.max, 4)}.</p>

    <details><summary>Почему слои меняют границу?</summary>
      <p>При двух входах u,v без скрытых слоёв логит — их взвешенная сумма со смещением. Условие p = τ задаёт прямую (или вырожденный случай без отдельной линии). Радиальный признак u²+v² уже нелинеен по исходным координатам: с ним даже линейный выход может отделять кольца. Скрытые нейроны создают обучаемые признаки; следующие слои комбинируют их.</p>
      <p>При исходных признаках u,v ReLU даёт кусочно-линейные скрытые функции и логит, поэтому граница может состоять из прямых участков. С радиальным признаком это свойство относится к пространству признаков; в x₁/x₂ граница может быть кривой. Выходная sigmoid делает саму вероятность нелинейной. tanh и sigmoid дают плавные изменения, но при насыщении их производные малы и обучение может замедляться.</p>
      <p>Больше нейронов и слоёв — больше возможностей, но не обещание лучшего результата. Сравнивайте train и validation: снижение ошибки обучения само по себе не доказывает улучшение на новых данных. Разберите <ConceptLink concept="overfitting">переобучение</ConceptLink> и <ConceptLink concept="train-validation-test">разделение данных</ConceptLink>.</p>
    </details>
    <details><summary>Математика: от входов к одному шагу обучения</summary>
      <p>На карте входы x₁, x₂ лежат в [0, 1]. Перед первым слоем u=2x₁−1, v=2x₂−1; в радиальном режиме a⁽⁰⁾=[u; v; u²+v²], иначе [u; v]. Затем каждый скрытый слой считает <ConceptLink concept="matrix">матричное произведение</ConceptLink> z = Wa + b и свою активацию. Выход всегда один: p = sigmoid(z).</p>
      <div className="formula">p = 1 / (1 + exp(−z))<br />Граница: p = τ ⇔ z = ln(τ / (1 − τ))<br />Сейчас: τ = {fmt(threshold, 2)}, z на границе = {fmt(Math.log(threshold / (1 - threshold)), 5)}</div>
      <p>Средняя <ConceptLink concept="cross-entropy">потеря BCE</ConceptLink> штрафует уверенные ошибочные ответы. Она считается устойчиво по логиту z. <ConceptLink concept="backpropagation">Обратный проход</ConceptLink> находит градиент по всем весам и смещениям; выбранный оптимизатор делает шаг с <ConceptLink concept="learning-rate">скоростью η</ConceptLink>.</p>
      <div className="formula">rawBCE = средняя BCE выбранного пакета<br />objective = rawBCE + λ/2 · ΣW²<br />gW = gBCE,W + λW<br />gb = gBCE,b</div>
      <p>В SGD вес меняется на −ηg. Momentum накапливает направление (0,9). Adam использует средние градиента и его квадрата (0,9 и 0,999, ε = 10⁻⁸). L2 входит в градиент objective для всех трёх методов; это не AdamW. Bias не штрафуются. Начальные веса используют масштаб He для ReLU, Glorot для остальных слоёв; bias равны нулю.</p>
      <p>Например, λ = 0,1 и W = [1; 2] добавляют 0,25 к потере и [0,1; 0,2] к градиенту весов. При λ = 0 штраф исчезает.</p>
      <p className="note">Источники: <a href="https://www.deeplearningbook.org/contents/optimization.html" target="_blank" rel="noreferrer">Deep Learning, §8.1.3 · mini-batch</a>; <a href="https://en.d2l.ai/chapter_linear-regression/weight-decay.html" target="_blank" rel="noreferrer">Dive into Deep Learning, §3.7 · L2</a>.</p>
      <p>Порог τ применяется после расчёта вероятности и не входит в потерю. Измените его, чтобы увидеть разницу между уверенностью сети и правилом принятия решения.</p>
    </details>
    <p className="boundary-xor-note">Пошаговый разбор XOR с фиксированной сетью 2 → 4 → 1 — в главе 1 «XOR по шагам». У него свои веса и обучение: его можно изучать независимо от этой лаборатории.</p>
  </section>
  <h3 className="chapter-shelf">По желанию</h3>
  <details className="panel boundary-3d" onToggle={event => { const open = event.currentTarget.open; setSceneOpen(open); if (open) setSceneVisited(true); }}>
    <summary>3D: граница выбранной сети</summary>
    <p>На полу расположены два входа x₁ и x₂. Высота зелёной поверхности — вероятность p, которую вычисляет выбранная сеть. Плоскость на высоте τ пересекает её по коричневой линии. Пунктирная проекция этой линии на пол повторяет границу 2D.</p>
    <p className="note">Третья ось — ответ сети p. Все {samples.length} точек данных стоят на полу, на высоте 0: круги — цель 0, треугольники — цель 1, пустые фигуры — проверка. Фиолетовая вертикаль показывает предсказание для пробы.</p>
    <label className="boundary-check"><input type="checkbox" checked={projection} onChange={event => setProjection(event.target.checked)} />Проекция границы на пол · пунктир</label>
    {sceneVisited && <LearningActivity active={sceneOpen}><Scene3D title="Обучаемая граница в 3D"
      description="Два входа x₁ и x₂ от 0 до 1; высота p от 0 до 1 — вероятность класса 1 выбранной сети. Данные расположены на полу: синие круги — цель 0, зелёные треугольники — цель 1, пустые фигуры — проверка. Сечение p = τ совпадает с вычисленным контуром карты 2D."
      axes={[{ label: 'Вход x₁', min: 0, max: 1 }, { label: 'Вход x₂', min: 0, max: 1 }, { label: 'Вероятность p', min: 0, max: 1 }]}
      surfaces={[{ name: 'Вероятность класса 1', rows: grid.rows, color: 'var(--c-surface)', opacity: .62 }, { name: `Порог τ = ${fmt(threshold, 2)}`, rows: [[[0, 0, threshold], [1, 0, threshold]], [[0, 1, threshold], [1, 1, threshold]]], color: 'var(--c-plane)', opacity: .18 }]}
      lines={lines} points={[...samples.map(({ input, target, validation }) => ({ name: `${validation ? 'Проверка' : 'Обучение'} · цель ${target} · [${input.map(value => fmt(value, 3)).join('; ')}]`, position: [input[0], input[1], 0] as Vec3, color: targetColors[target], shape: target === 0 ? 'circle' as const : 'triangle' as const, hollow: validation })), { name: 'Проба · вероятность p', position: [probe[0], probe[1], probability], color: probeColor }]} showLegend={false}
    /></LearningActivity>}
    <p className="note">Поверхность, её пересечения и перекрытия в SVG приближённые. Для точного ответа используйте численную пробу; плоская карта и метрики выше доступны без вращения.</p>
  </details>
  <PracticeSection lessonId="network" topicId="unit.network.boundary" label="один шаг обучения" />
  <PracticeSection lessonId="network" topicId="unit.network.split" label="обучение и проверка" />
  </Chapter>

  <Chapter open={chapter === 2}>
  <div id="network-representations" tabIndex={-1} role="region" aria-label="Скрытые представления сети">
    <h2 id="network-hidden-layer" className="lesson-anchor lesson-part" tabIndex={-1}>3. {networkChapters[2].title}</h2>
    {untrained}
    <section className="panel boundary-playground"><HiddenRepresentations params={optimizer.params} config={config} dataset={dataset} probe={probe} onProbeChange={setProbe} step={optimizer.step} source={`${kinds[settings.kind]} · seed ${settings.seed}`} /></section>
  </div>
  <h3 className="chapter-shelf">По желанию</h3>
  <PracticeSection lessonId="network" topicId="unit.network.representations" label="скрытый слой" />
  </Chapter>

  <Chapter open={chapter === 3}>
  <div id="boundary-lesson-diagnostics" tabIndex={-1}>
    <h2 id="network-final-check" className="lesson-anchor lesson-part" tabIndex={-1}>4. {networkChapters[3].title}</h2>
    {untrained}
    <section className="panel boundary-playground">
    <BoundaryDiagnostics params={optimizer.params} config={config} dataset={dataset} threshold={threshold} step={optimizer.step}
      batchSize={training.batchSize} batchSeed={training.batchSeed} lambda={training.lambda} source={`${kinds[settings.kind]} · seed ${settings.seed}`}
      onProbeChange={setProbe} onThresholdExperiment={value => { setExperiment(current => ({ ...current, auto: false, remaining: 0 })); setThreshold(value); }} />

    <div className="boundary-loss"><h3>Уменьшается ли ошибка на новых точках?</h3>
      <Chart series={[{ name: 'Обучение · train', points: history.map(point => ({ x: point.step, y: point.train })), color: 'var(--c-green)' }, { name: 'Проверка · validation', points: history.map(point => ({ x: point.step, y: point.validation })), color: 'var(--c-orange)', dashed: true }]} xLabel="Шаг обучения" yLabel="Средняя потеря BCE" xDomain={[0, Math.max(1, optimizer.step)]} yDomain={[0, Math.max(.1, ...history.flatMap(point => [point.train, point.validation])) * 1.1]} />
      <p className="note">Обе кривые вычислены по одним и тем же весам в отмеченные шаги. Обновления весов видят только train; {dataset.validation.length} точки validation не входят в градиент. По ним можно подбирать настройки, поэтому итоговая проверка ниже использует отдельные данные.</p>
    </div>
    <BoundaryFinalEvaluation experiment={experiment} threshold={threshold} receipts={evaluationReceipts} busy={busy} storageReliable={saveEnabled && !storageError} error={evaluationError} onFreeze={freezeEvaluation} onReveal={revealEvaluation} />
    </section>
  </div>
  <h3 className="chapter-shelf">По желанию</h3>
  <PracticeSection lessonId="network" topicId="unit.network.diagnostics" label="порог и ошибки" />
  </Chapter>
  </>;
}
