import { chapterBase, chapterConcepts, chapterOpenings, chapterTraining, placeLink, type Place } from './chapterOpenings';
import { getConcept } from './concepts';
import { ConceptLink } from './learning-context';
import { openExplanation } from './lesson-routing';
import './advanced-architectures.css';

function PlaceLink({ place }: { place: Place }) {
  const { href, text } = placeLink(place);
  return <a href={href} onClick={openExplanation}>{text}</a>;
}

/** The text above a lab of «advanced» or «frontiers». */
export function ChapterOpening({ topic }: { topic: string }) {
  const { why, example, first } = chapterOpenings[topic], concepts = chapterConcepts(topic), base = chapterBase[topic] ?? [];
  return <section className="panel chapter-opening"><p>{why}</p><p><strong>Пример.</strong> {example}</p><p><strong>Сначала.</strong> {first}</p>
    {concepts.length + base.length > 0 && <div className="chapter-links"><strong>Пригодится:</strong>
      {concepts.map(id => <ConceptLink key={id} concept={id}>{getConcept(id)!.title.split(':')[0]}</ConceptLink>)}
      {base.map(place => <PlaceLink key={place[0]} place={place} />)}
    </div>}
  </section>;
}

/** The text below the lab. */
export function ChapterMain({ topic }: { topic: string }) {
  const training = chapterTraining[topic];
  return <><p className="chapter-main"><strong>Главное.</strong> {chapterOpenings[topic].main}</p>
    {training && <div className="chapter-links"><strong>Обучить похожую модель:</strong> <PlaceLink place={training} /></div>}</>;
}
