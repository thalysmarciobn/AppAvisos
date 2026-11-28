import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Background, Glass, GlassButton, GradientButton } from '@/components/Glass';
import { PressableScale, Segmented } from '@/components/motion';
import { formatStamp } from '@/lib/format';
import { useStore } from '@/lib/store';
import { COLOR_KEYS, font, swatchColor, theme } from '@/lib/theme';
import type { ItemDraft, ItemKind } from '@/lib/types';

const isEmpty = (d: ItemDraft) => !d.title.trim() && !d.body.trim();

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
        }
      : {
          kind: params.kind ?? 'nota',
          title: '',
          body: '',
          color: 'default',
          pinned: false,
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

  const save = () => {
    if (isEmpty(draft)) {
      Alert.alert('Vazio', 'Escreva um título ou um texto.');
      return;
    }
    skipAutoSave.current = true;
    saveItem(existing?.id, draft);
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

  // Focus a new item's title only after the screen transition, so the keyboard doesn't fight the animation.
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const isNew = !existing;
  useEffect(() => {
    if (!isNew) return;
    const t = setTimeout(() => titleRef.current?.focus(), 380);
    return () => clearTimeout(t);
  }, [isNew]);

  const tint = draft.color === 'default' ? undefined : theme.notes[draft.color];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Background />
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
        <Segmented options={KINDS} value={draft.kind} onChange={setKind} height={52} />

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
            Criado por {existing.author.name} ({existing.author.model}) {formatStamp(existing.createdAt).toLowerCase()}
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
