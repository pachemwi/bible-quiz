import { t } from '../strings';
import { Icon } from '../components/Icon';
import type { Question } from '../bank/types';
import type { GameState, Session } from '../modes/session';
import { PracticeGame } from '../modes/PracticeGame';
import { FlashGame } from '../modes/FlashGame';
import { TeamBattle, RoundsGame, BoardGame, NumbersGame, WheelGame } from '../modes/TeamGames';
import { CornersGame, SpeedGame } from '../modes/HallGames';
import { useSetting } from '../settings';
import { useWakeLock } from '../wakelock';

// Full-screen game layout (spec section 11.4). The End game button stays in view.
export function GameScreen({
  session,
  pool,
  onEnd,
  onRestart,
  setGame,
}: {
  session: Session | null;
  pool: Question[];
  onEnd: () => void;
  onRestart: () => void;
  setGame: (g: GameState) => void;
}) {
  const [seconds] = useSetting('seconds');
  useWakeLock(!!session);
  const g = session?.game;
  const common = { setGame, pool, seconds, onAgain: onRestart, onExit: onEnd };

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
        {g?.mode === 'team' && <TeamBattle key={session!.startedAt} game={g} {...common} />}
        {g?.mode === 'rounds' && <RoundsGame key={session!.startedAt} game={g} {...common} />}
        {g?.mode === 'board' && <BoardGame key={session!.startedAt} game={g} {...common} />}
        {g?.mode === 'numbers' && <NumbersGame key={session!.startedAt} game={g} {...common} />}
        {g?.mode === 'wheel' && <WheelGame key={session!.startedAt} game={g} {...common} />}
        {g?.mode === 'corners' && <CornersGame key={session!.startedAt} game={g} setGame={setGame} onExit={onEnd} />}
        {g?.mode === 'speed' && (
          <SpeedGame key={session!.startedAt} game={g} setGame={setGame} pool={pool} playerName={session!.playerName} onAgain={onRestart} onExit={onEnd} />
        )}
      </div>
    </div>
  );
}
