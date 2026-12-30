import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceTopics } from '../src/practice/all-catalog.ts';
import { codeRequirements, quizExplanations, quizMistakes, taskParts } from '../src/practice/practice-overlays.ts';

// The questions of the first four lessons: after the right answer a plain text, after a miss a text for the chosen option.
const lessons=['neuron','loss','backprop','optimizers'];
const exercises=practiceTopics.filter(topic=>lessons.includes(topic.lessonId)).flatMap(topic=>topic.exercises.map(exercise=>({...exercise,topic:topic.title})));
const byId=(id:string)=>{const found=exercises.find(exercise=>exercise.id===id);assert.ok(found,id);return found;};
const mistakes=(id:string)=>quizMistakes[id].filter(text=>text!==undefined);
const texts=(id:string)=>[quizExplanations[id],...mistakes(id)];
const number=(text:string)=>Number(text.replace('−','-').replace(',','.'));
const solve=(id:string,...input:unknown[])=>{ // authored reference only, never learner code
  const source=byId(id).solution.javascript;
  return new Function(source+';return '+source.match(/function (\w+)/)![1])()(...input);
};

// «(1 + 9) : 2 = 5»: signs, brackets and squares around plain numbers, at least two sides.
const term=String.raw`[(−]*\d+(?:,\d+)?[)²]*`,side=`${term}(?:(?: [+−:] |·)${term})*`;
const equation=new RegExp(`(?<![\\p{L}\\d(]|ln |[\\p{L}\\d)²](?: [+−:] |·))${side}(?: [=≈] ${side})+(?![\\p{L}\\d]|,\\d|·| [+−:] )`,'gu');
const equations=(text:string)=>[...text.matchAll(equation)].map(([found])=>found);
const value=(text:string):number=>new Function('return '+text.replace(/(\d+(?:,\d+)?)/g,digits=>digits.replace(',','.')).replaceAll('−','-').replaceAll('·','*').replaceAll(':','/').replaceAll('²','**2'))();
const holds=(text:string)=>text.split(/ (?=[=≈] )/).every((part,i,parts)=>!i||Math.abs(value(part.slice(2))-value(parts[0].replace(/^[=≈] /,'')))<=(part[0]==='≈'?.5*10**-(part.split(',')[1]?.length??0):1e-9));

test('every question of the first four lessons has a plain explanation and a text for each wrong option',()=>{
  const ids=exercises.map(exercise=>exercise.id);
  assert.equal(ids.length,33);
  assert.deepEqual(Object.keys(quizMistakes),ids);
  for(const {id,quiz} of exercises){
    assert.equal(quiz.explanation,quizExplanations[id],id);
    assert.equal(quizMistakes[id].length,quiz.options.length,id);
    quizMistakes[id].forEach((text,i)=>assert.equal(text===undefined,i===quiz.correctIndex,`${id} option ${i}`));
    assert.equal(new Set(texts(id)).size,quiz.options.length,id+' repeats a text');
    for(const text of texts(id)){assert.match(text!,/^\S.*\.$/,id);assert.doesNotMatch(text!,/\d\.\d|[а-яё]\d|—\S| {2}/,id);}
  }
});

test('an English word stands only in brackets, once, after the Russian one',()=>{
  // Names that the lesson itself uses; each must be a name of this very task.
  const names=['ReLU','tanh','MSE','Adam'];
  for(const {id,topic,formula,quiz} of exercises)for(const text of texts(id)){
    for(const [word] of text.replace(/\([^()]*\)/g,'').matchAll(/[A-Za-z]{3,}/g))assert.ok(names.includes(word)&&[topic,formula,quiz.question].join(' ').includes(word),`${id}: ${word}`);
    const terms=[...text.matchAll(/(.{0,2})\(([A-Za-z][^()]*[a-z]{2}[^()]*)\)/g)];
    for(const [,before] of terms)assert.match(before,/[а-яё] /,`${id}: ${text}`);
    assert.equal(new Set(terms.map(term=>term[2])).size,terms.length,id+' repeats a term');
  }
});

test('a text for a wrong option does not name the right one',()=>{
  const comma=(option:string)=>option.replace(/(\d*)\.(\d)/g,(_all,whole,digit)=>`${whole||0},${digit}`);
  for(const {id,quiz} of exercises){
    const right=comma(quiz.options[quiz.correctIndex]),numeric=/^−?[\d,]+$/.test(right);
    for(const text of mistakes(id)){
      if(numeric)for(const found of equations(text))assert.notEqual(value(found.split(/[=≈] /).at(-1)!),number(right),`${id}: ${found}`);
      else assert.ok(!text.includes(right),`${id}: ${text}`);
      assert.ok(!text.includes(quizExplanations[id]),id);
    }
  }
});

// Statements that are not written as an equation: the last number of the fragment is what the reference solution or the arithmetic gives.
const ln3=Math.log(3),sigmoid=(z:number)=>1/(1+Math.exp(-z));
const relu='unit.neuron.activation.relu.guided',activation='unit.neuron.activation.guided',sgd='unit.optimizer.sgd.transfer-b',adam='unit.optimizer.adam.transfer-b';
const firstStep=(grad:number,eps=.1)=>(1-solve(adam,1,0,0,grad,.1,.9,.999,1,eps)[0])/.1;
const dense=solve('unit.neuron.dense.guided',Array(4).fill([1,2]),Array(3).fill([1,2]),[0,0,0]);
const loss=(w:number)=>solve('unit.backprop.shared.guided',2,w,1).loss;
const surface=([x,y]:number[])=>(x*x+8*y*y)/2,bowl=([x,y]:number[])=>(3*x*x+12*y*y)/2;
const facts:[id:string,fragment:string,expected:number][]=[
  ['unit.neuron.affine.guided','Остаётся только смещение (bias): −3',solve('unit.neuron.affine.guided',[0,0],[7,8],-3)],
  ['unit.neuron.affine.transfer-b','взвешенная сумма выросла на 3',solve('unit.neuron.affine.transfer-b',[3],[3],1)-solve('unit.neuron.affine.transfer-b',[2],[3],1)],
  [relu,'производная, равен 1',solve(relu,5)[1]],[relu,'выход тоже вырастет на 1',solve(relu,6)[0]-solve(relu,5)[0]],
  [relu,'ReLU(5) = 5',solve(relu,5)[0]],[relu,'Наклон 0',solve(relu,-2)[1]],
  ['unit.neuron.activation.relu.transfer-a','производная там равна 0',solve(relu,-7)[1]],
  ['unit.neuron.activation.relu.transfer-b','наклон ReLU равен 0, справа — 1',solve(relu,1e-6)[1]],
  ['unit.neuron.activation.relu.transfer-b','(2h) = 0,5',(solve(relu,1e-6)[0]-solve(relu,-1e-6)[0])/2e-6],
  ['unit.backprop.check.transfer-a','наклон ReLU равен 0, справа — 1',solve(relu,1e-6)[1]],
  ['unit.backprop.check.transfer-a','при z > 0 наклон ReLU равен 1',solve(relu,1e-6)[1]],
  ['unit.neuron.dense.guided','в ответе 4',dense.length],['unit.neuron.dense.guided','строки, по 3',dense[0].length],
  ['unit.loss.mse.guided','(1 + 9) : 2 = 5',solve('unit.loss.mse.guided',[1,-3],[0,0])],
  ['unit.loss.mse.transfer-a','у ошибок 1 и 2 квадраты 1 и 4',(3-1)**2],
  ['unit.loss.mse.transfer-a','(1 + 4) : 2 = 2,5',solve('unit.loss.mse.transfer-a',[1,2],[0,0])],
  ['unit.loss.mse.transfer-a','(1 + 4 + 1 + 4) : 4 = 2,5',solve('unit.loss.mse.transfer-a',[1,2,1,2],[0,0,0,0])],
  ['unit.loss.mse.transfer-b','было 2·2 : 2 = 2',solve('unit.loss.mse.transfer-b',[1,3],[0,1])[1]],
  ['unit.loss.mse.transfer-b','стало 2·2 : 4 = 1',solve('unit.loss.mse.transfer-b',[1,3,1,3],[0,1,0,1])[1]],['unit.loss.mse.transfer-b','при n = 4',2*2],
  ['unit.loss.bce.guided','то есть около 1000',solve('unit.loss.bce.guided',1000,0)],
  ['unit.loss.bce.guided','ln 2 ≈ 0,69',Math.floor(solve('unit.loss.bce.guided',0,1)*100)/100],
  ['unit.loss.bce.guided','обоим классам по 0,5',sigmoid(0)],
  ['unit.loss.bce.transfer-a','равна 0,75',sigmoid(ln3)],['unit.loss.bce.transfer-a','при z = −ln 3 — 0,25',sigmoid(-ln3)],
  ['unit.loss.bce.transfer-b','в вероятность 0,75',sigmoid(ln3)],['unit.loss.bce.transfer-b','0,75 − 1 = −0,25',solve('unit.loss.bce.transfer-b',ln3,1)],
  [activation,'1 − 0² = 1',solve(activation,0,'tanh')[1]],[activation,'в нуле наклон 0,25',solve(activation,0,'sigmoid')[1]],
  [activation,'в нуле значение 0,5',solve(activation,0,'sigmoid')[0]],[activation,'по договорённости (convention) берут 0',solve(activation,0,'relu')[1]],
  ['unit.neuron.activation.transfer-a','произведение почти 0',solve(activation,1000,'sigmoid')[1]],
  ['unit.neuron.activation.transfer-a','К 1',solve(activation,1000,'sigmoid')[0]],
  ['unit.neuron.activation.transfer-a','не бывает больше 0,25',Math.max(...Array.from({length:401},(_,i)=>solve(activation,(i-200)/20,'sigmoid')[1]))],
  ['unit.neuron.activation.transfer-b','равна 1',solve(activation,1000,'relu')[1]],
  ['unit.neuron.activation.transfer-b','их производные почти 0',solve(activation,1000,'tanh')[1]+solve(activation,1000,'sigmoid')[1]],
  ['unit.neuron.activation.transfer-b','значение tanh почти равно 1',solve(activation,1000,'tanh')[0]],
  ['unit.neuron.activation.transfer-b','не бывает больше 0,25',solve(activation,0,'sigmoid')[1]],
  ['unit.backprop.shared.guided','4 + 1 = 5',solve('unit.backprop.shared.guided',2,1,0).db],['unit.backprop.shared.guided','2² + 2 = 6',solve('unit.backprop.shared.guided',2,1,0).loss],
  ['unit.backprop.shared.transfer-a','2·(−1) + 2 = 0',solve('unit.backprop.shared.transfer-a',1,-2,1).db],['unit.backprop.shared.transfer-a','2·1 + 2 = 4',solve('unit.backprop.shared.transfer-a',1,1,0).db],
  ['unit.backprop.check.guided','делят на 2',(loss(3.5)-loss(2.5))/.5/solve('unit.backprop.shared.guided',2,3,1).dw],
  ['unit.backprop.check.transfer-b','4 + 1 = 5',Math.round(solve('unit.backprop.check.transfer-b',1,2,0,1e-5)[2]*1e6)/1e6],
  ['unit.optimizer.sgd.guided','3 − 0,1·(−2) = 3,2',solve('unit.optimizer.sgd.guided',[3],[-2],.1)[0]],
  ['unit.optimizer.sgd.guided','только на 0,2',solve('unit.optimizer.sgd.guided',[3],[-2],.1)[0]-3],
  ['unit.optimizer.sgd.transfer-a',': 2 = 1,78',surface(solve(sgd,[2,1],[2,8],.1))],['unit.optimizer.sgd.transfer-a',': 2 = 8,82',surface(solve(sgd,[2,1],[2,8],.3))],
  ['unit.optimizer.sgd.transfer-a','До шага потеря была 6',surface([2,1])],
  [sgd,'y − 0,1·12y = −0,2',solve(sgd,[1,1],[3,12],.1)[1]],[sgd,'x − 0,1·3x = 0,7',solve(sgd,[1,1],[3,12],.1)[0]],
  [sgd,'При 0,2 вышло бы −1,4',solve(sgd,[1,1],[3,12],.2)[1]],[sgd,'при 0,5 — уже −5',solve(sgd,[1,1],[3,12],.5)[1]],
  ['unit.optimizer.momentum.guided','1,8 + (−1) = 0,8',solve('unit.optimizer.momentum.guided',3,2,-1,.1,.9)[1]],
  ['unit.optimizer.momentum.transfer-a','0·3 + (−2) = −2',solve('unit.optimizer.momentum.transfer-a',1,3,-2,.1,0)[1]],
  ['unit.optimizer.momentum.transfer-b','0,5·0,5 = 0,25',solve('unit.optimizer.momentum.transfer-b',1,.5,0,.1,.5)[1]],
  ['unit.optimizer.adam.guided','0,9·0 + 0,1·2 = 0,2',solve('unit.optimizer.adam.guided',1,0,0,2,.1,.9,.999,1,.1)[1]],
  ['unit.optimizer.adam.guided','0,2 : 0,1 = 2',solve('unit.optimizer.adam.guided',1,0,0,2,.1,.9,.999,1,.1)[1]/(1-.9)],
  [adam,'2 : 2,1 ≈ 0,952',Math.round(firstStep(2)*1e3)/1e3],[adam,'20 : 20,1 ≈ 0,995',Math.round(firstStep(20)*1e3)/1e3],
  [adam,'вышло бы 1',firstStep(2,1e-12)],[adam,'вышло бы 1',firstStep(20,1e-12)],
];

test('every number of the explanations is counted again',()=>{
  for(const [id,fragment,expected] of facts){
    assert.ok(texts(id).some(text=>text.includes(fragment)),`${id}: ${fragment}`);
    assert.ok(Math.abs(number(fragment.match(/−?\d+(?:,\d+)?/g)!.at(-1)!)-expected)<1e-9,`${id}: ${fragment}, not ${expected}`);
  }
  let count=0;
  for(const {id,prompt,formula,quiz,fixtures} of exercises){
    // A number outside the equations and the facts is one that the reader sees in the task.
    const shown=new Set([...[quiz.question,...quiz.options,prompt,formula,...fixtures.flatMap(fixture=>[fixture.input,fixture.output])].join(' ').matchAll(/\d*\.?\d+/g)].map(([found])=>Number(found)));
    for(const text of texts(id)){
      let rest=text;
      for(const found of equations(text)){assert.ok(holds(found),`${id}: ${found}`);rest=rest.replace(found,' ');count++;}
      for(const [owner,fragment] of facts)if(owner===id)rest=rest.replace(fragment,' ');
      for(const [found] of rest.matchAll(/\d+(?:,\d+)?/g))assert.ok(shown.has(number(found)),`${id}: ${found} in «${text}»`);
    }
    assert.ok(!/\d/.test(quizExplanations[id])||equations(quizExplanations[id]).length||facts.some(([owner,fragment])=>owner===id&&quizExplanations[id].includes(fragment)),id+' states a number without a check');
  }
  assert.ok(count>=45,`only ${count} equations were read`);
  // The statements of sgd.transfer-b are about the loss itself.
  assert.ok(bowl(solve(sgd,[0,1],[0,12],.2))>bowl([0,1])&&bowl(solve(sgd,[0,1],[0,12],.5))>bowl([0,1])&&bowl(solve(sgd,[0,1],[0,12],.1))<bowl([0,1]));
});

test('every statement divides into the task and the code requirements without losing or moving a word',()=>{
  const all=practiceTopics.flatMap(topic=>topic.exercises),sentences=(text:string)=>text?text.split(/(?<=[.!?]) /):[];
  assert.equal(all.length,412);
  for(const exercise of all){
    const whole=sentences(exercise.prompt),{task,contract}=taskParts(exercise),parts=[task,contract].map(sentences);
    assert.ok(task,exercise.id+' has no task');
    assert.deepEqual(parts.flat().sort(),[...whole].sort(),exercise.id);
    for(const part of parts){let at=-1;for(const sentence of part)assert.ok((at=whole.indexOf(sentence,at+1))>=0,`${exercise.id}: ${sentence}`);}
    assert.doesNotMatch(task,/(?:Value|Range|Input)Error|[ar]tol/,exercise.id);
    for(const sentence of parts[1])assert.doesNotMatch(sentence,/^(?:Напишите|Верните|Добавьте|Проверьте)/,exercise.id);
  }
  const used=new Set(all.flatMap(exercise=>sentences(exercise.prompt)));
  for(const sentence of codeRequirements)assert.ok(used.has(sentence),'no statement has: '+sentence);
});
