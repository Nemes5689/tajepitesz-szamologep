import assert from 'node:assert/strict';
import test from 'node:test';
import { createJournal, journalNoteLimit, type JournalEntry } from '../src/journal.ts';

const previousEntry: JournalEntry = {
  id: 'older', createdAt: 10, category: 'Átváltás', operation: '1 ha → m²',
  result: '10 000 m²', note: 'Korábbi mérés',
};
const calculation = { category: 'Számológép', operation: '2 + 3', result: '5' };
const oldKey = 'terepnaplo:journal:v1:older';

function memoryStorage(beforeWrite = async () => {}) {
  const data = new Map([[oldKey, JSON.stringify(previousEntry)]]);
  return {
    data,
    getAllKeys: async () => [...data.keys()],
    multiGet: async (keys: readonly string[]) => (
      keys.map((key) => [key, data.get(key) ?? null] as const)
    ),
    setItem: async (key: string, value: string) => {
      await beforeWrite();
      data.set(key, value);
    },
  };
}

test('records created during hydration are merged with existing notes and survive reload', async () => {
  const storage = memoryStorage();
  const journal = createJournal(storage);
  const hydrating = journal.load();
  journal.record(calculation);
  const [newEntry] = journal.getSnapshot().entries;
  assert.equal(await hydrating, true);
  assert.equal(await journal.saveNote(newEntry.id, 'Tavaszi felmérés'), true);

  const reopened = createJournal(storage);
  assert.equal(await reopened.load(), true);
  assert.deepEqual(reopened.getSnapshot().entries, [
    { ...newEntry, note: 'Tavaszi felmérés' },
    previousEntry,
  ]);
});

test('queued writes preserve records and newer edits during a slow write', async () => {
  let releaseWrite = () => {};
  let signalWrite = () => {};
  const writeStarted = new Promise<void>((resolve) => { signalWrite = resolve; });
  const slowWrite = new Promise<void>((resolve) => { releaseWrite = resolve; });
  let firstWrite = true;
  const storage = memoryStorage(async () => {
    if (firstWrite) {
      firstWrite = false;
      signalWrite();
      await slowWrite;
    }
  });
  const journal = createJournal(storage);
  await journal.load();
  const first = journal.saveNote(previousEntry.id, 'Első változat');
  await writeStarted;
  journal.record(calculation);
  const latest = journal.saveNote(previousEntry.id, 'Második változat');
  releaseWrite();

  assert.deepEqual(await Promise.all([first, latest]), [true, true]);
  const reopened = createJournal(storage);
  await reopened.load();
  assert.deepEqual(reopened.getSnapshot().entries.map(({ operation, note }) => [operation, note]), [
    ['2 + 3', ''],
    ['1 ha → m²', 'Második változat'],
  ]);
});

test('read and write failures do not overwrite stored data and allow retry', async () => {
  let failWrite = true;
  let writes = 0;
  const storage = memoryStorage(async () => {
    writes++;
    if (failWrite) throw new Error('Storage unavailable');
  });
  storage.data.set(oldKey, 'invalid');
  const journal = createJournal(storage);
  journal.record(calculation);
  const [{ id }] = journal.getSnapshot().entries;
  assert.equal(await journal.saveNote(id, 'Megjegyzés'), false);
  assert.equal(writes, 0);
  assert.equal(storage.data.get(oldKey), 'invalid');
  assert.match(journal.getSnapshot().error, /betölteni/);

  storage.data.set(oldKey, JSON.stringify(previousEntry));
  assert.equal(await journal.saveNote(id, 'Megjegyzés'), false);
  assert.match(journal.getSnapshot().error, /menteni/);
  assert.equal(journal.getSnapshot().entries.length, 2);
  assert.equal(journal.getSnapshot().entries[0].note, '');
  assert.equal(storage.data.get(oldKey), JSON.stringify(previousEntry));

  failWrite = false;
  journal.record({ ...calculation, operation: '1 + 4' });
  assert.equal(await journal.saveNote(journal.getSnapshot().entries[0].id, ''), true);
  assert.equal(JSON.parse(storage.data.get('terepnaplo:journal:v1:' + id)!).note, '');

  assert.equal(await journal.saveNote(id, 'x'.repeat(journalNoteLimit + 1)), false);
  assert.equal(await journal.saveNote(id, 'Megjegyzés'), true);
  assert.equal(journal.getSnapshot().error, '');
  assert.equal(journal.getSnapshot().entries.find((entry) => entry.id === id)?.note, 'Megjegyzés');
  assert.equal(await journal.saveNote(id, ''), true);
  assert.equal(JSON.parse(storage.data.get('terepnaplo:journal:v1:' + id)!).note, '');
});

test('tabs sharing storage write independent entries without replacing each other', async () => {
  const storage = memoryStorage();
  const first = createJournal(storage);
  const second = createJournal(storage);
  await Promise.all([first.load(), second.load()]);
  first.record(calculation);
  second.record({ ...calculation, operation: '1 + 4' });
  const [{ id: firstId }] = first.getSnapshot().entries;
  const [{ id: secondId }] = second.getSnapshot().entries;
  assert.deepEqual(await Promise.all([
    first.saveNote(firstId, 'Első fül'),
    second.saveNote(secondId, 'Második fül'),
  ]), [true, true]);
  const reopened = createJournal(storage);
  await reopened.load();
  assert.deepEqual(
    reopened.getSnapshot().entries.map(({ note }) => note).sort(),
    ['Első fül', 'Korábbi mérés', 'Második fül'],
  );
});
