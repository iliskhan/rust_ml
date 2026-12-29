import type { ReactNode } from 'react';
import './lesson-picture.css';

/** Lines and filled shapes of one colour: 1 to 4 are the data colours --d1 to --d4, 0 is grey. */
const ink = (colour: 0 | 1 | 2 | 3 | 4, lines: string, solid = '') => <g className={colour ? `c${colour}` : undefined}>{lines && <path d={lines} />}{solid && <path className="solid" d={solid} />}</g>;
const dot = (x: number, y: number, r = 6) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
const dots = (points: [x: number, y: number][], r?: number) => points.map(([x, y]) => dot(x, y, r)).join('');
const box = (x: number, y: number, width: number, height = width) => `M${x} ${y}h${width}v${height}h${-width}z`;
const bell = (middle: number, width: number, height: number) => `M${Array.from({ length: 27 }, (_, i) => (i - 13) / 5).map(z => `${(middle + z * width).toFixed(1)} ${(80 - height * Math.exp(-z * z / 2)).toFixed(1)}`).join('L')}`;
/** Twelve points on the way from a circle (0) to noise (1). */
const cloud = (x: number, noise: number) => dots(Array.from({ length: 12 }, (_, i) => {
  const angle = i * Math.PI / 6, mix = (circle: number, scattered: number) => +(circle * (1 - noise) + scattered * noise).toFixed(1);
  return [x + mix(16 * Math.cos(angle), (i * .7549 % 1 - .5) * 44), 48 + mix(16 * Math.sin(angle), (i * .5698 % 1 - .5) * 76)] as [number, number];
}), 1.5);

const pictures: Record<string, ReactNode> = {
  neuron: <>{ink(1, 'M30 24L78 48', dot(30, 24, 8))}{ink(2, 'M30 72L78 48', dot(30, 72, 8))}{ink(4, 'M78 48H134M125 39l9 9-9 9', dot(78, 48, 13))}</>,
  // Answers, targets and the misses between them.
  loss: <>{ink(0, 'M20 84H140')}{ink(2, 'M44 56V26M80 36V66M116 22V56', dots([[44, 26], [80, 66], [116, 56]], 5))}{ink(4, '', dots([[44, 56], [80, 36], [116, 22]], 5))}</>,
  backprop: <>{ink(0, 'M28 32H132')}{ink(1, '', dots([[28, 32], [63, 32], [97, 32], [132, 32]], 7))}{ink(2, 'M134 66H26M38 54l-12 12 12 12')}</>,
  optimizers: <>{ink(0, 'M42 52a54 34 0 1 1 108 0a54 34 0 1 1-108 0zM66 52a30 18 0 1 1 60 0a30 18 0 1 1-60 0z')}{ink(2, 'M20 16L58 74L78 34L92 60')}{ink(4, '', dot(97, 52, 5))}</>,
  // The map of XOR: opposite corners belong to one class.
  network: <>{ink(0, `${box(44, 12, 72)}M84 12Q80 48 44 52M76 84Q80 48 116 44`)}{ink(2, '', dots([[60, 28], [100, 68]]))}{ink(1, '', dots([[100, 28], [60, 68]]))}</>,
  // One filter looks at a part of the image and gives one number.
  architectures: <>{ink(0, '', dots([0, 1, 2, 3].flatMap(i => [0, 1, 2, 3].map(j => [20 + j * 18, 21 + i * 18] as [number, number])), 1.5))}{ink(1, `${box(47, 12, 36)}M83 12L122 39M83 48L122 57`)}{ink(4, '', box(123, 39, 18))}</>,
  word2vec: <>{ink(1, 'M34 80L66 24M34 80L90 32', dots([[66, 24], [90, 32]], 5))}{ink(2, 'M34 80L134 70', dot(134, 70, 5))}{ink(0, '', dot(34, 80, 2))}</>,
  // The last token looks back at the others.
  transformer: <>{ink(1, 'M126 62Q111 40 96 62M126 62Q80-20 32 62')}{ink(2, 'M126 62Q96 10 64 62')}{ink(0, `${box(24, 66, 16)}${box(56, 66, 16)}${box(88, 66, 16)}`)}{ink(4, '', box(120, 66, 16))}</>,
  // Blocks one above another and a path around them.
  advanced: <>{ink(0, 'M66 90V6M57 15l9-9 9 9M66 86H124V20H70')}{ink(1, '', box(32, 65, 68, 12))}{ink(3, '', box(32, 46, 68, 12))}{ink(2, '', box(32, 27, 68, 12))}</>,
  frontiers: <>{ink(0, 'M36 20L118 50M36 48L118 20M36 76H118')}{ink(1, '', dots([[36, 20], [36, 48], [36, 76]]))}{ink(2, dots([[124, 52], [124, 18], [124, 76]]))}</>,
  // A long input goes through a narrow code and becomes long again.
  vae: <>{ink(1, 'M20 12L62 34V62L20 84z')}{ink(4, 'M140 12L98 34V62L140 84z')}{ink(2, '', dot(80, 48, 7))}</>,
  gan: <>{ink(0, 'M14 82H146')}{ink(4, bell(56, 15, 62))}{ink(2, bell(100, 17, 46))}</>,
  diffusion: <>{ink(0, '', cloud(37, 1))}{ink(3, '', cloud(85, .35))}{ink(1, '', cloud(130, 0))}</>,
  // Three neighbours send their numbers to one node.
  gnn: <>{ink(0, 'M30 22V74M96 48L132 22V74z', dots([[132, 22], [132, 74]], 7))}{ink(1, 'M30 22L62 48L30 74M62 48H96', dots([[30, 22], [30, 74], [96, 48]], 7))}{ink(4, '', dot(62, 48, 10))}</>,
  // The world of the lesson: from the lower left cell to the green one, past the violet one.
  rl: <>{ink(0, `${box(36, 15, 88, 66)}M58 15V81M80 15V81M102 15V81M36 37H124M36 59H124`)}{ink(4, '', box(102, 15, 22))}{ink(3, '', box(102, 37, 22))}{ink(2, 'M47 70V26H92M84 18l8 8-8 8')}</>,
};

export const hasPicture = (id: string): boolean => Object.hasOwn(pictures, id);

export function LessonPicture({ id }: { id: string }) {
  return hasPicture(id) ? <svg className="lesson-picture" viewBox="0 0 160 96" aria-hidden="true">{pictures[id]}</svg> : null;
}
