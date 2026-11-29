import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import * as api from '@/api/endpoints';
import {
  Banner,
  Button,
  EmptyState,
  ErrorState,
  Icon,
  LargeTitle,
  ListGroup,
  Loading,
  type IconName,
} from '@/components/ui';
import { messageFor } from '@/lib/errors';
import { InlineConfirm } from '@/components/InlineConfirm';
import { useSession } from '@/session/session';
import { strings } from '@/strings';
import { type, useTheme, font } from '@/theme/theme';

export default function ProfileScreen() {
  const t = useTheme();
  const { token, displayName, signOut } = useSession();
  const [confirming, setConfirming] = useState<'signOut' | 'delete' | null>(null);
  const profile = useQuery({
    queryKey: ['profile', token],
    queryFn: () => api.getProfile(token!),
    enabled: !!token,
  });

  const remove = useMutation({
    mutationFn: () => api.deleteAccount(token!),
    onSuccess: () => signOut(),
  });

  const shell = (body: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: t.background }}>{body}</View>
  );
  if (!token) {
    return shell(
      <>
        <LargeTitle title={strings.profile.title} gap={24} />
        <EmptyState
          icon="lock-closed"
          title={strings.auth.needLoginTitle}
          message={strings.auth.needLoginMessage}
          action={{ title: strings.auth.submitLogin, onPress: () => router.push('/login') }}
        />
      </>,
    );
  }
  if (profile.isPending)
    return shell(
      <>
        <LargeTitle title={strings.profile.title} gap={24} />
        <Loading />
      </>,
    );
  if (profile.isError)
    return shell(
      <>
        <LargeTitle title={strings.profile.title} gap={24} />
        <ErrorState message={messageFor(profile.error)} onRetry={() => profile.refetch()} />
      </>,
    );

  const name = profile.data.display_name ?? displayName ?? '';
  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.content}>
      <LargeTitle title={strings.profile.title} gap={24} />
      <View style={styles.pad}>
        <View style={[styles.head, { backgroundColor: t.surface, borderColor: t.separator }]}>
          <View style={[styles.avatar, { backgroundColor: t.secondarySoft }]}>
            <Text style={[styles.initial, { color: t.onSecondarySoft }]}>
              {name.trim().charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: t.label }]}>{name}</Text>
            <Text style={[type.callout, { color: t.secondaryLabel }]} selectable>
              {profile.data.email}
            </Text>
          </View>
        </View>
        <ListGroup>
          <Row
            icon="list-outline"
            label={strings.tabs.myQuizzes}
            onPress={() => router.push('/my-quizzes')}
          />
          <Row
            icon="log-out-outline"
            label={strings.profile.signOut}
            onPress={() => setConfirming('signOut')}
            last
          />
        </ListGroup>
        {confirming === 'signOut' ? (
          <InlineConfirm
            message={strings.profile.signOutConfirm}
            confirmLabel={strings.profile.signOutYes}
            cancelLabel={strings.quiz.cancel}
            onConfirm={() => void signOut()}
            onCancel={() => setConfirming(null)}
          />
        ) : null}
        {remove.isError ? <Banner text={strings.profile.deleteFailed} /> : null}
        {confirming === 'delete' ? (
          <InlineConfirm
            message={strings.profile.deleteConfirm}
            confirmLabel={strings.profile.deleteYes}
            cancelLabel={strings.quiz.cancel}
            onConfirm={() => remove.mutate()}
            onCancel={() => setConfirming(null)}
            busy={remove.isPending}
          />
        ) : (
          <Button
            title={strings.profile.deleteAccount}
            icon="trash"
            role="destructive"
            variant="outlined"
            onPress={() => setConfirming('delete')}
          />
        )}
        <Text style={[type.caption, { color: t.secondaryLabel }]}>
          {strings.profile.deleteConfirm}
        </Text>
      </View>
    </ScrollView>
  );
}

function Row({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.row}
    >
      <Icon name={icon} size={22} color={t.tint} />
      <Text style={[type.body, { color: t.label, flex: 1 }]}>{label}</Text>
      <Icon name="chevron-forward" size={20} color={t.secondaryLabel} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  pad: { paddingHorizontal: 20, gap: 24 },
  name: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 28 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 24, fontFamily: font.display },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
  },
});
