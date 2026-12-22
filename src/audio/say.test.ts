// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { say, sayAll, stopSaying } from './say';
import { speak } from './speak';
import { getRecording } from '../store/db';
import { startRecording } from './record';

vi.mock('./speak', () => ({ speak: vi.fn(async () => 'spoken') }));
vi.mock('../store/db', () => ({ getRecording: vi.fn() }));

let players: { onended?: () => void; onerror?: () => void; pause: ReturnType<typeof vi.fn> }[];
let playFails: boolean;

beforeEach(() => {
  players = [];
  playFails = false;
  vi.mocked(speak).mockClear();
  vi.mocked(getRecording).mockReset().mockResolvedValue(undefined);
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  vi.stubGlobal('Audio', class {
    onended?: () => void;
    onerror?: () => void;
    pause = vi.fn();
    constructor() { players.push(this); }
    play() { return playFails ? Promise.reject(new Error('no')) : Promise.resolve(); }
  });
});
afterEach(() => vi.unstubAllGlobals());

const started = () => vi.waitFor(() => expect(players.length).toBeGreaterThan(0));

test('plays the recording instead of speech', async () => {
  vi.mocked(getRecording).mockResolvedValue(new Blob(['x']));
  const result = say('maan');
  await started();
  players[0].onended!();
  expect(await result).toBe('spoken');
  expect(speak).not.toHaveBeenCalled();
});

test('falls back to speech without a recording', async () => {
  expect(await say('maan')).toBe('spoken');
  expect(speak).toHaveBeenCalledWith('maan');
});

test('a recording that cannot play gives failed', async () => {
  vi.mocked(getRecording).mockResolvedValue(new Blob(['x']));
  playFails = true;
  expect(await say('maan')).toBe('failed');
});

test('stopSaying ends the sound and the rest of the list', async () => {
  vi.mocked(getRecording).mockResolvedValue(new Blob(['x']));
  const result = sayAll(['Bijna!', 'maan']);
  await started();
  stopSaying();
  expect(await result).toBe('interrupted');
  expect(players).toHaveLength(1);
  expect(players[0].pause).toHaveBeenCalled();
});

test('a recording releases the microphone when stopped', async () => {
  const stopTrack = vi.fn();
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: stopTrack }] }) } });
  vi.stubGlobal('MediaRecorder', class {
    mimeType = 'audio/webm';
    ondataavailable?: (e: { data: Blob }) => void;
    onstop?: () => void;
    start() {}
    stop() { this.ondataavailable!({ data: new Blob(['abc']) }); this.onstop!(); }
  });
  const blob = await (await startRecording()).stop();
  expect(blob.type).toBe('audio/webm');
  expect(blob.size).toBe(3);
  expect(stopTrack).toHaveBeenCalled();
});

test('speech cut off by a newer word is interrupted, not failed', async () => {
  let finish!: (r: 'failed') => void;
  vi.mocked(speak).mockImplementationOnce(() => new Promise((r) => (finish = r)));
  const first = say('maan');
  await vi.waitFor(() => expect(speak).toHaveBeenCalled());
  await say('man');
  finish('failed');
  expect(await first).toBe('interrupted');
});

test('a recording ended by the system can still be stopped', async () => {
  let recorder!: { onstop?: () => void; state: string };
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  vi.stubGlobal('MediaRecorder', class {
    mimeType = 'audio/webm';
    state = 'recording';
    onstop?: () => void;
    constructor() { recorder = this; }
    start() {}
    stop() {}
  });
  const active = await startRecording();
  recorder.state = 'inactive';
  recorder.onstop!();
  expect((await active.stop()).type).toBe('audio/webm');
});
