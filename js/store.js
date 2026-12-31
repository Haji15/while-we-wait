// github.io projects on one account share storage, so every key is prefixed.
const key = id => `while-we-wait:${id}`;

export function load(id) {
  try {
    return JSON.parse(localStorage.getItem(key(id)));
  } catch {
    return null;
  }
}

export function save(id, state) {
  try {
    localStorage.setItem(key(id), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clear(id) {
  try {
    localStorage.removeItem(key(id));
  } catch { /* storage is blocked, so there is nothing to clear */ }
}
