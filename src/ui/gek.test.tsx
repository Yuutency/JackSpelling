// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, expect, test, vi } from 'vitest';
import { Gek } from './Gek';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const face = () => {
  const { container } = render(<Gek />);
  const el = container.querySelector('.gek')!;
  expect(el.getAttribute('aria-hidden')).toBe('true');
  return el.textContent;
};

test('never the same face twice in a row', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const faces = [face(), face(), face()];
  expect(faces[0]).toBeTruthy();
  expect(faces[1]).not.toBe(faces[0]);
  expect(faces[2]).not.toBe(faces[1]);
});

test('the face stays while the screen shows', () => {
  const { container, rerender } = render(<Gek />);
  const before = container.textContent;
  rerender(<Gek />);
  expect(container.textContent).toBe(before);
});
