import { createContext, useContext, useLayoutEffect, useReducer, useRef, useState, type ReactNode, type RefObject } from 'react';
import { getConcept } from './concepts';
import { initialNavigation, learningNavigation, type LearningNavigation } from './learning-navigation';
import { conceptFromHash, conceptHref, lessonRoute, placeHref, updateEntry } from './lesson-routing';
import { focusReadingPlace } from './LessonOutline';
import { copyMathSnapshot, type MathSnapshot } from './mathSnapshot';

type LearningContextValue = {
  navigation: LearningNavigation;
  openConcept: (id: string, trigger: HTMLElement) => void;
  openSnapshot: (snapshot: MathSnapshot, trigger: HTMLElement) => void;
  snapshot: MathSnapshot | null;
  back: () => void;
  jump: (index: number) => void;
  close: () => void;
  frames: RefObject<Map<string, HTMLElement>>;
  positions: RefObject<Map<string, number>>;
  focusTargets: RefObject<Map<string, HTMLElement>>;
  returnFocus: RefObject<HTMLElement | null>;
};

const LearningContext = createContext<LearningContextValue | null>(null);
const LearningActiveContext = createContext(true);
/** The concept of the surrounding page: its shared demos must not link to the page itself. The value is fixed per page, so a link that keeps the return focus never disappears. */
export const CurrentConcept = createContext('');

/** The concept in the address, if the textbook has it. */
function addressConcept() {
  const id = conceptFromHash(globalThis.window?.location?.hash ?? '');
  return id && getConcept(id) ? id : null;
}

export function LearningProvider({ children }: { children: ReactNode }) {
  const [navigation, dispatch] = useReducer(learningNavigation, initialNavigation, state => {
    const id = addressConcept();
    return id ? learningNavigation(state, { type: 'open', id }) : state;
  });
  const [snapshot, setSnapshot] = useState<MathSnapshot | null>(null);
  const frames = useRef(new Map<string, HTMLElement>());
  const positions = useRef(new Map<string, number>());
  const focusTargets = useRef(new Map<string, HTMLElement>());
  const returnFocus = useRef<HTMLElement | null>(null);
  // The entry had a reading place before its address opened a concept (a reload or Back): closing the concept keeps that place.
  const restored = useRef(!!globalThis.window?.history?.state?.place);

  function rememberCurrent() {
    const id = navigation.path.at(-1);
    if (!id) return;
    const frame = frames.current.get(id);
    if (frame) positions.current.set(id, frame.scrollTop);
    if (document.activeElement instanceof HTMLElement && frame?.contains(document.activeElement)) {
      focusTargets.current.set(id, document.activeElement);
    }
  }
  function leave() { rememberCurrent(); setSnapshot(null); dispatch({ type: 'close' }); }

  // The address always names the open concept, so a copy of it, a bookmark and a reload open the same page. The history gets no entry.
  useLayoutEffect(() => {
    const { hash } = window.location, { lessonId, topicId } = lessonRoute(hash), current = navigation.path.at(-1);
    if (conceptFromHash(hash) === (current ?? null)) return;
    const lesson = lessonId || 'map';
    updateEntry({}, current ? conceptHref(lesson, topicId, current) : placeHref(lesson, topicId));
  }, [navigation]);
  const leaveNow = useRef(leave);
  leaveNow.current = leave;
  // The other hashchange listeners are added in useEffect. This one comes before them, so it reads the concept before a course rewrites the address. A capture listener on window does not run first in Chrome.
  useLayoutEffect(() => {
    let timer = 0;
    const arrive = () => {
      const id = addressConcept();
      restored.current = !!window.history.state?.place;
      leaveNow.current();
      window.clearTimeout(timer);
      // After the other listeners of this event: a new lesson closes the dialog, and a course can write its open chapter into the address.
      if (id) timer = window.setTimeout(() => { returnFocus.current = null; dispatch({ type: 'open', id }); });
    };
    window.addEventListener('hashchange', arrive);
    return () => { window.removeEventListener('hashchange', arrive); window.clearTimeout(timer); };
  }, []);

  const value: LearningContextValue = {
    navigation, snapshot, frames, positions, focusTargets, returnFocus,
    openConcept(id, trigger) {
      if (!getConcept(id)) return;
      rememberCurrent();
      if (!navigation.path.length) { returnFocus.current = trigger; setSnapshot(null); }
      else focusTargets.current.set(navigation.path.at(-1)!, trigger);
      dispatch({ type: 'open', id });
    },
    openSnapshot(source, trigger) {
      const captured = copyMathSnapshot(source);
      rememberCurrent();
      if (!navigation.path.length) returnFocus.current = trigger;
      else focusTargets.current.set(navigation.path.at(-1)!, trigger);
      setSnapshot(captured);
      positions.current.set(captured.kind, 0);
      focusTargets.current.delete(captured.kind);
      dispatch({ type: 'open', id: captured.kind });
    },
    back() { rememberCurrent(); if (navigation.path.length <= 1) setSnapshot(null); dispatch({ type: 'back' }); },
    jump(index) { rememberCurrent(); dispatch({ type: 'jump', index }); },
    close() {
      if (!navigation.path.length) return;
      leave();
      if (returnFocus.current) return;
      // The address opened this concept, so no button gets the focus back. A link to a chapter moves to its heading now: it could not get the focus under the dialog.
      requestAnimationFrame(() => {
        if (restored.current) return focusReadingPlace();
        document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
        if (window.history.state?.tab !== true) window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
    },
  };
  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export function useLearning() {
  const value = useContext(LearningContext);
  if (!value) throw new Error('LearningProvider is required');
  return value;
}

export function LearningActivity({ active, children }: { active: boolean; children: ReactNode }) {
  const parentActive = useContext(LearningActiveContext);
  return <LearningActiveContext.Provider value={parentActive && active}>{children}</LearningActiveContext.Provider>;
}

export function useLearningActive() { return useContext(LearningActiveContext); }

export function ConceptLink({ concept, children }: { concept: string; children?: ReactNode }) {
  const context = useContext(LearningContext), current = useContext(CurrentConcept);
  const entry = getConcept(concept);
  if (!context || !entry || concept === current) return <span>{children ?? entry?.title ?? concept}</span>;
  return <button type="button" className="concept-link" aria-haspopup="dialog" title={`Разобрать понятие: ${entry.title}`} onClick={event => context.openConcept(concept, event.currentTarget)}>{children ?? entry.title}<span className="concept-link-mark" aria-hidden="true">↗</span></button>;
}

export function AnalyzeNumbers({ snapshot, children }: { snapshot: MathSnapshot; children?: ReactNode }) {
  const context = useContext(LearningContext);
  const [error, setError] = useState('');
  if (!context) return null;
  return <><button type="button" className="analyze-numbers" aria-label="Разобрать мои числа" aria-haspopup="dialog" title={`${snapshot.origin}: ${snapshot.detail}`} onClick={event => {
    try { context.openSnapshot(snapshot, event.currentTarget); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Не удалось разобрать эти числа.'); }
  }}>{children ?? 'Разобрать мои числа'} <span aria-hidden="true">↗</span></button>{error && <p role="alert">{error}</p>}</>;
}
