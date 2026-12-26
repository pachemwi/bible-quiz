// "Read the verse": shows the WEB passage from the offline file (spec section 12.3).
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../strings';
import { loadVerses } from '../../bank/load';

export function VerseSheet({ reference, onClose }: { reference: string; onClose: () => void }) {
  const [verses, setVerses] = useState<[number, string][] | null | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    loadVerses()
      .then((v) => setVerses(v.passages[reference] ?? null))
      .catch(() => setVerses(null));
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reference]);

  return (
    <div class="sheet-backdrop" onClick={onClose}>
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="verse-title" onClick={(e) => e.stopPropagation()} data-testid="verse-sheet">
        <h2 id="verse-title">{reference}</h2>
        {verses === undefined && <p class="muted">{t('loading')}</p>}
        {verses === null && <p>{t('verseMissing')}</p>}
        {verses && (
          <p class="verse-text">
            {verses.map(([n, text]) => (
              <span key={n}>
                <sup>{n}</sup>
                {text}{' '}
              </span>
            ))}
          </p>
        )}
        <p class="muted small">
          {t('verseCredit')}. {t('verseNote')}
        </p>
        <button ref={closeRef} onClick={onClose}>
          {t('closeVerse')}
        </button>
      </div>
    </div>
  );
}
