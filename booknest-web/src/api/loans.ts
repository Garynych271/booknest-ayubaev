import { loanSchema } from '../shared/validation/loanSchema';
import type { LoanFormValues } from '../shared/validation/loanSchema';

export const LOANS_KEY = 'booknest.loans.mock.v1';
export const MOCK_422_EMAIL = 'reject@booknest.test';
export const MOCK_409_BOOK_ID = 43;
export interface LoanRecord { id: string; values: LoanFormValues }
export interface LoanIssue { loc: [string, keyof LoanFormValues]; msg: string }
export interface LoanOptions { storage?: Storage; delay?: number; signal?: AbortSignal }

export class MockLoanApiError extends Error {
  readonly status: number;
  readonly detail: LoanIssue[];
  constructor(status: number, detail: LoanIssue[] = []) {
    super(`Mock loan API returned ${status}`);
    this.name = 'MockLoanApiError';
    this.status = status;
    this.detail = detail;
  }
}

function wait(delay: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Canceled', 'AbortError')); return; }
    const abort = () => { clearTimeout(timer); reject(new DOMException('Canceled', 'AbortError')); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, delay);
    signal?.addEventListener('abort', abort, { once: true });
  });
}

function readRecords(storage: Storage): LoanRecord[] {
  try {
    const raw: unknown = JSON.parse(storage.getItem(LOANS_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.flatMap(item => {
      if (typeof item !== 'object' || item === null || !('id' in item) || !('values' in item) || typeof item.id !== 'string') return [];
      const parsed = loanSchema.safeParse(item.values);
      return parsed.success && /^LN-[\w-]+$/.test(item.id) ? [{ id: item.id, values: parsed.data }] : [];
    });
  } catch { return []; }
}

export async function createLoan(values: LoanFormValues, options: LoanOptions = {}): Promise<LoanRecord> {
  await wait(options.delay ?? 450, options.signal);
  const parsed = loanSchema.safeParse(values);
  if (!parsed.success) throw new MockLoanApiError(422, parsed.error.issues.flatMap(issue => {
    const field = issue.path[0];
    return typeof field === 'string' && field in values
      ? [{ loc: ['body', field as keyof LoanFormValues], msg: issue.message } as LoanIssue]
      : [];
  }));
  if (parsed.data.email === MOCK_422_EMAIL) {
    throw new MockLoanApiError(422, [{ loc: ['body', 'email'], msg: 'Учебный сервис отклонил этот e-mail.' }]);
  }
  if (parsed.data.bookId === MOCK_409_BOOK_ID) throw new MockLoanApiError(409);
  const storage = options.storage ?? localStorage;
  const id = `LN-${crypto.randomUUID().toUpperCase()}`;
  const record = { id, values: parsed.data };
  try { storage.setItem(LOANS_KEY, JSON.stringify([...readRecords(storage), record])); }
  catch { throw new MockLoanApiError(500); }
  return record;
}

export async function getLoan(id: string, options: LoanOptions = {}): Promise<LoanRecord> {
  await wait(options.delay ?? 120, options.signal);
  const record = readRecords(options.storage ?? localStorage).find(item => item.id === id);
  if (!record) throw new MockLoanApiError(404);
  return record;
}
