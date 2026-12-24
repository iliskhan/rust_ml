/** Seeking is exploration: only uninterrupted playback crosses a question. */
export function crossesAnimationQuestion(previous: number, current: number, checkpoint: number, playing: boolean, seeking: boolean) {
  return playing && !seeking && previous < checkpoint && current >= checkpoint
}

/** The question is outside the video, so the native fullscreen would hide it. An iPhone has its own fullscreen of the video element. */
export async function leaveFullscreen(doc: Pick<Document, 'fullscreenElement' | 'exitFullscreen'>, video: object) {
  const phone = video as { webkitDisplayingFullscreen?: boolean; webkitExitFullscreen?: () => void }
  if (doc.fullscreenElement) await doc.exitFullscreen().catch(() => {})
  else if (phone.webkitDisplayingFullscreen) phone.webkitExitFullscreen?.()
}

/** A chapter button before the answer opens the film just ahead of the question, so playback from there always asks it. */
export function chapterFrame(chapter: { start: number; frame: number }, questionTime: number) {
  return chapter.start < questionTime ? Math.min(chapter.frame, questionTime - .05) : chapter.frame
}

/** The explanation gives only the reason, so a wrong answer also names the correct option, unless the reason opens with it («Нет, …»). */
export function answerFeedback({ options, correct, explanation }: { options: string[]; correct: number; explanation: string }, answer: number) {
  if (answer === correct) return `Верно. ${explanation}`
  const option = options[correct].replace(/\.$/, '')
  return `Разберём ответ. ${explanation.startsWith(`${option},`) ? '' : `Правильный ответ: «${option}». `}${explanation}`
}

/** Reapplying a film must keep the original, independently editable lab snapshot. */
export function saveAnimationSettings<T>(saved: T | null, current: T): T {
  return saved === null ? structuredClone(current) : saved
}

/**
 * Several films of one course replace one shared state. A film applied over another film's numbers must not take them for the learner's own:
 * the copy is the last state that was not the film's. `compared` leaves out what does not make a state the learner's own, such as a selection.
 */
export function createSharedFilmCopy<T>(film: T, compared: (value: T) => unknown = value => value) {
  const same = (a: T, b: T) => JSON.stringify(compared(a)) === JSON.stringify(compared(b))
  let own: T | null = null, returned: T | null = null
  return {
    apply(current: T): T {
      if (own === null || !same(current, film)) own = structuredClone(current)
      returned = null
      return structuredClone(film)
    },
    /** `before` is the state in which this film was applied. */
    restore(before: T, current: T): T {
      // Another film has already returned this state, so later work on it stays.
      const value = same(before, film) ? own ?? current : returned && same(before, returned) ? current : before
      own = null
      returned = structuredClone(value)
      return value
    },
  }
}
