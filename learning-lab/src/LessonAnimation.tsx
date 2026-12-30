import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { useLearningActive } from './learning-context'
import { focusLessonSection } from './LessonOutline'
import { Exercise, TableScroll } from './ui'
import { answerFeedback, chapterFrame, crossesAnimationQuestion, leaveFullscreen } from './animationInteraction'
import { optionOrder } from './optionOrder'
import type { AnimationExampleControls } from './useAnimationExample'
import './backprop-animation.css'

export type AnimationQuestion = { question: string; options: string[]; correct: number; explanation: string }

export function LessonAnimation({ videoRef, title, label, description, media, chapters, children, target, jumpLabel, question, practice, example, onPlayback, className = '' }: {
  videoRef: RefObject<HTMLVideoElement | null>
  title: string; label: string; description: ReactNode; media: string
  chapters: { title: string; start: number; frame: number }[]
  children: ReactNode; target: string; jumpLabel: string; className?: string
  question: AnimationQuestion & { time: number }; practice: AnimationQuestion
  example: AnimationExampleControls
  onPlayback?: () => void
}) {
  const active = useLearningActive()
  const id = useId()
  const [failed, setFailed] = useState(false)
  const [chapter, setChapter] = useState(0)
  const [questionOpen, setQuestionOpen] = useState(false)
  const [answer, setAnswer] = useState<number | null>(null)
  const [playMessage, setPlayMessage] = useState('')
  const [cue, setCue] = useState('')
  const [ended, setEnded] = useState<false | 'focus' | 'status'>(false)
  const [serviceOpen, setServiceOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const [started, setStarted] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const previousTime = useRef(0)
  const questionArmed = useRef(true)
  const questionHeading = useRef<HTMLHeadingElement>(null)
  const fallbackButton = useRef<HTMLButtonElement>(null)
  const focusFallback = useRef(false)
  const endPanel = useRef<HTMLDivElement>(null)
  const mediaBase = `${import.meta.env.BASE_URL}animations/${media}/`

  function seeked(time: number) {
    previousTime.current = time
    setQuestionOpen(false)
    if (time < question.time) {
      questionArmed.current = true
      setAnswer(null)
    }
  }

  const readLength = () => setSeconds(Math.round(videoRef.current?.duration || 0))

  /** The question belongs to the playback, so it closes with the video; focus must not stay in the removed panel. */
  function showFallback() {
    focusFallback.current = questionHeading.current?.parentElement?.contains(document.activeElement) ?? false
    setQuestionOpen(false)
    setEnded(false)
    setServiceOpen(true)
    setFailed(true)
  }

  function continueVideo() {
    setOpened(true)
    videoRef.current?.focus()
    setQuestionOpen(false)
    setPlayMessage('')
    videoRef.current?.play().catch((error: DOMException) => { if (error.name === 'NotAllowedError') setPlayMessage('Продолжите кнопкой воспроизведения в самом видео.') })
  }

  function playAgain() {
    if (videoRef.current) videoRef.current.currentTime = 0
    continueVideo()
  }

  // The button is inside a details element, which must be open before the button can take the focus.
  useEffect(() => {
    if (failed && focusFallback.current) fallbackButton.current?.focus()
  }, [failed])

  useEffect(() => {
    if (ended === 'focus') endPanel.current?.focus()
  }, [ended])

  useEffect(() => {
    // A refused file can report its error before React listens to it.
    if (videoRef.current?.error) { showFallback(); return }
    readLength()
    const tracks = videoRef.current?.textTracks
    const track = tracks?.[0]
    if (!tracks || !track) return
    const showCue = () => setCue((track.activeCues?.[0] as VTTCue | undefined)?.text ?? '')
    // «Off» in the captions menu of the player disables the track, and a disabled track has no active cue.
    const keepReading = () => { if (track.mode === 'disabled') track.mode = 'hidden' }
    keepReading()
    showCue()
    track.addEventListener('cuechange', showCue)
    tracks.addEventListener('change', keepReading)
    return () => {
      track.removeEventListener('cuechange', showCue)
      tracks.removeEventListener('change', keepReading)
    }
  }, [videoRef, failed])

  useEffect(() => {
    if (questionOpen) {
      questionHeading.current?.focus({ preventScroll: true })
      questionHeading.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [questionOpen])

  useEffect(() => {
    if (!active) videoRef.current?.pause()
  }, [active, videoRef])

  useEffect(() => {
    const video = videoRef.current
    const pauseWhenHidden = () => { if (document.hidden) videoRef.current?.pause() }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden)
      video?.pause()
    }
  }, [videoRef, failed])

  const applyButton = <button type="button" onClick={() => { videoRef.current?.pause(); example.onApply(); focusLessonSection(target) }}>Применить числа ролика в лаборатории ↓</button>
  const jumpButton = <button type="button" onClick={() => { videoRef.current?.pause(); focusLessonSection(target) }}>{jumpLabel}</button>

  return <section className={`panel lesson-animation ${started ? 'film-started ' : ''}${className}`} aria-labelledby={`${id}-heading`}>
    <h3 id={`${id}-heading`}>{title}</h3>
    <details className="lesson-animation-context"><summary>Условия примера</summary><p id={`${id}-description`}>{description}</p></details>
    <div role="status">{failed && <p className="lesson-animation-fallback">Видео не удалось загрузить или воспроизвести. Весь пример доступен ниже в тексте и таблице; лаборатория продолжает работать.</p>}</div>
    {!failed && !opened && !started && <div className="stage film-start">
      <button type="button" className="primary" onClick={continueVideo}>▶ Смотреть ролик</button>
      <p>{seconds > 0 && `${seconds} с. `}Без звука. Один раз ролик остановится и задаст вопрос.</p>
      <p className="film-start-phone">Мелко? Откройте ролик во весь экран кнопкой плеера и поверните телефон.</p>
    </div>}
    {!failed && <video ref={videoRef} controls playsInline preload="metadata"
      src={`${mediaBase}${media}.mp4`}
      aria-label={label} aria-describedby={`${id}-description`}
      onError={showFallback}
      onLoadedMetadata={readLength}
      onFocus={() => setOpened(true)}
      onPlay={event => {
        if (event.currentTarget.currentTime < question.time && previousTime.current >= question.time) seeked(event.currentTarget.currentTime)
        previousTime.current = event.currentTarget.currentTime
        if (!active || document.hidden) event.currentTarget.pause()
        else { setStarted(true); setQuestionOpen(false); setEnded(false); setPlayMessage(''); onPlayback?.() }
      }}
      onSeeking={() => { setEnded(false); setStarted(true) }}
      onSeeked={event => seeked(event.currentTarget.currentTime)}
      onTimeUpdate={event => {
        const video = event.currentTarget
        setChapter(Math.max(0, chapters.filter(item => video.currentTime >= item.start).length - 1))
        if (questionArmed.current && crossesAnimationQuestion(previousTime.current, video.currentTime, question.time, !video.paused, video.seeking)) {
          questionArmed.current = false
          video.pause()
          void leaveFullscreen(document, video).then(() => { if (video.paused) setQuestionOpen(true) })
        }
        previousTime.current = video.currentTime
      }}
      onEnded={event => {
        const video = event.currentTarget
        void leaveFullscreen(document, video).then(() => { if (video.ended) setEnded(document.activeElement === video ? 'focus' : 'status') })
      }}>
      <track kind="captions" src={`${mediaBase}captions.ru.vtt`} srcLang="ru" label="Русские субтитры" />
      Ваш браузер не поддерживает видео. Прочитайте текст и таблицу ниже.
    </video>}
    {!failed && <p className="film-caption" aria-hidden="true">{cue}</p>}
    {ended && <div className="film-end" ref={endPanel} role="group" aria-labelledby={`${id}-end`} tabIndex={-1}>
      <p id={`${id}-end`}>Ролик закончился. Что дальше:</p>
      <div className="button-row">{applyButton}{jumpButton}<button type="button" onClick={playAgain}>Посмотреть ещё раз</button></div>
    </div>}
    {questionOpen && <section className="lesson-animation-question" aria-labelledby={`${id}-question`}>
      <p className="eyebrow">Пауза перед объяснением</p>
      <h4 id={`${id}-question`} ref={questionHeading} tabIndex={-1}>{question.question}</h4>
      <div className="button-row">{optionOrder(question.options).map(index => <button key={question.options[index]} type="button" aria-pressed={answer === index} onClick={() => setAnswer(index)}>{question.options[index]}</button>)}</div>
      <div role="status">{answer !== null && <p className={answer === question.correct ? 'feedback-correct' : 'feedback-retry'}>{answerFeedback(question, answer)}</p>}</div>
      <button type="button" onClick={continueVideo}>{answer === null ? 'Пропустить вопрос и продолжить' : 'Продолжить видео'}</button>
      <p className="note">Это пробный прогноз: он не меняет прогресс или оценки. Можно продолжить и без ответа.</p>
    </section>}
    <div role="status">{(playMessage || ended === 'status') && <p>{playMessage || 'Ролик закончился. Что делать дальше — сразу под видео.'}</p>}</div>
    <nav className="lesson-animation-chapters" aria-label="Шаги анимации">
      <p className="film-step-now" aria-hidden="true">{chapter + 1}. {chapters[chapter].title}</p>
      {chapters.map((item, index) => <button key={item.title} type="button" disabled={failed}
        aria-current={chapter === index ? 'step' : undefined}
        onClick={() => {
          const video = videoRef.current
          if (!video) return
          const frame = chapterFrame(item, question.time)
          video.pause()
          video.currentTime = frame
          seeked(frame)
          setChapter(index)
          setStarted(true)
        }}><span>{index + 1}</span><span className="film-step-title">. {item.title}</span></button>)}
    </nav>
    <details onToggle={event => { if (event.currentTarget.open) videoRef.current?.pause() }}>
      <summary>Текст и числа: тот же пример без видео</summary>
      <TableScroll label="Текст и числа">{children}</TableScroll>
    </details>
    <details onClick={() => videoRef.current?.pause()}>
      <summary>Новый случай: проверьте себя на других условиях</summary>
      <p className="note">Отдельный тренировочный пример после разбора. Ответ и объяснение появятся после вашего выбора; эта попытка не отправляется на сервер и не выдаёт зачёт.</p>
      <Exercise {...practice} eyebrow="Новый случай" />
    </details>
    <div className="button-row">
      {applyButton}
      <button type="button" hidden={!example.canRestore} onClick={() => { videoRef.current?.pause(); flushSync(example.onRestore); focusLessonSection(target) }}>Вернуть мои настройки</button>
    </div>
    <details className="film-service" open={serviceOpen} onToggle={event => setServiceOpen(event.currentTarget.open)}><summary>Помощь с видео</summary>
      <button ref={fallbackButton} type="button" onClick={() => {
        if (failed) { setChapter(0); seeked(0); setFailed(false) } else { videoRef.current?.pause(); showFallback() }
      }}>{failed ? 'Повторить загрузку видео' : 'Видео не запускается?'}</button>
      <details><summary>Просмотр и возврат настроек</summary><p className="note">Видео без озвучки, субтитры включаются в плеере. Запуск вручную; главы открываются на паузе. Просмотр не засчитывает освоение. Первое применение сохраняет ваши настройки; повторное не перезаписывает копию. Возврат может отменить обучение, сделанное после применения, и оставляет автообучение на паузе.</p></details>
    </details>
    <div className="button-row">{jumpButton}</div>
  </section>
}
