// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

it('keeps review-like HTML payload as text instead of inserting an element', () => {
  const payload = '<img src=x onerror="alert(1)">';
  const unsafe = document.createElement('div');
  unsafe.innerHTML = payload;
  expect(unsafe.querySelector('img')).not.toBeNull();
  const view = render(<p>{payload}</p>);
  expect(screen.getByText(payload)).toBeTruthy();
  expect(view.container.querySelector('img')).toBeNull();
});
