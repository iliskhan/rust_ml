import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useLearning } from './learning-context';
import { openExplanation } from './lesson-routing';
import { isSearchShortcut, normalize, searchAll, searchConcepts, type SearchHit } from './searchConcepts';
import './concept-search.css';

const allConcepts = searchConcepts('').map(({ id, title, idea }): SearchHit => ({ kind: 'concept', id, conceptId: id, title: title.split(':')[0], note: idea }));
const kinds = [['lesson', 'Разделы'], ['chapter', 'Главы'], ['concept', 'Понятия']] as const;

/** The results and their status line, the same here and on the route page. `enter` is the hit that Enter opens; -1 is none. */
export function searchList(query: string) {
  const text = query.trim(), { hits, corrected } = text ? searchAll(text) : { hits: allConcepts };
  const exact = hits.findIndex(hit => normalize(hit.title) === normalize(corrected ?? text));
  return {
    hits, enter: text && hits.length ? Math.max(exact, 0) : -1,
    status: corrected ? `Ничего не найдено по «${text}». Показаны результаты для «${corrected}».`
      // searchAll returns at most 12 hits, so 12 may not be all of them.
      : hits.length === 12 ? 'Показаны первые 12 результатов.' : hits.length ? `Найдено: ${hits.length}` : 'Ничего не найдено. Попробуйте одно короткое слово, например «градиент».',
  };
}

export function ConceptSearch({ open, onOpenChange, lessonId }: {
  open: boolean; onOpenChange: (open: boolean) => void; lessonId: string;
}) {
  const { openConcept, navigation } = useLearning();
  const [query, setQuery] = useState('');
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const scroll = useRef(0);
  const fromLesson = useRef(lessonId);
  const overflow = useRef('');
  const { hits, enter, status } = searchList(query);

  function show() { if (!document.querySelector('dialog[open]')) onOpenChange(true); }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (isSearchShortcut(event) && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        onOpenChange(true);
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [onOpenChange]);

  useLayoutEffect(() => {
    const element = dialog.current!;
    if (open && !element.open) {
      // Also right when another control of the page opens the dialog.
      const active = document.activeElement;
      origin.current = active instanceof HTMLElement && active !== document.body ? active : button.current;
      scroll.current = window.scrollY;
      fromLesson.current = lessonId;
      overflow.current = document.body.style.overflow;
      element.showModal();
      document.body.style.overflow = 'hidden';
      input.current?.focus({ preventScroll: true });
      input.current?.select();
    } else if (!open && element.open) {
      element.close();
      document.body.style.overflow = overflow.current;
      if (fromLesson.current === lessonId) {
        const target = origin.current?.isConnected ? origin.current : button.current;
        target?.focus({ preventScroll: true });
        window.scrollTo({ top: scroll.current, behavior: 'instant' });
      }
    }
  }, [open, lessonId]);

  useLayoutEffect(() => () => {
    if (dialog.current?.open) document.body.style.overflow = overflow.current;
  }, []);

  function choose(conceptId: string) {
    const target = origin.current?.isConnected ? origin.current : button.current;
    if (!target) return;
    onOpenChange(false);
    openConcept(conceptId, target);
  }

  function follow(event: MouseEvent<HTMLAnchorElement>, hit: SearchHit) {
    onOpenChange(false);
    openExplanation(event);
    // The open lesson does not change, so nothing else moves to its heading.
    if (hit.kind === 'lesson' && hit.id === lessonId) requestAnimationFrame(() => document.querySelector<HTMLElement>('.lesson-header h1')?.focus());
  }

  return <>
    <button ref={button} type="button" className="concept-search-trigger" onClick={show}
      aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k" disabled={navigation.path.length > 0}>
      Поиск <kbd aria-hidden="true">Ctrl K</kbd>
    </button>
    <dialog ref={dialog} className="concept-search-dialog" aria-labelledby={`${id}-title`}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); onOpenChange(false); } }}
      onCancel={event => { event.preventDefault(); onOpenChange(false); }}
      onClose={() => onOpenChange(false)}>
      <div className="concept-search-header"><h2 id={`${id}-title`}>Поиск по учебнику</h2>
        <button type="button" onClick={() => onOpenChange(false)}>Закрыть поиск</button></div>
      <p id={`${id}-help`}>Понятие откроется поверх этого урока: ваши числа останутся на месте, обучение на паузе. Раздел или глава откроется вместо урока. Enter открывает точное совпадение или первый результат.</p>
      <label htmlFor={`${id}-query`}>Слово, название или смысл</label>
      <input ref={input} id={`${id}-query`} type="search" value={query} onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && enter >= 0) { event.preventDefault(); dialog.current!.querySelectorAll<HTMLElement>('.concept-search-results li>*')[enter].click(); } }}
        aria-describedby={`${id}-help`} autoComplete="off" placeholder="Раздел, глава или понятие" />
      <p role="status" className="concept-search-count">{status}</p>
      {kinds.map(([kind, label]) => [kind, label, hits.filter(hit => hit.kind === kind)] as const).filter(([, , list]) => list.length).map(([kind, label, list]) => <section key={kind} aria-labelledby={`${id}-${kind}`}>
        <h3 id={`${id}-${kind}`}>{label}</h3>
        <ul className="concept-search-results">{list.map(hit => <li key={hit.id}>{hit.conceptId
          ? <button type="button" onClick={() => choose(hit.conceptId!)}><strong>{hit.title}</strong><span>{hit.note}</span></button>
          : <a href={hit.href} onClick={event => follow(event, hit)}><strong>{hit.title}</strong><span>{hit.note}</span></a>}</li>)}</ul>
      </section>)}
    </dialog>
  </>;
}
