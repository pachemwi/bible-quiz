import { t } from '../strings';
import { Icon } from '../components/Icon';
import type { Question } from '../bank/types';
import type { Session } from '../modes/session';
import { PracticeGame } from '../modes/PracticeGame';
import { FlashGame } from '../modes/FlashGame';

// Full-screen game layout (spec section 11.4). The End game button stays in view.
export function GameScreen({
  session,
  pool,
  onEnd,
  onRestart,
}: {
  session: Session | null;
  pool: Question[];
  onEnd: () => void;
  onRestart: () => void;
}) {
  return (
    <div class="game">
      <div class="game-top">
        <button class="secondary end-game" onClick={onEnd}>
          <Icon name="close" size={20} /> {t('endGame')}
        </button>
      </div>
      <div class="game-body">
        {!session && <p class="game-text">{t('noSession')}</p>}
        {session?.mode === 'practice' && (
          <PracticeGame key={session.startedAt} session={session} pool={pool} onRestart={onRestart} onExit={onEnd} />
        )}
        {session?.mode === 'flash' && <FlashGame key={session.startedAt} session={session} onExit={onEnd} />}
      </div>
    </div>
  );
}
