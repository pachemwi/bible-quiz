import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { t } from './strings';
import { setupOffline, requestPersistence } from './pwa';
import { isNative, setupBackButton } from './native';
import { navigate, useRoute } from './router';
import { loadSuppliedBank } from './bank/load';
import type { Question } from './bank/types';
import { db, type QuestionMark, type Quiz } from './db/db';
import { recordFirstUse } from './db/backup';
import { applyAppearance, useSetting } from './settings';
import { TabBar } from './components/TabBar';
import { PlayScreen } from './screens/PlayScreen';
import { GameScreen } from './screens/GameScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { BankScreen } from './screens/BankScreen';
import { AddScreen } from './screens/AddScreen';
import { ResultsScreen } from './screens/ResultsScreen';
import { HelpScreen } from './screens/HelpScreen';
import { OutputScreen, OUTPUT_KINDS, type OutputKind } from './screens/OutputScreen';
import type { GameState, Session } from './modes/session';
import { createSession } from './modes/create';
import { DEFAULT_FILTERS, type Filters } from './engine/filter';

export type BankState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; total: number; own: number; version: number };

export interface AppData {
  questions: Question[];
  marks: Map<string, QuestionMark>;
  quizzes: Quiz[];
}

export function App() {
  const { route, param } = useRoute();
  const [bank, setBank] = useState<BankState>({ status: 'loading' });
  const [data, setData] = useState<AppData>({ questions: [], marks: new Map(), quizzes: [] });
  const [filters, setFiltersState] = useState<Filters>(DEFAULT_FILTERS);
  const [session, setSession] = useState<Session | null>(null);
  const [unfinished, setUnfinished] = useState<Session | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null);
  const filtersLoaded = useRef(false);
  // Applied only once loaded, so the size chosen last time is not briefly undone.
  const [textSize, , sizeLoaded] = useSetting('textSize');
  const [theme, , themeLoaded] = useSetting('theme');
  useEffect(() => {
    if (sizeLoaded && themeLoaded) applyAppearance(textSize, theme);
  }, [textSize, theme, sizeLoaded, themeLoaded]);

  // Reload everything from the device. Cheap: the bank is cached in memory.
  const refresh = useCallback(async () => {
    try {
      const [supplied, own, marks, quizzes] = await Promise.all([
        loadSuppliedBank(),
        db.ownQuestions.toArray(),
        db.marks.toArray(),
        db.quizzes.orderBy('name').toArray(),
      ]);
      const questions = [...supplied.questions, ...own];
      setData({ questions, marks: new Map(marks.map((m) => [m.id, m])), quizzes });
      setBank({ status: 'ready', total: questions.length, own: own.length, version: supplied.version });
    } catch {
      setBank({ status: 'error' });
    }
  }, []);

  // The teacher's last choices are remembered between visits.
  const setFilters = useCallback((f: Filters) => {
    setFiltersState(f);
    if (filtersLoaded.current) void db.settings.put({ key: 'filters', value: f, updatedAt: Date.now() });
  }, []);

  useEffect(() => {
    setupOffline((apply) => setApplyUpdate(() => apply), () => {});
    if (isNative()) void setupBackButton();
    requestPersistence().then(setPersisted).catch(() => setPersisted(false));
    void recordFirstUse();
    void refresh();
    db.settings
      .get('filters')
      .then((row) => row && setFiltersState({ ...DEFAULT_FILTERS, ...(row.value as Partial<Filters>) }))
      .catch(() => {})
      .finally(() => (filtersLoaded.current = true));
    // A team game that was interrupted (call, screen lock, closed app) can be resumed (spec 15.5).
    db.game
      .get('current')
      .then((row) => row && setUnfinished(row.state as Session))
      .catch(() => {});
  }, [refresh]);

  // Opening #/game with no game (for example after closing the app) goes back to Play.
  // Stage 5 adds resuming a saved game here.
  useEffect(() => {
    if (route === 'game' && !session) navigate('play', true);
    if (route === 'output' && !OUTPUT_KINDS.includes(param as OutputKind)) navigate('play', true);
  }, [route, session, param]);

  // Leaving the game in any way (including the phone's Back button) picks up the
  // asked and wrong marks it saved, so Results and the wrong list are up to date.
  const lastRoute = useRef(route);
  useEffect(() => {
    if (lastRoute.current === 'game' && route !== 'game') void refresh();
    lastRoute.current = route;
  }, [route, refresh]);

  // Team games are saved after every action, so nothing is lost (spec 15.5).
  const persist = (s: Session | null) => {
    if (s?.game && !s.game.finished) void db.game.put({ id: 'current', state: s, updatedAt: Date.now() }).catch(() => {});
    else void db.game.delete('current').catch(() => {});
  };
  const start = (s: Session) => {
    setSession(s);
    setUnfinished(null);
    persist(s);
    navigate('game');
  };
  const setGame = (game: GameState) => {
    setSession((s) => {
      if (!s) return s;
      const next = { ...s, game };
      persist(next);
      return next;
    });
  };
  const end = () => {
    const back = session?.from ?? 'play';
    setSession(null);
    persist(null);
    void refresh(); // pick up asked / wrong marks from the game
    navigate(back, true);
  };
  const restart = async () => {
    if (!session) return;
    const marks = new Map((await db.marks.toArray()).map((m) => [m.id, m]));
    const next = { ...(await createSession(session.mode, { all: data.questions, marks, quizzes: data.quizzes, filters: session.filters, playerName: session.playerName })), from: session.from };
    setSession(next);
    persist(next);
  };
  const resume = () => unfinished && start(unfinished);
  const discard = () => {
    setUnfinished(null);
    persist(null);
  };

  const inGame = route === 'game';

  return (
    <div class={inGame ? 'shell in-game' : 'shell'}>
      {/* Never offer an update during a game: reloading would interrupt it. */}
      {applyUpdate && !inGame && (
        <div class="update-bar no-print" role="status">
          <span>{t('updateReady')}</span>
          <button onClick={applyUpdate}>{t('updateNow')}</button>
        </div>
      )}
      <main class={inGame ? 'main-game' : 'main'} id="main">
        {route === 'play' && (
          <PlayScreen bank={bank} data={data} filters={filters} setFilters={setFilters} onStart={start} onChanged={refresh} unfinished={unfinished} onResume={resume} onDiscard={discard} />
        )}
        {route === 'bank' && (
          <BankScreen
            bank={bank}
            data={data}
            onChanged={refresh}
            onPlayQuiz={(quizId) => {
              setFilters({ ...filters, source: 'quiz', quizId });
              navigate('play');
            }}
          />
        )}
        {route === 'add' && <AddScreen data={data} editId={param} onChanged={refresh} />}
        {route === 'output' && OUTPUT_KINDS.includes(param as OutputKind) && <OutputScreen key={param} kind={param as OutputKind} data={data} filters={filters} />}
        {route === 'help' && <HelpScreen />}
        {route === 'results' && <ResultsScreen data={data} playFilters={filters} onStart={start} />}
        {route === 'settings' && <SettingsScreen bank={bank} persisted={persisted} onDataChanged={refresh} filters={filters} setFilters={setFilters} />}
        {route === 'game' && <GameScreen session={session} pool={data.questions} onEnd={end} onRestart={restart} setGame={setGame} />}
      </main>
      {!inGame && <TabBar active={route === 'help' ? 'settings' : route} />}
    </div>
  );
}
