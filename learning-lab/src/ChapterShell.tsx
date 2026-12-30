import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { courseMain } from './courseMain';
import { LearningActivity } from './learning-context';
import { lessonRoute, topicChapter } from './lesson-routing';
import { PracticeSection } from './practice/PracticeCloudProvider';
import { practiceChapter } from './practice/placement';
import './chapter-shell.css';

/** After a button has opened another chapter: the focus and the page go to its heading. */
export function focusChapter(heading: RefObject<HTMLHeadingElement | null>) {
  requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }); });
}

type PickerProps = { titles: string[]; subtitles?: string[]; chapter: number; onChange: (chapter: number) => void };
/** The experiments from `from` to `to` − 1. */
type ExperimentGroup = { title?: string; from: number; to: number };

function ChapterList({ label, titles, subtitles, groups, chapter, onChange }: PickerProps & { label: string; groups?: ExperimentGroup[] }) {
  const listId = useId(), options = titles.map((title, i) => <option key={title} value={i}>{i + 1}. {title}{subtitles && ` — ${subtitles[i]}`}</option>);
  return <label className="chapter-list" htmlFor={listId}>{label}<select id={listId} value={chapter} onChange={event => onChange(Number(event.target.value))}>{groups?.[0].title ? groups.map(({ title, from, to }) => <optgroup key={title} label={title}>{options.slice(from, to)}</optgroup>) : options}</select></label>;
}

/** The chapters of a lesson: buttons, and one list on a phone. */
export function ChapterPicker({ titles, subtitles, chapter, onChange }: PickerProps) {
  return <>
    <nav className="chapter-tabs button-row" aria-label="Главы урока">{titles.map((title, i) => <button key={title} type="button" title={subtitles?.[i]} aria-pressed={chapter === i} aria-current={chapter === i ? 'step' : undefined} onClick={() => onChange(i)}>{i + 1}. {title}</button>)}</nav>
    <ChapterList label="Главы урока" titles={titles} subtitles={subtitles} chapter={chapter} onChange={onChange} />
  </>;
}

/** Separate experiments: each button says what is inside. The list folds into one row when the address names an experiment and after a choice. */
function ExperimentPicker({ lessonId, titles, subtitles, groups, chapter, onChange }: PickerProps & { lessonId: string; groups: ExperimentGroup[] }) {
  const id = useId(), row = useRef<HTMLElement>(null), named = topicChapter(lessonId, lessonRoute(window.location.hash).topicId);
  const [open, setOpen] = useState(named < 0), [folded, setFolded] = useState(named);
  if (named >= 0 && named !== folded) { setFolded(named); setOpen(false); }
  // The focus moves to the row first, because the pressed button disappears with the list.
  const choose = (next: number) => { row.current?.focus(); setOpen(false); onChange(next); };
  return <>
    <details className="experiment-list" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary ref={row}><span>Опыт {chapter + 1} из {titles.length}: {titles[chapter]} · </span>Все опыты</summary>
      <nav aria-label="Опыты урока">{groups.map(({ title, from, to }) => <div key={from} role={title && 'group'} aria-labelledby={title && `${id}-${from}`}>
        {title && <p id={`${id}-${from}`}>{title}</p>}
        {titles.slice(from, to).map((name, k) => { const i = from + k; return <button key={name} type="button" aria-pressed={chapter === i} aria-current={chapter === i ? 'step' : undefined} onClick={() => choose(i)}><strong>{i + 1}. {name}</strong> <span>{subtitles?.[i]}</span></button>; })}
      </div>)}</nav>
    </details>
    <ChapterList label="Опыты урока" titles={titles} subtitles={subtitles} groups={groups} chapter={chapter} onChange={onChange} />
  </>;
}

/**
 * A lesson with chapters: picker, heading, chapters, main idea, practice and the way on.
 * `children` has one entry per chapter in the order of `titles`. All of them stay mounted, and a hidden one is not active, so its film pauses.
 * `chapter`, `onChange` and `heading` come from useCourseSection. The heading shows the subtitle, or the title when there are no subtitles.
 * `experiments` is for a lesson of separate experiments: their groups in the picker, the word «Опыт», and both names in the heading.
 */
export function ChapterShell({ lessonId, titles, subtitles, experiments, chapter, onChange, heading, children }: PickerProps & {
  lessonId: string; experiments?: ExperimentGroup[]; heading: RefObject<HTMLHeadingElement | null>; children: ReactNode[];
}) {
  const count = titles.length, main = courseMain[lessonId]?.[chapter];
  const move = (next: number) => { onChange(next); focusChapter(heading); };
  return <div className="chapter-shell" data-more-chapters={chapter < count - 1 ? '' : undefined}>
    {experiments
      ? <ExperimentPicker lessonId={lessonId} titles={titles} subtitles={subtitles} groups={experiments} chapter={chapter} onChange={onChange} />
      : <ChapterPicker titles={titles} subtitles={subtitles} chapter={chapter} onChange={onChange} />}
    <p className="chapter-number">{experiments ? 'Опыт' : 'Глава'} {chapter + 1} из {count}</p>
    <h2 className="chapter-title" tabIndex={-1} ref={heading}>{experiments && `${titles[chapter]}: `}{(subtitles ?? titles)[chapter]}</h2>
    {children.map((child, i) => <div key={titles[i]} hidden={chapter !== i}><LearningActivity active={chapter === i}>{child}</LearningActivity></div>)}
    {main && <p className="chapter-main"><strong>Главное.</strong> {main}</p>}
    <PracticeSection lessonId={lessonId} topicId={practiceChapter(lessonId, chapter)} />
    <div className="chapter-actions button-row">
      {chapter < count - 1 && <button type="button" className="primary" onClick={() => move(chapter + 1)}>Дальше: {titles[chapter + 1]} · {chapter + 2}{'\u00a0'}из{'\u00a0'}{count}{'\u00a0'}→</button>}
      {chapter > 0 && <button type="button" onClick={() => move(chapter - 1)}>←{'\u00a0'}{titles[chapter - 1]}</button>}
    </div>
  </div>;
}
