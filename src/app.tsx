import { useCallback, useEffect, useState } from 'preact/hooks';
import { t } from './strings';
import { setupOffline, requestPersistence } from './pwa';
import { useRoute } from './router';
import { loadSuppliedBank } from './bank/load';
import { db } from './db/db';
import { recordFirstUse } from './db/backup';
import { TabBar } from './components/TabBar';
import { PlayScreen } from './screens/PlayScreen';
import { GameScreen } from './screens/GameScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { BankScreen, AddScreen, ResultsScreen } from './screens/Placeholders';

export type BankState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; total: number; own: number; version: number };

export function App() {
  const route = useRoute();
  const [bank, setBank] = useState<BankState>({ status: 'loading' });
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null);

  const loadBank = useCallback(async () => {
    try {
      const [supplied, own] = await Promise.all([loadSuppliedBank(), db.ownQuestions.count()]);
      setBank({ status: 'ready', total: supplied.count + own, own, version: supplied.version });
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
        {route === 'play' && <PlayScreen bank={bank} />}
        {route === 'bank' && <BankScreen bank={bank} />}
        {route === 'add' && <AddScreen />}
        {route === 'results' && <ResultsScreen />}
        {route === 'settings' && <SettingsScreen bank={bank} persisted={persisted} onDataChanged={loadBank} />}
        {route === 'game' && <GameScreen />}
      </main>
      {!inGame && <TabBar active={route} />}
    </div>
  );
}
