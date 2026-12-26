// Screens that later stages fill in.
import { t } from '../strings';

export const ResultsScreen = () => (
  <>
    <header class="screen-head">
      <h1>{t('tabResults')}</h1>
      <p class="muted">{t('resultsIntro')}</p>
    </header>
    <section class="card">
      <h2>{t('comingSoon')}</h2>
    </section>
  </>
);
