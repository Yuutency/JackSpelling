/** resolves once a downloading worker is usable; false when the download failed */
function installed(worker: ServiceWorker): Promise<boolean> {
  if (worker.state !== 'installing') return Promise.resolve(true);
  return new Promise((resolve) => {
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant') resolve(false);
      else if (worker.state !== 'installing') resolve(true);
    });
  });
}

/**
 * The app normally takes a new version only after it was fully closed.
 * This fetches it now and reloads; progress lives in IndexedDB and stays.
 */
export async function loadNewVersion(): Promise<'nieuw' | 'actueel' | 'mislukt'> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (!registration) {
      location.reload();
      return 'nieuw';
    }
    await registration.update();
    const next = registration.installing ?? registration.waiting;
    if (!next) return 'actueel';
    if (!(await installed(next))) return 'mislukt';
    next.addEventListener('statechange', () => {
      if (next.state === 'activated') location.reload();
    });
    next.postMessage({ type: 'SKIP_WAITING' });
    return 'nieuw';
  } catch {
    return 'mislukt';
  }
}
