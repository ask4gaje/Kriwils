import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Animated, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import * as api from '@/api/endpoints';
import {
  EmptyState,
  ErrorState,
  Icon,
  LargeTitle,
  Loading,
  StatusBadge,
  usePressScale,
} from '@/components/ui';
import { messageFor } from '@/lib/errors';
import { useCopy } from '@/lib/useCopy';
import { useSession } from '@/session/session';
import { strings } from '@/strings';
import { font, radius, type, useTheme } from '@/theme/theme';

// Quizzes the signed-in teacher owns, with status, join code and attempt count.
export default function MyQuizzesScreen() {
  const t = useTheme();
  const { token } = useSession();
  const query = useQuery({
    queryKey: ['my-quizzes', token],
    queryFn: () => api.myQuizzes(token!),
    enabled: !!token,
    refetchOnMount: 'always',
    // Segarkan selama masih ada kuis yang sedang dibuat.
    refetchInterval: (q) =>
      q.state.data?.items.some((i) => i.status === 'pending') ? 3000 : false,
  });

  const shell = (body: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <LargeTitle title={strings.myQuizzes.title} />
      {body}
    </View>
  );

  if (!token) {
    return shell(
      <EmptyState
        icon="lock-closed"
        title={strings.auth.needLoginTitle}
        message={strings.auth.needLoginMessage}
        action={{ title: strings.auth.submitLogin, onPress: () => router.push('/login') }}
      />,
    );
  }
  if (query.isPending) return shell(<Loading />);
  if (query.isError)
    return shell(<ErrorState message={messageFor(query.error)} onRetry={() => query.refetch()} />);

  const items = query.data.items;
  if (items.length === 0) {
    return shell(
      <EmptyState
        card
        title={strings.myQuizzes.empty}
        message={strings.myQuizzes.emptyMessage}
        action={{ title: strings.myQuizzes.emptyAction, onPress: () => router.push('/create') }}
      />,
    );
  }

  return shell(
    <FlatList
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => {
            void query.refetch();
          }}
        />
      }
      renderItem={({ item }) => <QuizRow item={item} />}
    />,
  );
}

function QuizRow({ item }: { item: api.MyQuizItem }) {
  const t = useTheme();
  const { copied, copy } = useCopy();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const pending = item.status === 'pending';
  const failed = item.status === 'failed';
  const kind = failed ? 'failed' : pending ? 'pending' : 'ready';
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${item.title}. ${
          pending
            ? strings.myQuizzes.pending
            : failed
              ? strings.myQuizzes.failed
              : `${strings.myQuizzes.code} ${item.join_code}`
        }`}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        onPress={() => router.push({ pathname: '/quiz/[id]', params: { id: item.id } })}
        style={[
          styles.row,
          { paddingBottom: pending ? 19 : failed ? 22 : 16 },
          {
            backgroundColor: t.surface,
            borderColor: failed ? t.danger : t.separator,
            borderWidth: failed ? 1.5 : 1,
          },
        ]}
      >
        <View style={styles.rowHead}>
          <Text style={[type.headline, { color: t.label, flex: 1 }]} numberOfLines={2}>
            {item.title}
          </Text>
          <StatusBadge kind={kind} />
        </View>
        {failed ? (
          <View style={[styles.note, { backgroundColor: t.dangerSoft, marginTop: 5 }]}>
            <Icon name="alert-circle" size={22} color={t.onDangerSoft} />
            <Text style={[styles.noteText, { color: t.onDangerSoft }]}>{strings.quiz.failed}</Text>
          </View>
        ) : pending ? (
          <View style={{ gap: 10, paddingTop: 4 }}>
            <View style={styles.codeRow} accessible={false}>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {'------'.split('').map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.codeCell,
                      { borderColor: t.outline, borderStyle: 'dashed', borderWidth: 1 },
                    ]}
                  >
                    <Text style={[styles.codeChar, { color: t.secondaryLabel }]}>·</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={[styles.bar, { backgroundColor: t.surfaceAlt }]}>
              <View style={[styles.barFill, { backgroundColor: t.sun }]} />
            </View>
            <Text style={[type.caption, { color: t.secondaryLabel }]}>
              {strings.myQuizzes.codeSoon}
            </Text>
          </View>
        ) : (
          <View style={styles.codeRow} accessible={false}>
            <Text style={[styles.codeLabel, { color: t.secondaryLabel }]}>
              {strings.myQuizzes.code.toUpperCase()}
            </Text>
            <View style={{ flexDirection: 'row', gap: 4, flex: 1 }}>
              {item.join_code.split('').map((ch, i) => (
                <View key={i} style={[styles.codeCell, { backgroundColor: t.surfaceAlt }]}>
                  <Text style={[styles.codeChar, { color: t.tint }]}>{ch}</Text>
                </View>
              ))}
            </View>
            <Pressable
              onPress={() => copy(item.join_code)}
              accessibilityRole="button"
              accessibilityLabel={copied ? strings.quiz.copied : `Salin kode ${item.join_code}`}
              hitSlop={14}
            >
              <Icon
                name={copied ? 'checkmark-circle' : 'copy-outline'}
                size={20}
                color={copied ? t.success : t.tint}
              />
            </Pressable>
          </View>
        )}
        {pending ? null : (
          <View style={[styles.rowFoot, { borderTopColor: t.separator, paddingTop: 22 }]}>
            <Icon
              name={failed ? 'information-circle-outline' : 'people-outline'}
              size={18}
              color={t.secondaryLabel}
            />
            <Text style={[styles.footText, { color: t.secondaryLabel, flex: 1 }]}>
              {failed
                ? strings.myQuizzes.tapDetail
                : strings.myQuizzes.attempts(item.attempt_count)}
            </Text>
            <Icon name="chevron-forward" size={20} color={t.secondaryLabel} />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 20, gap: 16 },
  row: {
    borderRadius: radius.lg,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 14,
  },
  noteText: { flex: 1, fontFamily: font.w400, fontSize: 15, lineHeight: 22 },
  footText: { fontFamily: font.w400, fontSize: 13, lineHeight: 18 },
  codeRow: { flexDirection: 'row', alignItems: 'center' },
  codeLabel: { width: 48, fontFamily: font.w600, fontSize: 12, lineHeight: 18, letterSpacing: 0.4 },
  codeCell: {
    width: 30,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeChar: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 22 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { width: '35%', height: 6, borderRadius: 3 },
  rowFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 22,
    borderTopWidth: 1,
  },
});
