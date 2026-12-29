import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPracticeCloud, PracticeCloudError, type CloudAuthSession, type PracticeCloud } from './cloud';
import { PracticeAccountPanel, type PracticeAccountPanelProps } from './account/PracticeAccountPanel';
import type { SaveCloudDraft, LoadCloudDraft, PracticeSelection } from './PracticePanel';
import type { PracticeScope } from './local-progress';
import { browserPracticeStore, browserStorage, hasStoredPractice } from './local-progress';
import { useLearningSync } from './useLearningSync';
import { createGrading, type GradeCode, type GradingSnapshot } from './grading';
import { createCloudDrafts } from './cloud-drafts';
import { SectionBoundary } from '../SectionBoundary';
import './practice.css';
const PracticePanel = lazy(() => import('./PracticePanel').then(module => ({ default: module.PracticePanel })));

type AccountState = Omit<PracticeAccountPanelProps, 'cloudAvailable'> & { cloud: PracticeCloud | null; saveDraft?: SaveCloudDraft; loadDraft?: LoadCloudDraft; gradeCode?: GradeCode; hasPendingGrade?: (scope: PracticeScope) => boolean };
const AccountContext = createContext<AccountState | null>(null);

export function usePracticeAccount() { return useContext(AccountContext); }

export function PracticeCloudProvider({ children }: { children: ReactNode }) {
  const emailAuthAvailable = import.meta.env.VITE_PRACTICE_AUTH_PROVIDER !== 'github';
  const [cloud] = useState(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !publishableKey) return null;
    try { return createPracticeCloud({ url, publishableKey, graderUrl: import.meta.env.VITE_PRACTICE_GRADER_URL }); } catch { return null; }
  });
  const [grading] = useState(() => cloud?.gradingAvailable ? createGrading({ cloud, storage: window.localStorage }) : null);
  const [user, setUser] = useState<CloudAuthSession['user'] | null>(null);
  const { learningSync, syncLearningNow } = useLearningSync(cloud, user?.id);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(true);
  const ownerRef = useRef<string | null>(null);
  const [cloudDrafts] = useState(() => cloud ? createCloudDrafts({ cloud, store: browserPracticeStore(), storage: browserStorage, topics: () => import('./all-catalog').then(module => module.practiceTopics) }) : null);
  const restore = useRef<Promise<CloudAuthSession | null> | null>(null);
  const authEpoch = useRef(0);
  const redirectTo = () => `${window.location.origin}${window.location.pathname}`;
  function applySession(session: CloudAuthSession | null) {
    const next = session?.user ?? null;
    if (ownerRef.current !== (next?.id ?? null)) cloudDrafts?.clear();
    ownerRef.current = next?.id ?? null;
    setUser(previous => previous?.id === next?.id && previous?.email === next?.email ? previous : next);
  }
  function authError(value: unknown) { setStatus(''); setError(value instanceof Error ? value.message : 'Не удалось подключить аккаунт.'); }
  // The stored session decides whose drafts are shown: offline it keeps the owner, a rejected one is already removed.
  function sessionError(value: unknown) { authError(value); applySession(cloud?.session ?? null); }
  useEffect(() => {
    if (!cloud) return;
    let active = true;
    let syncing = 0;
    async function sync(storageChange = false) {
      if (!cloud || (!storageChange && (syncing || busyRef.current))) return;
      let changed = false;
      try { changed = (cloud.session?.user.id ?? null) !== ownerRef.current; }
      catch (value) { authError(value); applySession(null); return; }
      const epoch = storageChange ? ++authEpoch.current : authEpoch.current;
      if (changed) { applySession(cloud.session); busyRef.current = true; setBusy(true); }
      syncing++;
      try {
        let session: CloudAuthSession | null;
        try { session = await cloud.restoreSession(); }
        catch (value) {
          if (!active || epoch !== authEpoch.current || !(value instanceof PracticeCloudError) || value.code !== 'unauthenticated' || !ownerRef.current || cloud.session?.user.id !== ownerRef.current) throw value;
          // A late 401 may belong to a token replaced by another same-tab request.
          session = await cloud.restoreSession();
        }
        if (active && epoch === authEpoch.current) {
          applySession(session);
          setError('');
          if (changed) { setConfirmationEmail(null); setStatus(session ? 'Аккаунт подключён.' : 'Вы вышли из аккаунта. Локальная практика доступна.'); }
        }
      } catch (value) {
        if (active && epoch === authEpoch.current) sessionError(value);
      } finally {
        syncing--;
        if (active && epoch === authEpoch.current && changed) { busyRef.current = false; setBusy(false); }
      }
    }
    const storageSync = (event: StorageEvent) => {
      if (event.key !== null && event.key !== cloud.storageKey) return;
      // A token renewed for the same account must not cancel a running save.
      if (!busyRef.current && ownerRef.current && cloud.session?.user.id === ownerRef.current) { void sync(); return; }
      // A different tab's auth change also cancels any pending local login.
      busyRef.current = false; setBusy(false);
      void sync(true);
    };
    // Back from the GitHub page can restore this page with its login still marked as running.
    const restored = (event: PageTransitionEvent) => { if (!event.persisted) return; busyRef.current = false; setBusy(false); setStatus(''); void sync(); };
    // Working offline is normal, not an error to announce; the online event runs the check that was skipped.
    const reachable = () => document.visibilityState === 'visible' && navigator.onLine;
    const foreground = () => { if (reachable()) void sync(); };
    const timer = window.setInterval(() => {
      if (!reachable()) return;
      try { if (cloud.session && cloud.session.expires_at < Date.now() / 1000 + 30) void sync(); }
      catch (value) { authError(value); applySession(null); }
    }, 30_000);
    window.addEventListener('storage', storageSync);
    window.addEventListener('focus', foreground);
    window.addEventListener('online', foreground);
    window.addEventListener('pageshow', restored);
    document.addEventListener('visibilitychange', foreground);
    return () => {
      active = false; window.clearInterval(timer);
      window.removeEventListener('storage', storageSync); window.removeEventListener('focus', foreground);
      window.removeEventListener('online', foreground); window.removeEventListener('pageshow', restored);
      document.removeEventListener('visibilitychange', foreground);
    };
  }, [cloud]);
  useEffect(() => {
    if (!cloud) return;
    let active = true;
    const epoch = authEpoch.current;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const code = params.get('code');
    const callbackError = params.has('error') || hashParams.has('error');
    // A failed callback, for example a login already finished in another tab, must not hide a stored session.
    restore.current ??= code ? cloud.completeOAuth(code).catch(value => { if (!cloud.session) throw value; return cloud.restoreSession(); }) : cloud.restoreSession();
    busyRef.current = true; setBusy(true);
    if (!code) applySession(cloud.session);
    restore.current.then(session => {
      if (!active || epoch !== authEpoch.current) return;
      applySession(session);
      if (callbackError) { setError(emailAuthAvailable ? 'Подтверждение или вход не завершены. Запросите новое письмо или повторите вход.' : 'Вход через GitHub не завершён. Повторите вход.'); return; }
      setStatus(session ? 'Аккаунт подключён. Черновики сохраняются в облако по вашей команде.' : 'Войдите, чтобы сохранять черновики в аккаунте.');
    }).catch(value => { if (active && epoch === authEpoch.current) sessionError(value); })
      .finally(() => {
        if (!active || epoch !== authEpoch.current) return;
        busyRef.current = false; setBusy(false);
        if (code || callbackError) {
          window.history.replaceState(null, '', `${window.location.pathname}#practice`);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      });
    return () => { active = false; };
  }, [cloud, emailAuthAvailable]);
  async function signIn() {
    if (!cloud || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setStatus('Открываем вход через GitHub…'); setConfirmationEmail(null);
    const epoch = ++authEpoch.current;
    try { await cloud.signInWithGitHub(redirectTo()); }
    catch (value) { if (epoch === authEpoch.current) { authError(value); busyRef.current = false; setBusy(false); } }
  }
  async function passwordAuth(email: string, password: string, signingUp: boolean) {
    if (!cloud || busyRef.current) return;
    const epoch = ++authEpoch.current;
    busyRef.current = true; setBusy(true); setError(''); setConfirmationEmail(null); setStatus(signingUp ? 'Создаём аккаунт…' : 'Входим…');
    try {
      const session = signingUp ? await cloud.signUpWithPassword(email, password, redirectTo()) : await cloud.signInWithPassword(email, password);
      if (epoch !== authEpoch.current) return;
      applySession(session);
      setConfirmationEmail(session ? null : email.trim());
      setStatus(session ? 'Аккаунт подключён. Черновики сохраняются в облако по вашей команде.' : 'Запрос регистрации принят. Если требуется подтверждение, проверьте email.');
    } catch (value) {
      if (epoch === authEpoch.current) {
        authError(value);
        if (value instanceof PracticeCloudError && value.code === 'email_not_confirmed') setConfirmationEmail(email.trim());
      }
    } finally { if (epoch === authEpoch.current) { busyRef.current = false; setBusy(false); } }
  }
  async function resendConfirmation(email: string) {
    if (!cloud || busyRef.current) return;
    const epoch = ++authEpoch.current;
    busyRef.current = true; setBusy(true); setError(''); setStatus('Запрашиваем новое письмо…');
    try {
      await cloud.resendConfirmation(email, redirectTo());
      if (epoch === authEpoch.current) setStatus('Запрос принят. Используйте ссылку из последнего письма, если оно придёт.');
    } catch (value) { if (epoch === authEpoch.current) authError(value); }
    finally { if (epoch === authEpoch.current) { busyRef.current = false; setBusy(false); } }
  }
  async function signOut() {
    if (!cloud || busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setStatus('Выходим…'); setConfirmationEmail(null);
    const epoch = ++authEpoch.current;
    applySession(null);
    try { await cloud.signOut(user?.id); if (epoch === authEpoch.current) setStatus('Вы вышли из аккаунта в этом браузере. Черновики и история аккаунта остаются на этом устройстве; на общем компьютере очистите данные сайта в браузере.'); }
    catch (value) { if (epoch === authEpoch.current) { setStatus(value instanceof PracticeCloudError && value.code === 'account_changed' ? 'Аккаунт изменился. Обновите страницу, чтобы открыть его черновики.' : 'Локальный выход выполнен; сервер не подтвердил завершение сессии.'); setError(value instanceof Error ? value.message : 'Сервер не подтвердил выход.'); } }
    finally { if (epoch === authEpoch.current) { busyRef.current = false; setBusy(false); } }
  }
  const ownerGuard = (scope: PracticeScope, signal?: AbortSignal) => {
    const epoch = authEpoch.current;
    return () => {
      if (signal?.aborted) throw new Error('Сохранение остановлено. Код остаётся в редакторе; облачная версия могла измениться.');
      if (epoch !== authEpoch.current || !cloud || !user || scope.ownerId !== user.id || cloud.session?.user.id !== user.id) throw new Error('Аккаунт изменился. Откройте его черновик заново; код остаётся в редакторе.');
    };
  };
  async function saveSnapshot(scope: PracticeScope, source: string, signal?: AbortSignal): Promise<GradingSnapshot> {
    if (!cloudDrafts || !user) throw new Error('Сначала войдите в аккаунт.');
    return cloudDrafts.save(scope, source, ownerGuard(scope, signal), signal);
  }
  async function saveDraft(scope: PracticeScope, source: string): Promise<string> {
    const saved = await saveSnapshot(scope, source);
    return `Черновик сохранён в аккаунте, версия ${saved.revision}. Код не проверен.`;
  }
  const gradeCode: GradeCode = async (scope, source, signal, update) => {
    if (!grading) throw new Error('Серверная проверка пока недоступна.');
    return grading.run(scope, source, prepareSignal => saveSnapshot(scope, source, prepareSignal), signal, update);
  };
  async function loadDraft(scope: PracticeScope): Promise<string> {
    if (!cloudDrafts || !user) throw new Error('Сначала войдите в аккаунт и откройте его черновик.');
    return cloudDrafts.load(scope, ownerGuard(scope));
  }
  return <AccountContext.Provider value={{ cloud, emailAuthAvailable, learningSync, syncLearningNow, user, status, error, confirmationEmail, busy, signIn, signOut, signInWithPassword: (email, password) => passwordAuth(email, password, false), signUpWithPassword: (email, password) => passwordAuth(email, password, true), resendConfirmation, saveDraft: cloud && user ? saveDraft : undefined, loadDraft: cloud && user ? loadDraft : undefined, gradeCode: grading && user ? gradeCode : undefined, hasPendingGrade: grading ? scope => grading.hasPending(scope) : undefined }}>{children}</AccountContext.Provider>;
}

const practiceSpace = { minHeight: '24rem' };
// The catalogue may arrive after the reader has scrolled away, so taking the focus must not move the page.
const focusOnMount = (node: HTMLElement | null) => node?.focus({ preventScroll: true });
// The button of the closed card stands lower than the pressed one and can be below the screen.
const focusAndShow = (node: HTMLElement | null) => node?.focus();
function storedWork(topicId?: string, ownerId?: string) {
  // Reading window.localStorage itself can throw.
  try { return hasStoredPractice(window.localStorage, topicId, ownerId); } catch { return false; }
}

/** Code practice stays closed until the reader opens it, unless this browser already holds work on the topic. */
export function PracticeSection({ lessonId, topicId, initialSelection, defaultOpen, headingLevel, label }: { lessonId: string; topicId?: string; initialSelection?: PracticeSelection; defaultOpen?: boolean; headingLevel?: 2 | 3; label?: string }) {
  const account = useContext(AccountContext);
  const ownerId = account?.user?.id;
  const scope = `${ownerId || 'guest'}/${topicId || lessonId}`;
  const initial = () => ({ scope, opened: storedWork(topicId, ownerId), moveFocus: false });
  const [state, setState] = useState(initial);
  // A course keeps one mounted section for all its chapters.
  if (state.scope !== scope) setState(initial());
  // A lesson stays mounted while the reader writes code in #practice or in another tab. A card that the reader closed stays closed.
  useEffect(() => {
    const update = (event: Event) => {
      // Code that storage refused leaves no record; the editor then names its exercise.
      const { exerciseId = '', ownerId: owner } = (event as CustomEvent<{ exerciseId?: string; ownerId?: string } | undefined>).detail ?? {};
      const unsaved = owner === ownerId && [`${topicId}.`, `${topicId}-`].some(start => exerciseId.startsWith(start));
      setState(current => current.opened || current.moveFocus || !unsaved && !storedWork(topicId, ownerId) ? current : { ...current, opened: true });
    };
    window.addEventListener('rustml-practice-change', update);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener('rustml-practice-change', update); window.removeEventListener('storage', update); };
  }, [topicId, ownerId]);
  const toggle = (opened: boolean) => setState({ scope, opened, moveFocus: true });
  const alwaysOpen = Boolean(defaultOpen || initialSelection);
  const closed = <section className="panel practice-closed">
    <h3>Практика кодом — по желанию{label && `: ${label}`}</h3>
    <p className="note">Короткое задание на Python, JavaScript или Rust по этой теме. Урок можно пройти и без него.</p>
    <div className="button-row"><button type="button" ref={state.moveFocus ? focusAndShow : undefined} onClick={() => toggle(true)}>Открыть практику{label && <span className="visually-hidden">: {label}</span>}</button></div>
  </section>;
  const practice = <SectionBoundary title="Практика"><Suspense fallback={<p role="status" style={practiceSpace}>Загружаем практику…</p>}>
    {state.moveFocus && <p ref={focusOnMount} tabIndex={-1} className="note">Практика открыта.</p>}
    {!alwaysOpen && <div className="button-row"><button type="button" className="quiet" onClick={() => toggle(false)}>Свернуть практику</button></div>}
    <PracticePanel key={scope} ownerId={ownerId} lessonId={lessonId} topicId={topicId} initialSelection={initialSelection} onSaveCloudDraft={account?.saveDraft} onLoadCloudDraft={account?.loadDraft} onGradeCode={account?.gradeCode} hasPendingGrade={account?.hasPendingGrade} signInAvailable={Boolean(account?.cloud)} headingLevel={headingLevel ?? (alwaysOpen ? 2 : 3)} />
  </Suspense></SectionBoundary>;
  // The browser keeps in place the first element on the screen that survives the change. Without this shared parent
  // that is the text below the card, and the page moves past the practice that was just opened.
  return alwaysOpen ? practice : <div>{state.opened ? practice : closed}</div>;
}

export function PracticeAccount() {
  const account = useContext(AccountContext);
  if (!account) return null;
  return <PracticeAccountPanel {...account} cloudAvailable={Boolean(account.cloud)} />;
}
