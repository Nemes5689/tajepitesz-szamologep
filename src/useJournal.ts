import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createJournal } from './journal';

export { journalNoteLimit } from './journal';
export type { JournalEntry, JournalRecord } from './journal';

export function useJournal() {
  const [journal] = useState(() => createJournal(AsyncStorage));
  const snapshot = useSyncExternalStore(journal.subscribe, journal.getSnapshot, journal.getSnapshot);

  useEffect(() => {
    void journal.load();
  }, [journal]);

  return { ...snapshot, record: journal.record, saveNote: journal.saveNote };
}
