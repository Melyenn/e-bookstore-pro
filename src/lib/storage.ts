/** JSON helpers around Web Storage that never throw (private mode, quota, corrupt data). */
function read<T>(store: () => Storage, key: string): T | null {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(store: () => Storage, key: string, value: unknown) {
  try {
    if (value === null || value === undefined) store().removeItem(key);
    else store().setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the app still works, state just won't persist */
  }
}

export const local = {
  get: <T>(key: string) => read<T>(() => window.localStorage, key),
  set: (key: string, value: unknown) => write(() => window.localStorage, key, value),
};

export const session = {
  get: <T>(key: string) => read<T>(() => window.sessionStorage, key),
  set: (key: string, value: unknown) => write(() => window.sessionStorage, key, value),
};
