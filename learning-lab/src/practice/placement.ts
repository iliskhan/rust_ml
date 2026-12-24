import { lessonTitle } from '../lessonList.ts';
import chapters from './placement.json' with { type: 'json' };

/** Stable topic IDs; chapter positions are UI locators, never database identities. */
export const practiceChapterIds: Record<string, string[]> = chapters;
export const practiceChapter = (lessonId: string, index: number) => practiceChapterIds[lessonId]?.[index];

export const practiceLessonLabels: Record<string, string> = {
  math: 'Математические основания',
  neuron: 'Нейрон и слои', loss: 'Функции потерь', backprop: 'Обратный проход',
  optimizers: 'Оптимизаторы', network: lessonTitle('network'), architectures: lessonTitle('architectures'),
  transformer: 'Transformer по шагам', advanced: lessonTitle('advanced'),
  frontiers: lessonTitle('frontiers'), vae: 'VAE', gan: 'GAN',
  diffusion: 'Diffusion', gnn: 'GNN', rl: 'Обучение с подкреплением',
};
