// Take-home outputs (spec 5.9–5.11): Homework for a week, WhatsApp quiz and
// Printed quiz. Built from the questions chosen on the Play screen. Everything
// works offline: copying, the share menu and printing need no internet.
import { useMemo, useState } from 'preact/hooks';
import { t } from '../strings';
import type { AppData } from '../app';
import { matching, pick, type Filters } from '../engine/filter';
import { seededRng } from '../engine/random';
import {
  layoutAll, whatsappQuestions, whatsappAnswers, homeworkDays, homeworkText, homeworkAnswers, type SheetItem,
} from '../engine/takehome';
import { markAsked } from '../db/actions';
import { navigate } from '../router';
import { isNative, printPage, shareText } from '../native';

export type OutputKind = 'homework' | 'whatsapp' | 'print';
export const OUTPUT_KINDS: OutputKind[] = ['homework', 'whatsapp', 'print'];

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

/** Copies text, with a fallback for older phones without the clipboard API. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {}
    ta.remove();
    return ok;
  }
}

export function OutputScreen({ kind, data, filters }: { kind: OutputKind; data: AppData; filters: Filters }) {
  const [seed, setSeed] = useState(newSeed);
  const [perDay, setPerDay] = useState(1);
  const quizName = filters.source === 'quiz' ? data.quizzes.find((q) => q.id === filters.quizId)?.name : undefined;
  const [title, setTitle] = useState(quizName ?? (kind === 'homework' ? t('defaultHomeworkTitle') : t('defaultQuizTitle')));
  const [status, setStatus] = useState('');

  // The same seed always gives the same questions and letters, so nothing moves
  // while the teacher types a title; "Choose new questions" picks a new seed.
  const items: SheetItem[] = useMemo(() => {
    const list = matching(data.questions, data.marks, data.quizzes, filters);
    const count = kind === 'homework' ? 7 * perDay : filters.count;
    const rng = seededRng(seed);
    const qs = pick(list, { ...filters, count }, kind, rng).slice(0, kind === 'homework' ? count : undefined);
    return layoutAll(qs, data.questions, rng);
  }, [data, filters, kind, seed, perDay]);

  const used = () => void markAsked(items.map((it) => it.q.id)).catch(() => {});
  const copy = async (text: string) => {
    const ok = await copyText(text);
    setStatus(ok ? t('copied') : t('copyFailed'));
    if (ok) used();
  };
  const canShare = isNative() || typeof navigator.share === 'function';
  const share = async (text: string) => {
    try {
      if (isNative() ? await shareText(title, text) : (await navigator.share({ title, text }), true)) used();
    } catch {
      /* closed the share menu */
    }
  };

  const dayName = (n: number) => t('dayN', { n });
  const days = kind === 'homework' ? homeworkDays(items, perDay) : [];
  const questionsText = kind === 'homework' ? homeworkText(title, days, dayName, t('readFirst')) : whatsappQuestions(title, items);
  const answersText = kind === 'homework' ? homeworkAnswers(title, days, dayName) : whatsappAnswers(title, items);
  const heading = kind === 'homework' ? t('homeworkTitle') : kind === 'whatsapp' ? t('whatsappTitle') : t('printTitle');

  return (
    <>
      <header class="screen-head no-print">
        <button class="link-btn" onClick={() => navigate('play')}>
          ← {t('backHome')}
        </button>
        <h1>{heading}</h1>
      </header>

      <section class="card no-print">
        <label for="out-title" class="first">
          {t('outTitleLabel')}
        </label>
        <input id="out-title" type="text" maxLength={60} value={title} onInput={(e) => setTitle(e.currentTarget.value)} />
        {kind === 'homework' && (
          <>
            <label for="hw-per-day">{t('perDay')}</label>
            <select id="hw-per-day" value={perDay} onChange={(e) => setPerDay(Number(e.currentTarget.value))}>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </>
        )}
        <p class="count-line" data-testid="out-count">
          {items.length ? t('outCount', { n: items.length }) : t('outNone')}
        </p>
        {items.length > 0 && (
          <button class="secondary wide" onClick={() => setSeed(newSeed())}>
            {t('newQuestions')}
          </button>
        )}
      </section>

      {items.length > 0 && kind !== 'print' && (
        <>
          <TextBlock
            label={t('outQuestions')}
            testid="out-questions"
            text={questionsText}
            copyLabel={kind === 'homework' ? t('copyHomework') : t('copyQuestions')}
            onCopy={copy}
            onShare={canShare ? share : undefined}
          />
          <TextBlock label={t('outAnswers')} testid="out-answers" text={answersText} copyLabel={t('copyAnswers')} onCopy={copy} onShare={canShare ? share : undefined} />
        </>
      )}

      {items.length > 0 && kind === 'print' && (
        <>
          <section class="card no-print">
            <button
              class="wide"
              data-testid="print"
              onClick={() => {
                used();
                if (isNative()) void printPage(title).catch(() => setStatus(t('printFailed')));
                else window.print();
              }}
            >
              {t('printBtn')}
            </button>
            <p class="muted small">{t('printHint')}</p>
          </section>
          <PrintSheet title={title} items={items} />
        </>
      )}

      <p class="toast" role="status" aria-live="polite" data-testid="out-status">
        {status}
      </p>
    </>
  );
}

function TextBlock({ label, testid, text, copyLabel, onCopy, onShare }: { label: string; testid: string; text: string; copyLabel: string; onCopy: (s: string) => void; onShare?: (s: string) => void }) {
  return (
    <section class="card">
      <h2>{label}</h2>
      <pre class="out-text" data-testid={testid} tabIndex={0}>
        {text}
      </pre>
      <div class="row">
        <button onClick={() => onCopy(text)} data-testid={`${testid}-copy`}>
          {copyLabel}
        </button>
        {onShare && (
          <button class="secondary" onClick={() => onShare(text)}>
            {t('share')}
          </button>
        )}
      </div>
    </section>
  );
}

// The printed sheet. On screen it is a preview; when printing, only this prints.
function PrintSheet({ title, items }: { title: string; items: SheetItem[] }) {
  return (
    <div class="print-area" data-testid="print-sheet">
      <article class="paper">
        <h1 class="sheet-title">{title}</h1>
        <p class="sheet-fields">
          <span>{t('printName')}: ____________________</span>
          <span>{t('printDate')}: ____________</span>
        </p>
        <ol class="sheet-list">
          {items.map((it) => (
            <li key={it.n} class="sheet-item" data-qid={it.q.id}>
              <p class="sheet-q">
                <strong>{it.n}.</strong> {it.text}
              </p>
              {it.clues && (
                <ol class="sheet-clues">
                  {it.clues.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ol>
              )}
              {it.left && (
                <ul class="sheet-left">
                  {it.left.map((l) => (
                    <li key={l}>{l} = ____</li>
                  ))}
                </ul>
              )}
              {it.choices && (
                <ul class="sheet-choices">
                  {it.choices.map((c) => (
                    <li key={c.letter}>
                      <strong>{c.letter}.</strong> {c.text}
                    </li>
                  ))}
                </ul>
              )}
              {it.hint && <p class="sheet-hint">{it.hint}</p>}
              {Array.from({ length: it.lines }, (_, i) => (
                <div key={i} class="sheet-line" />
              ))}
            </li>
          ))}
        </ol>
      </article>
      <article class="paper answer-key" data-testid="answer-key">
        <h2 class="sheet-title">
          {title} – {t('answerKey')}
        </h2>
        <ol class="key-list">
          {items.map((it) => (
            <li key={it.n}>
              <strong>{it.n}.</strong> {it.answer} <span class="ref">({it.q.reference})</span>
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}
