import { useEffect, useState } from 'preact/hooks';
import { forgetSpeechFailure, hasDutchVoice, speechFailed } from '../audio/speak';
import { dayKey } from '../rules/progress';
import { SERIES, TITLES } from '../data/pairs';
import { runSize, seriesStats } from '../rules/series';
import type { Attempt } from '../rules/types';
import { BackupError, exportBackup, parseBackup } from '../store/backup';
import { emptyData, replaceAll, saveMeta, type Meta } from '../store/db';
import { PapaReview } from './PapaReview';
import { PapaRecordings } from './PapaRecordings';
import { PapaWords } from './PapaWords';
import { loadNewVersion } from './update';
import { version } from '../../package.json';

const TABS = ['Resultaten', 'Woorden', 'Opnames', 'Nakijken', 'Back-up'] as const;

interface Props {
  meta: Meta;
  log: Attempt[];
  onChanged: () => void | Promise<void>;
  onBack: () => void;
}

async function download() {
  const url = URL.createObjectURL(new Blob([await exportBackup()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `woordagent-${dayKey(new Date())}.json`;
  link.click();
  // revoking at once can cancel the download
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Papa({ meta, log, onChanged, onBack }: Props) {
  const [voice, setVoice] = useState(true);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Resultaten');
  useEffect(() => void hasDutchVoice().then(setVoice), []);

  const counted = log.filter((t) => t.kind !== 'extra' && t.judge !== 'papa' && t.mission !== 'reeks');
  const right = counted.filter((t) => t.correct).length;
  const words = new Map<string, { right: number; total: number }>();
  for (const t of counted) {
    const w = words.get(t.wordId) ?? { right: 0, total: 0 };
    w.total += 1;
    if (t.correct) w.right += 1;
    words.set(t.wordId, w);
  }
  const rows = [...words].sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total);

  const series = seriesStats(log);
  // only the latest first answer counts: what he has learned since drops off the list
  const latest = new Map(log.filter((t) => t.mission === 'reeks' && t.kind !== 'extra' && t.judge !== 'papa').map((t) => [t.wordId, t.correct]));
  const hard = [...latest].filter(([, correct]) => !correct).map(([id]) => id);

  const UPDATE = {
    nieuw: 'De nieuwe versie wordt geladen…',
    actueel: 'Je hebt al de nieuwste versie.',
    mislukt: 'Laden is niet gelukt. Is er internet?',
  };
  async function update() {
    setMessage('Zoeken…');
    setMessage(UPDATE[await loadNewVersion()]);
  }

  async function makeBackup() {
    await saveMeta({ ...meta, lastExport: dayKey(new Date()) });
    await download();
    setMessage('Back-up opgeslagen in Downloads.');
    await onChanged();
  }

  async function restore(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data = parseBackup(await file.text());
      if (!confirm('De huidige voortgang wordt vervangen. Er wordt eerst een back-up gemaakt. Doorgaan?')) return;
      await download();
      await replaceAll(data);
      setMessage('Back-up teruggezet.');
      await onChanged();
    } catch (e) {
      setMessage(e instanceof BackupError ? e.message : 'Terugzetten is niet gelukt.');
    } finally {
      input.value = '';
    }
  }

  async function wipe() {
    if (!confirm('Alles wordt gewist: de naam, de monsters, de punten, de woorden, de opnames en de tekeningen. Er wordt eerst een back-up gemaakt. Doorgaan?')) return;
    try {
      await download();
      await replaceAll(emptyData());
      forgetSpeechFailure();
      await onChanged();
    } catch {
      setMessage('Wissen is niet gelukt.');
    }
  }

  return (
    <div class="screen">
      <h1>Papahoek</h1>
      {!voice && <p class="big">Geen Nederlandse stem gevonden. Installeer "Nederlands (België)" bij tekst-naar-spraak.</p>}
      {speechFailed() && <p class="big">De stem werkte niet. Controleer de tekst-naar-spraak, ook zonder internet.</p>}
      <div class="row tabs">
        {TABS.map((name) => (
          <button key={name} class={tab === name ? 'primary' : ''} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>
      {tab === 'Resultaten' && (
        <>
          <p>{`${right} van ${counted.length} juist (${counted.length ? Math.round((100 * right) / counted.length) : 0}%)`}</p>
          {rows.length > 0 && (
            <table>
              <tbody>
                {rows.map(([id, w]) => (
                  <tr key={id} aria-label={`${id} ${w.right} van ${w.total}`}>
                    <td>{id}</td>
                    <td>{w.right} van {w.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {tab === 'Resultaten' && (
        <>
          <h2>Spelreeksen</h2>
          {SERIES.map((s) => (
            <p key={s}>{`${TITLES[s]}: ${series[s].finished} keer uitgespeeld, beste ${series[s].best} van ${runSize(s)}`}</p>
          ))}
          {hard.length > 0 && <p>{`Nog moeilijk: ${hard.join(', ')}`}</p>}
        </>
      )}
      {tab === 'Woorden' && <PapaWords onChanged={() => void onChanged()} />}
      {tab === 'Opnames' && <PapaRecordings name={meta.name} />}
      {tab === 'Nakijken' && <PapaReview onChanged={() => void onChanged()} />}
      {tab === 'Back-up' && (
        <>
          <div class="row">
            <button onClick={() => void makeBackup()}>Back-up maken</button>
            <label class="file">
              Back-up terugzetten
              <input type="file" accept=".json,application/json" onChange={(e) => void restore(e.currentTarget)} />
            </label>
          </div>
        </>
      )}
      {message && <p>{message}</p>}
      <button onClick={() => void update()}>Nieuwe versie laden</button>
      <p>{`Versie ${version}`}</p>
      <button class="primary" onClick={onBack}>Terug</button>
      <button class="danger" onClick={() => void wipe()}>Alles wissen</button>
    </div>
  );
}
