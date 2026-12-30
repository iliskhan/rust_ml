import { useLayoutEffect, useRef, useState } from 'react';
import { chapterTopic, lastPlace, lessonParts, lessonRoute, placeHref, rememberPlace } from './lesson-routing';
import { browserStorage } from './practice/local-progress';
import './learning-ux.css';

export function focusLessonSection(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'start', behavior: 'instant' });
}

/** Moves the focus to the last heading above the text that is read, without a scroll. */
export function focusReadingPlace() {
  const heading = [...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3)')].filter(item => item.getClientRects().length && item.getBoundingClientRect().top <= 140).at(-1);
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/**
 * Index of the part at the reading line, 40 % of the window height from its top; -1 above the first part.
 * A click or a topic link focuses the heading of a part. That part wins while its heading stays above the line,
 * because two headings can stand side by side, and also at the end of the page, where a heading cannot rise to the line.
 */
export function currentPart(tops: (number | null)[], height: number, focused = -1, atEnd = false): number {
  const line = .4 * height, top = tops[focused] ?? -1;
  if (top >= 0 && (top <= line || atEnd)) return focused;
  return tops.reduce<number>((last, value, i) => value !== null && value <= line ? i : last, -1);
}

export function LessonOutline({ items }: { items: { id: string; label: string }[] }) {
  const nav = useRef<HTMLElement>(null), ids = items.map(item => item.id).join(' ');
  const [current, setCurrent] = useState(-1);
  // A joined string: React skips the render when a scroll step changes nothing.
  const [missing, setMissing] = useState(ids);
  useLayoutEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // A closed lesson stays in the page without boxes, so it has no positions to compare.
      if (!nav.current?.getClientRects().length) return;
      const list = ids.split(' '), targets = list.map(id => document.getElementById(id));
      const partAt = (headings: string[]) => currentPart(headings.map(id => document.getElementById(id)?.getBoundingClientRect().top ?? null), innerHeight,
        headings.indexOf(document.activeElement?.id ?? ''), scrollY + innerHeight >= document.documentElement.scrollHeight - 1);
      setCurrent(partAt(list));
      const lessonId = nav.current.closest<HTMLElement>('[data-lesson]')!.dataset.lesson!;
      if (lessonRoute(window.location.hash).lessonId === lessonId && lessonParts[lessonId]) {
        const starts = lessonParts[lessonId].map(part => part.from);
        // On a phone a link leaves the heading of the first lab below the reading line. The focus is on it, so the reader is in that part.
        const place = placeHref(lessonId, chapterTopic(lessonId, Math.max(partAt(starts), document.activeElement?.id === starts[0] ? 0 : -1)));
        if (lastPlace(browserStorage, [lessonId]) !== place) rememberPlace(browserStorage, place);
      }
      setMissing(list.filter((_, i) => !targets[i]).join(' '));
      if (targets.every(Boolean)) clearInterval(timer);
    };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    // Parts of a lazy block appear after this effect.
    const timer = setInterval(update, 500);
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { clearInterval(timer); cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, [ids]);
  // On a narrow screen the row scrolls sideways; show the button in it without moving the page.
  function show(button?: HTMLElement | null) {
    const row = nav.current!;
    row.scrollLeft = button ? button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2 : 0;
  }
  const marked = () => nav.current!.querySelector<HTMLElement>('[aria-current]');
  // The focus of a keyboard reader can scroll the page and so change the part; the focused button stays in view, and the marked one returns when the focus leaves the row.
  useLayoutEffect(() => show(nav.current!.querySelector<HTMLElement>(':focus-visible') ?? marked()), [current]);
  return <nav ref={nav} className="lesson-outline" aria-label="В этом уроке" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) show(marked()); }}><span>В этом уроке</span>{items.map((item, i) => <button key={item.id} type="button" disabled={missing.split(' ').includes(item.id)} aria-current={current === i ? 'location' : undefined}
    onFocus={event => { if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget); }} onClick={() => { focusLessonSection(item.id); setCurrent(i); }}>{item.label}</button>)}</nav>;
}
