import { useCallback, useEffect, useRef } from "preact/hooks";

function playChime(audio) {
  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(660, start);
  tone.frequency.setValueAtTime(880, start + 0.08);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(0.12, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
  tone.connect(volume);
  volume.connect(audio.destination);
  tone.onended = () => volume.disconnect();
  tone.start(start);
  tone.stop(start + 0.22);
}

export function useNotificationSound(enabled) {
  const audio = useRef(null);
  const pending = useRef(false);

  const resume = useCallback(() => {
    const context = audio.current;
    if (context && context.state !== "running") {
      void context.resume().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    function resumeOnInteraction() {
      if (audio.current) resume();
    }
    document.addEventListener("click", resumeOnInteraction);
    document.addEventListener("keydown", resumeOnInteraction);
    return () => {
      document.removeEventListener("click", resumeOnInteraction);
      document.removeEventListener("keydown", resumeOnInteraction);
      const context = audio.current;
      if (context) {
        context.onstatechange = null;
        void context.close().catch(() => {});
      }
      audio.current = null;
      pending.current = false;
    };
  }, [enabled, resume]);

  return useCallback(() => {
    if (!enabled || !window.AudioContext) return;

    if (!audio.current) {
      const context = new window.AudioContext();
      context.onstatechange = () => {
        if (context.state === "running" && pending.current) {
          pending.current = false;
          playChime(context);
        }
      };
      audio.current = context;
    }

    if (audio.current.state === "running") {
      pending.current = false;
      playChime(audio.current);
    } else {
      pending.current = true;
      resume();
    }
  }, [enabled, resume]);
}
