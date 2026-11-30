import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Background, Glass, GlassButton, GradientButton } from '@/components/Glass';
import { PressableScale, Segmented } from '@/components/motion';
import { formatAgo, formatStamp } from '@/lib/format';
import { useNow, useStore } from '@/lib/store';
import { COLOR_KEYS, font, swatchColor, theme } from '@/lib/theme';
import { avisoStatus, type ItemDraft, type ItemKind } from '@/lib/types';

const isEmpty = (d: ItemDraft) => !d.title.trim() && !d.body.trim();

/** Quick deadline presets: today at 18h (or in 1h if that has passed), tomorrow at 9h. */
function preset(kind: 'today' | 'tomorrow'): number {
  const d = new Date();
  if (kind === 'tomorrow') {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.getTime();
  }
  d.setHours(18, 0, 0, 0);
  if (d.getTime() <= Date.now() + 15 * 60_000) return Date.now() + 60 * 60_000 - (Date.now() % 60_000);
  return d.getTime();
}

const KINDS: { key: ItemKind; label: string; icon: (active: boolean) => ReactNode }[] = [
  {
    key: 'aviso',
    label: 'Aviso',
    icon: (active) => (
      <Ionicons name="megaphone-outline" size={16} color={active ? theme.accent : theme.muted} />
    ),
  },
  {
    key: 'nota',
    label: 'Nota',
    icon: (active) => (
      <Ionicons name="document-text-outline" size={16} color={active ? theme.accent : theme.muted} />
    ),
  },
];

export default function EditorScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; kind?: ItemKind }>();
  const { getItem, saveItem, deleteItem, setDone } = useStore();
  const now = useNow();
  // Saves always target the id the screen was opened with: if the item disappears (deleted on
  // another phone) the save is refused instead of creating a copy.
  const itemId = params.id;
  const existing = itemId ? getItem(itemId) : undefined;
  const gone = !!itemId && !existing;

  const [draft, setDraft] = useState<ItemDraft>(() =>
    existing
      ? {
          kind: existing.kind,
          title: existing.title,
          body: existing.body,
          color: existing.color,
          pinned: existing.pinned,
          dueAt: existing.dueAt ?? null,
        }
      : {
          kind: params.kind ?? 'nota',
          title: '',
          body: '',
          color: 'default',
          pinned: false,
          dueAt: null,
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
  useEffect(
    () => () => {
      if (skipAutoSave.current || !dirty.current || isEmpty(draftRef.current)) return;
      saveRef.current(itemId, draftRef.current);
    },
    [itemId],
  );

  const save = () => {
    if (isEmpty(draft)) {
      Alert.alert('Vazio', 'Escreva um título ou um texto.');
      return;
    }
    skipAutoSave.current = true;
    saveItem(itemId, draft);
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
        onPress: () => {
          skipAutoSave.current = true;
          deleteItem(existing.id);
          router.back();
        },
      },
    ]);
  };

  const setKind = (kind: ItemKind) => update({ kind });

  /** Date first, then time; keeps the current deadline's values as the starting point. */
  const pickDeadline = () => {
    const base = new Date(draft.dueAt ?? preset('today'));
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      minimumDate: new Date(),
      onValueChange: (_e, day) => {
        DateTimePickerAndroid.open({
          value: base,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_e2, time) => {
            const d = new Date(day);
            d.setHours(time.getHours(), time.getMinutes(), 0, 0);
            update({ dueAt: d.getTime() });
          },
        });
      },
    });
  };

  // Status belongs to a saved aviso; switching the draft to nota hides it (saving clears it).
  const status = existing && draft.kind === 'aviso' ? avisoStatus(existing, now) : null;

  // Focus a new item's title only after the screen transition, so the keyboard doesn't fight the animation.
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const isNew = !itemId;
  useEffect(() => {
    if (!isNew) return;
    const t = setTimeout(() => titleRef.current?.focus(), 380);
    return () => clearTimeout(t);
  }, [isNew]);

  const tint = draft.color === 'default' ? undefined : theme.notes[draft.color];

  if (gone) {
    return (
      <View style={styles.flex}>
        <Background />
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <GlassButton icon="chevron-back" label="Voltar" onPress={() => router.back()} />
        </View>
        <View style={styles.gone}>
          <Ionicons name="trash-outline" size={40} color={theme.muted} />
          <Text style={styles.goneTitle}>Este item foi excluído</Text>
          <Text style={styles.goneText}>
            Alguém o removeu em outro celular. Suas alterações não foram salvas.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Background />
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <GlassButton icon="chevron-back" label="Voltar" onPress={() => router.back()} />
        <Text style={styles.headerTitle} numberOfLines={1}>
          {itemId ? '' : draft.kind === 'aviso' ? 'Novo aviso' : 'Nova nota'}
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
        <Segmented options={KINDS} value={draft.kind} onChange={setKind} height={52} />
        <Text style={styles.kindHint}>
          {draft.kind === 'aviso'
            ? 'Aviso: algo a ser feito. Pode ter prazo e é marcado como concluído.'
            : 'Nota: um texto para guardar ou compartilhar. Sem prazo nem status.'}
        </Text>

        {draft.kind === 'aviso' && (
          <Glass strong style={styles.panel}>
            <View style={styles.panelHeader}>
              <Ionicons name="calendar-outline" size={18} color={theme.accent} />
              <Text style={styles.panelTitle}>Prazo</Text>
              {draft.dueAt != null && (
                <PressableScale
                  onPress={() => update({ dueAt: null })}
                  hitSlop={8}
                  accessibilityLabel="Remover prazo"
                >
                  <Text style={styles.link}>Remover</Text>
                </PressableScale>
              )}
            </View>
            {draft.dueAt != null ? (
              <PressableScale onPress={pickDeadline} scaleTo={0.98}>
                <View style={styles.dueValue}>
                  <Text
                    style={[styles.dueText, draft.dueAt < now && !existing?.done && { color: theme.danger }]}
                  >
                    {formatStamp(draft.dueAt)}
                  </Text>
                  <Text style={styles.dueSub}>
                    {draft.dueAt < now ? `Venceu ${formatAgo(now - draft.dueAt)}` : 'Toque para mudar'}
                  </Text>
                </View>
              </PressableScale>
            ) : (
              <View style={styles.chips}>
                <Chip label="Hoje" onPress={() => update({ dueAt: preset('today') })} />
                <Chip label="Amanhã 9h" onPress={() => update({ dueAt: preset('tomorrow') })} />
                <Chip label="Escolher…" onPress={pickDeadline} />
              </View>
            )}
            <Text style={styles.panelHint}>
              {draft.dueAt != null
                ? 'Todos os celulares recebem um alerta quando o prazo vencer.'
                : 'Sem prazo: fica pendente até alguém concluir.'}
            </Text>
          </Glass>
        )}

        {status && existing && (
          <Glass strong style={[styles.panel, styles.statusPanel]}>
            {status === 'done' ? (
              <>
                <View style={styles.panelHeader}>
                  <Ionicons name="checkmark-circle" size={20} color={theme.success} />
                  <Text style={[styles.panelTitle, { color: theme.success }]}>Concluído</Text>
                </View>
                <Text style={styles.panelHint}>
                  {existing.doneBy ? `Por ${existing.doneBy.name} (${existing.doneBy.model})` : 'Concluído'}
                  {existing.doneAt ? ` · ${formatStamp(existing.doneAt)}` : ''}
                </Text>
                <PressableScale onPress={() => setDone(existing.id, false)} scaleTo={0.97}>
                  <View style={styles.secondaryButton}>
                    <Ionicons name="refresh" size={18} color={theme.text} />
                    <Text style={styles.secondaryText}>Reabrir aviso</Text>
                  </View>
                </PressableScale>
              </>
            ) : (
              <>
                <View style={styles.panelHeader}>
                  <Ionicons
                    name={status === 'overdue' ? 'alert-circle' : 'time-outline'}
                    size={20}
                    color={status === 'overdue' ? theme.danger : theme.accent}
                  />
                  <Text style={[styles.panelTitle, status === 'overdue' && { color: theme.danger }]}>
                    {status === 'overdue' ? 'Atrasado' : 'Pendente'}
                  </Text>
                </View>
                <PressableScale
                  onPress={() => {
                    // Keep any unsaved edits, then close the aviso; the unmount must not save again.
                    if (dirty.current && !isEmpty(draftRef.current)) saveItem(itemId, draftRef.current);
                    skipAutoSave.current = true;
                    setDone(existing.id, true);
                    router.back();
                  }}
                  scaleTo={0.97}
                >
                  <View style={styles.primaryButton}>
                    <Ionicons name="checkmark" size={20} color={theme.accentText} />
                    <Text style={styles.primaryText}>Marcar como concluído</Text>
                  </View>
                </PressableScale>
              </>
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
            ref={titleRef}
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
              <PressableScale
                key={c}
                onPress={() => update({ color: c })}
                accessibilityLabel={`Cor ${c}`}
                scaleTo={0.85}
              >
                <View style={[styles.swatchRing, active && styles.swatchRingActive]}>
                  <View style={[styles.swatch, { backgroundColor: swatchColor(c) }]} />
                </View>
              </PressableScale>
            );
          })}
        </Glass>

        {existing && (
          <Text style={styles.stamp}>
            Criado por {existing.author.name}
            {existing.author.model ? ` (${existing.author.model})` : ''}{' '}
            {formatStamp(existing.createdAt).toLowerCase()}
            {existing.updatedAt - existing.createdAt > 60_000
              ? `\nEditado${existing.editor ? ` por ${existing.editor.name}` : ''} ${formatStamp(existing.updatedAt).toLowerCase()}`
              : ''}
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 10 },
  headerTitle: { flex: 1, fontFamily: font.bold, fontSize: 18, color: theme.text },
  content: { padding: 18, gap: 14, flexGrow: 1 },
  gone: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  goneTitle: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  goneText: { fontFamily: font.regular, fontSize: 14, color: theme.muted, textAlign: 'center' },
  kindHint: { fontFamily: font.medium, fontSize: 12, color: theme.muted, marginTop: -6, marginLeft: 6 },
  panel: { padding: 16, gap: 12 },
  statusPanel: { gap: 10 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelTitle: { flex: 1, fontFamily: font.bold, fontSize: 15, color: theme.text },
  panelHint: { fontFamily: font.regular, fontSize: 12, color: theme.muted },
  link: { fontFamily: font.semibold, fontSize: 13, color: theme.accent },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  dueValue: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  dueText: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  dueSub: { fontFamily: font.medium, fontSize: 12, color: theme.muted, marginTop: 2 },
  primaryButton: {
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundImage: theme.accentGradient,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: theme.accentText },
  secondaryButton: {
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(140, 122, 150, 0.12)',
  },
  secondaryText: { fontFamily: font.semibold, fontSize: 14, color: theme.text },
  stamp: { fontFamily: font.medium, fontSize: 12, color: theme.muted, textAlign: 'center' },
  note: { padding: 18, gap: 10, flexGrow: 1, minHeight: 260 },
  title: { fontFamily: font.bold, fontSize: 22, color: theme.text, padding: 0 },
  body: {
    fontFamily: font.regular,
    fontSize: 16,
    lineHeight: 24,
    color: theme.text,
    padding: 0,
    flexGrow: 1,
  },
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

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.94}>
      <View style={chipStyles.chip}>
        <Text style={chipStyles.text}>{label}</Text>
      </View>
    </PressableScale>
  );
}

const chipStyles = StyleSheet.create({
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(240, 112, 143, 0.12)',
  },
  text: { fontFamily: font.semibold, fontSize: 13, color: theme.accent },
});
