import { t, type StringKey } from '../strings';
import type { Route } from '../router';
import { Icon, type IconName } from './Icon';

const TABS: { route: Route; label: StringKey; icon: IconName }[] = [
  { route: 'play', label: 'tabPlay', icon: 'play' },
  { route: 'bank', label: 'tabBank', icon: 'bank' },
  { route: 'add', label: 'tabAdd', icon: 'add' },
  { route: 'results', label: 'tabResults', icon: 'results' },
  { route: 'settings', label: 'tabSettings', icon: 'settings' },
];

export function TabBar({ active }: { active: Route }) {
  return (
    <nav class="tabbar no-print" aria-label={t('mainNav')}>
      {TABS.map((tab) => (
        <a
          key={tab.route}
          href={`#/${tab.route}`}
          class="tab"
          aria-current={active === tab.route ? 'page' : undefined}
        >
          <Icon name={tab.icon} />
          <span>{t(tab.label)}</span>
        </a>
      ))}
    </nav>
  );
}
