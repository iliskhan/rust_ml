import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chapterTopic, explanationAnchor, explanationHref, lessonRoute, rememberPlace, topicChapter } from './lesson-routing';
import { focusLessonSection } from './LessonOutline';
import { lessonTitle } from './lessonList';
import { browserStorage } from './practice/local-progress';

/** A topic link opens its chapter and moves to the heading. A tab change only rewrites the address, marked with `tab` in history.state. */
export function useCourseSection(lessonId: string, defaultSection = 0) {
  const initial = lessonRoute(window.location.hash);
  const [section, setSection] = useState(() => initial.lessonId === lessonId && topicChapter(lessonId, initial.topicId) >= 0 ? topicChapter(lessonId, initial.topicId) : defaultSection);
  const [request, setRequest] = useState(initial.lessonId === lessonId && initial.topicId && window.history?.state?.tab !== true ? 1 : 0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const apply = (event: Event) => {
      const route = lessonRoute(window.location.hash), next = topicChapter(lessonId, route.topicId);
      if (route.lessonId !== lessonId) return;
      if (next < 0) {
        // A plain link to a lesson that was open before shows its last chapter, so the address and the last place must name it.
        if (!route.topicId && section !== defaultSection) choose(section);
        return;
      }
      setSection(next);
      // Back to an address that a tab wrote must not jump. openExplanation sends its own event for a link to the open chapter: that is a click, so it moves.
      if (window.history.state?.tab !== true || !event.isTrusted) setRequest(value => value + 1);
    };
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [lessonId, section]);
  useLayoutEffect(() => {
    if (!request) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    return () => cancelAnimationFrame(frame);
  }, [request]);
  // Without a list of dependencies: the shell renders every lesson when it opens another one, and then the title of this lesson needs its chapter again.
  useEffect(() => {
    // In #optimizers and #architectures the heading is the same for all chapters.
    if (!heading.current || heading.current.closest('[hidden]') || ['optimizers', 'architectures'].includes(lessonId)) return;
    document.title = `${heading.current.textContent} · ${lessonTitle(lessonId).split(':')[0]} · RustML`;
  });
  function choose(next: number) {
    setSection(next);
    const topic = chapterTopic(lessonId, next);
    // In #optimizers the film example calls this setter too, so a call does not mean that the reader chose a chapter.
    if (!topic || lessonId === 'optimizers' || lessonRoute(window.location.hash).lessonId !== lessonId) return;
    const href = explanationHref(lessonId, topic);
    window.history.replaceState({ ...window.history.state, tab: true }, '', href);
    rememberPlace(browserStorage, href);
  }
  return [section, choose, heading, request] as const;
}

/** Static lessons can arrive after lazy loading; focus their existing anchors when ready. */
export function useExplanationAnchor() {
  useEffect(() => {
    let observer: MutationObserver | undefined;
    let frame = 0;
    function apply() {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      const route = lessonRoute(window.location.hash), anchor = explanationAnchor(route.lessonId, route.topicId);
      if (!anchor) return;
      const focus = () => {
        const target = document.getElementById(anchor);
        if (!target || target.closest('[hidden]')) return false;
        for (let parent: HTMLElement | null = target; parent; parent = parent.parentElement) {
          if (parent instanceof HTMLDetailsElement) parent.open = true;
        }
        // This block is a closed <details>: open it and focus its summary, which is its heading.
        const summary = anchor === 'boundary-lesson-diagnostics' ? target.querySelector('summary') : null;
        if (summary) (summary.parentElement as HTMLDetailsElement).open = true;
        observer?.disconnect();
        frame = requestAnimationFrame(() => { focusLessonSection(anchor); summary?.focus({ preventScroll: true }); });
        return true;
      };
      if (!focus()) { observer = new MutationObserver(focus); observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
    }
    apply();
    window.addEventListener('hashchange', apply);
    return () => { observer?.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('hashchange', apply); };
  }, []);
}
