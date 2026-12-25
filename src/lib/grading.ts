export type Field = { id: string; kind: 'number' | 'choice'; label: string; answer: string; unit?: string; acceptedAnswers?: string[]; choices?: string[] };
export type Part = { id: string; label: string; prompt: string; fields: Field[]; explanation: string[]; correctAnswer: string };
export type Responses = Record<string, Record<string, string>>;
export function normalizeNumber(raw: string): string | null {
 const value = raw.normalize('NFKC').trim().replace(/−/g, '-');
 if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value)) return null;
 const n = Number(value.replaceAll(',', ''));
 return Number.isFinite(n) && Math.abs(n) < 1e13 ? n.toFixed(2) : null;
}
export function fieldCorrect(f: Field, raw = '') {
 if (f.kind === 'choice') return raw === f.answer;
 const normalized = normalizeNumber(raw);
 return normalized !== null && [f.answer, ...(f.acceptedAnswers || [])].some(a => Number(a) === Number(normalized));
}
export function partCorrect(part: Part, values: Record<string,string>) { return part.fields.every(f => fieldCorrect(f, values[f.id])); }
