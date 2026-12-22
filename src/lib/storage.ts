import { useEffect, useState } from 'react';

const PREFIX = 'ai-lead-hunter:';

export function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.error('Failed to save to browser storage', err);
  }
}

/** Hook that mirrors React state into localStorage under the app prefix. */
export function useStoredState<T>(key: string, initial: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => loadStored(key, initial));
  useEffect(() => {
    saveStored(key, state);
  }, [key, state]);
  return [state, setState];
}
