import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sharedGraph, mse } from '../src/math.ts'
import { NEURON_PRACTICE_START, MSE_PRACTICE_START, BACKPROP_PRACTICE_START, checkNeuronPractice, checkMsePractice, checkBackpropPractice, checkText } from '../src/actionExerciseMath.ts'

test('all practice starts need an actual action before success', () => {
  assert.equal(checkNeuronPractice(NEURON_PRACTICE_START).passed, false)
  assert.equal(checkMsePractice([...MSE_PRACTICE_START]).passed, false)
  assert.equal(checkBackpropPractice(BACKPROP_PRACTICE_START).passed, false)
  assert.equal(mse(MSE_PRACTICE_START, [1, 2, 3]).loss, 0.5)
  assert.ok(Math.abs(sharedGraph(1.2, 0.8, 1).values.loss - 0.38860928) < 1e-12)
})

test('the first failed check names the direction without the answer, the second one names the threshold', () => {
  const neuron = checkNeuronPractice(NEURON_PRACTICE_START)
  assert.equal(checkText(neuron, false), 'Сейчас z = −1, a = 0. Выход появится, когда z станет больше нуля. Увеличьте b.')
  assert.match(checkText(neuron, true), /Нужно b > 1; при b = 1 выход ещё нулевой/)
  const mse = checkMsePractice(MSE_PRACTICE_START)
  assert.equal(checkText(mse, false), 'Сейчас ŷ₃ = 4, MSE = 0,5. Третье предсказание больше своей цели. Уменьшите ŷ₃.')
  assert.match(checkText(mse, true), /Приблизьте ŷ₃ к цели 3/)
  assert.match(checkText(checkMsePractice([1.5, 1.5, 2]), false), /меньше своей цели\. Увеличьте ŷ₃/)
  assert.equal(checkText(checkBackpropPractice(BACKPROP_PRACTICE_START), false), 'Сейчас L = 0,3886. Градиент ∂L/∂w больше нуля: если немного увеличить w, потеря L вырастет. Уменьшите w.')
  assert.match(checkText(checkBackpropPractice(BACKPROP_PRACTICE_START), true), /∂L\/∂w = 3,0891/)
  assert.match(checkText(checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w: 0.3 }), false), /меньше нуля: .* станет меньше\. Увеличьте w/)
  // A success, a changed input and a skipped step have one text, so they do not use up the first level.
  for (const only of [checkNeuronPractice({ ...NEURON_PRACTICE_START, bias: 2 }), checkNeuronPractice({ ...NEURON_PRACTICE_START, x1: 0 }), checkMsePractice([1, 1.5, 4]), checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w: 0.5 })]) {
    assert.equal(only.direction, undefined)
    assert.equal(checkText(only, false), only.feedback)
  }
})

test('the check of a task sticks to the bottom of the window, and a focused control stops above it', () => {
  const css = readFileSync(new URL('../src/action-exercise.css', import.meta.url), 'utf8')
  assert.match(css, /@media \(min-height: 480px\) \{\s+\.action-check \{ position: sticky; bottom: 0;/)
  assert.match(css, /html:has\(\.lesson-body:not\(\[hidden\]\) \.action-check\) \{ scroll-padding-bottom: \d+rem; \}/)
})

test('ReLU needs strictly positive preactivation while only bias changes', () => {
  for (const bias of [-2, 0, 0.9, 1]) assert.equal(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias }).passed, false)
  for (const bias of [1.1, 1.5, 2]) assert.equal(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias }).passed, true)
  assert.match(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias: 1 }).feedback, /выход ещё нулевой/)
})

test('positive neuron output from changed inputs, weights or activation is not the requested action', () => {
  for (const override of [{ x1: 1 }, { x2: 2 }, { w1: 0 }, { w2: 2 }, { kind: 'sigmoid' as const }]) {
    assert.equal(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias: 1.5, ...override }).passed, false)
  }
  assert.equal(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias: NaN }).passed, false)
})

test('the neuron task differs from the solved film, and its texts name its own start', () => {
  const film = JSON.parse(readFileSync(new URL('../animations/neuron/fixture.json', import.meta.url), 'utf8'))
  const { x1, x2, w1, w2, bias } = NEURON_PRACTICE_START
  assert.notDeepEqual([x1, x2], film.inputs)
  assert.notDeepEqual([w1, w2], film.weights)
  const start = `x₁ = ${x1}, x₂ = ${x2}, w₁ = ${w1}, w₂ = ${w2}`.replaceAll('-', '−')
  assert.ok(checkNeuronPractice({ ...NEURON_PRACTICE_START, x1: 0 }).feedback.includes(`верните ${start} и ReLU`))
  const lesson = readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8')
  assert.ok(lesson.includes(`startingConditions="${start}, b = ${bias}; активация ReLU. Начальный выход a = 0."`))
  assert.ok(lesson.includes(`${x1}·(${w1}) + ${x2}·${w2} = ${x1 * w1 + x2 * w2}. Выход станет`.replaceAll('-', '−')))
})

test('the MSE task differs from the solved film, and its texts name its own start', () => {
  const film = JSON.parse(readFileSync(new URL('../animations/mse/fixture.json', import.meta.url), 'utf8'))
  assert.notDeepEqual(MSE_PRACTICE_START, film.before)
  assert.notDeepEqual([...MSE_PRACTICE_START.slice(0, 2), 3], film.after)
  const start = MSE_PRACTICE_START.map(value => String(value).replace('.', ','))
  const lesson = readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8')
  assert.ok(lesson.includes(`startingConditions="ŷ = [${start.join('; ')}], цели y = [1; 2; 3]. Начальная MSE = 0,5."`))
  assert.ok(lesson.includes(`Сохраните ŷ₁ = ${start[0]} и ŷ₂ = ${start[1]}.`))
  assert.ok(checkMsePractice([0, 1.5, 3]).feedback.includes(`Верните ${start[0]} и ${start[1]}:`))
})

test('MSE task accepts a near target third prediction, including exact target', () => {
  for (const third of [2.7, 3, 3.3]) assert.equal(checkMsePractice([1.5, 1.5, third]).passed, true)
  for (const third of [-1, 2, 2.6, 3.4, 5]) assert.equal(checkMsePractice([1.5, 1.5, third]).passed, false)
  assert.match(checkMsePractice([1.5, 1.5, 4]).feedback, /минимум MSE = 1\/6/)
})

test('MSE goal cannot be met by correcting the forbidden first or second prediction', () => {
  for (const predictions of [[1, 1.5, 3], [1.5, 2, 3], [1, 2, 3]]) {
    assert.ok(mse(predictions, [1, 2, 3]).loss < 0.2)
    assert.equal(checkMsePractice(predictions).passed, false)
  }
  assert.equal(checkMsePractice([1.5, 1.5, Infinity]).passed, false)
  assert.equal(checkMsePractice([1.5, 1.5]).passed, false)
})

test('backprop task requires both smaller actual loss and the final graph stage', () => {
  for (const w of [0.5, 0.6]) {
    assert.ok(sharedGraph(1.2, w, 1).values.loss < 0.05)
    for (const step of [0, 1, 2]) assert.equal(checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w, step }).passed, false)
    assert.equal(checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w, step: 3 }).passed, true)
  }
  for (const w of [-2, 0, 0.8, 1]) assert.equal(checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w, step: 3 }).passed, false)
})

test('backprop rejects low loss obtained by changing the input or the target', () => {
  const matchedTarget = sharedGraph(1.2, 0.8, 1).values.p
  const changedTarget = { ...BACKPROP_PRACTICE_START, target: matchedTarget, step: 3 }
  const changedInput = { ...BACKPROP_PRACTICE_START, x: 1, w: 0.6, step: 3 }
  assert.equal(sharedGraph(changedTarget.x, changedTarget.w, changedTarget.target).values.loss, 0)
  assert.ok(sharedGraph(changedInput.x, changedInput.w, changedInput.target).values.loss < 0.05)
  assert.equal(checkBackpropPractice(changedTarget).passed, false)
  assert.equal(checkBackpropPractice(changedInput).passed, false)
  assert.equal(checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w: NaN, step: 3 }).passed, false)
})

test('backprop feedback uses both current branch contributions and actual current gradient', () => {
  const state = { ...BACKPROP_PRACTICE_START, w: 0.5, step: 3 }
  const graph = sharedGraph(state.x, state.w, state.target)
  assert.ok(Math.abs(graph.qContributions.square + graph.qContributions.identity - graph.gradients.q) < 1e-12)
  const checked = checkBackpropPractice(state)
  assert.equal(checked.passed, true)
  assert.ok(checked.feedback.includes('= −0,048 + (−0,04) = −0,088'), checked.feedback)
})

test('backprop feedback names the direction of the current gradient step, also after overshooting', () => {
  for (const [w, direction] of [[0.8, 'уменьшает'], [0.3, 'увеличивает'], [0, 'увеличивает']] as const) {
    const { feedback } = checkBackpropPractice({ ...BACKPROP_PRACTICE_START, w })
    assert.match(feedback, new RegExp(`${direction} w`))
    const next = direction === 'уменьшает' ? w - 0.05 : w + 0.05
    assert.ok(sharedGraph(1.2, next, 1).values.loss < sharedGraph(1.2, w, 1).values.loss)
  }
})

test('neuron feedback uses the names of the interface and puts a negative bias in parentheses', () => {
  const changed = checkNeuronPractice({ ...NEURON_PRACTICE_START, x1: 1, kind: 'sigmoid' }).feedback
  assert.match(changed, /Изменено: x₁, активация\./)
  assert.doesNotMatch(changed, /kind|x1/)
  assert.ok(checkNeuronPractice({ ...NEURON_PRACTICE_START, bias: -1.5 }).feedback.includes('z = −1 + (−1,5) = −2,5'))
})
