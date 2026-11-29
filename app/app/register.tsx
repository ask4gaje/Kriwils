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

export default function RegisterScreen() {
  const t = useTheme();
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const register = useMutation({
    mutationFn: () => api.register(email.trim(), password, displayName.trim()),
    onSuccess: async (tokens) => {
      await signIn(tokens);
      router.back();
    },
    onError: (err) => setServerError(messageFor(err)),
  });

  const submit = () => {
    const next: { email?: string; password?: string; name?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = strings.auth.emailInvalid;
    if (password.length < 10 || password.length > 128) next.password = strings.auth.passwordInvalid;
    if (displayName.trim().length < 1 || displayName.trim().length > 50)
      next.name = strings.auth.nameInvalid;
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length === 0) register.mutate();
  };

  return (
    <AuthLayout title={strings.auth.registerTitle} subtitle={strings.auth.needLoginMessage}>
      {serverError ? <Banner text={serverError} /> : null}
      <Field
        containerStyle={{ marginBottom: 16 }}
        style={{ minHeight: 56 }}
        label={strings.auth.displayName}
        value={displayName}
        onChangeText={setDisplayName}
        maxLength={50}
        autoComplete="name"
        textContentType="name"
        error={errors.name}
      />
      <Field
        containerStyle={{ marginBottom: 16 }}
        style={{ minHeight: 56 }}
        label={strings.auth.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        error={errors.email}
      />
      <Field
        containerStyle={{ marginBottom: 16 }}
        style={{ minHeight: 56 }}
        label={strings.auth.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
      />
      <View style={{ marginTop: 4 }}>
        <Button
          title={strings.auth.submitRegister}
          onPress={submit}
          disabled={register.isPending}
        />
      </View>
      <Text
        style={[styles.link, { color: t.tint }]}
        onPress={() => router.replace('/login')}
        accessibilityRole="link"
      >
        {strings.auth.goLogin}
      </Text>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 4 },
  badge: { alignItems: 'center', marginVertical: 16 },
  link: {
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: font.w600,
    marginTop: 8,
    paddingVertical: 14,
  },
});
