// @vitest-environment jsdom
import type { PropsWithChildren } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../src/shared/contexts/AuthProvider';
import { useAuth } from '../src/shared/contexts/auth';
import { ThemeProvider } from '../src/shared/contexts/ThemeProvider';
import { THEME_STORAGE_KEY, useTheme } from '../src/shared/contexts/theme';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe('global contexts', () => {
  it('reads, toggles and persists the theme', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const wrapper = ({ children }: PropsWithChildren) => <ThemeProvider>{children}</ThemeProvider>;
    const { result } = renderHook(useTheme, { wrapper });
    expect(result.current.theme).toBe('dark');
    act(() => result.current.toggleTheme());
    expect(result.current.theme).toBe('light');
    await waitFor(() => expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light'));
  });

  it('starts as a guest without stored tokens', async () => {
    const wrapper = ({ children }: PropsWithChildren) => <AuthProvider>{children}</AuthProvider>;
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.user).toBeNull();
    expect(Object.keys(result.current)).toEqual(['user', 'ready', 'signIn', 'register', 'signOut']);
  });
});
