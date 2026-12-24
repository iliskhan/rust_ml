import { useRef, type SyntheticEvent } from 'react';
import { TopicAnimation, type TopicFilm } from './TopicAnimation';
import { useAnimationExample } from './useAnimationExample';
import { lesson as clip, state as clipState } from '../animations/clip/fixture.json';
import { lesson as flowmatching, state as flowmatchingState } from '../animations/flowmatching/fixture.json';
import { lesson as superposition, state as superpositionState } from '../animations/superposition/fixture.json';
import { lesson as egnn, state as egnnState } from '../animations/egnn/fixture.json';
import { lesson as neuralfield, state as neuralfieldState } from '../animations/neuralfield/fixture.json';
import { lesson as dpo, state as dpoState } from '../animations/dpo/fixture.json';
import { lesson as qlora, state as qloraState } from '../animations/qlora/fixture.json';
import { lesson as speculative, state as speculativeState } from '../animations/speculative/fixture.json';
import { lesson as longcontext, state as longcontextState } from '../animations/longcontext/fixture.json';
import { lesson as jepa, state as jepaState } from '../animations/jepa/fixture.json';
import { lesson as maskedtext, state as maskedtextState } from '../animations/maskedtext/fixture.json';
import { lesson as kan, state as kanState } from '../animations/kan/fixture.json';
import { lesson as vittraining, state as vittrainingState } from '../animations/vittraining/fixture.json';
import { lesson as moetraining, state as moetrainingState } from '../animations/moetraining/fixture.json';
import { lesson as ssmtraining, state as ssmtrainingState } from '../animations/ssmtraining/fixture.json';
import { lesson as imagedenoisertraining, state as imagedenoisertrainingState } from '../animations/imagedenoisertraining/fixture.json';
const fixtures = {
  clip: { lesson: clip, state: clipState },
  flowmatching: { lesson: flowmatching, state: flowmatchingState },
  superposition: { lesson: superposition, state: superpositionState },
  egnn: { lesson: egnn, state: egnnState },
  neuralfield: { lesson: neuralfield, state: neuralfieldState },
  dpo: { lesson: dpo, state: dpoState },
  qlora: { lesson: qlora, state: qloraState },
  speculative: { lesson: speculative, state: speculativeState },
  longcontext: { lesson: longcontext, state: longcontextState },
  jepa: { lesson: jepa, state: jepaState },
  maskedtext: { lesson: maskedtext, state: maskedtextState },
  kan: { lesson: kan, state: kanState },
  vittraining: { lesson: vittraining, state: vittrainingState },
  moetraining: { lesson: moetraining, state: moetrainingState },
  ssmtraining: { lesson: ssmtraining, state: ssmtrainingState },
  imagedenoisertraining: { lesson: imagedenoisertraining, state: imagedenoisertrainingState },
};
export type FrontierFilmSlug = keyof typeof fixtures;

/** The parent supplies its entire mutable state; repeated apply retains its first snapshot. */
export function useFrontierFilm<T>(slug: FrontierFilmSlug, current: T, update: (state: T) => void, onPlayback?: () => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fixture = fixtures[slug];
  const example = useAnimationExample(current, update, fixture.state as unknown as T);
  function pauseOnLabAction(event: SyntheticEvent) {
    if (event.target instanceof Element && !event.target.closest('.lesson-animation')) videoRef.current?.pause();
  }
  return {
    animation: <><TopicAnimation film={fixture.lesson satisfies TopicFilm} videoRef={videoRef} example={example} onPlayback={onPlayback} /><p id={fixture.lesson.target} className="lesson-anchor eyebrow" tabIndex={-1}>Ваш опыт</p></>,
    labEvents: { onClickCapture: pauseOnLabAction, onChangeCapture: pauseOnLabAction, onKeyDownCapture: pauseOnLabAction },
  };
}
