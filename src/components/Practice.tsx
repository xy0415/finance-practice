import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChartNoAxesCombined, Coins, Calculator, BookOpen, ChevronLeft, ChevronRight, Check, X, RotateCcw, ArrowUpRight, ArrowLeft,
  Star, Settings, Sigma, FileUp, Timer, ListChecks, Shuffle,
} from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import CalculationParts from './CalculationParts';
import { partCorrect, type Part, type Responses } from '../lib/grading';

// ── 題庫自動載入 ──────────────────────────────────────────────
// src/data/subjects/ 底下每一個 .json 是一份「科目分類 → 考試/題庫」資料檔。
// 新增科目或考試時，只要照 _template.json.example 的格式放一份新檔案進去，
// 網站會自動出現在首頁，不需要改任何程式。格式說明見 README.md。
// 題型：type 省略或 "choice" 為單選題；"numeric" 為單一數值計算題，
// 用 answerValue（正解數值）與 tolerance（容差，預設 0.01）判分，unit 為單位標示；
// "calculation" 為多小題計算題，用 stem（題幹）與 parts（子題，逐小題填答判分）。
type Explanation = { concept: string; steps: string[]; note: string | null; calculator?: string };
type Question = {
  id: string; setId: string; number: number; question: string;
  type?: 'choice' | 'numeric' | 'calculation';
  stem?: string; parts?: Part[];
  options: string[]; correctIndex: number;
  answerValue?: number; tolerance?: number; unit?: string;
  explanation: Explanation;
};
type QuizSet = { id: string; group: string; title: string; shortTitle: string; source?: string };
type ExamData = {
  term?: string;
  subject: { id: string; name: string; order?: number };
  exam: { id: string; title: string; type?: string; description?: string; order?: number };
  sets: QuizSet[];
  questions: Question[];
};

const modules = import.meta.glob<ExamData>('../data/subjects/*.json', { eager: true, import: 'default' });
const exams: ExamData[] = Object.values(modules).sort((a, b) =>
  (a.subject.order ?? 99) - (b.subject.order ?? 99) ||
  a.subject.name.localeCompare(b.subject.name, 'zh-Hant') ||
  (a.exam.order ?? 99) - (b.exam.order ?? 99) ||
  a.exam.title.localeCompare(b.exam.title, 'zh-Hant'));
// 學期排序：一上<一下<二上<…，未分類最後
const examTerm = (e: ExamData) => {
  const term = e.term || '未分類';
  const match = term.match(/^([一二三四五六])([上下])$/);
  if (!match) return term;
  const semester = 'Y' + ('一二三四五六'.indexOf(match[1])+1) + 'S' + (match[2]==='上'?1:2);
  if (e.exam.type==='期中') return semester+' MT';
  if (e.exam.type==='期末') return semester+' Final';
  return semester;
};
const allTerms = [...new Set(['Y2S1 MT', ...exams.map(examTerm)])].sort((a,b) =>
  a.replace(' MT',' 1').replace(' Final',' 2').localeCompare(b.replace(' MT',' 1').replace(' Final',' 2')));
const latestTerm = allTerms.filter(t=>t!=='未分類' && exams.some(e=>examTerm(e)===t)).at(-1) || '全部';
const homeTitle = (e:ExamData) => {
  if(e.exam.id==='financial-management-sophomore-fall-final') return '選擇題庫';
  if(e.exam.id==='financial-management-final-selected') return '計算題庫';
  return e.exam.title;
};


const allQuestions = exams.flatMap(e => e.questions);
const totalQuestions = allQuestions.length;
const questionById = new Map(allQuestions.map(q => [q.id, q]));

const storageKey = 'quiz-hub-v1';
const legacyStorageKey = 'finance-practice-v1'; // 舊版財管網站的進度，自動沿用
const settingsKey = 'quiz-hub-settings-v1';
type Answers = Record<string, number>;
type QMeta = {
  wrong: number; attempts: number; streak: number; inReview: boolean;
  favorite?: boolean; note?: string; lastWrong?: number;
};
// 各模式作答紀錄分開：練習沿用 answers/meta/partDrafts/partAnswers（舊進度相容），
// 錯題複習與星號題目各有獨立紀錄；星號與筆記是題目屬性，跨模式共用（存在 meta）。
type ModeRecord = {
  answers: Answers; partDrafts: Responses; partAnswers: Responses;
  streaks: Record<string, number>; // 錯題複習連續答對次數
};
const emptyRecord = (): ModeRecord => ({ answers: {}, partDrafts: {}, partAnswers: {}, streaks: {} });
type SavedState = {
  answers: Answers; meta?: Record<string, QMeta>;
  partDrafts?: Responses; partAnswers?: Responses;
  modeRecords?: Partial<Record<'review' | 'starred', ModeRecord>>;
  examId?: string; setId?: string; position?: number;
};
type Settings = {
  dark: boolean; fontScale: number; shuffleQ: boolean; shuffleOpt: boolean; autoNext: boolean;
};
const defaultSettings: Settings = { dark: false, fontScale: 1, shuffleQ: false, shuffleOpt: false, autoNext: false };
type Mode = 'practice' | 'review' | 'starred' | 'mock';
type Filter = 'all' | 'todo' | 'wrong' | 'favorite';

const isNumeric = (q: Question) => q.type === 'numeric';
function isCorrect(q: Question, value: number | undefined): boolean {
  if (value === undefined) return false;
  if (isNumeric(q)) return Math.abs(value - (q.answerValue ?? NaN)) <= (q.tolerance ?? 0.01);
  return value === q.correctIndex;
}
function shuffled<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function examIdFromHash(): string | null {
  const match = window.location.hash.match(/^#exam=(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

const FORMULAS: { group: string; items: [string, string][] }[] = [
  { group: '債券評價', items: [
    ['債券價格', 'P = C×[1−(1+y)⁻ⁿ]/y + F×(1+y)⁻ⁿ（C 每期票息、y 每期殖利率、n 期數、F 面額）'],
    ['半年付息', '票息與殖利率各除以 2、期數乘以 2，再套上式'],
    ['平價條件', '票面利率 = YTM 時 P = F；票面利率 > YTM 溢價，反之折價'],
    ['當期收益率', '年票息 ÷ 目前市價（不等於 YTM）'],
  ] },
  { group: '貨幣時間價值', items: [
    ['終值 / 現值', 'FV = PV×(1+r)ⁿ；PV = FV÷(1+r)ⁿ'],
    ['普通年金現值', 'PV = PMT×[1−(1+r)⁻ⁿ]/r'],
    ['普通年金終值', 'FV = PMT×[(1+r)ⁿ−1]/r'],
    ['期初年金', '普通年金結果 ×(1+r)'],
    ['永續年金', 'PV = PMT÷r；成長型 PV = PMT₁÷(r−g)'],
    ['有效年利率', 'EAR = (1+名目利率/m)ᵐ − 1（m 為每年複利次數）'],
  ] },
  { group: '投資決策', items: [
    ['NPV', 'NPV = Σ CFₜ÷(1+r)ᵗ，含 t=0 的期初投入（負值）'],
    ['IRR', '使 NPV = 0 的折現率；正常現金流下 IRR > 資本成本 ⇔ NPV > 0'],
    ['MIRR', 'MIRR = (流入以再投資率累積的終值 ÷ 流出現值)^(1/n) − 1'],
    ['獲利指數 PI', 'PI = 流入現值 ÷ 期初投入；接受門檻 PI > 1'],
    ['還本期間', '累計現金流收回期初投入的時間；折現還本用各年現值累計'],
    ['EAA（等額年金）', 'EAA = NPV×r÷[1−(1+r)⁻ⁿ]，不同壽命可重複方案比較用'],
  ] },
  { group: '資本預算現金流', items: [
    ['營運現金流', 'OCF = 稅後淨利 + 折舊 = EBIT×(1−稅率) + 折舊'],
    ['稅後出售收入', '售價 − (售價 − 帳面價值)×稅率'],
    ['財務損平銷量', 'Q = (固定成本 + 期初投資÷年金現值因子) ÷ (售價 − 單位變動成本)'],
    ['攸關成本', '機會成本要計入；沉沒成本、融資利息不計入專案現金流'],
  ] },
  { group: 'FC-200V 提醒', items: [
    ['CMPD', 'Set=End；輸入 n、I%、PV、PMT、FV、P/Y、C/Y 後，移至待求項目按 SOLVE。付出為負、收入為正'],
    ['CASH', '先輸入 I%，再進 Csh=D.Editor 逐筆輸入現金流（t=0 起），ESC 返回後對 NPV / IRR / PBP / NFV 按 SOLVE'],
    ['常見錯誤', 'P/Y、C/Y 預設可能為 12，年付息題要改為 1；I%=0 時 PBP 為普通還本期間'],
  ] },
];

export default function Practice() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const [subjectFilter,setSubjectFilter]=useState<string | null>(null);
  const [chapter,setChapter] = useState<string | null>(null);
  const [examId, setExamId] = useState<string | null>(null);
  const [setId, setSetId] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [pending, setPending] = useState<number | undefined>(undefined); // 已選取未送出（防誤觸）
  const [partDrafts, setPartDrafts] = useState<Responses>({});
  const [partAnswers, setPartAnswers] = useState<Responses>({});
  const [meta, setMeta] = useState<Record<string, QMeta>>({});
  const [modeRecords, setModeRecords] = useState<Record<'review' | 'starred', ModeRecord>>(
    { review: emptyRecord(), starred: emptyRecord() });
  // 進入錯題/星號模式時固定題目清單，作答中移出錯題或取消星號不會讓畫面跳題
  const [reviewIds, setReviewIds] = useState<string[]>([]);
  const [starredIds, setStarredIds] = useState<string[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [mode, setMode] = useState<Mode>('practice');
  const [filter, setFilter] = useState<Filter>('all');
  const [panel, setPanel] = useState<null | 'settings' | 'formulas' | 'import'>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [termFilter, setTermFilter] = useState<string>(() => {
    return latestTerm;
  });
  useEffect(()=>{
    try {
      const saved=localStorage.getItem('quiz-hub-term');
      if(saved && (saved==='全部'||allTerms.includes(saved))) setTermFilter(saved);
    } catch { /* keep latest */ }
  },[]);
  const [expandedTerms, setExpandedTerms] = useState<Record<string, boolean>>({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [resume, setResume] = useState<{ examId: string; setId: string; position: number } | null>(null);
  // 模擬考
  const [mockIds, setMockIds] = useState<string[] | null>(null);
  const [mockAnswers, setMockAnswers] = useState<Answers>({});
  const [mockPos, setMockPos] = useState(0);
  const [mockEnd, setMockEnd] = useState<number | null>(null);
  const [mockDone, setMockDone] = useState(false);
  const [mockReviewId, setMockReviewId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [numericInput, setNumericInput] = useState('');
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    let saved: SavedState = { answers: {} };
    try {
      saved = JSON.parse(localStorage.getItem(storageKey) || 'null')
        || JSON.parse(localStorage.getItem(legacyStorageKey) || '{}');
    } catch { /* Corrupt or unavailable storage falls back to a fresh session. */ }
    const clean: Answers = {};
    for (const q of allQuestions) {
      const value = saved.answers?.[q.id];
      if (!q.parts && typeof value === 'number' && Number.isFinite(value)
        && (isNumeric(q) || (Number.isInteger(value) && value >= 0 && value < q.options.length))) {
        clean[q.id] = value;
      }
    }
    setAnswers(clean);
    const restoreParts = (raw: unknown): Responses => {
      const result: Responses = {};
      if (!raw || typeof raw !== 'object') return result;
      for (const q of allQuestions) for (const part of q.parts || []) {
        const key = `${q.id}:${part.id}`, values = (raw as Responses)[key];
        if (values && typeof values === 'object' && !Array.isArray(values)) {
          result[key] = Object.fromEntries(
            part.fields.filter(f => typeof values[f.id] === 'string').map(f => [f.id, values[f.id]]));
        }
      }
      return result;
    };
    setPartDrafts(restoreParts(saved.partDrafts));
    setPartAnswers(restoreParts(saved.partAnswers));
    const restoreRecord = (raw?: ModeRecord): ModeRecord => {
      const rec = emptyRecord();
      if (!raw || typeof raw !== 'object') return rec;
      for (const q of allQuestions) {
        const value = raw.answers?.[q.id];
        if (!q.parts && typeof value === 'number' && Number.isFinite(value)
          && (isNumeric(q) || (Number.isInteger(value) && value >= 0 && value < q.options.length))) {
          rec.answers[q.id] = value;
        }
        const streak = raw.streaks?.[q.id];
        if (typeof streak === 'number' && streak > 0) rec.streaks[q.id] = streak;
      }
      rec.partDrafts = restoreParts(raw.partDrafts);
      rec.partAnswers = restoreParts(raw.partAnswers);
      return rec;
    };
    setModeRecords({
      review: restoreRecord(saved.modeRecords?.review),
      starred: restoreRecord(saved.modeRecords?.starred),
    });
    if (saved.meta && typeof saved.meta === 'object') setMeta(saved.meta);
    try {
      const s = JSON.parse(localStorage.getItem(settingsKey) || 'null');
      if (s) setSettings({ ...defaultSettings, ...s });
      else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        setSettings({ ...defaultSettings, dark: true });
      }
    } catch { /* keep defaults */ }
    if (saved.examId && exams.some(e => e.exam.id === saved.examId) && saved.setId) {
      setResume({ examId: saved.examId, setId: saved.setId, position: saved.position ?? 0 });
    }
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
        setPosition(0); setMode('practice'); setFilter('all');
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
      localStorage.setItem(storageKey, JSON.stringify({ answers, meta, partDrafts, partAnswers, modeRecords, examId, setId, position }));
    } catch { setSaveError(true); }
  }, [answers, meta, partDrafts, partAnswers, modeRecords, examId, setId, position, loaded]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { /* ignore */ }
    document.documentElement.dataset.theme = settings.dark ? 'dark' : 'light';
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale));
  }, [settings, loaded]);

  // 模擬考計時
  useEffect(() => {
    if (mode !== 'mock' || !mockIds || mockDone || !mockEnd) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= mockEnd) submitMock();
    }, 500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, mockIds, mockDone, mockEnd]);

  // 進入錯題複習/星號題目時固定當下清單（來源：練習錯題紀錄/星號收藏）
  useEffect(() => {
    if (!loaded || !examId) return;
    const current = exams.find(e => e.exam.id === examId);
    if (!current) return;
    if (mode === 'review') {
      setReviewIds(current.questions.filter(q => meta[q.id]?.inReview)
        .sort((a, b) => (meta[b.id]?.wrong ?? 0) - (meta[a.id]?.wrong ?? 0)
          || (meta[a.id]?.lastWrong ?? 0) - (meta[b.id]?.lastWrong ?? 0))
        .map(q => q.id));
    }
    if (mode === 'starred') {
      setStarredIds(current.questions.filter(q => meta[q.id]?.favorite).map(q => q.id));
    }
    // 只在切換模式/題庫時固定清單，作答造成的 meta 變化不重排
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, examId, loaded]);

  const subjects = useMemo(() => {
    const map = new Map<string, { id: string; name: string; exams: ExamData[] }>();
    for (const e of exams) {
      if (!map.has(e.subject.id)) map.set(e.subject.id, { id: e.subject.id, name: e.subject.name, exams: [] });
      map.get(e.subject.id)!.exams.push(e);
    }
    return [...map.values()];
  }, []);

  const openExam = (e: ExamData) => { window.location.hash = `exam=${encodeURIComponent(e.exam.id)}`; };
  const goHome = () => {
    setMenuOpen(false);
    history.pushState(null, '', window.location.pathname + window.location.search);
    setExamId(null);
    window.scrollTo({ top: 0 });
  };
  const patchMeta = (id: string, patch: Partial<QMeta>) =>
    setMeta(old => ({
      ...old,
      [id]: { wrong: 0, attempts: 0, streak: 0, inReview: false, ...old[id], ...patch },
    }));

  function recordResult(q: Question, value: number) {
    return recordOutcome(q, isCorrect(q, value));
  }
  function recordOutcome(q: Question, correct: boolean) {
    setMeta(old => {
      const m: QMeta = { wrong: 0, attempts: 0, streak: 0, inReview: false, ...old[q.id] };
      m.attempts += 1;
      if (correct) {
        m.streak += 1;
        if (m.streak >= 2) m.inReview = false;
      } else {
        m.wrong += 1; m.streak = 0; m.inReview = true; m.lastWrong = Date.now();
      }
      return { ...old, [q.id]: m };
    });
    return correct;
  }

  // 統一作答狀態：依指定模式紀錄判定（calculation 以子題完成度，其餘以 answers）
  const statusOf = (q: Question, ans: Answers, parts: Responses): 'todo' | 'partial' | 'right' | 'wrong' => {
    if (q.parts) {
      const done = q.parts.filter(part => parts[`${q.id}:${part.id}`]);
      if (!done.length) return 'todo';
      if (done.length !== q.parts.length) return 'partial';
      return q.parts.every(part => partCorrect(part, parts[`${q.id}:${part.id}`])) ? 'right' : 'wrong';
    }
    return ans[q.id] === undefined ? 'todo' : isCorrect(q, ans[q.id]) ? 'right' : 'wrong';
  };
  const qStatus = (q: Question) => statusOf(q, answers, partAnswers); // 練習紀錄（首頁/單元進度）
  const qDone = (q: Question) => qStatus(q) === 'right' || qStatus(q) === 'wrong';
  const qRight = (q: Question) => qStatus(q) === 'right';

  useEffect(()=>{
    const current=document.querySelector<HTMLElement>('.question-nav .current');
    const row=current?.parentElement;
    if(row && current) row.scrollLeft=current.offsetLeft-(row.clientWidth-current.offsetWidth)/2;
  },[examId,mode,position,mockPos,setId,filter,mockIds,reviewIds,starredIds]);
  const header = (
    <header className="topbar glass">
      <button type="button" onClick={goHome} className="brand" aria-label="FinQuiz 首頁">
        <span className="brand-icon" aria-hidden="true"><svg viewBox="0 0 64 64" width="38" height="38"><rect x="4" y="4" width="56" height="44" rx="16" fill="#4255ff" /><polygon points="16,46 16,61 34,48" fill="#4255ff" /><rect x="23" y="15" width="7.5" height="27" rx="2" fill="#fff" /><rect x="23" y="15" width="21" height="7.5" rx="2" fill="#fff" /><rect x="23" y="26.5" width="16" height="6.5" rx="2" fill="#ffcd1f" /><circle cx="49.5" cy="39.5" r="3.6" fill="#98e3ff" /></svg></span>
        <h1>Fin<span className="brand-quiz">Quiz</span></h1>
      </button>
      <div className="topbar-actions">
        <span className="total">{subjects.length} 個科目　{exams.length} 份題庫　{totalQuestions} 題</span>
        <button type="button" className="tool-button" onClick={() => setPanel('formulas')} aria-label="公式速查">
          <Sigma size={16} /><span>公式</span>
        </button>
        <button type="button" className="tool-button" onClick={() => setPanel('import')} aria-label="貼上文字轉題庫">
          <FileUp size={16} /><span>匯入</span>
        </button>
        <button type="button" className="tool-button" onClick={() => setPanel('settings')} aria-label="設定">
          <Settings size={16} /><span>設定</span>
        </button>
      </div>
    </header>
  );

  const panels = panel && (
    <div className="panel-overlay" role="dialog" aria-modal="true"
      aria-label={panel === 'settings' ? '設定' : panel === 'formulas' ? '公式速查' : '貼上文字轉題庫'}
      onClick={() => setPanel(null)}>
      <div className="panel" onClick={e => e.stopPropagation()}>
        <div className="panel-heading">
          <h2>{panel === 'settings' ? '設定' : panel === 'formulas' ? '公式速查' : '貼上文字轉題庫'}</h2>
          <button type="button" className="tool-button" onClick={() => setPanel(null)} aria-label="關閉"><X size={16} /></button>
        </div>
        {panel === 'settings' && <SettingsPanel settings={settings} onChange={setSettings} />}
        {panel === 'formulas' && <div className="formula-list">
          {FORMULAS.map(g => <section key={g.group}>
            <h3>{g.group}</h3>
            {g.items.map(([name, body]) => <div className="formula-row" key={name}>
              <span className="formula-name">{name}</span><span>{body}</span>
            </div>)}
          </section>)}
        </div>}
        {panel === 'import' && <ImportPanel />}
      </div>
    </div>
  );

  const exam = exams.find(e => e.exam.id === examId) || null;

  // ── 首頁：科目分類總覽 ──────────────────────────────────────
  if (!exam) {
    const available = subjects.filter(s=>s.exams.some(e=>examTerm(e)===termFilter));
    const activeSubject = available.find(s=>s.id===subjectFilter) ?? available[0];
    const scoped = activeSubject?.exams.filter(e=>examTerm(e)===termFilter) ?? [];
    const questions = scoped.flatMap(e=>e.questions);
    const totalDone = questions.filter(qDone).length;
    const totalRight = questions.filter(qRight).length;
    const accuracy = totalDone ? Math.round(totalRight / totalDone * 100) : null;
    const reviewCount = questions.filter(q=>meta[q.id]?.inReview).length;
    const units = scoped.flatMap(e=>e.sets.map(u=>{
      const items=e.questions.filter(q=>q.setId===u.id);
      return {e,u,total:items.length,done:items.filter(qDone).length};
    })).filter(unit=>unit.total>0);
    const chapters = [...new Set(units.map(({u})=>u.group || u.shortTitle))].map((group,i)=>{
      const members=units.filter(({u})=>(u.group || u.shortTitle)===group);
      const name=members.length>1 ? members[0].u.shortTitle.replace(/\s+\d+$/, '') : members[0].u.shortTitle;
      return {group,name,Icon:[BookOpen,ChartNoAxesCombined,Coins,Calculator][i%4],units:members,
        total:members.reduce((n,u)=>n+u.total,0),done:members.reduce((n,u)=>n+u.done,0)};
    });
    const selected=chapters.find(c=>c.group===chapter);
    const resumeExam = resume ? scoped.find(e => e.exam.id === resume.examId) : null;
    const resumeSet = resumeExam?.sets.find(s => s.id === resume!.setId);
    return <div className="app-shell">
      {header}
      <main className="home-content">
        <div className="term-chips" role="group" aria-label="考試分類">
          {['全部', ...allTerms].map(t => (
            <button type="button" key={t} className={`chip${termFilter === t ? ' on' : ''}`}
              aria-pressed={termFilter === t}
              onClick={() => { setChapter(null); setSubjectFilter(null); setTermFilter(t); try { localStorage.setItem('quiz-hub-term', t); } catch { /* ignore */ } }}>
              {t}
            </button>
          ))}
        </div>
        {available.length>1 && <div className="term-chips" role="group" aria-label="科目">
          {available.map(s=><button key={s.id} type="button" className={'chip'+(activeSubject?.id===s.id?' on':'')}
            aria-pressed={activeSubject?.id===s.id} onClick={()=>{setChapter(null);setSubjectFilter(s.id)}}>{s.name}</button>)}
        </div>}
        {chapters.length>0 && <section className="home-ledger" aria-label="作答進度總覽">
          <div className="tree-head"><h2>{activeSubject?.name} · 章節技能樹</h2><div className="ledger-stats">
            <span><b>{totalDone}</b> / {questions.length} 已作答</span>
            <span><b>{totalRight}</b> 答對</span>
            <span>{accuracy === null ? '正確率 —' : <>正確率 <b>{accuracy}%</b></>}</span>
            {reviewCount > 0 && <span>錯題複習 <b>{reviewCount}</b> 題</span>}
          </div>
          </div>
          <div className="skill-path" style={{gridTemplateColumns:"repeat("+Math.min(4,chapters.length)+",minmax(0,1fr))"}}>
            {chapters.map(({group,name,Icon,total,done},i)=>
              <button type="button" key={group} aria-expanded={chapter===group}
                aria-label={group+' '+name+'，已作答 '+done+' / '+total+' 題'}
                onClick={()=>setChapter(chapter===group?null:group)}>
                {i%4!==0 && <svg className="skill-link" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                  <path d={i===2?'M0 20 C35 -16 65 56 100 20':'M0 20 C35 56 65 -16 100 20'} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
                </svg>}
                <span className="skill-ring">
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="9"/>
                    {done>0 && <circle cx="50" cy="50" r="45" fill="none" pathLength="100" stroke="var(--color-accent)" strokeWidth="9" strokeLinecap="round" transform="rotate(-90 50 50)" strokeDasharray={100*done/total+' 100'}/>}
                  </svg>
                  <Icon aria-hidden="true"/>
                </span>
                <strong>{name}</strong><span>{done} / {total}</span>
              </button>)}
          </div>
          {selected && <div className="skill-units">
            {selected.units.map(({e,u,done,total})=>
              <button type="button" key={u.id} onClick={()=>{setSetId(u.id);setChapter(null);openExam(e)}}>
                <span>{homeTitle(e)} · {u.shortTitle}</span><span>{done} / {total}</span><ChevronRight size={16}/>
              </button>)}
          </div>}
          {resumeExam && resumeSet && totalDone > 0 && (
            <button type="button" className="resume-button" onClick={() => {
              setSetId(resume!.setId); setPosition(resume!.position);
              openExam(resumeExam);
              // hashchange 會重置位置，延後還原
              setTimeout(() => { setSetId(resume!.setId); setPosition(resume!.position); }, 50);
            }}>
              繼續上次：{homeTitle(resumeExam)}／{resumeSet.shortTitle} 第 {resume!.position + 1} 題
              <ChevronRight size={15} />
            </button>
          )}
          {reviewCount > 0 && (() => {
            const target = scoped.find(e => e.questions.some(q => meta[q.id]?.inReview));
            return target ? <button type="button" className="resume-button review-entry" onClick={() => {
              openExam(target);
              setTimeout(() => setMode('review'), 50);
            }}>錯題複習（{reviewCount} 題）<ChevronRight size={15} /></button> : null;
          })()}
        </section>}
        {(termFilter === '全部' ? allTerms.filter(t=>exams.some(e=>examTerm(e)===t)) : allTerms.filter(t => t === termFilter)).map(term => {
          const termExams = exams.filter(e => examTerm(e) === term);
          const collapsed = termFilter === '全部' && term !== latestTerm && !expandedTerms[term];
          const termSubjects = subjects
            .map(s => ({ ...s, exams: s.exams.filter(e => examTerm(e) === term) }))
            .filter(s => s.exams.length > 0 && (termFilter==='全部' || s.id===activeSubject?.id));
          return <section className="term-block" key={term} aria-label={`${term} 考試`}>
            <div className="term-heading">
              <h3>{term}</h3>
              <span>{(termFilter==="全部"?termExams:scoped).length} 份題庫，{(termFilter==="全部"?termExams:scoped).reduce((n, e) => n + e.questions.length, 0)} 題</span>
              {termFilter === '全部' && term !== latestTerm && (
                <button type="button" className="tool-button" aria-expanded={!collapsed}
                  onClick={() => setExpandedTerms(old => ({ ...old, [term]: collapsed }))}>
                  {collapsed ? '展開' : '收合'}
                </button>
              )}
            </div>
            {!termExams.length && <div className="empty-state"><BookOpen size={22}/> 尚無期中題庫　<button className="chip" onClick={()=>{setTermFilter(latestTerm);try{localStorage.setItem('quiz-hub-term',latestTerm)}catch{}}}>查看 {latestTerm}</button></div>}
            {!collapsed && termSubjects.map((subject, si) => (
              <section className="subject-block" key={subject.id} aria-labelledby={`subject-${term}-${subject.id}`}>
                <div className="subject-heading">
                  <h3 id={`subject-${term}-${subject.id}`}><span className="subject-index">{String(si + 1).padStart(2, '0')}</span>{subject.name}</h3>
                  <span>{subject.exams.length} 份題庫，{subject.exams.reduce((n, e) => n + e.questions.length, 0)} 題</span>
                </div>
                <div className="exam-grid">
                  {subject.exams.map((e, ei) => {
                    const done = e.questions.filter(q => qDone(q)).length;
                    const right = e.questions.filter(q => qRight(q)).length;
                    const wrong = done - right;
                    const review = e.questions.filter(q => meta[q.id]?.inReview).length;
                    return <button type="button" key={e.exam.id} className="exam-card glass" style={{ animationDelay: `${ei * 70}ms` }} onClick={() => openExam(e)}>
                      <span className="exam-card-top">
                        <span className="exam-title"><span className="exam-index">{String(ei + 1).padStart(2, '0')}</span>{homeTitle(e)}</span>
                        {e.exam.type && <span className="exam-type-tag">{e.exam.type}</span>}
                        <ChevronRight size={18} className="exam-arrow" />
                      </span>
                      {e.exam.description && <span className="exam-desc">{e.exam.description}</span>}
                      <span className="exam-meta">
                        <span>{e.sets.length} 個單元，{e.questions.length} 題</span>
                        <span>{done > 0 ? `已作答 ${done} 題，答對 ${right} 題，正確率 ${Math.round(right / done * 100)}%` : '尚未作答'}{review > 0 ? `，錯題 ${review} 題` : ''}</span>
                      </span>
                      <span className="exam-progress segmented" role="progressbar" aria-label={`${homeTitle(e)}作答進度`} aria-valuemin={0} aria-valuemax={e.questions.length} aria-valuenow={done}>
                        <span className="seg-right" style={{ width: `${e.questions.length ? right / e.questions.length * 100 : 0}%` }} />
                        <span className="seg-wrong" style={{ width: `${e.questions.length ? wrong / e.questions.length * 100 : 0}%` }} />
                      </span>
                    </button>;
                  })}
                </div>
              </section>
            ))}
          </section>;
        })}
        <footer className="home-footer">v20261228-06　{saveError ? '進度僅保留於本次作答' : '進度保存在此瀏覽器，不會跨裝置同步'}</footer>
      </main>
      {panels}
    </div>;
  }

  // ── 刷題頁 ──────────────────────────────────────────────────
  const currentSet = exam.sets.find(s => s.id === setId) || exam.sets[0];
  const setQuestions = exam.questions.filter(q => q.setId === currentSet.id);
  const reviewCount = exam.questions.filter(q => meta[q.id]?.inReview).length;
  const starredCount = exam.questions.filter(q => meta[q.id]?.favorite).length;
  const byIds = (ids: string[]) => ids.map(id => questionById.get(id))
    .filter((q): q is Question => !!q && exam.questions.includes(q));

  const filtering = filter !== 'all';
  let list: Question[];
  if (mode === 'review') list = byIds(reviewIds);
  else if (mode === 'starred') list = byIds(starredIds);
  else if (filtering) {
    list = exam.questions.filter(q => {
      if (filter === 'todo') return !qDone(q);
      if (filter === 'wrong') return qStatus(q) === 'wrong';
      if (filter === 'favorite') return !!meta[q.id]?.favorite;
      return true;
    });
  } else list = setQuestions;
  if (mode === 'practice' && settings.shuffleQ && !filtering) list = shuffled(list, seed);

  // 目前模式的作答紀錄（練習用既有 state，錯題/星號用各自紀錄）
  const activeRecord: ModeRecord = mode === 'review' || mode === 'starred'
    ? modeRecords[mode]
    : { answers, partDrafts, partAnswers, streaks: {} };
  const patchRecord = (patch: Partial<ModeRecord>) => {
    if (mode !== 'review' && mode !== 'starred') return;
    setModeRecords(old => ({ ...old, [mode]: { ...old[mode], ...patch } }));
  };
  const activeStatus = (item: Question) => statusOf(item, activeRecord.answers, activeRecord.partAnswers);

  const pos = Math.min(position, Math.max(list.length - 1, 0));
  const q = list[pos];
  const selected = q ? activeRecord.answers[q.id] : undefined;
  const answered = selected !== undefined;
  const correct = q ? isCorrect(q, selected) : false;
  const completed = setQuestions.filter(item => qDone(item)).length;
  const chooseSet = (id: string) => { closeMenu(); setSetId(id); setPosition(0); setMode('practice'); };
  const moveTo = (index: number) => {
    setPosition(Math.max(0, Math.min(index, list.length - 1)));
    setNumericInput(''); setPending(undefined);
    setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };
  const retry = () => {
    setPending(undefined);
    if (!q) return;
    const copy = { ...activeRecord.answers }; delete copy[q.id];
    if (mode === 'practice') setAnswers(copy); else patchRecord({ answers: copy });
  };

  // 錯題複習判分：連續答對 2 次移出錯題清單（只動 inReview 旗標，不動練習紀錄）
  const recordReviewOutcome = (question: Question, correct: boolean) => {
    const streak = correct ? (modeRecords.review.streaks[question.id] ?? 0) + 1 : 0;
    patchRecord({ streaks: { ...modeRecords.review.streaks, [question.id]: streak } });
    if (correct && streak >= 2) patchMeta(question.id, { inReview: false });
  };

  const answerQuestion = (value?: number) => {
    const v = value ?? pending;
    if (!q || answered || v === undefined) return;
    const ok = isCorrect(q, v);
    if (mode === 'practice') {
      recordResult(q, v);
      setAnswers(old => ({ ...old, [q.id]: v }));
    } else {
      patchRecord({ answers: { ...activeRecord.answers, [q.id]: v } });
      if (mode === 'review') recordReviewOutcome(q, ok);
    }
    setPending(undefined);
    if (ok && settings.autoNext && mode === 'practice' && pos < list.length - 1) {
      setTimeout(() => moveTo(pos + 1), 900);
    }
  };

  function submitMock() {
    // 模擬考紀錄獨立：不寫入練習紀錄，也不自動加入錯題複習
    if (!mockIds || mockDone) return;
    setMockDone(true);
  }
  const startMock = (count: number, minutes: number) => {
    const pool = exam.questions.filter(x => !x.parts);
    const ids = shuffled(pool, Math.floor(Math.random() * 1e9))
      .slice(0, Math.min(count, pool.length)).map(x => x.id);
    setMockIds(ids); setMockAnswers({}); setMockPos(0);
    setMockDone(false); setMockReviewId(null);
    setMockEnd(Date.now() + minutes * 60000); setNow(Date.now());
  };

  const setProgress = (s: QuizSet) => {
    const qs = exam.questions.filter(x => x.setId === s.id);
    return { total: qs.length, done: qs.filter(x => qDone(x)).length };
  };

  // 全部重刷：練習清目前單元、錯題/星號清該模式目前清單的作答紀錄，
  // 其他模式與其他單元不受影響，收藏與筆記保留
  const resetScope = mode === 'review'
    ? { label: '錯題複習', ids: new Set(list.map(x => x.id)) }
    : mode === 'starred'
      ? { label: '星號題目', ids: new Set(list.map(x => x.id)) }
      : { label: currentSet.shortTitle, ids: new Set(setQuestions.map(x => x.id)) };
  const resetAll = () => {
    if (mode === 'review' || mode === 'starred') {
      const ids = resetScope.ids;
      const strip = <T,>(obj: Record<string, T>) => Object.fromEntries(
        Object.entries(obj).filter(([key]) => !ids.has(key.split(':')[0])));
      patchRecord({
        answers: strip(activeRecord.answers),
        partDrafts: strip(activeRecord.partDrafts),
        partAnswers: strip(activeRecord.partAnswers),
        streaks: strip(activeRecord.streaks),
      });
      setPending(undefined); setNumericInput(''); setPosition(0); setConfirmReset(false);
      return;
    }
    const ids = new Set(setQuestions.map(x => x.id));
    setAnswers(old => Object.fromEntries(Object.entries(old).filter(([id]) => !ids.has(id))));
    const stripParts = (old: Responses) => Object.fromEntries(
      Object.entries(old).filter(([key]) => !ids.has(key.split(':')[0])));
    setPartDrafts(stripParts);
    setPartAnswers(stripParts);
    setMeta(old => Object.fromEntries(Object.entries(old).map(([id, m]) => [id, ids.has(id)
      ? { wrong: 0, attempts: 0, streak: 0, inReview: false, favorite: m.favorite, note: m.note }
      : m])));
    setPending(undefined); setNumericInput(''); setPosition(0);
    setMode('practice'); setFilter('all'); setConfirmReset(false);
  };

  return <div className={cn('app-shell study', menuOpen && 'menu-open')}>
    <a className="skip-link" href="#question">跳至題目</a>
    <div className="study-top">
      <button aria-label="返回首頁" onClick={goHome}><ArrowLeft size={20} /></button>
      <strong>{exam.subject.name}</strong>
      {mode !== 'mock' && q && <span>{pos + 1} / {list.length}</span>}
      <button aria-expanded={menuOpen} aria-controls="study-menu" onClick={() => setMenuOpen(!menuOpen)}>
        {menuOpen ? '收合' : '單元與模式'} {menuOpen ? <X size={16}/> : <ListChecks size={17}/>}
      </button>
      {mode !== 'mock' && q && <i style={{width: ((pos + 1) / list.length * 100) + '%'}} />}
    </div>
    {header}
    <div className="workspace">
      <main className="main-content">
        <aside id="study-menu">
        <button type="button" className="back-button" onClick={goHome}><ArrowLeft size={14} />{exam.subject.name}／{exam.exam.title}</button>

        <div className="mode-tabs" role="tablist" aria-label="作答模式">
          {([['practice', '練習'], ['review', `錯題複習${reviewCount ? `（${reviewCount}）` : ''}`], ['starred', `星號題目${starredCount ? `（${starredCount}）` : ''}`], ['mock', '模擬考']] as [Mode, string][])
            .map(([m, label]) => <button key={m} type="button" role="tab" aria-selected={mode === m}
              className={cn('mode-tab', mode === m && 'active')}
              onClick={() => { closeMenu(); setMode(m); setPosition(0); setNumericInput(''); }}>{label}</button>)}
        </div>

          {mode === 'practice' && <>
            <UnitTabs sets={exam.sets} currentId={currentSet.id}
              progress={setProgress} completed={completed} total={setQuestions.length}
              onChoose={chooseSet} />
            <section className="unit-header" aria-labelledby="unit-title">
              <div><div className="unit-label">{exam.subject.name} / {exam.exam.title}</div><h2 id="unit-title">{filtering ? '篩選結果' : currentSet.title}</h2></div>
              <div className="unit-progress"><span><b>{completed}</b> / {setQuestions.length}</span><span className="muted">本單元已作答</span></div>
            </section>
            <div className="toolbar">
              <select aria-label="篩選題目" value={filter}
                onChange={e => { closeMenu(); setFilter(e.target.value as Filter); setPosition(0); }}>
                <option value="all">全部題目</option>
                <option value="todo">未作答</option>
                <option value="wrong">答錯</option>
                <option value="favorite">收藏</option>
              </select>
              {settings.shuffleQ && <button type="button" className="tool-button bordered"
                onClick={() => { setSeed(Math.floor(Math.random() * 1e9)); setPosition(0); }}>
                <Shuffle size={14} /><span>重新洗牌</span>
              </button>}
              <button type="button" className="tool-button bordered reset-all" aria-label="全部重刷"
                onClick={() => setConfirmReset(true)}>
                <RotateCcw size={14} /><span>全部重刷</span>
              </button>
            </div>
          </>}
          {(mode === 'review' || mode === 'starred') && <>
            <section className="unit-header">
              <div><div className="unit-label">{exam.subject.name} / {exam.exam.title}</div>
                <h2>{mode === 'review' ? '錯題複習' : '星號題目'}</h2></div>
              <div className="unit-progress"><span><b>{list.filter(item => activeStatus(item) === 'right' || activeStatus(item) === 'wrong').length}</b> / {list.length}</span><span className="muted">本模式已作答</span></div>
            </section>
            <div className="toolbar">
              <span className="mode-note-inline">{mode === 'review'
                ? '依答錯次數排序，連續答對 2 次自動移出。紀錄與練習分開。'
                : '只刷勾選星號的題目。紀錄與練習分開。'}</span>
              <button type="button" className="tool-button bordered reset-all" aria-label="全部重刷"
                disabled={list.length === 0}
                onClick={() => setConfirmReset(true)}>
                <RotateCcw size={14} /><span>全部重刷</span>
              </button>
            </div>
          </>}

          {mode !== 'mock' && q && (
            <nav className="question-nav" aria-label="題號切換">{list.map((item, i) => { const st = activeStatus(item); return <button key={item.id} onClick={() => moveTo(i)} className={cn('question-number', i === pos && 'current', st === 'partial' && 'is-partial', (st === 'right' || st === 'wrong') && (st === 'right' ? 'is-correct' : 'is-wrong'))} aria-label={`第 ${i + 1} 題${st === 'todo' ? '，未作答' : st === 'partial' ? '，部分作答' : st === 'right' ? '，答對' : '，答錯'}`} aria-current={i === pos ? 'step' : undefined}>{i + 1}</button>; })}</nav>
          )}
        </aside>
        <div className="study-body">
        {mode === 'mock' ? (
          <MockView
            exam={exam} ids={mockIds} mockAnswers={mockAnswers} pos={mockPos} done={mockDone}
            remainMs={mockEnd ? Math.max(0, mockEnd - now) : 0}
            reviewId={mockReviewId} settings={settings} seed={seed}
            onStart={startMock}
            onAnswer={(id, v) => setMockAnswers(old => ({ ...old, [id]: v }))}
            onMove={setMockPos} onSubmit={submitMock}
            onReview={setMockReviewId}
            onRestart={() => { setMockIds(null); setMockDone(false); setMockEnd(null); }}
          />
        ) : <>
          {!q ? (
            <div className="empty-state">
              {mode === 'review'
                ? '目前沒有待複習的錯題。練習模式答錯的題目會自動收集到這裡。'
                : mode === 'starred'
                  ? '目前沒有星號題目。在底部點星號收藏後，會收集到這裡。'
                  : '沒有符合篩選條件的題目，換個篩選試試。'}
            </div>
          ) : <>

            <QuestionView
              q={q} pos={pos} total={list.length} selected={selected} pending={pending} answered={answered} correct={correct}
              meta={meta[q.id]} settings={settings} seed={seed}
              setTitle={exam.sets.find(s => s.id === q.setId)?.shortTitle}
              numericInput={numericInput} setNumericInput={setNumericInput}
              onAnswer={answerQuestion} onSelect={setPending} onRetry={retry}
              onPrev={() => moveTo(pos - 1)} onNext={() => moveTo(pos + 1)}
              onPatchMeta={patch => patchMeta(q.id, patch)}
              partDrafts={activeRecord.partDrafts} partAnswers={activeRecord.partAnswers}
              onPartDraft={(key, values) => {
                if (mode === 'practice') setPartDrafts(old => ({ ...old, [key]: values }));
                else patchRecord({ partDrafts: { ...activeRecord.partDrafts, [key]: values } });
              }}
              onPartSubmitAll={valuesByKey => {
                const next = { ...activeRecord.partAnswers, ...valuesByKey };
                const allRight = !!q.parts && q.parts.every(part => partCorrect(part, next[`${q.id}:${part.id}`]));
                if (mode === 'practice') {
                  setPartAnswers(next);
                  if (q.parts) recordOutcome(q, allRight);
                } else {
                  patchRecord({ partAnswers: next });
                  if (mode === 'review' && q.parts) recordReviewOutcome(q, allRight);
                }
              }}
              onPartRetryAll={() => {
                const strip = (old: Responses) => Object.fromEntries(
                  Object.entries(old).filter(([key]) => !key.startsWith(`${q.id}:`)));
                if (mode === 'practice') {
                  setPartAnswers(strip);
                  setPartDrafts(strip);
                } else {
                  patchRecord({
                    partAnswers: strip(activeRecord.partAnswers),
                    partDrafts: strip(activeRecord.partDrafts),
                  });
                }
              }}
              touchX={touchX}
            />
          </>}
        </>}
        </div>
      </main>
    </div>
    <footer className="exam-footer">v20261229-01</footer>
    {confirmReset && (
      <div className="panel-overlay" role="dialog" aria-modal="true" aria-label="確認全部重刷"
        onClick={() => setConfirmReset(false)}>
        <div className="panel confirm-panel" onClick={e => e.stopPropagation()}>
          <div className="panel-heading"><h2>全部重刷</h2>
            <button type="button" className="tool-button" onClick={() => setConfirmReset(false)} aria-label="關閉"><X size={16} /></button>
          </div>
          <p className="confirm-text">{mode === 'practice'
            ? `清除「${currentSet.shortTitle}」共 ${setQuestions.length} 題的作答進度與錯題紀錄，從第一題重新開始？只清這個單元，其他單元與其他模式紀錄不受影響，收藏與筆記會保留。`
            : `清除「${resetScope.label}」共 ${resetScope.ids.size} 題在本模式的作答紀錄，從第一題重新開始？只清這個模式，練習紀錄與其他模式不受影響，收藏與筆記會保留。`}</p>
          <div className="confirm-actions">
            <Button variant="outline" onClick={() => setConfirmReset(false)}>取消</Button>
            <Button onClick={resetAll}>確認全部重刷</Button>
          </div>
        </div>
      </div>
    )}
    {panels}
  </div>;
}

// ── 單元切換：黏性橫向捲動標籤列（tabs） ─────────────────────────
function UnitTabs(props: {
  sets: QuizSet[]; currentId: string;
  progress: (s: QuizSet) => { total: number; done: number };
  completed: number; total: number;
  onChoose: (id: string) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }, [props.currentId]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const idx = props.sets.findIndex(s => s.id === props.currentId);
    const next = props.sets[idx + (e.key === 'ArrowRight' ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    props.onChoose(next.id);
    requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };
  return <div className="unit-tabs-wrap">
    <div className="unit-tabs" role="tablist" aria-label="單元切換" ref={listRef} onKeyDown={onKey}>
      {props.sets.map(s => {
        const pr = props.progress(s);
        const active = s.id === props.currentId;
        return <button key={s.id} type="button" role="tab" aria-selected={active}
          tabIndex={active ? 0 : -1}
          className={cn('unit-tab', active && 'active')}
          onClick={() => props.onChoose(s.id)}>
          <span className="unit-tab-name">{s.shortTitle}</span>
          <span className="unit-tab-count">{pr.done}/{pr.total}</span>
        </button>;
      })}
    </div>
    <div className="unit-tabs-progress" role="progressbar" aria-label="本單元作答進度"
      aria-valuemin={0} aria-valuemax={props.total} aria-valuenow={props.completed}>
      <div style={{ width: `${props.total ? props.completed / props.total * 100 : 0}%` }} />
    </div>
  </div>;
}

// ── 單題作答（練習 / 錯題複習共用） ─────────────────────────────
function QuestionView(props: {
  q: Question; pos: number; total: number; selected?: number; pending?: number; answered: boolean; correct: boolean;
  meta?: QMeta; settings: Settings; seed: number; setTitle?: string;
  numericInput: string; setNumericInput: (v: string) => void;
  onAnswer: (v?: number) => void; onSelect: (v: number) => void; onRetry: () => void;
  onPrev: () => void; onNext: () => void;
  onPatchMeta: (patch: Partial<QMeta>) => void;
  partDrafts: Responses; partAnswers: Responses;
  onPartDraft: (key: string, values: Record<string, string>) => void;
  onPartSubmitAll: (valuesByKey: Responses) => void;
  onPartRetryAll: () => void;
  touchX: { current: number | null };
}) {
  const { q, pos, total, selected, pending, answered, correct, meta, settings } = props;
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const inset = viewport.scale === 1
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      document.documentElement.style.setProperty('--keyboard-inset', inset + 'px');
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      document.documentElement.style.removeProperty('--keyboard-inset');
    };
  }, []);
  const graded = q.parts ? q.parts.every(part => props.partAnswers[q.id + ":" + part.id]) : answered;
  const optionOrder = useMemo(() => {
    const idx = q.options.map((_, i) => i);
    return settings.shuffleOpt ? shuffled(idx, props.seed + q.number * 7919 + q.id.length) : idx;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.id, settings.shuffleOpt, props.seed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('#study-menu, .study-top, .panel, .topbar') || (e.key === 'Enter' && target.closest('button') && !target.closest('[data-option]'))) return;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
      if (e.key >= '1' && e.key <= '9' && !answered && !isNumeric(q) && !q.parts) {
        const display = Number(e.key) - 1;
        if (display < optionOrder.length) props.onSelect(optionOrder[display]);
      } else if (e.key === 'Enter' && answered) props.onNext();
      else if (e.key === 'Enter' && !answered && pending !== undefined && !q.parts && !isNumeric(q)) { e.preventDefault(); props.onAnswer(); }
      else if (e.key === 'ArrowLeft') {e.preventDefault();props.onPrev();}
      else if (e.key === 'ArrowRight') {e.preventDefault();props.onNext();}
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const difficulty = meta && meta.wrong >= 3 ? '常錯題' : meta && meta.wrong >= 1 ? `錯過 ${meta.wrong} 次` : null;

  return <div className={cn('practice-grid', q.parts && 'structured-grid')}>
    <section id="question" className="question-card glass" aria-labelledby="question-title" tabIndex={-1}
      onTouchStart={e => { props.touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (props.touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - props.touchX.current;
        props.touchX.current = null;
        if (Math.abs(dx) < 60) return;
        if (dx < 0) props.onNext(); else props.onPrev();
      }}>
      <div className="card-heading">
        <span>{q.parts ? `課本第 ${q.number} 題` : `第 ${String(pos + 1).padStart(2, '0')} 題`}{props.setTitle ? ` · ${props.setTitle}` : ''}</span>
        <span className="card-heading-actions">
          {difficulty && <span className="difficulty-badge">{difficulty}</span>}
          <span className="muted">{q.parts ? '整題作答' : isNumeric(q) ? '計算題' : '單選'}</span>
        </span>
      </div>
      <h3 id="question-title">{q.stem || q.question}</h3>
      {q.parts ? (
        <CalculationParts key={q.id} questionId={q.id} parts={q.parts}
          drafts={props.partDrafts} submitted={props.partAnswers}
          onDraft={props.onPartDraft} onSubmitAll={props.onPartSubmitAll} onRetryAll={props.onPartRetryAll} />
      ) : isNumeric(q) ? (
        <form id="numeric-answer" className="numeric-form" onSubmit={e => {
          e.preventDefault();
          const v = Number(props.numericInput.replace(/,/g, ''));
          if (Number.isFinite(v) && props.numericInput.trim() !== '') props.onAnswer(v);
        }}>
          <input type="text" inputMode="decimal" value={answered ? String(selected) : props.numericInput}
            disabled={answered} placeholder="取到小數點後第二位" aria-label="數值答案"
            onChange={e => props.setNumericInput(e.target.value)} />


        </form>
      ) : (
        <div className="options" role="group" aria-label="答案選項" key={q.id}>
          {optionOrder.map((origIdx, displayIdx) => {
            const isRight = answered && origIdx === q.correctIndex;
            const isWrong = answered && origIdx === selected && !isRight;
            const isChosen = !answered && origIdx === pending;
            return <button key={origIdx} data-option={origIdx} aria-pressed={isChosen} className={cn('option', isChosen && 'option-chosen', isRight && 'answer-correct', isWrong && 'answer-wrong')} disabled={answered} onClick={() => props.onSelect(origIdx)}>
              <span className="option-letter">{String.fromCharCode(65 + displayIdx)}</span><span className="option-text">{q.options[origIdx]}</span>
              {isRight ? <span className="answer-mark"><Check size={18} /><span className="sr-only">正確答案</span></span> : isWrong ? <span className="answer-mark"><X size={18} /><span className="sr-only">選錯的答案</span></span> : null}
            </button>;
          })}
        </div>
      )}
      {!q.parts && answered && <div className="question-footer"><div className={cn('result', correct ? 'text-correct' : 'text-wrong')} role="status" aria-live="polite">{correct ? <><Check size={16} />答對</> : <><X size={16} />{isNumeric(q) ? `答錯，正確答案為 ${q.answerValue}${q.unit ?? ''}` : `答錯，正確答案為 ${String.fromCharCode(65 + optionOrder.indexOf(q.correctIndex))}`}</>}</div>
        <Button variant="ghost" size="sm" onClick={props.onRetry} className="retry"><RotateCcw size={14} />重做此題</Button>
      </div>}
      <details className="note-box" open={!!meta?.note}>
        <summary>我的筆記</summary>
        <textarea value={meta?.note ?? ''} placeholder="寫下這題的理解或易錯點，會存在此瀏覽器"
          aria-label="此題筆記" rows={3}
          onChange={e => props.onPatchMeta({ note: e.target.value })} />
      </details>
      <div className="study-bar">
          <button type="button" className={cn('icon-toggle', meta?.favorite && 'on')}
            aria-label={meta?.favorite ? '取消收藏' : '收藏此題'} aria-pressed={!!meta?.favorite}
            onClick={() => props.onPatchMeta({ favorite: !meta?.favorite })}>
            <Star size={21} fill={meta?.favorite ? 'currentColor' : 'none'} />
          </button>
        <Button variant="outline" aria-label="上一題" disabled={pos === 0} onClick={props.onPrev}><ChevronLeft /></Button>
        {graded ? <>
          <Button variant="outline" aria-label="查看詳解" onClick={() => document.querySelector('.part-explanation, .explanation-body')?.scrollIntoView({block:'start'})}><BookOpen /></Button>
          <Button disabled={pos === total - 1} onClick={props.onNext}>下一題<ChevronRight /></Button>
        </>
          : <>
            <Button variant="outline" aria-label="跳至下一題" disabled={pos === total - 1} onClick={props.onNext}><ChevronRight /></Button>
            {q.parts ? <Button form="parts-answer" type="submit">送出整題</Button>
              : isNumeric(q) ? <Button form="numeric-answer" type="submit" disabled={!props.numericInput.trim()}>送出答案</Button>
              : <Button type="button" className="submit-answer" disabled={pending === undefined} onClick={() => props.onAnswer()}>送出答案</Button>}
          </>}
      </div>
    </section>
    {!q.parts && <ExplanationCard q={q} show={answered} optionOrder={optionOrder} />}
  </div>;
}

function ExplanationCard({ q, show, optionOrder }: { q: Question; show: boolean; optionOrder?: number[] }) {
  const answerLabel = isNumeric(q)
    ? `${q.answerValue}${q.unit ?? ''}`
    : String.fromCharCode(65 + (optionOrder ? optionOrder.indexOf(q.correctIndex) : q.correctIndex));
  return <section className={cn('explanation-card glass', !show && 'explanation-empty')} aria-labelledby="explanation-title" aria-live="polite">
    <div className="card-heading"><h3 id="explanation-title">詳解</h3>{show && <span className="explanation-answer">答案 {answerLabel}</span>}</div>
    {!show ? <div className="empty-explanation"><BookOpen size={28} strokeWidth={1.2} /><p>作答後顯示詳解</p></div> : <div className="explanation-body" key={q.id}>
      <p className="concept">{q.explanation.concept}</p>
      <ol className="steps">{q.explanation.steps.map((step, i) => <li key={i}><span className="step-index">{i + 1}</span><p>{step}</p></li>)}</ol>
      {q.explanation.calculator && <div className="calculator-note"><span>FC-200V 按鍵</span><p>{q.explanation.calculator.replace(/^FC-200V 按鍵：/, '')}</p></div>}
      {q.explanation.note && <div className="question-note"><span>題目補充</span><p>{q.explanation.note}</p>{q.question.includes('營業租賃') && <a href="https://www.ifrs.org/issued-standards/list-of-standards/ifrs-16-leases/" target="_blank" rel="noreferrer">IFRS 16 原文<ArrowUpRight size={12} /></a>}</div>}
    </div>}
  </section>;
}

// ── 模擬考 ──────────────────────────────────────────────────────
function MockView(props: {
  exam: ExamData; ids: string[] | null; mockAnswers: Answers; pos: number; done: boolean;
  remainMs: number; reviewId: string | null; settings: Settings; seed: number;
  onStart: (count: number, minutes: number) => void;
  onAnswer: (id: string, v: number) => void;
  onMove: (i: number) => void; onSubmit: () => void;
  onReview: (id: string | null) => void; onRestart: () => void;
}) {
  const [count, setCount] = useState(20);
  const [minutes, setMinutes] = useState(30);
  const [numeric, setNumeric] = useState('');
  const { ids, mockAnswers, pos, done } = props;

  if (!ids) {
    const eligible = props.exam.questions.filter(x => !x.parts).length;
    const calcCount = props.exam.questions.length - eligible;
    return <section className="mock-setup">
      <h2>模擬考</h2>
      <p>從「{props.exam.exam.title}」{eligible} 題隨機抽題，作答中不顯示對錯，交卷後看成績與逐題詳解。模擬考紀錄與練習、錯題複習分開，不互相影響。{calcCount > 0 && `多小題計算題（${calcCount} 題）不列入模擬考，請在練習模式整題作答。`}</p>
      {eligible === 0 ? <p className="mode-note">這份題庫全部是多小題計算題，請用練習模式作答。</p> : <>
      <div className="mock-options">
        <label>題數
          <select value={count} onChange={e => setCount(Number(e.target.value))} aria-label="模擬考題數">
            {[10, 20, 30, 50].filter(n => n < eligible).map(n => <option key={n} value={n}>{n} 題</option>)}
            <option value={eligible}>全部 {eligible} 題</option>
          </select>
        </label>
        <label>時間
          <select value={minutes} onChange={e => setMinutes(Number(e.target.value))} aria-label="模擬考時間">
            {[10, 20, 30, 45, 60, 90].map(n => <option key={n} value={n}>{n} 分鐘</option>)}
          </select>
        </label>
        <Button onClick={() => props.onStart(count, minutes)}><Timer size={15} />開始模擬考</Button>
      </div></>}
    </section>;
  }

  const questions = ids.map(id => questionById.get(id)!).filter(Boolean);
  const answeredCount = questions.filter(q => mockAnswers[q.id] !== undefined).length;

  if (done) {
    const right = questions.filter(q => isCorrect(q, mockAnswers[q.id])).length;
    const reviewQ = props.reviewId ? questionById.get(props.reviewId) : null;
    return <section className="mock-result">
      <div className="mock-score">
        <span><b>{right}</b> / {questions.length} 答對</span>
        <span>正確率 <b>{Math.round(right / questions.length * 100)}%</b></span>
        <Button variant="outline" onClick={props.onRestart}>再考一次</Button>
      </div>
      <div className="mock-review-list">
        {questions.map((q, i) => {
          const v = mockAnswers[q.id];
          const ok = isCorrect(q, v);
          return <button key={q.id} type="button" className={cn('mock-review-row', props.reviewId === q.id && 'on')}
            onClick={() => props.onReview(props.reviewId === q.id ? null : q.id)}>
            <span className={ok ? 'text-correct' : 'text-wrong'}>{ok ? <Check size={15} /> : <X size={15} />}</span>
            <span className="mock-review-q">{i + 1}. {q.question}</span>
            <span className="muted">{v === undefined ? '未作答' : ok ? '答對' : '答錯'}</span>
          </button>;
        })}
      </div>
      {reviewQ && <div className="mock-review-detail">
        <p className="mock-review-stem">{reviewQ.question}</p>
        {!isNumeric(reviewQ) && <ol className="mock-review-options">
          {reviewQ.options.map((o, i) => <li key={i} className={cn(i === reviewQ.correctIndex && 'is-answer', mockAnswers[reviewQ.id] === i && i !== reviewQ.correctIndex && 'is-chosen-wrong')}>
            {String.fromCharCode(65 + i)}. {o}
          </li>)}
        </ol>}
        <ExplanationCard q={reviewQ} show />
      </div>}
    </section>;
  }

  const q = questions[Math.min(pos, questions.length - 1)];
  const remainSec = Math.ceil(props.remainMs / 1000);
  const mm = String(Math.floor(remainSec / 60)).padStart(2, '0');
  const ss = String(remainSec % 60).padStart(2, '0');
  return <section className="mock-run">
    <div className="mock-bar">
      <span className={cn('mock-timer', remainSec <= 60 && 'urgent')}><Timer size={15} />{mm}:{ss}</span>
      <span>已作答 {answeredCount} / {questions.length}</span>
      <Button size="sm" onClick={props.onSubmit}><ListChecks size={14} />交卷</Button>
    </div>
    <nav className="question-nav" aria-label="模擬考題號">
      {questions.map((item, i) => <button key={item.id} onClick={() => { props.onMove(i); setNumeric(''); }}
        className={cn('question-number', i === pos && 'current', mockAnswers[item.id] !== undefined && 'is-answered')}
        aria-label={`第 ${i + 1} 題${mockAnswers[item.id] === undefined ? '，未作答' : '，已作答'}`}>{i + 1}</button>)}
    </nav>
    <section id="question" className="question-card glass mock-card" aria-labelledby="question-title">
      <div className="card-heading"><span>第 {String(pos + 1).padStart(2, '0')} 題</span><span className="muted">{isNumeric(q) ? '計算題' : '單選'}</span></div>
      <h3 id="question-title">{q.question}</h3>
      {isNumeric(q) ? (
        <form className="numeric-form" onSubmit={e => {
          e.preventDefault();
          const v = Number(numeric.replace(/,/g, ''));
          if (Number.isFinite(v) && numeric.trim() !== '') props.onAnswer(q.id, v);
        }}>
          <input type="text" inputMode="decimal" aria-label="數值答案" placeholder="取到小數點後第二位"
            value={mockAnswers[q.id] !== undefined && numeric === '' ? String(mockAnswers[q.id]) : numeric}
            onChange={e => setNumeric(e.target.value)} />

          <Button type="submit">記錄答案</Button>
        </form>
      ) : (
        <div className="options" role="group" aria-label="答案選項" key={q.id}>
          {q.options.map((option, i) => (
            <button key={i} data-option={i}
              className={cn('option', mockAnswers[q.id] === i && 'option-chosen')}
              onClick={() => props.onAnswer(q.id, i)}>
              <span className="option-letter">{String.fromCharCode(65 + i)}</span>
              <span className="option-text">{option}</span>
            </button>
          ))}
        </div>
      )}
      <div className="pagination">
        <Button variant="outline" disabled={pos === 0} onClick={() => { props.onMove(pos - 1); setNumeric(''); }}><ChevronLeft size={16} />上一題</Button>
        <span>{pos + 1} / {questions.length}</span>
        <Button disabled={pos === questions.length - 1} onClick={() => { props.onMove(pos + 1); setNumeric(''); }}>下一題<ChevronRight size={16} /></Button>
      </div>
    </section>
  </section>;
}

// ── 設定 ────────────────────────────────────────────────────────
function SettingsPanel({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  const toggle = (key: keyof Settings) => onChange({ ...settings, [key]: !settings[key] });
  const rows: { key: keyof Settings; label: string; hint: string }[] = [
    { key: 'dark', label: '深色模式', hint: '晚上刷題不刺眼' },
    { key: 'shuffleQ', label: '題目洗牌', hint: '練習模式題目順序隨機' },
    { key: 'shuffleOpt', label: '選項洗牌', hint: '選項順序隨機，避免背位置' },
    { key: 'autoNext', label: '答對自動下一題', hint: '練習模式答對後自動前進' },
  ];
  return <div className="settings-list">
    {rows.map(r => <div className="settings-row" key={r.key}>
      <span><b>{r.label}</b><small>{r.hint}</small></span>
      <button type="button" role="switch" aria-checked={!!settings[r.key]} aria-label={r.label}
        className={cn('switch', settings[r.key] && 'on')} onClick={() => toggle(r.key)}>
        <span />
      </button>
    </div>)}
    <div className="settings-row">
      <span><b>字體大小</b><small>題目與詳解文字</small></span>
      <span className="font-size-controls">
        {([['小', 0.92], ['中', 1], ['大', 1.12], ['特大', 1.25]] as [string, number][]).map(([label, v]) => (
          <button key={label} type="button" aria-pressed={settings.fontScale === v}
            className={cn('chip', settings.fontScale === v && 'on')}
            onClick={() => onChange({ ...settings, fontScale: v })}>{label}</button>
        ))}
      </span>
    </div>
    <p className="settings-note">鍵盤：1–4 選取、Enter 送出答案（判分後 Enter 下一題）、← → 切題。手機可左右滑動切題。</p>
  </div>;
}

// ── 貼上文字轉題庫 ──────────────────────────────────────────────
function parseImport(text: string, subject: string, examTitle: string, setTitle: string) {
  const lines = text.split(/\r?\n/);
  type Draft = { question: string; options: string[]; correctIndex: number; explanation: string };
  const drafts: Draft[] = [];
  let cur: Draft | null = null;
  let currentSet = setTitle || '練習題';
  const sets: { title: string; drafts: Draft[] }[] = [];
  const pushCur = () => { if (cur && cur.question) drafts.push(cur); cur = null; };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const setMatch = line.match(/^#{1,3}\s*(.+)$/);
    if (setMatch) {
      pushCur();
      if (drafts.length) { sets.push({ title: currentSet, drafts: [...drafts] }); drafts.length = 0; }
      currentSet = setMatch[1].trim();
      continue;
    }
    const optMatch = line.match(/^\(?([A-Ea-e])\)?[.、:：)]\s*(.+)$/);
    const ansMatch = line.match(/^(?:答案|正解|answer)\s*[:：]?\s*\(?([A-Ea-e])\)?/i);
    const expMatch = line.match(/^(?:詳解|解析|說明)\s*[:：]\s*(.*)$/);
    if (ansMatch && cur) { cur.correctIndex = ansMatch[1].toUpperCase().charCodeAt(0) - 65; continue; }
    if (expMatch && cur) { cur.explanation = expMatch[1]; continue; }
    if (optMatch && cur && cur.options.length < 6) { cur.options.push(optMatch[2].trim()); continue; }
    const qMatch = line.match(/^(?:Q?\d+\s*[.、:：)]\s*)?(.+)$/);
    if (qMatch) {
      pushCur();
      cur = { question: qMatch[1].trim(), options: [], correctIndex: -1, explanation: '' };
    }
  }
  pushCur();
  if (drafts.length) sets.push({ title: currentSet, drafts: [...drafts] });
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quiz';
  const subjectId = slug(subject) === 'quiz' ? 'custom-subject' : slug(subject);
  const examId = `${subjectId}-${slug(examTitle) === 'quiz' ? 'exam' : slug(examTitle)}`;
  const errors: string[] = [];
  const outSets = sets.map((s, si) => ({
    id: `${examId}-set${si + 1}`, group: s.title, title: s.title, shortTitle: s.title,
  }));
  const questions = sets.flatMap((s, si) => s.drafts.map((d, qi) => {
    if (d.options.length < 2) errors.push(`「${d.question.slice(0, 20)}…」選項不足 2 個`);
    if (d.correctIndex < 0 || d.correctIndex >= d.options.length) errors.push(`「${d.question.slice(0, 20)}…」缺少有效答案`);
    return {
      id: `${examId}-set${si + 1}-q${String(qi + 1).padStart(2, '0')}`,
      setId: outSets[si].id, number: qi + 1, question: d.question,
      options: d.options, correctIndex: Math.max(0, d.correctIndex),
      explanation: {
        concept: d.explanation || '（待補詳解）',
        steps: [d.explanation || '（待補詳解）', `正確答案為 ${String.fromCharCode(65 + Math.max(0, d.correctIndex))}。`],
        note: null,
      },
    };
  }));
  return {
    errors,
    data: {
      subject: { id: subjectId, name: subject || '自訂科目', order: 99 },
      exam: { id: examId, title: examTitle || '自訂題庫', order: 99 },
      sets: outSets, questions,
    },
  };
}

function ImportPanel() {
  const [subject, setSubject] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [setTitle, setSetTitle] = useState('');
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const result = useMemo(
    () => (text.trim() ? parseImport(text, subject, examTitle, setTitle) : null),
    [text, subject, examTitle, setTitle]);
  const json = result ? JSON.stringify(result.data, null, 2) : '';
  const sample = `# 第一章
1. 下列何者正確？
A. 選項一
B. 選項二
C. 選項三
D. 選項四
答案：B
詳解：因為……`;
  return <div className="import-tool">
    <p>把題目文字貼進來，轉成題庫 JSON。下載後把檔案放進 repo 的 <code>src/data/subjects/</code> 就會出現在首頁；也可以把 JSON 傳給 Winter 代為加入。</p>
    <div className="import-fields">
      <label>科目名稱<input value={subject} onChange={e => setSubject(e.target.value)} placeholder="例如：經濟學" /></label>
      <label>題庫名稱<input value={examTitle} onChange={e => setExamTitle(e.target.value)} placeholder="例如：期中考" /></label>
      <label>預設單元<input value={setTitle} onChange={e => setSetTitle(e.target.value)} placeholder="例如：第一章" /></label>
    </div>
    <textarea value={text} onChange={e => setText(e.target.value)} rows={10}
      aria-label="貼上題目文字" placeholder={sample} />
    <p className="import-format">格式：<code># 單元名</code> 分單元；題目一行；選項 <code>A.</code>–<code>E.</code>；<code>答案：B</code>；<code>詳解：…</code>（可省略）。</p>
    {result && <div className="import-result">
      <p>解析出 {result.data.sets.length} 個單元、{result.data.questions.length} 題。
        {result.errors.length > 0 && <span className="text-wrong">問題：{result.errors.join('；')}</span>}</p>
      <div className="import-actions">
        <Button size="sm" onClick={() => {
          const blob = new Blob([json], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `${result.data.exam.id}.json`;
          a.click();
          URL.revokeObjectURL(a.href);
        }}>下載 JSON</Button>
        <Button size="sm" variant="outline" onClick={async () => {
          try { await navigator.clipboard.writeText(json); setCopied(true); } catch { setCopied(false); }
        }}>{copied ? '已複製' : '複製 JSON'}</Button>
      </div>
      <pre className="import-preview">{json.slice(0, 1500)}{json.length > 1500 ? '\n…' : ''}</pre>
    </div>}
  </div>;
}
