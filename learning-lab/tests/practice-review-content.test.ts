import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gradedFixtures, originalExercise, practiceTopics, practiceRelease } from '../src/practice/all-catalog.ts';
import { contractNotes, extraCases, quizExplanations } from '../src/practice/practice-overlays.ts';

const exercises=practiceTopics.flatMap(topic=>topic.exercises);
const byId=(id:string)=>{const found=exercises.find(exercise=>exercise.id===id);assert.ok(found,id);return found;};
const repeated=practiceTopics.filter(topic=>topic.exercises.some(exercise=>exercise.evidenceScope==='repeat'));
const bank=(exercise:typeof practiceTopics[number]['exercises'][number])=>gradedFixtures(exercise).map(f=>f.input).sort();
const quote=(value:string)=>`'${value.replaceAll("'","''")}'`;

test('review #10 preserves known banks and marks every repeated scope honestly',()=>{
  assert.equal(repeated.length,47);
  for(const topic of repeated)for(const exercise of topic.exercises){
    assert.equal(exercise.evidenceScope,'repeat',exercise.id);
    assert.deepEqual(bank(exercise),bank(topic.exercises[0]),exercise.id);
  }
  const sql=readFileSync(new URL('../supabase/migrations/202610230009_review_learning.sql',import.meta.url),'utf8');
  const keys=[...sql.matchAll(/^  \('([^']+)'\)/gm)].map(match=>match[1]);
  assert.deepEqual(keys.sort(),repeated.map(topic=>topic.id).sort());
  assert.ok(sql.includes(`r.release_key = '${practiceRelease}' and rt.topic_key is not null`));
  assert.match(sql,/bool_or\(coalesce\(a\.independent, false\)[\s\S]*?and not \(r\.release_key/);
  assert.match(sql,/bool_or\(coalesce\(a\.passed, false\)\) as passed/);
  assert.match(sql,/security_invoker = true/);
  assert.doesNotMatch(sql,/\b(update|delete|truncate|drop|alter)\b/i);
});

test('metadata corrections retain every immutable published statement, starter and fixture contract',()=>{
  const seed=readFileSync(new URL('../supabase/migrations/202610120003_anchor_content.sql',import.meta.url),'utf8');
  for(const topic of practiceTopics)for(const exercise of topic.exercises){
    assert.ok(seed.includes(`${quote(exercise.id)},`),exercise.id);
    assert.ok(seed.includes(`${quote(exercise.title)},${quote(exercise.prompt+'\n\n'+exercise.formula)}`),exercise.id+' published statement');
    const tests=JSON.stringify(exercise.fixtures.map(f=>({input:JSON.parse(f.input),output:JSON.parse(f.output)})));
    for(const help of [...exercise.hints,exercise.explanation])assert.ok(seed.includes(quote(help)),exercise.id+' hint or explanation');
    for(const language of ['python','javascript','rust'] as const){
      assert.ok(seed.includes(quote(exercise.starter[language])),exercise.id+'/'+language+' starter');
      // The two fit_standardizer solutions clamp a tiny scale since the review; contractNote tells the learner about it.
      if(!['concept.train-validation-test.guided','concept.train-validation-test.transfer-b'].includes(exercise.id))assert.ok(seed.includes(quote(exercise.solution[language])),exercise.id+'/'+language+' solution');
      assert.ok(seed.includes(quote(tests)),exercise.id+'/'+language+' fixtures');
    }
  }
});

test('overlays reach existing exercises and keep the published examples first',()=>{
  const keys=new Set(exercises.flatMap(exercise=>[exercise.id,exercise.topicId]));
  for(const overlay of [contractNotes,quizExplanations,extraCases])for(const key of Object.keys(overlay))assert.ok(keys.has(key),key);
  assert.equal(exercises.filter(exercise=>exercise.extraFixtures).length,243);
  for(const exercise of exercises){
    const cases=gradedFixtures(exercise);
    assert.deepEqual(cases.slice(0,exercise.fixtures.length),exercise.fixtures,exercise.id);
    assert.ok(cases.length<=4,exercise.id); // hard limit of grader/supervisor.mjs
    assert.equal(new Set(cases.map(f=>f.input)).size,cases.length,exercise.id+' repeats an example');
  }
  for(const exercise of exercises.filter(e=>e.topicId.startsWith('unit.architecture.')))assert.match(exercise.contractNote??'',/^Верните /,exercise.id);
});

test('a transfer brings at least one input that the guided exercise with the same function does not show',()=>{
  for(const topic of practiceTopics)for(const exercise of topic.exercises.filter(e=>e.mode==='transfer'&&!e.evidenceScope)){
    const seen=topic.exercises.filter(e=>e.mode==='guided'&&e.starter.python===exercise.starter.python).flatMap(gradedFixtures).map(f=>f.input);
    assert.ok(gradedFixtures(exercise).some(f=>!seen.includes(f.input)),exercise.id);
  }
});

test('a self-check prints neither the tracked explanation nor the first hint, and has no glued words',()=>{
  for(const {id,quiz,explanation,hints,formula} of exercises){
    assert.notEqual(quiz.explanation,explanation,id);
    assert.notEqual(quiz.explanation,quiz.options[quiz.correctIndex],id+' repeats the correct option');
    assert.ok(!explanation.includes(quiz.explanation),id+' shows a part of the tracked explanation');
    assert.ok(!quiz.explanation.includes(hints[0]),id+' hint'); // in the concept catalog hint 2 is the very fact that the self-check asks about
    for(const text of [quiz.question,...quiz.options,quiz.explanation])assert.doesNotMatch(text,/[а-яё]\d|—[а-яёa-z]|[a-z]{3}[ij]>/,id);
    // The panel hides a hint that repeats the visible formula; only the last hint may be hidden, or the next one stays locked.
    assert.ok(hints.slice(0,-1).every(hint=>hint!==formula),id+' formula hint');
  }
});

test('a self-check explains the wrong statement itself and is named like its exercise',()=>{
  for(const {id,title,quiz} of exercises){
    if(/найдите неверное утверждение/.test(quiz.question))assert.ok(quizExplanations[id],id+' falls back to an unrelated fact');
    const name=/^(?:Перенос|Контроль) [AB]/;
    assert.ok(!name.test(quiz.question)||title.startsWith(quiz.question.match(name)![0]),id+' has two names');
  }
});

test('a transfer with a shortened statement points to the exercise that holds the full one',()=>{
  const original=(id:string)=>originalExercise(practiceTopics.find(topic=>topic.id===byId(id).topicId)!,byId(id))?.id;
  assert.equal(original('unit.network.boundary.transfer-a'),'unit.network.boundary.guided');
  assert.equal(original('unit.network.boundary.guided'),undefined);
  assert.equal(original('unit.gnn.depth.transfer-a'),undefined); // it repeats the full contract itself
});

test('numbers quoted in the notes equal the reference solutions',()=>{
  const solve=(id:string,...input:unknown[])=>{ // authored reference only, never learner code
    const source=byId(id).solution.javascript;
    return new Function(source+';return '+source.match(/function (\w+)/)![1])()(...input);
  };
  const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<=1e-9,`${actual} != ${expected}`);
  for(const values of [[0,0,1],[5,5,1]])assert.equal(solve('concept.gaussian.transfer-a',values)[0].toFixed(4),'-0.9189');
  near(solve('unit.frontier.clip.transfer-a',[.7,-.3,.2,1.1])[0],solve('unit.frontier.clip.transfer-a',[1.1,.2,-.3,.7])[0]);
  near(solve('unit.frontier.kan.transfer-b',[.25,2,4,8])[0],5);near(solve('unit.frontier.kan.transfer-b',[.25,3,5,9])[0],6);
  assert.deepEqual(solve('unit.transformer.generation.guided',[.2,Math.log(3),Math.log(2),0],1,2,.55),[0,1,0,0]);
  assert.deepEqual(solve('unit.advanced.lora.transfer-b',[2,3,0,0,1]),[6,0,0]);
  assert.equal(solve('concept.tensor.transfer-b',[3,2],[1,1])[1],3);assert.equal(solve('concept.tensor.transfer-b',[2,3],[1,1])[1],4);
});

test('seed generation refuses to publish known repetition as independent and preserves published history',()=>{
  const seed=new URL('../supabase/migrations/202610120003_anchor_content.sql',import.meta.url);
  const before=readFileSync(seed,'utf8');
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('../supabase/generate-seed.mjs',import.meta.url))],{encoding:'utf8'});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Repeated examples cannot publish independent transfer/);
  assert.equal(readFileSync(seed,'utf8'),before);
});
