// Team scores, whose turn it is, change a score by hand and undo the last points
// (spec 5.1 items 2 and 6). Turn is shown with a word and a marker, not colour alone.
import { useState } from 'preact/hooks';
import { t } from '../../strings';
import { setScore, undoLast, type TeamCore } from '../../engine/teamgame';

export function Scoreboard({ core, update, active }: { core: TeamCore; update: (c: TeamCore) => void; active?: number }) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <section class="scoreboard" aria-label={t('scores')} data-testid="scoreboard">
      <ul>
        {core.teams.map((team, i) => (
          <li key={i}>
            <button
              class={`team-chip ${active === i ? 'is-turn' : ''}`}
              aria-current={active === i ? 'true' : undefined}
              aria-label={`${team.name}: ${team.score}. ${t('changeScore', { team: team.name })}`}
              onClick={() => setEditing(i)}
              data-testid={`team-${i}`}
            >
              <span class="team-name">
                {active === i && <span aria-hidden="true">▶ </span>}
                {team.name}
              </span>
              <span class="team-score" data-testid={`score-${i}`}>{team.score}</span>
            </button>
          </li>
        ))}
      </ul>
      <button class="link undo" disabled={!core.undo.length} onClick={() => update(undoLast(core))} data-testid="undo">
        ↶ {t('undoPoints')}
      </button>

      {editing !== null && (
        <div class="sheet-backdrop" onClick={() => setEditing(null)}>
          <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="score-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="score-title">{t('changeScore', { team: core.teams[editing].name })}</h2>
            <p class="big-score center" data-testid="edit-score">{core.teams[editing].score}</p>
            <div class="adjust">
              {[-10, -1, 1, 10].map((d) => (
                <button key={d} class={d < 0 ? 'secondary' : ''} onClick={() => update(setScore(core, editing, core.teams[editing].score + d))}>
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </div>
            <button onClick={() => setEditing(null)}>{t('done')}</button>
          </div>
        </div>
      )}
    </section>
  );
}
