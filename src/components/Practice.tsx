import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Check, X, RotateCcw, ArrowUpRight, ArrowLeft } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import CalculationParts from './CalculationParts';
import { partCorrect, type Part, type Responses } from '../lib/grading';

// ── 題庫自動載入 ──────────────────────────────────────────────
// src/data/subjects/ 底下每一個 .json 是一份「科目分類 → 考試/題庫」資料檔。
// 新增科目或考試時，只要照 _template.json.example 的格式放一份新檔案進去，
// 網站會自動出現在首頁，不需要改任何程式。格式說明見 README.md。
type Explanation = { concept: string; steps: string[]; note: string | null };
type Question = {
  id: string; setId: string; number: number; question: string;
  type?: 'calculation'; stem?: string; parts?: Part[];
  options: string[]; correctIndex: number; explanation: Explanation;
};
type QuizSet = { id: string; group: string; title: string; shortTitle: string; source?: string };
type ExamData = {
  subject: { id: string; name: string; order?: number };
  exam: { id: string; title: string; description?: string; order?: number };
  sets: QuizSet[];
  questions: Question[];
};

const modules = import.meta.glob<ExamData>('../data/subjects/*.json', { eager: true, import: 'default' });
const exams: ExamData[] = Object.values(modules).sort((a, b) =>
  (a.subject.order ?? 99) - (b.subject.order ?? 99) ||
  a.subject.name.localeCompare(b.subject.name, 'zh-Hant') ||
  (a.exam.order ?? 99) - (b.exam.order ?? 99) ||
  a.exam.title.localeCompare(b.exam.title, 'zh-Hant'));
const allQuestions = exams.flatMap(e => e.questions);
const totalQuestions = allQuestions.length;

const storageKey = 'quiz-hub-v1';
const legacyStorageKey = 'finance-practice-v1'; // 舊版財管網站的進度，自動沿用
type Answers = Record<string, number>;
type SavedState = { partDrafts?: Responses; partAnswers?: Responses; answers: Answers; examId?: string; setId?: string; position?: number };

function examIdFromHash(): string | null {
  const match = window.location.hash.match(/^#exam=(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function Practice() {
  const [examId, setExamId] = useState<string | null>(null);
  const [setId, setSetId] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [partDrafts, setPartDrafts] = useState<Responses>({});
  const [partAnswers, setPartAnswers] = useState<Responses>({});
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);

  useEffect(() => {
    let saved: SavedState = { answers: {} };
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
        || JSON.parse(localStorage.getItem(legacyStorageKey) || '{}');
    } catch { /* Corrupt or unavailable storage falls back to a fresh session. */ }
    const clean: Answers = {};
    for (const q of allQuestions) {
      const value = saved.answers?.[q.id];
      if (Number.isInteger(value) && value >= 0 && value < q.options.length) clean[q.id] = value;
    }
    setAnswers(clean);
    const restore = (raw: unknown): Responses => {
      const result: Responses = {};
      if (!raw || typeof raw !== 'object') return result;
      for (const q of allQuestions) for (const p of q.parts || []) {
        const key = `${q.id}:${p.id}`, values = (raw as Responses)[key];
        if (values && typeof values === 'object' && !Array.isArray(values)) result[key] = Object.fromEntries(p.fields.filter(f => typeof values[f.id] === 'string').map(f => [f.id, values[f.id]]));
      }
      return result;
    };
    setPartDrafts(restore(saved.partDrafts)); setPartAnswers(restore(saved.partAnswers));
    const fromHash = examIdFromHash();
    const initialExam = exams.find(e => e.exam.id === fromHash) || null;
    if (initialExam) {
      setExamId(initialExam.exam.id);
      const sid = initialExam.sets.some(s => s.id === saved.setId) ? saved.setId! : initialExam.sets[0].id;
      setSetId(sid);
      const count = initialExam.questions.filter(q => q.setId === sid).length;
      if (Number.isInteger(saved.position) && saved.position! >= 0 && saved.position! < count) setPosition(saved.position!);
    }
    setLoaded(true);
    const onHash = () => {
      const id = examIdFromHash();
      const target = exams.find(e => e.exam.id === id);
      if (target) {
        setExamId(target.exam.id);
        setSetId(prev => target.sets.some(s => s.id === prev) ? prev : target.sets[0].id);
        setPosition(0);
      } else {
        setExamId(null);
      }
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (loaded) try {
      localStorage.setItem(storageKey, JSON.stringify({ answers, partDrafts, partAnswers, examId, setId, position }));
    } catch { setSaveError(true); }
  }, [answers, partDrafts, partAnswers, examId, setId, position, loaded]);

  const subjects = useMemo(() => {
    const map = new Map<string, { id: string; name: string; exams: ExamData[] }>();
    for (const e of exams) {
      if (!map.has(e.subject.id)) map.set(e.subject.id, { id: e.subject.id, name: e.subject.name, exams: [] });
      map.get(e.subject.id)!.exams.push(e);
    }
    return [...map.values()];
  }, []);

  const openExam = (e: ExamData) => {
    window.location.hash = `exam=${encodeURIComponent(e.exam.id)}`;
  };
  const goHome = () => {
    history.pushState(null, '', window.location.pathname + window.location.search);
    setExamId(null);
    window.scrollTo({ top: 0 });
  };

  const header = (
    <header className="topbar glass">
      <button type="button" onClick={goHome} className="brand" aria-label="刷題網站首頁">
        <span className="brand-icon"><BookOpen size={20} strokeWidth={1.7} /></span>
        <h1>刷題網站</h1>
      </button>
      <span className="total">{subjects.length} 個科目　{exams.length} 份題庫　{totalQuestions} 題</span>
    </header>
  );

  const status = (q: Question) => {
    if (q.parts) {
      const done = q.parts.filter(p => partAnswers[`${q.id}:${p.id}`]);
      if (!done.length) return 'todo';
      if (done.length !== q.parts.length) return 'partial';
      return q.parts.every(p => partCorrect(p, partAnswers[`${q.id}:${p.id}`])) ? 'right' : 'wrong';
    }
    return answers[q.id] === undefined ? 'todo' : answers[q.id] === q.correctIndex ? 'right' : 'wrong';
  };
  const isDone = (q: Question) => ['right', 'wrong'].includes(status(q));
  const exam = exams.find(e => e.exam.id === examId) || null;

  // ── 首頁：科目分類總覽 ──────────────────────────────────────
  if (!exam) {
    const totalDone = allQuestions.filter(q => isDone(q)).length;
    const totalRight = allQuestions.filter(q => status(q) === 'right').length;
    const accuracy = totalDone ? Math.round(totalRight / totalDone * 100) : null;
    const tickExam = new Map<string, ExamData>();
    for (const e of exams) for (const q of e.questions) tickExam.set(q.id, e);
    return <div className="app-shell">
      {header}
      <main className="home-content">
        <section className="home-ledger" aria-label="作答進度總覽">
          <div className="ledger-stats">
            <span><b>{totalDone}</b> / {totalQuestions} 已作答</span>
            <span><b>{totalRight}</b> 答對</span>
            <span>{accuracy === null ? '正確率 —' : <>正確率 <b>{accuracy}%</b></>}</span>
          </div>
          <div className="tick-strip" role="group" aria-label="每一格代表一題，點按進入該題庫">
            {allQuestions.map((q, i) => {
              const state = status(q);
              return <button type="button" key={q.id} className={`tick tick-${state}`} style={{ animationDelay: `${Math.min(i * 6, 600)}ms` }}
                aria-label={`第 ${i + 1} 題，${state === 'todo' ? '未作答' : state === 'partial' ? '部分作答' : state === 'right' ? '答對' : '答錯'}，進入${tickExam.get(q.id)!.exam.title}`}
                onClick={() => openExam(tickExam.get(q.id)!)} />;
            })}
          </div>
          <div className="ledger-legend" aria-hidden="true"><span className="legend-dot legend-right" />答對<span className="legend-dot legend-wrong" />答錯<span className="legend-dot legend-todo" />未作答</div>
        </section>
        {subjects.map((subject, si) => (
          <section className="subject-block" key={subject.id} aria-labelledby={`subject-${subject.id}`}>
            <div className="subject-heading">
              <h3 id={`subject-${subject.id}`}><span className="subject-index">{String(si + 1).padStart(2, '0')}</span>{subject.name}</h3>
              <span>{subject.exams.length} 份題庫，{subject.exams.reduce((n, e) => n + e.questions.length, 0)} 題</span>
            </div>
            <div className="exam-grid">
              {subject.exams.map((e, ei) => {
                const done = e.questions.filter(q => isDone(q)).length;
                const right = e.questions.filter(q => status(q) === 'right').length;
                const wrong = done - right;
                return <button type="button" key={e.exam.id} className="exam-card glass" style={{ animationDelay: `${ei * 70}ms` }} onClick={() => openExam(e)}>
                  <span className="exam-card-top">
                    <span className="exam-title"><span className="exam-index">{String(ei + 1).padStart(2, '0')}</span>{e.exam.title}</span>
                    <ChevronRight size={18} className="exam-arrow" />
                  </span>
                  {e.exam.description && <span className="exam-desc">{e.exam.description}</span>}
                  <span className="exam-meta">
                    <span>{e.sets.length} 個單元，{e.questions.length} 題</span>
                    <span>{done > 0 ? `已作答 ${done} 題，答對 ${right} 題，正確率 ${Math.round(right / done * 100)}%` : '尚未作答'}</span>
                  </span>
                  <span className="exam-progress segmented" role="progressbar" aria-label={`${e.exam.title}作答進度`} aria-valuemin={0} aria-valuemax={e.questions.length} aria-valuenow={done}>
                    <span className="seg-right" style={{ width: `${e.questions.length ? right / e.questions.length * 100 : 0}%` }} />
                    <span className="seg-wrong" style={{ width: `${e.questions.length ? wrong / e.questions.length * 100 : 0}%` }} />
                  </span>
                </button>;
              })}
            </div>
          </section>
        ))}
        <footer className="home-footer">{saveError ? '進度僅保留於本次作答' : '進度保存在此瀏覽器，不會跨裝置同步'}</footer>
      </main>
    </div>;
  }

  // ── 刷題頁 ──────────────────────────────────────────────────
  const currentSet = exam.sets.find(s => s.id === setId) || exam.sets[0];
  const list = exam.questions.filter(q => q.setId === currentSet.id);
  const q = list[Math.min(position, list.length - 1)];
  const selected = answers[q.id];
  const answered = selected !== undefined;
  const calculation = q.type === 'calculation';
  const revealed = answered || (calculation && revealedId === q.id);
  const correct = selected === q.correctIndex;
  const completed = list.filter(item => isDone(item)).length;
  const groups: { name: string; sets: QuizSet[] }[] = [];
  for (const s of exam.sets) {
    const g = groups.find(x => x.name === s.group);
    if (g) g.sets.push(s); else groups.push({ name: s.group, sets: [s] });
  }
  const chooseSet = (id: string) => { setSetId(id); setPosition(0); };
  const moveTo = (index: number) => { setPosition(index); if (window.matchMedia('(max-width: 900px)').matches) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); };
  const retry = () => {
    setRevealedId(null);
    setAnswers(old => { const copy = { ...old }; delete copy[q.id]; return copy; });
  };

  return <div className="app-shell">
    <a className="skip-link" href="#question">跳至題目</a>
    {header}
    <div className="workspace">
      <aside className="sidebar" aria-label="題庫導覽">
        <button type="button" className="back-button" onClick={goHome}><ArrowLeft size={14} />全部科目</button>
        <div className="sidebar-exam">
          <span className="sidebar-subject">{exam.subject.name}</span>
          <span className="sidebar-exam-title">{exam.exam.title}</span>
        </div>
        <nav className="set-nav" aria-label="單元切換">
          {groups.map(group => <div className="chapter-group" key={group.name}>
            <div className="chapter-label"><span>{group.name}</span><span>{group.sets.reduce((n, s) => n + exam.questions.filter(x => x.setId === s.id).length, 0)} 題</span></div>
            {group.sets.map(s => <button key={s.id} className={cn('set-button', s.id === currentSet.id && 'active')} onClick={() => chooseSet(s.id)} aria-current={s.id === currentSet.id ? 'page' : undefined}>
              <span>{s.shortTitle}</span><span className="set-count">{exam.questions.filter(x => x.setId === s.id).length}</span>
            </button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><span className="save-indicator" />{saveError ? '進度僅保留於本次作答' : '進度保存在此瀏覽器'}</div>
      </aside>
      <main className="main-content">
        <button type="button" className="back-button mobile-back" onClick={goHome}><ArrowLeft size={14} />{exam.subject.name}／{exam.exam.title}</button>
        <div className="mobile-selector"><label htmlFor="unit-select">單元</label><select id="unit-select" value={currentSet.id} onChange={e => chooseSet(e.target.value)}>{exam.sets.map(s => <option key={s.id} value={s.id}>{s.title}（{exam.questions.filter(x => x.setId === s.id).length} 題）</option>)}</select></div>
        <section className="unit-header" aria-labelledby="unit-title">
          <div><div className="unit-label">{exam.subject.name} / {exam.exam.title}</div><h2 id="unit-title">{currentSet.title}</h2></div>
          <div className="unit-progress"><span><b>{completed}</b> / {list.length}</span><span className="muted">已作答</span></div>
        </section>
        <div className="progress-track" role="progressbar" aria-label="本單元作答進度" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={completed}><div style={{ width: `${completed / list.length * 100}%` }} /></div>
        <nav className="question-nav" aria-label="題號切換">{list.map((item, i) => <button key={item.id} onClick={() => moveTo(i)} className={cn('question-number', i === position && 'current', status(item) === 'partial' && 'is-partial', isDone(item) && (status(item) === 'right' ? 'is-correct' : 'is-wrong'))} aria-label={`第 ${i + 1} 題${status(item) === 'partial' ? '，部分作答' : !isDone(item) ? '，未作答' : status(item) === 'right' ? '，答對' : '，答錯'}`} aria-current={i === position ? 'step' : undefined}>{i + 1}</button>)}</nav>
        <div className={cn("practice-grid", q.parts && "structured-grid")}>
          <section id="question" className="question-card glass" aria-labelledby="question-title" tabIndex={-1}>
            <div className="card-heading"><span>{calculation ? `課本第 ${q.number} 題` : `第 ${String(position + 1).padStart(2, '0')} 題`}</span><span className="muted">{calculation ? '逐小題作答' : '單選'}</span></div>
            <h3 id="question-title">{q.stem || q.question}</h3>
            {q.parts ? <CalculationParts key={q.id} questionId={q.id} parts={q.parts} drafts={partDrafts} submitted={partAnswers}
              onDraft={(key, values) => setPartDrafts(old => ({...old, [key]:values}))}
              onSubmit={(key, values) => setPartAnswers(old => ({...old, [key]:values}))}
              onRetry={key => { setPartAnswers(old => {const next={...old}; delete next[key]; return next;}); setPartDrafts(old => {const next={...old}; delete next[key]; return next;}); }} /> : calculation ? <div className="calculation-actions" key={q.id}>
              {!revealed ? <Button onClick={() => setRevealedId(q.id)}>查看答案與詳解</Button> : !answered ? <>
                <p className="muted">核對後，記錄這題的練習結果。</p>
                <div className="self-review" role="group" aria-label="自行核對結果">
                  <Button variant="outline" onClick={() => setAnswers(old => ({ ...old, [q.id]: 0 }))}><Check size={16} />答對</Button>
                  <Button variant="outline" onClick={() => setAnswers(old => ({ ...old, [q.id]: 1 }))}><RotateCcw size={16} />需複習</Button>
                </div>
              </> : null}
            </div> : <div className="options" role="group" aria-label="答案選項" key={q.id}>
              {q.options.map((option, i) => {
                const isRight = answered && i === q.correctIndex;
                const isWrong = answered && i === selected && !isRight;
                return <button key={i} data-option={i} className={cn('option', isRight && 'answer-correct', isWrong && 'answer-wrong')} disabled={answered} onClick={() => setAnswers(old => ({ ...old, [q.id]: i }))}>
                  <span className="option-letter">{String.fromCharCode(65 + i)}</span><span className="option-text">{option}</span>
                  {isRight ? <span className="answer-mark"><Check size={18} /><span className="sr-only">正確答案</span></span> : isWrong ? <span className="answer-mark"><X size={18} /><span className="sr-only">選錯的答案</span></span> : null}
                </button>;
              })}
            </div>}
            {!q.parts && <div className="question-footer"><div className={cn('result', answered && (correct ? 'text-correct' : 'text-wrong'))} role="status" aria-live="polite">{answered ? (correct ? <><Check size={16} />{calculation ? '自行核對：答對' : '答對'}</> : <><X size={16} />{calculation ? '自行核對：需複習' : `答錯，正確答案為 ${String.fromCharCode(65 + q.correctIndex)}`}</>) : ''}</div>{answered && <Button variant="ghost" size="sm" onClick={retry} className="retry"><RotateCcw size={14} />重做此題</Button>}</div>}
            <div className="pagination"><Button variant="outline" disabled={position === 0} onClick={() => moveTo(position - 1)}><ChevronLeft size={16} />上一題</Button><span>{position + 1} / {list.length}</span><Button disabled={position === list.length - 1} onClick={() => moveTo(position + 1)}>下一題<ChevronRight size={16} /></Button></div>
          </section>
          {!q.parts && <section className={cn('explanation-card glass', !revealed && 'explanation-empty')} aria-labelledby="explanation-title" aria-live="polite">
            <div className="card-heading"><h3 id="explanation-title">詳解</h3>{revealed && <span className="explanation-answer">{calculation ? '計算過程與答案' : `答案 ${String.fromCharCode(65 + q.correctIndex)}`}</span>}</div>
            {!revealed ? <div className="empty-explanation"><BookOpen size={28} strokeWidth={1.2} /><p>{calculation ? '完成計算後，點選查看答案與詳解' : '作答後顯示詳解'}</p></div> : <div className="explanation-body" key={q.id}>
              <p className="concept">{q.explanation.concept}</p>
              <ol className="steps">{q.explanation.steps.map((step, i) => <li key={i}><span className="step-index">{i + 1}</span><p>{step}</p></li>)}</ol>
              {q.explanation.note && <div className="question-note"><span>題目補充</span><p>{q.explanation.note}</p>{q.question.includes('營業租賃') && <a href="https://www.ifrs.org/issued-standards/list-of-standards/ifrs-16-leases/" target="_blank" rel="noreferrer">IFRS 16 原文<ArrowUpRight size={12} /></a>}</div>}
            </div>}
          </section>}
        </div>
      </main>
    </div>
  </div>;
}
