import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import * as api from '@/api/endpoints';
import { AuthLayout } from '@/components/AuthLayout';
import { Banner, Button, Field } from '@/components/ui';
import { messageFor } from '@/lib/errors';
import { useSession } from '@/session/session';
import { strings } from '@/strings';
import { useTheme, font } from '@/theme/theme';

export default function LoginScreen() {
  const t = useTheme();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const login = useMutation({
    mutationFn: () => api.login(email.trim(), password),
    onSuccess: async (tokens) => {
      await signIn(tokens);
      router.back();
    },
    onError: (err) => setServerError(messageFor(err)),
  });

  const submit = () => {
    const next: { email?: string; password?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = strings.auth.emailInvalid;
    if (password.length < 1) next.password = strings.auth.passwordInvalid;
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length === 0) login.mutate();
  };

  return (
    <AuthLayout title={strings.auth.loginTitle} subtitle={strings.auth.needLoginMessage}>
      {serverError ? <Banner text={serverError} /> : null}
      <Field
        containerStyle={{ marginBottom: 16 }}
        style={{ minHeight: 56 }}
        label={strings.auth.email}
        placeholder="nama@email.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        error={errors.email}
      />
      <Field
        containerStyle={{ marginTop: 5, marginBottom: 16 }}
        style={{ minHeight: 56 }}
        label={strings.auth.password}
        placeholder="••••••••••"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        error={errors.password}
      />
      <View style={{ marginTop: 4 }}>
        <Button title={strings.auth.submitLogin} onPress={submit} disabled={login.isPending} />
      </View>
      <Text
        style={[styles.link, { color: t.tint }]}
        onPress={() => router.replace('/register')}
        accessibilityRole="link"
      >
        {strings.auth.goRegister}
      </Text>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 4 },
  badge: { alignItems: 'center', marginVertical: 16 },
  link: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
    fontFamily: font.w600,
    marginTop: 8,
    paddingVertical: 14,
  },
});
