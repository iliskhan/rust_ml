import { useRef, type SyntheticEvent } from 'react';
import { TopicAnimation, type TopicFilm } from './TopicAnimation';
import { useAnimationExample, type AnimationExampleControls } from './useAnimationExample';
import { lesson as vaeposterior } from '../animations/vaeposterior/fixture.json';
import { lesson as vaeelbo } from '../animations/vaeelbo/fixture.json';
import { lesson as vaetraining } from '../animations/vaetraining/fixture.json';
import { lesson as vaegeneration } from '../animations/vaegeneration/fixture.json';
import { lesson as ganforward } from '../animations/ganforward/fixture.json';
import { lesson as ganobjectives } from '../animations/ganobjectives/fixture.json';
import { lesson as gantraining } from '../animations/gantraining/fixture.json';
import { lesson as gandiversity } from '../animations/gandiversity/fixture.json';
import { lesson as diffusionforward } from '../animations/diffusionforward/fixture.json';
import { lesson as diffusiontraining } from '../animations/diffusiontraining/fixture.json';
import { lesson as diffusionreverse } from '../animations/diffusionreverse/fixture.json';
import { lesson as diffusionsampling } from '../animations/diffusionsampling/fixture.json';
import { lesson as diffusionguidance } from '../animations/diffusionguidance/fixture.json';
import { lesson as gnnadjacency } from '../animations/gnnadjacency/fixture.json';
import { lesson as gnnmessage } from '../animations/gnnmessage/fixture.json';
import { lesson as gnntraining } from '../animations/gnntraining/fixture.json';
import { lesson as gnndepth } from '../animations/gnndepth/fixture.json';
import { lesson as gnnvariants } from '../animations/gnnvariants/fixture.json';
import { lesson as rltransition } from '../animations/rltransition/fixture.json';
import { lesson as rlbellman } from '../animations/rlbellman/fixture.json';
import { lesson as rlqlearning } from '../animations/rlqlearning/fixture.json';
import { lesson as rlpolicy } from '../animations/rlpolicy/fixture.json';

const films = { vaeposterior, vaeelbo, vaetraining, vaegeneration, ganforward, ganobjectives, gantraining, gandiversity, diffusionforward, diffusiontraining, diffusionreverse, diffusionsampling, diffusionguidance, gnnadjacency, gnnmessage, gnntraining, gnndepth, gnnvariants, rltransition, rlbellman, rlqlearning, rlpolicy };
export type GenerativeFilmSlug = keyof typeof films;

/** Ordinary laboratory controls pause every film in this course, including a hidden chapter. */
export function pauseCourseFilms(event: SyntheticEvent<HTMLElement>) {
  if ((event.target as Element).closest('.lesson-animation')) return;
  event.currentTarget.querySelectorAll('video').forEach(video => video.pause());
}

/** Films over one shared state take one useAnimationExample, so «Вернуть мои настройки» never restores another film's numbers. */
export function SharedTopicFilm({ slug, example, onPlayback }: { slug: GenerativeFilmSlug; example: AnimationExampleControls; onPlayback?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  return <TopicAnimation film={films[slug] as TopicFilm} videoRef={videoRef} example={example} onPlayback={onPlayback} />;
}

export function GenerativeTopicFilm<T>({ slug, current, update, fixed, onPlayback }: {
  slug: GenerativeFilmSlug; current: T; update: (value: T) => void; fixed: NoInfer<T>; onPlayback?: () => void;
}) {
  const example = useAnimationExample(current, update, fixed);
  return <SharedTopicFilm slug={slug} example={example} onPlayback={onPlayback} />;
}
