// "How to use this app": a short teacher guide inside the app, working offline.
import { t, HELP } from '../strings';
import { navigate } from '../router';

export function HelpScreen() {
  return (
    <>
      <header class="screen-head">
        <button class="link-btn" onClick={() => navigate('settings')}>
          ← {t('backSettings')}
        </button>
        <h1>{t('helpTitle')}</h1>
        <p class="muted">{t('helpIntro')}</p>
      </header>
      <div class="help" data-testid="help">
        {HELP.map((s, i) => (
          <details key={s.title} class="card help-section" open={i === 0}>
            <summary>
              <h2>{s.title}</h2>
            </summary>
            <ul>
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}
