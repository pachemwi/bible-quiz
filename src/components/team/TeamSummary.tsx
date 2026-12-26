// Final scores. A tie is shown as a tie (spec 9.5). The result is saved once
// (spec 10.2).
import { useEffect } from 'preact/hooks';
import { t } from '../../strings';
import { standings, type TeamCore } from '../../engine/teamgame';
import { topicScoresOf } from '../../engine/results';
import { db, newId } from '../../db/db';

export function TeamSummary({ core, mode, saved, onSaved, onAgain, onExit }: { core: TeamCore; mode: string; saved?: boolean; onSaved: () => void; onAgain: () => void; onExit: () => void }) {
  const { winners, tie, order } = standings(core.teams);

  useEffect(() => {
    if (saved) return;
    const now = Date.now();
    void db.results
      .add({ id: newId('R'), played_at: now, mode, teams: core.teams.map((x) => ({ ...x })), topic_scores: topicScoresOf(core.outcomes ?? []), updatedAt: now })
      .catch(() => {})
      .finally(onSaved);
  }, []);

  const names = winners.map((i) => core.teams[i].name);
  return (
    <section class="summary" data-testid="team-summary">
      <h1>{t('finalScores')}</h1>
      <p class="big-score" data-testid="winner">
        {tie ? t('tieBetween', { teams: names.join(' and ') }) : t('winnerIs', { team: names[0] })}
      </p>
      <ol class="final-list">
        {order.map((i) => (
          <li key={i} class={winners.includes(i) ? 'winner' : ''}>
            <span>
              {winners.includes(i) && <span aria-hidden="true">★ </span>}
              {core.teams[i].name}
            </span>
            <strong>{core.teams[i].score}</strong>
          </li>
        ))}
      </ol>
      <div class="stack">
        <button onClick={onAgain}>{t('playAgainTeams')}</button>
        <button class="secondary" onClick={onExit}>
          {t('backHome')}
        </button>
      </div>
    </section>
  );
}
