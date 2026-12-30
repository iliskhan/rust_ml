import type { ReactNode } from 'react';
import { useSettled } from './useSettled.ts';
import './lab-stage.css';

/**
 * The picture of a lab. A direct child of the lab's grid (.lab-grid, .vg-columns, .dc-columns), between the controls panel and the result panel.
 * `now` is only spoken; the visible line is a p.lab-now at the bottom of the controls panel.
 * `loose` is for a picture that makes the card taller than 14.5rem at 390 px (206 px without the padding): it stands first, but does not stick.
 */
export function LabStage({ now = '', loose, children }: { now?: string; loose?: boolean; children: ReactNode }) {
  const spoken = useSettled(now);
  return <div className={loose ? 'lab-stage lab-stage-loose' : 'lab-stage'}>
    {children}
    <p className="visually-hidden" role="status">{spoken}</p>
  </div>;
}
