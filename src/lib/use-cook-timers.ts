import { useEffect, useRef, useState } from "react";

export type CookTimer = { id: string; label: string; end: number };

const KEY = "chaps-cook-timers";
const RING_FOR = 60_000;

function read(): CookTimer[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as CookTimer[];
    return saved.filter((timer) => timer.end > Date.now() - RING_FOR);
  } catch {
    return [];
  }
}

/**
 * Kitchen timers for the cooking screen. They count to a clock time, so a slowed-down background tab
 * or a page reload doesn't shift them. The sound needs the screen to stay open.
 */
export function useCookTimers() {
  const [timers, setTimers] = useState<CookTimer[]>(read);
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const lastRing = useRef(0);

  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(timers));
    } catch {}
    if (!timers.length) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const ringing = timers.some((timer) => timer.end <= time && timer.end > time - RING_FOR);
      if (ringing && time - lastRing.current > 2000) {
        lastRing.current = time;
        ring(audio.current);
      }
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [timers]);

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );

  return {
    timers: timers.map((timer) => ({ ...timer, left: (timer.end - now) / 1000 })),
    start(id: string, label: string, seconds: number) {
      // Browsers allow sound only when it's prepared during a tap.
      try {
        audio.current ??= new AudioContext();
        void audio.current.resume();
      } catch {}
      const time = Date.now();
      setNow(time);
      setTimers((list) => [
        ...list.filter((timer) => timer.id !== id),
        { id, label, end: time + seconds * 1000 },
      ]);
    },
    stop: (id: string) => setTimers((list) => list.filter((timer) => timer.id !== id)),
    stopAll() {
      setTimers([]);
      try {
        sessionStorage.removeItem(KEY);
      } catch {}
    },
  };
}

function ring(context: AudioContext | null) {
  try {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([250, 120, 250]);
  } catch {}
  if (context?.state !== "running") return;
  for (const delay of [0, 0.3, 0.6]) {
    const start = context.currentTime + delay;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.24);
  }
}
