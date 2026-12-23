import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Check, X, RotateCcw, ArrowUpRight } from 'lucide-react';
import { Button } from './ui/button';
import questions from '../data/questions.json';
import sets from '../data/sets.json';
import { cn } from '@/lib/utils';

const chapters: Record<number, { label: string; title: string }> = {
  6: { label: '第六章', title: '債券評價' },
  8: { label: '第八章', title: '投資決策法則' },
  9: { label: '第九章', title: '資本預算現金流量' },
  10: { label: '第十章', title: '資本預算與風險分析' },
};
const storageKey = 'finance-practice-v1';
type Answers = Record<string, number>;
export default function Practice() {
  const [setId, setSetId] = useState(sets[0].id);
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const clean: Answers = {};
      for (const q of questions) if (Number.isInteger(saved.answers?.[q.id]) && saved.answers[q.id] >= 0 && saved.answers[q.id] < q.options.length) clean[q.id] = saved.answers[q.id];
      setAnswers(clean);
      const sid = sets.some(s => s.id === saved.setId) ? saved.setId : sets[0].id;
      setSetId(sid);
      const count = questions.filter(q => q.setId === sid).length;
      if (Number.isInteger(saved.position) && saved.position >= 0 && saved.position < count) setPosition(saved.position);
    } catch { /* Corrupt or unavailable storage falls back to a fresh session. */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) try { localStorage.setItem(storageKey, JSON.stringify({ answers, setId, position })); } catch { setSaveError(true); }
  }, [answers, setId, position, loaded]);
  const currentSet = sets.find(s => s.id === setId)!;
  const list = questions.filter(q => q.setId === setId);
  const q = list[position];
  const selected = answers[q.id];
  const answered = selected !== undefined;
  const correct = selected === q.correctIndex;
  const completed = list.filter(item => answers[item.id] !== undefined).length;
  const chapter = chapters[currentSet.chapter];
  const chooseSet = (id: string) => { setSetId(id); setPosition(0); };
  const moveTo = (index: number) => { setPosition(index); if (window.matchMedia('(max-width: 900px)').matches) window.scrollTo({ top: 0, behavior: 'instant' }); };
  const retry = () => setAnswers(old => { const copy = { ...old }; delete copy[q.id]; return copy; });

  return <div className="app-shell">
    <a className="skip-link" href="#question">跳至題目</a>
    <header className="topbar glass">
      <a href={import.meta.env.BASE_URL} className="brand" aria-label="財務管理題庫首頁"><span className="brand-icon"><BookOpen size={20} strokeWidth={1.7} /></span><h1>財務管理題庫</h1></a>
      <span className="total">4 章<span className="dot">·</span>97 題</span>
    </header>
    <div className="workspace">
      <aside className="sidebar" aria-label="題庫導覽">
        <div className="sidebar-heading">單元</div>
        <nav className="set-nav" aria-label="單元切換">
          {[6,8,9,10].map(ch => <div className="chapter-group" key={ch}>
            <div className="chapter-label"><span>{chapters[ch].label}</span><span>{questions.filter(x=>x.chapter===ch).length} 題</span></div>
            {sets.filter(s=>s.chapter===ch).map(s => <button key={s.id} className={cn('set-button', s.id===setId && 'active')} onClick={()=>chooseSet(s.id)} aria-current={s.id===setId?'page':undefined}>
              <span>{s.chapter===6?'債券評價':s.chapter===8?'投資決策':s.chapter===9?'現金流量':'資本預算'}{[6,8].includes(s.chapter) ? ` ${s.number}` : ''}</span><span className="set-count">{s.count}</span>
            </button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><span className="save-indicator" />{saveError?'進度僅保留於本次作答':'進度保存在此瀏覽器'}</div>
      </aside>
      <main className="main-content">
        <div className="mobile-selector"><label htmlFor="unit-select">單元</label><select id="unit-select" value={setId} onChange={e=>chooseSet(e.target.value)}>{sets.map(s=><option key={s.id} value={s.id}>{chapters[s.chapter].label}・{[6,8].includes(s.chapter)?`練習 ${s.number}`:'練習題'}（{s.count} 題）</option>)}</select></div>
        <section className="unit-header" aria-labelledby="unit-title">
          <div><div className="unit-label">{chapter.label}{[6,8].includes(currentSet.chapter)?` / 練習 ${currentSet.number}`:''}</div><h2 id="unit-title">{chapter.title}</h2></div>
          <div className="unit-progress"><span><b>{completed}</b> / {list.length}</span><span className="muted">已作答</span></div>
        </section>
        <div className="progress-track" role="progressbar" aria-label="本單元作答進度" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={completed}><div style={{width:`${completed/list.length*100}%`}} /></div>
        <nav className="question-nav" aria-label="題號切換">{list.map((item,i)=><button key={item.id} onClick={()=>moveTo(i)} className={cn('question-number',i===position&&'current',answers[item.id]!==undefined&&(answers[item.id]===item.correctIndex?'is-correct':'is-wrong'))} aria-label={`第 ${i+1} 題${answers[item.id]===undefined?'，未作答':answers[item.id]===item.correctIndex?'，答對':'，答錯'}`} aria-current={i===position?'step':undefined}>{i+1}</button>)}</nav>
        <div className="practice-grid">
          <section id="question" className="question-card glass" aria-labelledby="question-title" tabIndex={-1}>
            <div className="card-heading"><span>第 {String(position+1).padStart(2,'0')} 題</span><span className="muted">單選</span></div>
            <h3 id="question-title">{q.question}</h3>
            <div className="options" role="group" aria-label="答案選項" key={q.id}>
              {q.options.map((option,i)=>{
                const isRight=answered&&i===q.correctIndex;
                const isWrong=answered&&i===selected&&!isRight;
                return <button key={i} data-option={i} className={cn('option',isRight&&'answer-correct',isWrong&&'answer-wrong')} disabled={answered} onClick={()=>setAnswers(old=>({...old,[q.id]:i}))}>
                  <span className="option-letter">{String.fromCharCode(65+i)}</span><span className="option-text">{option}</span>
                  {isRight?<span className="answer-mark"><Check size={18}/><span className="sr-only">正確答案</span></span>:isWrong?<span className="answer-mark"><X size={18}/><span className="sr-only">選錯的答案</span></span>:null}
                </button>;
              })}
            </div>
            <div className="question-footer"><div className={cn('result',answered&&(correct?'text-correct':'text-wrong'))} role="status" aria-live="polite">{answered?(correct?<><Check size={16}/>答對</>:<><X size={16}/>答錯，正確答案為 {String.fromCharCode(65+q.correctIndex)}</>):''}</div>{answered&&<Button variant="ghost" size="sm" onClick={retry} className="retry"><RotateCcw size={14}/>重做此題</Button>}</div>
            <div className="pagination"><Button variant="outline" disabled={position===0} onClick={()=>moveTo(position-1)}><ChevronLeft size={16}/>上一題</Button><span>{position+1} / {list.length}</span><Button disabled={position===list.length-1} onClick={()=>moveTo(position+1)}>下一題<ChevronRight size={16}/></Button></div>
          </section>
          <section className={cn('explanation-card glass',!answered&&'explanation-empty')} aria-labelledby="explanation-title" aria-live="polite">
            <div className="card-heading"><h3 id="explanation-title">詳解</h3>{answered&&<span className="explanation-answer">答案 {String.fromCharCode(65+q.correctIndex)}</span>}</div>
            {!answered?<div className="empty-explanation"><BookOpen size={28} strokeWidth={1.2}/><p>作答後顯示詳解</p></div>:<div className="explanation-body" key={q.id}>
              <p className="concept">{q.explanation.concept}</p>
              <ol className="steps">{q.explanation.steps.map((step,i)=><li key={i}><span className="step-index">{i+1}</span><p>{step}</p></li>)}</ol>
              {q.explanation.note&&<div className="question-note"><span>題目補充</span><p>{q.explanation.note}</p>{q.question.includes('營業租賃')&&<a href="https://www.ifrs.org/issued-standards/list-of-standards/ifrs-16-leases/" target="_blank" rel="noreferrer">IFRS 16 原文<ArrowUpRight size={12}/></a>}</div>}
            </div>}
          </section>
        </div>
      </main>
    </div>
  </div>;
}
