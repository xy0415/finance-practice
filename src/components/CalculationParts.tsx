import { useState } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { fieldCorrect, normalizeNumber, partCorrect, type Part, type Responses } from '../lib/grading';
export default function CalculationParts({questionId, parts, drafts, submitted, onDraft, onSubmit, onRetry}: {
 questionId:string; parts:Part[]; drafts:Responses; submitted:Responses;
 onDraft:(key:string,values:Record<string,string>)=>void; onSubmit:(key:string,values:Record<string,string>)=>void; onRetry:(key:string)=>void;
}) {
 const [errors,setErrors]=useState<Record<string,string>>({});
 return <div className="calculation-parts">{parts.map(part=>{
  const key=`${questionId}:${part.id}`, answer=submitted[key], values=answer || drafts[key] || {}, done=!!answer;
  const title=part.label==='本題'?'本題':`${part.label} 小題`;
  const update=(id:string,value:string)=>{onDraft(key,{...values,[id]:value});setErrors(old=>({...old,[key]:''}));};
  return <section className="part-block" key={key} aria-labelledby={`${key}-title`}>
   <div className="part-heading"><h4 id={`${key}-title`}>{title}</h4><p>{part.prompt}</p></div>
   <div className="part-columns">
    <form className="part-form" onSubmit={event=>{
     event.preventDefault();const next={...values};
     for(const f of part.fields){
      if(f.kind==='number'){const parsed=normalizeNumber(values[f.id]||'');if(parsed===null){setErrors(old=>({...old,[key]:'請填入所有數字，小數最多兩位；負值請加負號。'}));return;}next[f.id]=parsed;}
      else if(!f.choices?.includes(values[f.id])){setErrors(old=>({...old,[key]:'請完成所有選項。'}));return;}
     }
     onDraft(key,next);onSubmit(key,next);setErrors(old=>({...old,[key]:''}));
    }} noValidate>
    {part.fields.some(f=>f.kind==='number')&&<p className="precision-note">數字取到小數點後兩位</p>}
    {part.fields.map(f=><fieldset className="part-field" key={f.id} disabled={done}>
     <legend>{f.label}{f.kind==='number'&&<span className="field-unit">（{f.unit}）</span>}</legend>
     {f.kind==='number'?<div className="number-entry">
      <input aria-label={`${title} ${f.label}（${f.unit}），小數點後兩位`} type="text" inputMode="decimal" autoComplete="off" value={values[f.id]||''} placeholder="0.00" onChange={e=>update(f.id,e.target.value)} onBlur={()=>{const v=normalizeNumber(values[f.id]||'');if(v!==null)update(f.id,v);}} />
      <button type="button" aria-label={`切換${f.label}正負號`} onClick={()=>{const raw=values[f.id]||'';update(f.id,raw.startsWith('-')?raw.slice(1):`-${raw}`);}}>±</button>
     </div>:<div className="part-choices">{f.choices!.map(option=><label className={values[f.id]===option?'chosen':''} key={option}>
      <input type="radio" name={`${key}:${f.id}`} value={option} checked={values[f.id]===option} onChange={()=>update(f.id,option)}/><span>{option}</span>
     </label>)}</div>}
     {done&&<p className={`field-result ${fieldCorrect(f,values[f.id])?'text-correct':'text-wrong'}`}>{fieldCorrect(f,values[f.id])?<Check size={16}/>:<X size={16}/>}此欄{fieldCorrect(f,values[f.id])?'答對':'答錯'}</p>}
    </fieldset>)}
    {errors[key]&&<p className="text-wrong" role="alert">{errors[key]}</p>}
    {done?<div className="part-actions"><p className={partCorrect(part,answer)?'text-correct':'text-wrong'} role="status">{partCorrect(part,answer)?'本小題答對':'本小題需複習'}</p><Button type="button" variant="ghost" onClick={()=>{onRetry(key);setErrors(old=>({...old,[key]:''}));}}><RotateCcw size={14}/>重做{title}</Button></div>:<Button type="submit">核對{title}</Button>}
    </form>
    <div className="part-explanation" aria-live="polite">
     <h5>{title}詳解</h5>
     {done?<><div className="part-explanation-body">{part.explanation.map((text,i)=><p key={i}>{text}</p>)}</div><p className="part-correct-answer"><b>正確答案</b><span>{part.correctAnswer}</span></p></>:<p className="muted">核對此小題後顯示詳解與正確答案</p>}
    </div>
   </div>
  </section>;
 })}</div>;
}
