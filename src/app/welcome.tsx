import * as Device from 'expo-device';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Background, Glass, GlassButton } from '@/components/Glass';
import { PressableScale } from '@/components/motion';
import { setupBackground } from '@/lib/background';
import { getIdentity, setIdentityName } from '@/lib/identity';
import { migrateLegacy } from '@/lib/repo';
import { font, theme } from '@/lib/theme';

const enter = (i: number) =>
  FadeInDown.springify()
    .damping(20)
    .stiffness(200)
    .delay(120 + i * 70);

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  // Opened again later (from the avatar on the home screen) it works as "edit my name".
  const [current] = useState(getIdentity);
  const editing = !!current;
  const [name, setName] = useState(current?.name ?? '');
  const model = Device.modelName ?? Device.deviceName ?? 'Android';
  const ready = name.trim().length >= 2;

  const start = () => {
    if (!ready) return;
    const me = setIdentityName(name);
    if (editing) {
      router.back();
      return;
    }
    migrateLegacy(me);
    setupBackground().catch((e) => console.warn('Falha ao configurar notificações', e));
    router.replace('/');
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Background />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + (editing ? 16 : 80), paddingBottom: insets.bottom + 24 },
        ]}
      >
        {editing && (
          <View style={styles.back}>
            <GlassButton icon="chevron-back" label="Voltar" onPress={() => router.back()} />
          </View>
        )}
        <Animated.Text entering={enter(0)} style={styles.kicker}>
          {editing ? 'SEU PERFIL' : 'BEM-VINDO'}
        </Animated.Text>
        <Animated.Text entering={enter(1)} style={styles.title}>
          {editing ? 'Como você aparece para os outros' : 'Como você quer aparecer para os outros?'}
        </Animated.Text>
        <Animated.Text entering={enter(2)} style={styles.subtitle}>
          {editing
            ? 'O novo nome vale para o que você publicar ou concluir daqui em diante.'
            : 'Seu nome vai junto de cada aviso e nota que você publicar, para quem usa o app nos outros celulares.'}
        </Animated.Text>

        <Animated.View entering={enter(3)}>
          <Glass strong style={styles.field}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Seu nome"
              placeholderTextColor={theme.faint}
              style={styles.input}
              autoFocus={!editing}
              maxLength={30}
              returnKeyType="done"
              onSubmitEditing={start}
            />
          </Glass>
          <Text style={styles.device}>Este aparelho: {model}</Text>
        </Animated.View>

        <View style={styles.flex} />

        <Animated.View entering={enter(4)}>
          <PressableScale onPress={start} disabled={!ready} scaleTo={0.97}>
            <View style={[styles.button, !ready && styles.buttonDisabled]}>
              <Text style={styles.buttonText}>{editing ? 'Salvar' : 'Começar'}</Text>
            </View>
          </PressableScale>
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 24, gap: 14 },
  back: { alignSelf: 'flex-start', marginBottom: 24 },
  kicker: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1.6, color: theme.accent },
  title: { fontFamily: font.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.8, color: theme.text },
  subtitle: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: theme.muted, marginBottom: 12 },
  field: { borderRadius: 20, paddingHorizontal: 18 },
  input: { fontFamily: font.semibold, fontSize: 18, color: theme.text, paddingVertical: 16 },
  device: { fontFamily: font.medium, fontSize: 13, color: theme.muted, marginTop: 10, marginLeft: 6 },
  button: {
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: theme.accentGradient,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    boxShadow: '0px 10px 24px rgba(240, 112, 143, 0.4)',
  },
  buttonDisabled: { opacity: 0.45, boxShadow: 'none' },
  buttonText: { fontFamily: font.bold, fontSize: 16, color: theme.accentText },
});
