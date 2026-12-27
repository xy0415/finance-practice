import { useState } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { fieldCorrect, normalizeNumber, partCorrect, type Part, type Responses } from '../lib/grading';

// 一大題一個送出按鈕：全部小題填完，按一次送出、一次判分
export default function CalculationParts({ questionId, parts, drafts, submitted, onDraft, onSubmitAll, onRetryAll }: {
  questionId: string; parts: Part[]; drafts: Responses; submitted: Responses;
  onDraft: (key: string, values: Record<string, string>) => void;
  onSubmitAll: (valuesByKey: Responses) => void;
  onRetryAll: () => void;
}) {
  const [error, setError] = useState('');
  const done = parts.every(part => submitted[`${questionId}:${part.id}`]);
  const allRight = done && parts.every(part => partCorrect(part, submitted[`${questionId}:${part.id}`]));

  const submitAll = (event: React.FormEvent) => {
    event.preventDefault();
    const valuesByKey: Responses = {};
    for (const part of parts) {
      const key = `${questionId}:${part.id}`;
      const values = drafts[key] || submitted[key] || {};
      const next = { ...values };
      for (const f of part.fields) {
        if (f.kind === 'number') {
          const parsed = normalizeNumber(values[f.id] || '');
          if (parsed === null) {
            setError(`「${part.label}」小題尚未填完：請填入所有數字，小數最多兩位；負值請加負號。`);
            return;
          }
          next[f.id] = parsed;
        } else if (!f.choices?.includes(values[f.id])) {
          setError(`「${part.label}」小題尚未填完：請完成所有選項。`);
          return;
        }
      }
      valuesByKey[key] = next;
    }
    for (const [key, values] of Object.entries(valuesByKey)) onDraft(key, values);
    setError('');
    onSubmitAll(valuesByKey);
  };

  return <form className="calculation-parts" onSubmit={submitAll} noValidate>
    {parts.map(part => {
      const key = `${questionId}:${part.id}`;
      const answer = submitted[key];
      const values = (done ? answer : drafts[key] || answer) || {};
      const title = part.label === '本題' ? '本題' : `${part.label} 小題`;
      const update = (id: string, value: string) => { onDraft(key, { ...values, [id]: value }); setError(''); };
      return <section className="part-block" key={key} aria-labelledby={`${key}-title`}>
        <div className="part-heading"><h4 id={`${key}-title`}>{title}</h4><p>{part.prompt}</p></div>
        <div className="part-columns">
          <div className="part-form">
            {part.fields.some(f => f.kind === 'number') && <p className="precision-note">數字取到小數點後兩位</p>}
            {part.fields.map(f => <fieldset className="part-field" key={f.id} disabled={done}>
              <legend>{f.label}{f.kind === 'number' && <span className="field-unit">（{f.unit}）</span>}</legend>
              {f.kind === 'number' ? <div className="number-entry">
                <input aria-label={`${title} ${f.label}（${f.unit}），小數點後兩位`} type="text" inputMode="decimal" autoComplete="off" value={values[f.id] || ''} placeholder="0.00" onChange={e => update(f.id, e.target.value)} onBlur={() => { const v = normalizeNumber(values[f.id] || ''); if (v !== null) update(f.id, v); }} />
                <button type="button" aria-label={`切換${f.label}正負號`} onClick={() => { const raw = values[f.id] || ''; update(f.id, raw.startsWith('-') ? raw.slice(1) : `-${raw}`); }}>±</button>
              </div> : <div className="part-choices">{f.choices!.map(option => <label className={values[f.id] === option ? 'chosen' : ''} key={option}>
                <input type="radio" name={`${key}:${f.id}`} value={option} checked={values[f.id] === option} onChange={() => update(f.id, option)} /><span>{option}</span>
              </label>)}</div>}
              {done && <p className={`field-result ${fieldCorrect(f, values[f.id]) ? 'text-correct' : 'text-wrong'}`}>{fieldCorrect(f, values[f.id]) ? <Check size={16} /> : <X size={16} />}此欄{fieldCorrect(f, values[f.id]) ? '答對' : '答錯'}</p>}
            </fieldset>)}
            {done && <p className={partCorrect(part, answer) ? 'text-correct' : 'text-wrong'} role="status">{partCorrect(part, answer) ? '本小題答對' : '本小題需複習'}</p>}
          </div>
          <div className="part-explanation" aria-live="polite">
            <h5>{title}詳解</h5>
            {done ? <><div className="part-explanation-body">{part.explanation.map((text, i) => <p key={i}>{text}</p>)}</div><p className="part-correct-answer"><b>正確答案</b><span>{part.correctAnswer}</span></p></> : <p className="muted">整題送出後顯示詳解與正確答案</p>}
          </div>
        </div>
      </section>;
    })}
    {error && <p className="text-wrong calc-error" role="alert">{error}</p>}
    <div className="calc-submit-row">
      {done ? <>
        <p className={allRight ? 'text-correct' : 'text-wrong'} role="status">{allRight ? '整題答對' : '整題需複習'}</p>
        <Button type="button" variant="ghost" onClick={() => { onRetryAll(); setError(''); }}><RotateCcw size={14} />重做整題</Button>
      </> : <Button type="submit" className="submit-answer">送出整題</Button>}
    </div>
  </form>;
}
