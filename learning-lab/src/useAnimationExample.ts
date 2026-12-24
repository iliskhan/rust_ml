import { useRef, useState } from 'react'
import { saveAnimationSettings } from './animationInteraction'

export type AnimationExampleControls = { onApply: () => void; onRestore: () => void; canRestore: boolean }

/** `apply` lets a second film of the same lesson set its own numbers and share the one snapshot of the learner's settings. */
export function useAnimationExample<T>(current: T, update: (value: T) => void, example: NoInfer<T>): AnimationExampleControls & { apply: (value: T) => void } {
  const saved = useRef<T | null>(null)
  const [canRestore, setCanRestore] = useState(false)
  function apply(value: T) {
    saved.current = saveAnimationSettings(saved.current, current)
    setCanRestore(true)
    update(structuredClone(value))
  }
  return {
    canRestore,
    apply,
    onApply: () => apply(example),
    onRestore() {
      if (saved.current === null) return
      update(structuredClone(saved.current))
      saved.current = null
      setCanRestore(false)
    },
  }
}
