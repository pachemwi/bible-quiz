// Put in order: tap the items first to last; each gets its number.
import { useState } from 'preact/hooks';
import { t } from '../../strings';
import type { Prepared } from '../../engine/prepare';

export function OrderInput({ p, disabled, onCheck }: { p: Extract<Prepared, { kind: 'order' }>; disabled: boolean; onCheck: (order: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const complete = picked.length === p.items.length;

  return (
    <div class="stack">
      {!disabled && <p class="muted">{t('orderHelp')}</p>}
      <ul class="choices" role="list">
        {p.items.map((item) => {
          const n = picked.indexOf(item);
          return (
            <li key={item}>
              <button
                class={`choice ${n >= 0 ? 'is-picked' : ''}`}
                disabled={disabled || n >= 0}
                onClick={() => setPicked([...picked, item])}
                aria-label={n >= 0 ? `${n + 1}: ${item}` : item}
              >
                <span class="letter" aria-hidden="true">{n >= 0 ? n + 1 : ''}</span>
                <span class="choice-text">{item}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!disabled && (
        <div class="row">
          <button class="secondary" disabled={!picked.length} onClick={() => setPicked(picked.slice(0, -1))}>
            {t('undo')}
          </button>
          <button disabled={!complete} onClick={() => onCheck(picked)}>
            {t('check')}
          </button>
        </div>
      )}
    </div>
  );
}
