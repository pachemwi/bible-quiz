// Points system, time for each question and the beep. Shown on the Play screen's
// Teams card and on the Settings screen; both edit the same settings.
import { t } from '../strings';
import { useSetting } from '../settings';

export function ScoringFields({ idPrefix = '' }: { idPrefix?: string }) {
  const [pointsMode, setPointsMode] = useSetting('pointsMode');
  const [seconds, setSeconds] = useSetting('seconds');
  const [beep, setBeep] = useSetting('beep');
  return (
    <>
      <label for={`${idPrefix}points-mode`}>{t('pointsSystem')}</label>
      <select id={`${idPrefix}points-mode`} value={pointsMode} onChange={(e) => setPointsMode(e.currentTarget.value as 'level' | 'one')}>
        <option value="level">{t('pointsLevel')}</option>
        <option value="one">{t('pointsOne')}</option>
      </select>
      <label for={`${idPrefix}seconds`}>{t('timePerQuestion')}</label>
      <select id={`${idPrefix}seconds`} value={seconds} onChange={(e) => setSeconds(Number(e.currentTarget.value) as 0 | 15 | 30 | 60)}>
        <option value={0}>{t('noTimer')}</option>
        {[15, 30, 60].map((n) => (
          <option key={n} value={n}>
            {t('secondsN', { n })}
          </option>
        ))}
      </select>
      <label class="check">
        <input id={`${idPrefix}beep`} type="checkbox" checked={beep} onChange={(e) => setBeep(e.currentTarget.checked)} />
        <span>{t('beepSetting')}</span>
      </label>
    </>
  );
}
