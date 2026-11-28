import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ArtTheme } from './ArtThemes';
import { journalNoteLimit, type JournalEntry } from './useJournal';

type JournalProps = {
  entries: JournalEntry[];
  ready: boolean;
  error: string;
  saveNote: (id: string, note: string) => Promise<boolean>;
  colors: ArtTheme['colors'];
  dailyQuote?: ReactNode;
};

const pageSize = 20;
const formatDate = new Intl.DateTimeFormat('hu-HU', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

type EntryProps = {
  entry: JournalEntry;
  saveNote: JournalProps['saveNote'];
  styles: ReturnType<typeof createStyles>;
  placeholderColor: string;
};

function EntryCard({ entry, saveNote, styles, placeholderColor }: EntryProps) {
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'saved' | 'error'>();

  async function handleSave(note: string) {
    setSaving(true);
    setStatus(undefined);
    let saved = false;
    try {
      saved = await saveNote(entry.id, note);
    } catch {
      saved = false;
    } finally {
      setSaving(false);
    }
    if (saved) setDraft(undefined);
    setStatus(saved ? 'saved' : 'error');
  }

  return (
    <View style={styles.card}>
      <View style={styles.metadata}>
        <Text style={styles.category}>{entry.category}</Text>
        <Text style={styles.secondary}>{formatDate.format(entry.createdAt)}</Text>
      </View>
      <Text selectable style={styles.operation}>{entry.operation}</Text>
      <Text selectable style={styles.result}>{entry.result}</Text>
      {draft === undefined ? (
        <>
          {entry.note ? <Text selectable style={styles.note}>{entry.note}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setStatus(undefined);
              setDraft(entry.note);
            }}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text style={styles.actionText}>
              {entry.note ? 'Megjegyzés szerkesztése' : 'Megjegyzés hozzáadása'}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.category}>Megjegyzés</Text>
          <TextInput
            accessibilityLabel="Megjegyzés"
            editable={!saving}
            multiline
            maxLength={journalNoteLimit}
            placeholder="Írj megjegyzést a számításhoz"
            placeholderTextColor={placeholderColor}
            value={draft}
            onChangeText={(value) => {
              setDraft(value);
              setStatus(undefined);
            }}
            style={styles.input}
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving, busy: saving }}
              disabled={saving}
              onPress={() => void handleSave(draft)}
              style={({ pressed }) => [
                styles.action, styles.primary, (pressed || saving) && styles.pressed,
              ]}
            >
              <Text style={styles.primaryText}>{saving ? 'Mentés…' : 'Mentés'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={() => {
                setDraft(undefined);
                setStatus(undefined);
              }}
              style={({ pressed }) => [styles.action, (pressed || saving) && styles.pressed]}
            >
              <Text style={styles.actionText}>Mégse</Text>
            </Pressable>
          </View>
        </>
      )}
      {status === 'saved' ? (
        <Text accessibilityLiveRegion="polite" style={styles.status}>Megjegyzés mentve.</Text>
      ) : null}
      {status === 'error' ? (
        <Text accessibilityRole="alert" style={styles.status}>A mentés sikertelen. Próbáld újra.</Text>
      ) : null}
    </View>
  );
}

export default function JournalPanel({ entries, ready, error, saveNote, colors, dailyQuote }: JournalProps) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [visibleCount, setVisibleCount] = useState(pageSize);

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.heading}>Napló</Text>
        <Text style={styles.secondary}>Számítások és megjegyzések ezen az eszközön.</Text>
        {dailyQuote}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.status}>{error}</Text> : null}
      {!ready ? (
        <Text accessibilityLiveRegion="polite" style={styles.secondary}>Napló betöltése…</Text>
      ) : null}
      {ready && !error && entries.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.operation}>Még nincs mentett művelet.</Text>
          <Text style={styles.secondary}>A sikeres számítások automatikusan megjelennek itt.</Text>
        </View>
      ) : null}
      {entries.slice(0, visibleCount).map((entry) => (
        <EntryCard
          key={entry.id}
          entry={entry}
          saveNote={saveNote}
          styles={styles}
          placeholderColor={colors.muted}
        />
      ))}
      {entries.length > visibleCount ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setVisibleCount((count) => count + pageSize)}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>Korábbi műveletek</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function createStyles(colors: ArtTheme['colors']) {
  return StyleSheet.create({
    panel: { gap: 14 },
    header: { gap: 5 },
    heading: { color: colors.ink, fontSize: 30, fontWeight: '700' },
    card: {
      backgroundColor: colors.paper,
      borderColor: colors.rule,
      borderWidth: 1,
      borderRadius: 18,
      padding: 14,
      gap: 9,
    },
    metadata: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
    category: { color: colors.primary, fontSize: 14, fontWeight: '700', flexShrink: 1 },
    secondary: { color: colors.muted, fontSize: 14, flexShrink: 1 },
    operation: { color: colors.ink, fontSize: 16, lineHeight: 22 },
    result: { color: colors.ink, fontSize: 24, fontWeight: '700' },
    note: {
      color: colors.ink,
      backgroundColor: colors.blush,
      borderRadius: 10,
      padding: 10,
      fontSize: 15,
      lineHeight: 22,
    },
    input: {
      minHeight: 96,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: 10,
      backgroundColor: colors.background,
      color: colors.ink,
      padding: 10,
      fontSize: 16,
      textAlignVertical: 'top',
    },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    action: {
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.blush,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    actionText: { color: colors.primary, fontSize: 15, fontWeight: '700', textAlign: 'center' },
    primary: { backgroundColor: colors.primary },
    primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', textAlign: 'center' },
    pressed: { opacity: 0.72 },
    status: { color: colors.primary, fontSize: 14, fontWeight: '600' },
  });
}
