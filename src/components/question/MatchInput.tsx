// Match the pairs: tap a left item, then its partner. Joined items share a
// pair number (not colour alone, spec section 15.4).
import { useState } from 'preact/hooks';
import { t } from '../../strings';
import type { Prepared } from '../../engine/prepare';

export function MatchInput({ p, disabled, onCheck }: { p: Extract<Prepared, { kind: 'match' }>; disabled: boolean; onCheck: (pairs: Record<string, string>) => void }) {
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const joinedLeft = Object.keys(pairs);
  const pairNo = (left: string) => joinedLeft.indexOf(left) + 1;
  const leftOf = (right: string) => joinedLeft.find((l) => pairs[l] === right);
  const complete = joinedLeft.length === p.left.length;

  const unjoin = (left: string) => {
    const next = { ...pairs };
    delete next[left];
    setPairs(next);
  };

  return (
    <div class="stack">
      {!disabled && <p class="muted">{t('matchHelp')}</p>}
      <div class="match-grid">
        <ul class="choices" role="list">
          {p.left.map((l) => {
            const n = pairs[l] ? pairNo(l) : 0;
            return (
              <li key={l}>
                <button
                  class={`choice ${n ? 'is-picked' : ''} ${selected === l ? 'is-selected' : ''}`}
                  disabled={disabled}
                  aria-pressed={selected === l}
                  aria-label={n ? `${l}, ${t('pairN', { n })}` : l}
                  onClick={() => (n ? unjoin(l) : setSelected(selected === l ? null : l))}
                >
                  <span class="letter" aria-hidden="true">{n || ''}</span>
                  <span class="choice-text">{l}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul class="choices" role="list">
          {p.right.map((r) => {
            const l = leftOf(r);
            const n = l ? pairNo(l) : 0;
            return (
              <li key={r}>
                <button
                  class={`choice ${n ? 'is-picked' : ''}`}
                  disabled={disabled || (!selected && !n)}
                  aria-label={n ? `${r}, ${t('pairN', { n })}` : r}
                  onClick={() => {
                    if (l) return unjoin(l);
                    if (!selected) return;
                    setPairs({ ...pairs, [selected]: r });
                    setSelected(null);
                  }}
                >
                  <span class="letter" aria-hidden="true">{n || ''}</span>
                  <span class="choice-text">{r}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {!disabled && (
        <div class="row">
          <button class="secondary" disabled={!joinedLeft.length} onClick={() => { setPairs({}); setSelected(null); }}>
            {t('startAgain')}
          </button>
          <button disabled={!complete} onClick={() => onCheck(pairs)}>
            {t('check')}
          </button>
        </div>
      )}
    </div>
  );
}
