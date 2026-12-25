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

/** Names before the lessons were renamed: a returning reader still searches for them. */
export const formerPracticeLabels: Record<string, string> = {
  ...practiceLessonLabels, network: 'Сеть целиком', architectures: 'Семейства сетей',
  advanced: 'Новые архитектуры', frontiers: 'Новые механизмы и обучение',
};
