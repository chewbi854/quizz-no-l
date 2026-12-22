import { useEffect, useState } from 'react';
import { loadPrefs, savePrefs } from '../utils/storage.ts';

export function usePreferences() {
  const [prefs, setPrefs] = useState(() => loadPrefs());

  useEffect(() => {
    document.documentElement.dataset.reducedMotion = prefs.reducedMotion ? 'true' : 'false';
    savePrefs(prefs);
  }, [prefs]);

  const toggleSound = () =>
    setPrefs((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));

  const toggleReducedMotion = () =>
    setPrefs((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion }));

  return {
    soundEnabled: prefs.soundEnabled,
    reducedMotion: prefs.reducedMotion,
    toggleSound,
    toggleReducedMotion,
  };
}
