import { useId, type ReactNode, type RefObject } from 'react';
import { courseMain } from './courseMain';
import { LearningActivity } from './learning-context';
import { PracticeSection } from './practice/PracticeCloudProvider';
import { practiceChapter } from './practice/placement';
import './chapter-shell.css';

/** After a button has opened another chapter: the focus and the page go to its heading. */
export function focusChapter(heading: RefObject<HTMLHeadingElement | null>) {
  requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }); });
}

/** The chapters of a lesson: buttons, and one list on a phone. */
export function ChapterPicker({ titles, subtitles, chapter, onChange }: { titles: string[]; subtitles?: string[]; chapter: number; onChange: (chapter: number) => void }) {
  const listId = useId();
  return <>
    <nav className="chapter-tabs button-row" aria-label="Главы урока">{titles.map((title, i) => <button key={title} type="button" title={subtitles?.[i]} aria-pressed={chapter === i} aria-current={chapter === i ? 'step' : undefined} onClick={() => onChange(i)}>{i + 1}. {title}</button>)}</nav>
    <label className="chapter-list" htmlFor={listId}>Главы урока<select id={listId} value={chapter} onChange={event => onChange(Number(event.target.value))}>{titles.map((title, i) => <option key={title} value={i}>{i + 1}. {title}{subtitles && ` — ${subtitles[i]}`}</option>)}</select></label>
  </>;
}

/**
 * A lesson with chapters: picker, heading, chapters, main idea, practice and the way on.
 * `children` has one entry per chapter in the order of `titles`. All of them stay mounted, and a hidden one is not active, so its film pauses.
 * `chapter`, `onChange` and `heading` come from useCourseSection. The heading shows the subtitle, or the title when there are no subtitles.
 */
export function ChapterShell({ lessonId, titles, subtitles, chapter, onChange, heading, children }: {
  lessonId: string; titles: string[]; subtitles?: string[]; chapter: number;
  onChange: (chapter: number) => void; heading: RefObject<HTMLHeadingElement | null>; children: ReactNode[];
}) {
  const count = titles.length, main = courseMain[lessonId]?.[chapter];
  const move = (next: number) => { onChange(next); focusChapter(heading); };
  return <div className="chapter-shell" data-more-chapters={chapter < count - 1 ? '' : undefined}>
    <ChapterPicker titles={titles} subtitles={subtitles} chapter={chapter} onChange={onChange} />
    <p className="chapter-number">Глава {chapter + 1} из {count}</p>
    <h2 className="chapter-title" tabIndex={-1} ref={heading}>{(subtitles ?? titles)[chapter]}</h2>
    {children.map((child, i) => <div key={titles[i]} hidden={chapter !== i}><LearningActivity active={chapter === i}>{child}</LearningActivity></div>)}
    {main && <p className="chapter-main"><strong>Главное.</strong> {main}</p>}
    <PracticeSection lessonId={lessonId} topicId={practiceChapter(lessonId, chapter)} />
    <div className="chapter-actions button-row">
      {chapter < count - 1 && <button type="button" className="primary" onClick={() => move(chapter + 1)}>Дальше: {titles[chapter + 1]} · {chapter + 2}{'\u00a0'}из{'\u00a0'}{count}{'\u00a0'}→</button>}
      {chapter > 0 && <button type="button" onClick={() => move(chapter - 1)}>←{'\u00a0'}{titles[chapter - 1]}</button>}
    </div>
  </div>;
}
