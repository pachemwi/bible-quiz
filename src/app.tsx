import { useCallback, useEffect, useState } from 'preact/hooks';
import { t } from './strings';
import { setupOffline, requestPersistence } from './pwa';
import { navigate, useRoute } from './router';
import { loadSuppliedBank, loadAllQuestions } from './bank/load';
import type { Question } from './bank/types';
import { recordFirstUse } from './db/backup';
import { TabBar } from './components/TabBar';
import { PlayScreen } from './screens/PlayScreen';
import { GameScreen } from './screens/GameScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { BankScreen, AddScreen, ResultsScreen } from './screens/Placeholders';
import { pickQuestions, type Session } from './modes/session';

export type BankState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; total: number; own: number; version: number };

export function App() {
  const route = useRoute();
  const [bank, setBank] = useState<BankState>({ status: 'loading' });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null);

  const loadBank = useCallback(async () => {
    try {
      const [supplied, all] = await Promise.all([loadSuppliedBank(), loadAllQuestions()]);
      setQuestions(all);
      setBank({ status: 'ready', total: all.length, own: all.length - supplied.count, version: supplied.version });
    } catch {
      setBank({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    setupOffline((apply) => setApplyUpdate(() => apply), () => {});
    requestPersistence().then(setPersisted).catch(() => setPersisted(false));
    void recordFirstUse();
    void loadBank();
  }, [loadBank]);

  // Opening #/game with no game (for example after closing the app) goes back to Play.
  // Stage 5 adds resuming a saved game here.
  useEffect(() => {
    if (route === 'game' && !session) navigate('play', true);
  }, [route, session]);

  const start = (s: Session) => {
    setSession(s);
    navigate('game');
  };
  const end = () => {
    setSession(null);
    navigate('play', true);
  };
  const restart = () =>
    session && setSession({ ...session, questions: pickQuestions(questions, session.mode, session.choice), startedAt: Date.now() });

  const inGame = route === 'game';

  return (
    <div class={inGame ? 'shell in-game' : 'shell'}>
      {/* Never offer an update during a game: reloading would interrupt it. */}
      {applyUpdate && !inGame && (
        <div class="update-bar" role="status">
          <span>{t('updateReady')}</span>
          <button onClick={applyUpdate}>{t('updateNow')}</button>
        </div>
      )}
      <main class={inGame ? 'main-game' : 'main'} id="main">
        {route === 'play' && <PlayScreen bank={bank} questions={questions} onStart={start} />}
        {route === 'bank' && <BankScreen bank={bank} />}
        {route === 'add' && <AddScreen />}
        {route === 'results' && <ResultsScreen />}
        {route === 'settings' && <SettingsScreen bank={bank} persisted={persisted} onDataChanged={loadBank} />}
        {route === 'game' && <GameScreen session={session} pool={questions} onEnd={end} onRestart={restart} />}
      </main>
      {!inGame && <TabBar active={route} />}
    </div>
  );
}
