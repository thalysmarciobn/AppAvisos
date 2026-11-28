import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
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

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, GlassButton, GradientButton } from '@/components/Glass';
import { formatDate, formatTime, REPEAT_LABELS } from '@/lib/format';
import { useStore } from '@/lib/store';
import { COLOR_KEYS, font, swatchColor, theme } from '@/lib/theme';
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
  const insets = useSafeAreaInsets();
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

  const current = () => new Date(draftRef.current.remindAt ?? defaultReminder());

  /** Changes the day, keeping the chosen time. */
  const pickDate = () => {
    const base = current();
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      minimumDate: draft.repeat === 'none' ? new Date() : undefined,
      onValueChange: (_e, date) => {
        const d = new Date(base);
        d.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
        update({ remindAt: d.getTime(), done: false });
      },
    });
  };

  /** Changes the time, keeping the chosen day. */
  const pickTime = () => {
    const base = current();
    DateTimePickerAndroid.open({
      value: base,
      mode: 'time',
      is24Hour: true,
      onValueChange: (_e, time) => {
        const d = new Date(base);
        d.setHours(time.getHours(), time.getMinutes(), 0, 0);
        update({ remindAt: d.getTime(), done: false });
      },
    });
  };

  const setKind = (kind: ItemKind) =>
    update({ kind, remindAt: kind === 'aviso' ? (draft.remindAt ?? defaultReminder()) : draft.remindAt });

  const reminder = draft.remindAt != null ? new Date(draft.remindAt) : null;
  const tint = draft.color === 'default' ? undefined : theme.notes[draft.color];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <GlassButton icon="chevron-back" label="Voltar" onPress={() => router.back()} />
        <Text style={styles.headerTitle} numberOfLines={1}>
          {existing ? '' : draft.kind === 'aviso' ? 'Novo aviso' : 'Nova nota'}
        </Text>
        <GlassButton
          icon={draft.pinned ? 'pin' : 'pin-outline'}
          label={draft.pinned ? 'Desafixar' : 'Fixar'}
          color={draft.pinned ? theme.accent : theme.text}
          onPress={() => update({ pinned: !draft.pinned })}
        />
        <GlassButton icon="trash-outline" label="Excluir" onPress={remove} />
        <GradientButton icon="checkmark" label="Salvar" size={44} onPress={save} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Glass strong style={styles.segment}>
          {(['nota', 'aviso'] as ItemKind[]).map((k) => {
            const active = draft.kind === k;
            return (
              <Pressable key={k} onPress={() => setKind(k)} style={styles.flex}>
                <View style={[styles.segmentItem, active && styles.segmentActive]}>
                  <Ionicons
                    name={k === 'aviso' ? 'alarm-outline' : 'document-text-outline'}
                    size={16}
                    color={active ? theme.text : theme.muted}
                  />
                  <Text style={[styles.segmentText, active && { color: theme.text }]}>
                    {k === 'aviso' ? 'Aviso' : 'Nota'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </Glass>

        {draft.kind === 'aviso' && (
          <Glass strong style={styles.alarm}>
            <Pressable onPress={pickTime} style={styles.alarmTimeWrap}>
              <Text style={styles.alarmTime}>{reminder ? formatTime(reminder) : '--:--'}</Text>
              <Text style={styles.hint}>Toque para mudar o horário</Text>
            </Pressable>
            {draft.repeat !== 'daily' && (
              <Pressable onPress={pickDate}>
                <View style={styles.dateChip}>
                  <Ionicons name="calendar-outline" size={16} color={theme.accent} />
                  <Text style={styles.dateChipText}>
                    {reminder
                      ? draft.repeat === 'weekly'
                        ? `Toda ${formatDate(reminder).split(',')[0]}`
                        : formatDate(reminder)
                      : 'Escolher dia'}
                  </Text>
                  <Ionicons name="chevron-down" size={14} color={theme.muted} />
                </View>
              </Pressable>
            )}
            <View style={styles.repeatRow}>
              {REPEATS.map((r) => {
                const active = draft.repeat === r;
                return (
                  <Pressable key={r} onPress={() => update({ repeat: r })} style={styles.flex}>
                    <View style={[styles.repeatChip, active && styles.repeatActive]}>
                      <Text style={[styles.repeatText, active && { color: theme.accentText }]}>
                        {REPEAT_LABELS[r]}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {draft.done && (
              <Pressable onPress={() => update({ done: false })}>
                <Text style={styles.reactivate}>Concluído · toque para reativar</Text>
              </Pressable>
            )}
          </Glass>
        )}

        <Glass strong tint={tint} style={styles.note}>
          <TextInput
            value={draft.title}
            onChangeText={(title) => update({ title })}
            placeholder="Título"
            placeholderTextColor={theme.faint}
            style={styles.title}
            autoFocus={!existing}
            multiline
          />
          <TextInput
            value={draft.body}
            onChangeText={(body) => update({ body })}
            placeholder={draft.kind === 'aviso' ? 'Detalhes do aviso' : 'Escreva sua nota...'}
            placeholderTextColor={theme.faint}
            style={styles.body}
            multiline
            textAlignVertical="top"
          />
        </Glass>

        <Glass strong style={styles.colors}>
          {COLOR_KEYS.map((c) => {
            const active = draft.color === c;
            return (
              <Pressable key={c} onPress={() => update({ color: c })} accessibilityLabel={`Cor ${c}`}>
                <View style={[styles.swatchRing, active && styles.swatchRingActive]}>
                  <View style={[styles.swatch, { backgroundColor: swatchColor(c) }]} />
                </View>
              </Pressable>
            );
          })}
        </Glass>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 10 },
  headerTitle: { flex: 1, fontFamily: font.bold, fontSize: 18, color: theme.text },
  content: { padding: 18, gap: 14, flexGrow: 1 },
  segment: { flexDirection: 'row', padding: 5, borderRadius: 999 },
  segmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  segmentActive: { backgroundColor: '#FFFFFF', boxShadow: '0px 4px 12px rgba(176,120,170,0.18)' },
  segmentText: { fontFamily: font.semibold, fontSize: 14, color: theme.muted },
  alarm: { padding: 18, gap: 14, alignItems: 'center' },
  alarmTimeWrap: { alignItems: 'center' },
  alarmTime: { fontFamily: font.extrabold, fontSize: 64, letterSpacing: -2, color: theme.text, lineHeight: 74 },
  hint: { fontFamily: font.medium, fontSize: 12, color: theme.faint },
  dateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: theme.glass.border,
  },
  dateChipText: { fontFamily: font.semibold, fontSize: 14, color: theme.text },
  repeatRow: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  repeatChip: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(140, 122, 150, 0.1)',
  },
  repeatActive: { backgroundImage: theme.accentGradient },
  repeatText: { fontFamily: font.semibold, fontSize: 13, color: theme.text },
  reactivate: { fontFamily: font.semibold, fontSize: 13, color: theme.accent },
  note: { padding: 18, gap: 10, flexGrow: 1, minHeight: 260 },
  title: { fontFamily: font.bold, fontSize: 22, color: theme.text, padding: 0 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: theme.text, padding: 0, flexGrow: 1 },
  colors: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderRadius: 999 },
  swatchRing: { padding: 3, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  swatchRingActive: { borderColor: theme.accent },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(140, 122, 150, 0.25)',
  },
});
