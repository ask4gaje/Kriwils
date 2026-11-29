import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Kite, Spark } from '@/components/Brand';
import { CodeBoxes } from '@/components/CodeBoxes';
import { Text } from '@/components/Text';
import { ApiError } from '@/api/client';
import * as api from '@/api/endpoints';
import { Banner, Button, Field, Icon } from '@/components/ui';
import { messageFor } from '@/lib/errors';
import { useSession } from '@/session/session';
import { isValidJoinCode, isValidParticipantName, normalizeJoinCode } from '@/lib/quiz';
import { setCurrentAttempt } from '@/session/attemptStore';
import { strings } from '@/strings';
import { radius, type, useTheme } from '@/theme/theme';

// Join a quiz with a code and a display name. No account is needed to play.
export default function JoinScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  // Pengguna masuk: nama akun terisi sendiri sampai diketik lain.
  const { displayName } = useSession();
  const [typed, setName] = useState<string | null>(null);
  const name = typed ?? (displayName ?? '').slice(0, 40);
  const [errors, setErrors] = useState<{ code?: string; name?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: async () => {
      const attempt = await api.startAnonAttempt(normalizeJoinCode(code), name.trim());
      return { attempt, participant: name.trim() };
    },
    onSuccess: ({ attempt, participant }) => {
      setCurrentAttempt({ attempt, participant });
      router.push({ pathname: '/play/[attemptId]', params: { attemptId: attempt.attempt_id } });
    },
    onError: (err) => {
      // Kode tidak ada: tampilkan di bawah kotak kode, bukan sebagai banner (Figma 03).
      if (err instanceof ApiError && err.status === 404) {
        setErrors((prev) => ({ ...prev, code: messageFor(err) }));
      } else setServerError(messageFor(err));
    },
  });

  const submit = () => {
    const next: { code?: string; name?: string } = {};
    if (!isValidJoinCode(normalizeJoinCode(code))) next.code = strings.join.codeInvalid;
    if (!isValidParticipantName(name)) next.name = strings.join.nameInvalid;
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length === 0) start.mutate();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={[styles.sky, { paddingTop: insets.top + 8 }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="skyJoin" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#2B4BE0" />
                  <Stop offset="1" stopColor="#15227A" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#skyJoin)" />
            </Svg>
          </View>
          <View style={styles.kite} pointerEvents="none">
            <Kite
              width={76}
              height={92}
              facets={{ a: '#FF7FAD', b: '#FFFFFF', c: '#FFD66B', d: '#3ED9A2' }}
              line="#101436"
              rotate={14}
            />
          </View>
          <Text accessibilityRole="header" style={[type.largeTitle, { color: '#FFFFFF' }]}>
            {strings.join.title}
          </Text>
          <Text style={[type.callout, { color: '#DCE2FF', fontSize: 15, lineHeight: 22 }]}>
            Masukkan kode dari pembuat kuis.
          </Text>
        </View>
        <View style={[styles.sheet, { backgroundColor: t.surface }]}>
          {serverError ? <Banner text={serverError} /> : null}
          <View style={{ gap: 8 }}>
            <Text style={[type.caption, { color: errors.code ? t.danger : t.secondaryLabel }]}>
              {strings.join.codeLabel}
            </Text>
            <CodeBoxes
              label={strings.join.codeLabel}
              placeholder={strings.join.codePlaceholder}
              value={code}
              onChangeText={(v) => setCode(normalizeJoinCode(v))}
              error={!!errors.code}
            />
            {errors.code ? (
              <View style={styles.errorRow}>
                <Icon name="alert-circle" size={14} color={t.danger} />
                <Text style={[type.caption, { color: t.danger }]}>{errors.code}</Text>
              </View>
            ) : (
              <Text style={[type.caption, { color: t.secondaryLabel, marginTop: 4 }]}>
                {strings.join.codeInvalid}
              </Text>
            )}
          </View>
          <View style={{ marginTop: 15 }}>
            <Field
              containerStyle={{ marginBottom: 16 }}
              style={{ minHeight: 56 }}
              label={strings.join.nameLabel}
              value={name}
              onChangeText={setName}
              maxLength={40}
              autoComplete="name"
              textContentType="name"
              error={errors.name}
            />
          </View>
          <Button
            title={start.isPending ? strings.play.submitting : strings.join.start}
            onPress={submit}
            disabled={start.isPending}
          />
        </View>
        <View style={[styles.tip, { backgroundColor: t.tintSoft }]}>
          <Spark size={22} color={t.onTintSoft} />
          <Text style={[type.callout, { color: t.onTintSoft, flex: 1 }]}>
            {`Mau bikin kuis sendiri? Buka tab ${strings.tabs.create}.`}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  sky: { paddingHorizontal: 24, paddingBottom: 152, gap: 6 },
  kite: { position: 'absolute', right: 12, top: 34 },
  sheet: {
    marginHorizontal: 16,
    marginTop: -100,
    padding: 20,
    paddingBottom: 24,
    borderRadius: radius.xl,
    gap: 4,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: radius.lg,
  },
});
