// Shows a question's answer in the right shape for its type.
import type { Question } from '../../bank/types';
import { splitList, matchPairs } from '../../engine/prepare';

export function AnswerDisplay({ q }: { q: Question }) {
  if (q.type === 'order') {
    return (
      <ol class="answer-list">
        {splitList(q.answer).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
    );
  }
  if (q.type === 'match') {
    return (
      <ul class="answer-list plain">
        {matchPairs(q.answer).map(([l, r]) => (
          <li key={l}>
            {l} <span aria-hidden="true">→</span>
            <span class="sr-only"> goes with </span> {r}
          </li>
        ))}
      </ul>
    );
  }
  if (q.type === 'rapid') {
    return (
      <ul class="answer-list columns">
        {splitList(q.answer).map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    );
  }
  return <p class="answer-text">{q.answer}</p>;
}
