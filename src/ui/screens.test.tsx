// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { FirstStart } from './FirstStart';
import { Home } from './Home';
import { Team } from './Team';
import { Monster } from './Monster';
import { say } from '../audio/say';
import { replay } from '../rules/progress';
import type { Attempt } from '../rules/types';

vi.mock('../audio/speak', () => ({ LOCK_MS: 2000 }));
vi.mock('../audio/say', () => ({ say: vi.fn(async () => 'spoken'), sayAll: vi.fn(async () => 'spoken'), stopSaying: vi.fn(), BIJNA: 'Bijna! Luister nog eens', SCHRIJF: 'Schrijf het woord dat je hoort.' }));
afterEach(cleanup);

const a = (wordId: string): Attempt => ({
  at: 0, day: '2026-12-22', wordId, mission: 'klankspringen', correct: true, judge: 'app', kind: 'monster',
});
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (value: string) => fireEvent.input(screen.getByLabelText('Hoe heet jij, agent?'), { target: { value } });

describe('first start', () => {
  test('asks the name, then shows and reads block 1 with that name', () => {
    render(<FirstStart onDone={() => {}} />);
    type('Sam');
    click('Verder');
    expect(screen.getByText('Hallo Sam!')).toBeTruthy();
    expect(say).toHaveBeenLastCalledWith(expect.stringContaining('Hallo Sam!'));
  });

  test('empty or blank name cannot continue', () => {
    render(<FirstStart onDone={() => {}} />);
    type('   ');
    click('Verder');
    expect(screen.getByLabelText('Hoe heet jij, agent?')).toBeTruthy();
  });

  test('8 blocks, then start my first training', () => {
    const onDone = vi.fn();
    render(<FirstStart onDone={onDone} />);
    type(' Sam ');
    click('Verder');
    for (let i = 1; i < 8; i++) click('Verder');
    expect(screen.getByText('Ben je er klaar voor, agent?')).toBeTruthy();
    click('Start mijn eerste training');
    expect(onDone).toHaveBeenCalledWith('Sam');
  });
});

test('home shows points, monsters, rank and what is left to the next rank', () => {
  const progress = replay([a('maan'), a('man')]);
  render(<Home name="Sam" progress={progress} canPlay onStart={() => {}} onExtra={() => {}} onTeam={() => {}} onIntro={() => {}} />);
  expect(screen.getByText('2 punten')).toBeTruthy();
  expect(screen.getByText('2 monsters')).toBeTruthy();
  expect(screen.getByText('Nog 48 punten tot Klankridder')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Start missie' })).toBeTruthy();
});

test('home offers only the extra round when today is done', () => {
  render(<Home name="Sam" progress={replay([])} canPlay={false} onStart={() => {}} onExtra={() => {}} onTeam={() => {}} onIntro={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Start missie' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Nog een ronde (zonder punten)' })).toBeTruthy();
});

test('Mijn elftal shows one card per monster with its step', () => {
  render(<Team progress={replay([a('maan'), a('man')])} onBack={() => {}} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getAllByText('Gescout')).toHaveLength(2);
  expect(screen.getByText('0 van 11 basisspelers')).toBeTruthy();
});

test('same word gives the same monster', () => {
  const html = (id: string) => render(<Monster wordId={id} step={1} />).container.innerHTML;
  expect(html('maan')).toBe(html('maan'));
  expect(html('maan')).not.toBe(html('man'));
});

test('one point and one monster are written in the singular', () => {
  render(<Home name="Sam" progress={replay([a('maan')])} canPlay onStart={() => {}} onExtra={() => {}} onTeam={() => {}} onIntro={() => {}} />);
  expect(screen.getByText('1 punt')).toBeTruthy();
  expect(screen.getByText('1 monster')).toBeTruthy();
});
