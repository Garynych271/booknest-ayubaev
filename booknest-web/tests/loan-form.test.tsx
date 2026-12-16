// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { createLoan, getLoan, LOANS_KEY, MOCK_409_BOOK_ID, MOCK_422_EMAIL } from '../src/api/loans';
import type { LoanFormValues } from '../src/shared/validation/loanSchema';
import { loanSchema } from '../src/shared/validation/loanSchema';
import { LoanForm } from '../src/features/loans/LoanForm';

const valid: LoanFormValues = {
  readerName: 'Алия Нурланова', email: 'aliya@example.test', bookId: 42,
  issuedAt: '2026-10-17', dueDate: '2026-10-31', note: '',
};

beforeEach(() => localStorage.clear());

describe('loan schema', () => {
  it('checks required fields, e-mail, a positive book number and the date interval', () => {
    expect(loanSchema.safeParse(valid).success).toBe(true);
    const parsed = loanSchema.safeParse({ ...valid, bookId: -1, email: 'invalid', dueDate: valid.issuedAt });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const issues = parsed.error.flatten().fieldErrors;
      expect(issues.bookId).toBeDefined();
      expect(issues.email).toBeDefined();
      expect(issues.dueDate).toBeDefined();
    }
  });

  it('shows linked accessible errors on empty submit', async () => {
    const router = createMemoryRouter([{ path: '/loan', element: <LoanForm /> }], { initialEntries: ['/loan'] });
    const { container } = render(<RouterProvider router={router} />);
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3));
    const email = container.querySelector('#loan-email');
    expect(email?.getAttribute('aria-invalid')).toBe('true');
    expect(email?.getAttribute('aria-describedby')).toBe('loan-email-error');
    expect(container.querySelector('#loan-email-error')).not.toBeNull();
    expect(localStorage.getItem(LOANS_KEY)).toBeNull();
  });
});

describe('local loan adapter', () => {
  it('stores and reads a successful loan, then returns 404 for a missing record', async () => {
    const saved = await createLoan(valid, { storage: localStorage, delay: 0 });
    expect(saved.id).toMatch(/^LN-/);
    await expect(getLoan(saved.id, { storage: localStorage, delay: 0 })).resolves.toEqual(saved);
    await expect(getLoan('LN-NOT-FOUND', { storage: localStorage, delay: 0 })).rejects.toMatchObject({ status: 404 });
  });

  it('returns field detail for mock 422 and a conflict for mock 409', async () => {
    await expect(createLoan({ ...valid, email: MOCK_422_EMAIL }, { storage: localStorage, delay: 0 }))
      .rejects.toMatchObject({ status: 422, detail: [{ loc: ['body', 'email'] }] });
    await expect(createLoan({ ...valid, bookId: MOCK_409_BOOK_ID }, { storage: localStorage, delay: 0 }))
      .rejects.toMatchObject({ status: 409 });
    expect(localStorage.getItem(LOANS_KEY)).toBeNull();
  });

  it('honors AbortSignal and does not write a canceled loan', async () => {
    const controller = new AbortController();
    const pending = createLoan(valid, { storage: localStorage, delay: 50, signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(localStorage.getItem(LOANS_KEY)).toBeNull();
  });
});
