// User-initiated local backup only. No credentials, uploads, or cloud sync.
export const BACKUP_KEYS = ['quiz-hub-v1', 'finance-practice-v1', 'quiz-hub-settings-v1', 'quiz-hub-term'] as const;
type Key = typeof BACKUP_KEYS[number];
type Entries = Partial<Record<Key, string>>;
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
function safeTree(value: unknown, depth = 0): boolean {
  if (depth > 18) return false;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (!isObject(value)) return false;
  return Object.entries(value).every(([k,v])=> !['__proto__','prototype','constructor'].includes(k) && safeTree(v,depth+1));
}
export function parseBackup(text: string): Entries {
  if (text.length > 5_000_000) throw new Error('備份檔過大');
  const raw = JSON.parse(text);
  if (!isObject(raw) || raw.format !== 'FinQuiz-progress-v1' || !isObject(raw.entries)) throw new Error('不是 FinQuiz 備份檔');
  const entries: Entries = {};
  for (const [key, value] of Object.entries(raw.entries)) {
    if (!BACKUP_KEYS.includes(key as Key) || typeof value !== 'string') throw new Error('備份格式錯誤');
    if (key !== 'quiz-hub-term') {
      const parsed = JSON.parse(value);
      if (!isObject(parsed) || !safeTree(parsed)) throw new Error('備份資料錯誤');
      if (key === 'quiz-hub-settings-v1') {
        for (const k of ['dark','shuffleQ','shuffleOpt','autoNext']) if (k in parsed && typeof parsed[k] !== 'boolean') throw new Error('設定格式錯誤');
        if ('fontScale' in parsed && (typeof parsed.fontScale !== 'number' || parsed.fontScale < 0.8 || parsed.fontScale > 1.5)) throw new Error('字體設定錯誤');
      } else if (!isObject(parsed.answers)) throw new Error('作答格式錯誤');
    } else if (value.length > 60) throw new Error('學期格式錯誤');
    entries[key as Key] = value;
  }
  if (!Object.keys(entries).length) throw new Error('備份檔沒有資料');
  return entries;
}
export function makeBackup(storage: Storage) {
  const entries: Entries = {};
  for (const key of BACKUP_KEYS) {
    const value = storage.getItem(key);
    if (value !== null) entries[key] = value;
  }
  return JSON.stringify({format:'FinQuiz-progress-v1', createdAt:new Date().toISOString(), entries});
}
export function restoreBackup(storage: Storage, entries: Entries) {
  // Retain current data if validation or storage writes fail; never clear unrelated origin data.
  const before = new Map(BACKUP_KEYS.map(k=>[k,storage.getItem(k)]));
  try {
    for (const key of BACKUP_KEYS) {
      if (entries[key] !== undefined) storage.setItem(key, entries[key]!);
      else if (key === 'quiz-hub-v1' && entries['finance-practice-v1'] !== undefined) storage.removeItem(key);
    }
  } catch (err) {
    for (const [key, value] of before) {
      try { if (value === null) storage.removeItem(key); else storage.setItem(key,value); } catch {}
    }
    throw err;
  }
}
