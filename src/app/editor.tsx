import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { formatReminder, REPEAT_LABELS } from '@/lib/format';
import { useStore } from '@/lib/store';
import { COLOR_KEYS, useTheme } from '@/lib/theme';
import type { ItemDraft, ItemKind, Repeat } from '@/lib/types';

const REPEATS: Repeat[] = ['none', 'daily', 'weekly'];

const isEmpty = (d: ItemDraft) => !d.title.trim() && !d.body.trim();

/** Next full hour from now, a sensible default for a new reminder. */
function defaultReminder() {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d.getTime();
}

export default function EditorScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id?: string; kind?: ItemKind }>();
  const { getItem, saveItem, deleteItem } = useStore();
  const existing = params.id ? getItem(params.id) : undefined;

  const [draft, setDraft] = useState<ItemDraft>(() =>
    existing
      ? {
          kind: existing.kind,
          title: existing.title,
          body: existing.body,
          color: existing.color,
          pinned: existing.pinned,
          done: existing.done,
          remindAt: existing.remindAt,
          repeat: existing.repeat,
        }
      : {
          kind: params.kind ?? 'nota',
          title: '',
          body: '',
          color: 'default',
          pinned: false,
          done: false,
          remindAt: params.kind === 'aviso' ? defaultReminder() : null,
          repeat: 'none',
        },
  );
  const dirty = useRef(false);
  const skipAutoSave = useRef(false);
  const draftRef = useRef(draft);

  const update = (patch: Partial<ItemDraft>) => {
    dirty.current = true;
    draftRef.current = { ...draftRef.current, ...patch };
    setDraft(draftRef.current);
  };

  // Leaving the screen (back button / gesture) saves pending changes.
  const saveRef = useRef(saveItem);
  useEffect(() => {
    saveRef.current = saveItem;
  }, [saveItem]);
  const existingId = existing?.id;
  useEffect(
    () => () => {
      if (skipAutoSave.current || !dirty.current || isEmpty(draftRef.current)) return;
      saveRef.current(existingId, draftRef.current);
    },
    [existingId],
  );

  const save = async () => {
    if (isEmpty(draft)) {
      Alert.alert('Vazio', 'Escreva um título ou um texto.');
      return;
    }
    if (
      draft.kind === 'aviso' &&
      !draft.done &&
      draft.repeat === 'none' &&
      draft.remindAt != null &&
      draft.remindAt <= Date.now()
    ) {
      Alert.alert('Horário no passado', 'Escolha uma data e hora futuras para receber o aviso.');
      return;
    }
    skipAutoSave.current = true;
    await saveItem(existing?.id, draft);
    router.back();
  };

  const remove = () => {
    if (!existing) {
      skipAutoSave.current = true;
      router.back();
      return;
    }
    Alert.alert('Excluir', 'Excluir este item?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: async () => {
          skipAutoSave.current = true;
          await deleteItem(existing.id);
          router.back();
        },
      },
    ]);
  };

  const pickDateTime = () => {
    const current = new Date(draft.remindAt ?? defaultReminder());
    DateTimePickerAndroid.open({
      value: current,
      mode: 'date',
      minimumDate: draft.repeat === 'none' ? new Date() : undefined,
      onValueChange: (_e, date) => {
        DateTimePickerAndroid.open({
          value: current,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e2, time) => {
            const d = new Date(date);
            d.setHours(time.getHours(), time.getMinutes(), 0, 0);
            update({ remindAt: d.getTime(), done: false });
          },
        });
      },
    });
  };

  const pickTime = () => {
    const current = new Date(draft.remindAt ?? defaultReminder());
    DateTimePickerAndroid.open({
      value: current,
      mode: 'time',
      is24Hour: true,
      onValueChange: (_e, time) => {
        const d = new Date(current);
        d.setHours(time.getHours(), time.getMinutes(), 0, 0);
        update({ remindAt: d.getTime(), done: false });
      },
    });
  };

  const setKind = (kind: ItemKind) =>
    update({ kind, remindAt: kind === 'aviso' ? (draft.remindAt ?? defaultReminder()) : draft.remindAt });

  const reminder = draft.remindAt != null ? new Date(draft.remindAt) : null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.notes[draft.color] }}
      behavior="height"
    >
      <Stack.Screen
        options={{
          title: existing ? '' : draft.kind === 'aviso' ? 'Novo aviso' : 'Nova nota',
          headerStyle: { backgroundColor: theme.notes[draft.color] },
          headerRight: () => (
            <View style={styles.headerActions}>
              <HeaderButton
                icon={draft.pinned ? 'pin' : 'pin-outline'}
                label={draft.pinned ? 'Desafixar' : 'Fixar'}
                onPress={() => update({ pinned: !draft.pinned })}
              />
              <HeaderButton icon="trash-outline" label="Excluir" onPress={remove} />
              <HeaderButton icon="checkmark" label="Salvar" onPress={save} />
            </View>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.segment, { backgroundColor: theme.chip }]}>
          {(['nota', 'aviso'] as ItemKind[]).map((k) => {
            const active = draft.kind === k;
            return (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[styles.segmentItem, active && { backgroundColor: theme.accent }]}
              >
                <Ionicons
                  name={k === 'aviso' ? 'alarm-outline' : 'document-text-outline'}
                  size={16}
                  color={active ? theme.accentText : theme.text}
                />
                <Text style={{ color: active ? theme.accentText : theme.text, fontWeight: '600' }}>
                  {k === 'aviso' ? 'Aviso' : 'Nota'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={draft.title}
          onChangeText={(title) => update({ title })}
          placeholder="Título"
          placeholderTextColor={theme.muted}
          style={[styles.title, { color: theme.text }]}
          autoFocus={!existing}
          multiline
        />

        {draft.kind === 'aviso' && (
          <View style={[styles.panel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.panelRow}>
              <Ionicons name="alarm-outline" size={20} color={theme.accent} />
              <Pressable
                onPress={draft.repeat === 'daily' ? pickTime : pickDateTime}
                style={styles.flex}
              >
                <Text style={[styles.panelValue, { color: theme.text }]}>
                  {reminder ? formatReminder(reminder.getTime(), draft.repeat) : 'Definir horário'}
                </Text>
              </Pressable>
              <Ionicons name="chevron-forward" size={18} color={theme.muted} />
            </View>
            <View style={styles.repeatRow}>
              {REPEATS.map((r) => {
                const active = draft.repeat === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => update({ repeat: r })}
                    style={[styles.chip, { backgroundColor: active ? theme.accent : theme.chip }]}
                  >
                    <Text style={{ color: active ? theme.accentText : theme.text, fontSize: 13 }}>
                      {REPEAT_LABELS[r]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {draft.done && (
              <Pressable onPress={() => update({ done: false })}>
                <Text style={{ color: theme.accent, fontWeight: '600' }}>
                  Concluído. Toque para reativar
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <TextInput
          value={draft.body}
          onChangeText={(body) => update({ body })}
          placeholder={draft.kind === 'aviso' ? 'Detalhes do aviso' : 'Escreva sua nota...'}
          placeholderTextColor={theme.muted}
          style={[styles.body, { color: theme.text }]}
          multiline
          textAlignVertical="top"
        />

        <View style={styles.colors}>
          {COLOR_KEYS.map((c) => (
            <Pressable
              key={c}
              onPress={() => update({ color: c })}
              accessibilityLabel={`Cor ${c}`}
              style={[
                styles.swatch,
                {
                  backgroundColor: theme.notes[c],
                  borderColor: draft.color === c ? theme.accent : theme.border,
                  borderWidth: draft.color === c ? 3 : 1,
                },
              ]}
            />
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function HeaderButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={label} style={styles.headerButton}>
      <Ionicons name={icon} size={22} color={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: 4 },
  headerButton: { padding: 8 },
  content: { padding: 16, gap: 14, flexGrow: 1 },
  segment: { flexDirection: 'row', borderRadius: 999, padding: 4, alignSelf: 'flex-start' },
  segmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  title: { fontSize: 22, fontWeight: '700', padding: 0 },
  panel: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12 },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  panelValue: { fontSize: 16, fontWeight: '500' },
  repeatRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  body: { fontSize: 16, lineHeight: 24, minHeight: 200, padding: 0, flexGrow: 1 },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 8 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
});
