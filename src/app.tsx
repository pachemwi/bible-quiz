import { useEffect, useState } from 'preact/hooks';
import { t } from './strings';
import { setupOffline, requestPersistence } from './pwa';
import type { QuestionBank, VerseFile } from './bank/types';

// Stage 0 placeholder. Stage 2 replaces this with the six screens (spec §11).
export function App() {
  const [offlineReady, setOfflineReady] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null);
  const [bankInfo, setBankInfo] = useState<{ count: number; passages: number } | null | undefined>(undefined);

  useEffect(() => {
    setupOffline((apply) => setApplyUpdate(() => apply), () => setOfflineReady(true));
    requestPersistence().then(setPersisted);
    // Stage 1 check: the bank and verse files load (from the offline cache once installed).
    Promise.all([
      fetch('data/bank-v1.json').then((r) => r.json() as Promise<QuestionBank>),
      fetch('data/verses-web-v1.json').then((r) => r.json() as Promise<VerseFile>),
    ])
      .then(([bank, verses]) => setBankInfo({ count: bank.count, passages: Object.keys(verses.passages).length }))
      .catch(() => setBankInfo(null));
  }, []);

  return (
    <main style={{ padding: 'var(--space-4) var(--space-3)', maxWidth: 640, margin: '0 auto' }}>
      <h1 style={{ fontSize: 'var(--fs-xl)', color: 'var(--c-primary)', margin: '0 0 var(--space-2)' }}>
        {t('appName')}
      </h1>
      <p style={{ color: 'var(--c-text-muted)' }}>{t('tagline')}</p>
      <p>✓ {t('stage0Ready')}</p>
      <p>
        {offlineReady || navigator.serviceWorker?.controller ? '✓ ' + t('offlineReady') : '… ' + t('offlinePreparing')}
      </p>
      {persisted !== null && <p>{persisted ? '✓ ' + t('storageKept') : '! ' + t('storageNotKept')}</p>}
      {bankInfo === null && <p>! {t('bankFailed')}</p>}
      {bankInfo && (
        <p>
          ✓ {bankInfo.count} {t('bankLoaded')} {bankInfo.passages} {t('passagesLoaded')}
        </p>
      )}
      {applyUpdate &&<button onClick={applyUpdate}>{t('updateNow')}</button>}
    </main>
  );
}
