export type JournalRecord = { category: string; operation: string; result: string };
export type JournalEntry = JournalRecord & { id: string; createdAt: number; note: string };

export const journalNoteLimit = 1000;
const storagePrefix = 'terepnaplo:journal:v1:';

type Storage = {
  getAllKeys(): Promise<readonly string[]>;
  multiGet(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
  setItem(key: string, value: string): Promise<unknown>;
};

type JournalSnapshot = { entries: JournalEntry[]; ready: boolean; error: string };

function isJournalEntry(value: unknown): value is JournalEntry {
  if (value === null || typeof value !== 'object') return false;
  const entry = value as Partial<JournalEntry>;
  return typeof entry.id === 'string'
    && typeof entry.createdAt === 'number'
    && !Number.isNaN(new Date(entry.createdAt).getTime())
    && typeof entry.category === 'string'
    && typeof entry.operation === 'string'
    && typeof entry.result === 'string'
    && typeof entry.note === 'string';
}

function decodeEntry(key: string, raw: string): JournalEntry {
  const parsed: unknown = JSON.parse(raw);
  if (!isJournalEntry(parsed) || key !== storagePrefix + parsed.id) {
    throw new Error('Érvénytelen naplóformátum.');
  }
  return parsed;
}

export function createJournal(storage: Storage) {
  let snapshot: JournalSnapshot = { entries: [], ready: false, error: '' };
  let hydration: Promise<boolean> | undefined;
  let writes = Promise.resolve(true);
  let nextId = 0;
  const instanceId = Math.random().toString(36).slice(2);
  const listeners = new Set<() => void>();
  const pending = new Map<string, JournalEntry>();

  function publish(update: Partial<JournalSnapshot>) {
    snapshot = { ...snapshot, ...update };
    listeners.forEach((listener) => listener());
  }

  function load() {
    hydration ??= Promise.resolve()
      .then(async () => {
        const keys = (await storage.getAllKeys()).filter((key) => key.startsWith(storagePrefix));
        const rows = keys.length ? await storage.multiGet(keys) : [];
        const saved = rows.flatMap(([key, raw]) => raw === null ? [] : [decodeEntry(key, raw)]);
        saved.sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
        publish({ entries: [...snapshot.entries, ...saved], ready: true, error: '' });
        return true;
      })
      .catch(() => {
        hydration = undefined;
        publish({ ready: true, error: 'A naplót nem sikerült betölteni. Próbáld újra.' });
        return false;
      });
    return hydration;
  }

  function writeEntry(entry: JournalEntry) {
    return storage.setItem(storagePrefix + entry.id, JSON.stringify(entry));
  }

  function persist(note?: { id: string; value: string }) {
    // Write only affected entries so separate tabs do not replace each other's journal.
    writes = writes.then(async () => {
      if (!(await load())) return false;
      try {
        for (const [id, entry] of pending) {
          await writeEntry(entry);
          pending.delete(id);
        }
        if (note) {
          const entry = snapshot.entries.find((item) => item.id === note.id);
          if (!entry) return false;
          const updated = { ...entry, note: note.value };
          await writeEntry(updated);
          publish({ entries: snapshot.entries.map((item) => item.id === note.id ? updated : item) });
        }
        if (snapshot.error) publish({ error: '' });
        return true;
      } catch {
        publish({ error: 'A naplót nem sikerült menteni. Próbáld újra.' });
        return false;
      }
    });
    return writes;
  }

  function record(calculation: JournalRecord) {
    const createdAt = Date.now();
    const id = `${createdAt}-${instanceId}-${String(++nextId).padStart(8, '0')}`;
    const entry = { ...calculation, id, createdAt, note: '' };
    pending.set(id, entry);
    publish({ entries: [entry, ...snapshot.entries] });
    void persist();
  }

  async function saveNote(id: string, note: string) {
    if (note.length > journalNoteLimit || !snapshot.entries.some((entry) => entry.id === id)) return false;
    return persist({ id, value: note });
  }

  return {
    load,
    record,
    saveNote,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
