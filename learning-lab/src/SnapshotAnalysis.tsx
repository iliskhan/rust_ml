import { TableScroll, exact } from './ui';
import { analyzeMathSnapshot, type MathSnapshot } from './mathSnapshot';
import { ConceptLink } from './learning-context';
import './snapshot-analysis.css';

const activationNames = { relu: 'ReLU', sigmoid: 'sigmoid', tanh: 'tanh' };

export function SnapshotAnalysis({ snapshot }: { snapshot: MathSnapshot }) {
  const result = analyzeMathSnapshot(snapshot);
  return <section className="snapshot-analysis" aria-label="Мои числа из эксперимента" data-snapshot-kind={snapshot.kind}>
    <p className="snapshot-eyebrow">Мои числа из эксперимента</p>
    <h3>{snapshot.origin}</h3>
    <p className="snapshot-detail">{snapshot.detail}</p>
    <p>Это копия чисел в момент нажатия. Она не меняет настройки урока. {snapshot.kind === 'dot-product' && snapshot.grid ? 'Входы и веса взяты точно; произведения и суммы очищены от двоичного шума: округлены до 10 знаков.' : 'Расчёт использует сохранённые числа без округления.'}</p>
    {snapshot.kind === 'dot-product' && result.kind === 'dot-product' && <>
      <p>Сопоставим координаты двух <ConceptLink concept="vector">векторов</ConceptLink>, умножим каждую пару и сложим результаты. Для нейрона это входы и веса, а для сходства attention — запрос и ключ.</p>
      <TableScroll label="Векторы и произведения" className="snapshot-table"><table className="data-table"><caption>Каждое произведение из вашего расчёта</caption>
        <thead><tr><th scope="col">Координата</th><th scope="col">Первый вектор xᵢ</th><th scope="col">Второй вектор wᵢ</th><th scope="col">xᵢ · wᵢ</th></tr></thead>
        <tbody>{result.terms.map((term, index) => <tr key={index}><th scope="row">{index + 1}</th><td>{exact(snapshot.inputs[index])}</td><td>{exact(snapshot.weights[index])}</td><td>{exact(term)}</td></tr>)}</tbody>
      </table></TableScroll>
      <ol className="snapshot-steps">
        <li><strong>Скалярное произведение:</strong> сумма произведений = <span className="snapshot-value">{exact(result.sum)}</span>.</li>
        {(snapshot.activation || snapshot.bias !== 0) && <li>{snapshot.accumulation === 'bias-first'
          ? <><strong>Вычислить z как в уроке:</strong> начать с b = {exact(snapshot.bias)} и по очереди прибавить каждое xᵢ · wᵢ. Получится z = <span className="snapshot-value">{exact(result.z)}</span>.</>
          : <><strong>Прибавить смещение:</strong> z = {exact(result.sum)} + ({exact(snapshot.bias)}) = <span className="snapshot-value">{exact(result.z)}</span>.</>}</li>}
        {snapshot.activation && <li><strong>Применить {activationNames[snapshot.activation]}:</strong> a = {activationNames[snapshot.activation]}({exact(result.z)}) = <span className="snapshot-value">{exact(result.output)}</span>.</li>}
      </ol>
      <p className="note">Само скалярное произведение — только сумма xᵢ · wᵢ. Для ответа нейрона учитываем смещение и затем активацию.{snapshot.accumulation === 'bias-first' && ' При расчёте z смещение прибавляется первым, как в исходной сети: порядок сложения может влиять на округление в браузере.'}</p>
    </>}
    {snapshot.kind === 'softmax' && result.kind === 'softmax' && <>
      <p>Разрешённые scores превращаются в доли через <ConceptLink concept="exponential">экспоненту</ConceptLink>. Запрещённый ключ получает ровно 0.</p>
      <p className="snapshot-formula">T = {exact(snapshot.temperature)}; максимум среди разрешённых scores = {exact(result.maximum)}<br />eᵢ = exp((scoreᵢ − max) / T); pᵢ = eᵢ / Σe</p>
      <TableScroll label="Scores, маска и вероятности" className="snapshot-table"><table className="data-table"><caption>Softmax для сохранённой строки</caption>
        <thead><tr><th scope="col">Ключ</th><th scope="col">Score до маски</th><th scope="col">Маска</th><th scope="col">(score − max) / T</th><th scope="col">Экспонента eᵢ</th><th scope="col">Доля pᵢ</th></tr></thead>
        <tbody>{snapshot.scores.map((score, index) => <tr key={index}><th scope="row">{index + 1}</th><td>{exact(score)}</td><td>{result.allowed[index] ? 'Разрешён' : 'Запрещён'}</td><td>{result.shifted[index] === null ? 'Не участвует' : result.shifted[index] === -Infinity ? 'Ниже числового диапазона' : exact(result.shifted[index]!)}</td><td>{exact(result.exponentials[index])}</td><td>{exact(result.probabilities[index])}</td></tr>)}</tbody>
      </table></TableScroll>
      <p className="snapshot-formula">Σe = {exact(result.denominator)}<br />Сумма долей = <span className="snapshot-value">{exact(result.probabilities.reduce((sum, value) => sum + value, 0))}</span></p>
      <p className="note">Маска хранится отдельно от scores: запрет не заменяет исходное число нулём. Очень малая экспонента может округлиться до 0 в арифметике браузера.</p>
    </>}
  </section>;
}
