// Screens that later stages fill in. Each keeps the final heading so
// navigation can be tried now.
import { t, type StringKey } from '../strings';
import { BankLine } from './PlayScreen';
import type { BankState } from '../app';

function Placeholder({ title, intro, children }: { title: StringKey; intro: StringKey; children?: preact.ComponentChildren }) {
  return (
    <>
      <header class="screen-head">
        <h1>{t(title)}</h1>
        <p class="muted">{t(intro)}</p>
      </header>
      {children}
      <section class="card">
        <h2>{t('comingSoon')}</h2>
      </section>
    </>
  );
}

export const BankScreen = ({ bank }: { bank: BankState }) => (
  <Placeholder title="tabBank" intro="bankIntro">
    <BankLine bank={bank} />
  </Placeholder>
);
export const AddScreen = () => <Placeholder title="tabAdd" intro="addIntro" />;
export const ResultsScreen = () => <Placeholder title="tabResults" intro="resultsIntro" />;
