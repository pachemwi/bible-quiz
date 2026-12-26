// Countdown timer for team games. When time is up the phone vibrates, the
// screen flashes "Time!", and a short beep plays if switched on (spec 5.1, 5.5).
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../strings';
import { getSetting } from '../settings';

let audio: AudioContext | null = null;
function beep() {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.25, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
    o.connect(g).connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.6);
  } catch {
    /* no sound available */
  }
}

export async function timeUpAlert() {
  try {
    navigator.vibrate?.([300, 120, 300]);
  } catch {
    /* not supported */
  }
  if (await getSetting('beep').catch(() => false)) beep();
}

export function Countdown({
  seconds,
  autoStart = false,
  label,
  resetKey,
  onEnd,
}: {
  seconds: number;
  autoStart?: boolean;
  label?: string;
  /** Changing this resets the timer (for example a new question or team). */
  resetKey?: string | number;
  onEnd?: () => void;
}) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(autoStart);
  const [flash, setFlash] = useState(false);
  const endsAt = useRef<number | null>(autoStart ? Date.now() + seconds * 1000 : null);

  useEffect(() => {
    setLeft(seconds);
    setRunning(autoStart);
    setFlash(false);
    endsAt.current = autoStart ? Date.now() + seconds * 1000 : null;
  }, [resetKey, seconds]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const ms = (endsAt.current ?? Date.now()) - Date.now();
      const s = Math.max(0, Math.ceil(ms / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(id);
        setRunning(false);
        setFlash(true);
        void timeUpAlert();
        onEnd?.();
        setTimeout(() => setFlash(false), 2500);
      }
    }, 200);
    return () => clearInterval(id);
  }, [running]);

  const start = () => {
    endsAt.current = Date.now() + left * 1000;
    setRunning(true);
  };

  return (
    <div class={`countdown ${left <= 5 && running ? 'low' : ''}`} data-testid="countdown">
      <span class="countdown-num" role="timer" aria-live="off" aria-label={`${left} ${t('secondsLeft')}`}>
        {left}
      </span>
      <span class="countdown-label">{label ?? t('secondsLeft')}</span>
      {!running && left > 0 && (
        <button class="secondary" onClick={start}>
          {left === seconds ? t('startTimer') : t('resumeTimer')}
        </button>
      )}
      {running && (
        <button class="secondary" onClick={() => setRunning(false)}>
          {t('pauseTimer')}
        </button>
      )}
      {flash && (
        <div class="time-up" role="alert">
          {t('timeUp')}
        </div>
      )}
    </div>
  );
}
