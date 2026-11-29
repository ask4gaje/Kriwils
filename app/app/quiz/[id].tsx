import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Kite } from '@/components/Brand';
import { Text } from '@/components/Text';
import * as api from '@/api/endpoints';
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  StatusBadge,
  TopBar,
  Banner,
} from '@/components/ui';
import { notify } from '@/lib/dialog';
import { messageFor } from '@/lib/errors';
import { useCopy } from '@/lib/useCopy';
import { InlineConfirm } from '@/components/InlineConfirm';
import { useSession } from '@/session/session';
import { strings } from '@/strings';
import { radius, type, useTheme, type Theme, font } from '@/theme/theme';

// Teacher view: join code, visibility, statistics, and delete. Polls while the quiz is being generated.
export default function QuizDetailScreen() {
  const t = useTheme();
  const { id, truncated } = useLocalSearchParams<{ id: string; truncated?: string }>();
  const { token } = useSession();
  const qc = useQueryClient();
  const { copied, copy } = useCopy();
  const [confirming, setConfirming] = useState(false);

  const quiz = useQuery({
    queryKey: ['quiz', id, token],
    queryFn: () => api.getQuiz(token, id),
    enabled: !!id,
    // Poll every 3 seconds while pending, stop once the quiz finishes.
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 3000 : false),
  });

  const stats = useQuery({
    queryKey: ['quiz-stats', id, token],
    queryFn: () => api.quizStats(token!, id),
    enabled: !!token && quiz.data?.status === 'completed',
  });

  const settings = useMutation({
    mutationFn: (body: Parameters<typeof api.patchQuiz>[2]) => api.patchQuiz(token!, id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quiz', id] }),
    onError: (err) => notify(messageFor(err)),
  });

  const remove = useMutation({
    mutationFn: () => api.deleteQuiz(token!, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-quizzes'] });
      // Halaman yang dibuka langsung tidak punya riwayat untuk kembali.
      if (router.canGoBack()) router.back();
      else router.replace('/my-quizzes');
    },
    onError: (err) => notify(messageFor(err)),
  });

  const frame = (body: React.ReactNode) => (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <TopBar
        title={strings.quiz.title}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/my-quizzes'))}
      />
      {body}
    </View>
  );

  if (quiz.isPending) return frame(<Loading />);
  if (quiz.isError)
    return frame(<ErrorState message={messageFor(quiz.error)} onRetry={() => quiz.refetch()} />);

  const q = quiz.data;
  const owner = !!token && q.join_code !== undefined;
  const deleteControl = confirming ? (
    <InlineConfirm
      message={strings.quiz.deleteConfirm}
      confirmLabel={strings.quiz.deleteYes}
      cancelLabel={strings.quiz.cancel}
      onConfirm={() => remove.mutate()}
      onCancel={() => setConfirming(false)}
      busy={remove.isPending}
    />
  ) : (
    <Button
      title={strings.quiz.delete}
      icon="trash"
      role="destructive"
      variant="outlined"
      onPress={() => setConfirming(true)}
    />
  );

  if (q.status === 'failed') {
    return frame(
      <ScrollView contentContainerStyle={styles.content}>
        <EmptyState
          icon="alert-circle"
          title={strings.quiz.failed}
          message={q.error ?? undefined}
        />
        {deleteControl}
      </ScrollView>,
    );
  }

  const avg10 = data10(stats.data?.avg_score_pct);
  return frame(
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: t.label }]}>{q.title}</Text>
        <StatusBadge kind={q.status === 'pending' ? 'pending' : 'ready'} />
      </View>
      {truncated ? <Banner text={strings.create.truncated} /> : null}

      {q.join_code ? (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.separator }]}>
          <Text style={[type.caption, { color: t.secondaryLabel }]}>{strings.quiz.code}</Text>
          <View
            style={styles.codeRow}
            accessible
            accessibilityLabel={`Kode ${q.join_code.split('').join(' ')}`}
          >
            {q.join_code.split('').map((ch, i) => (
              <View
                key={i}
                style={[
                  styles.codeCell,
                  { backgroundColor: t.surfaceAlt, borderColor: t.separator },
                ]}
              >
                <Text style={[styles.codeChar, { color: t.tint }]}>{ch}</Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => copy(q.join_code ?? '')}
            accessibilityRole="button"
            accessibilityLabel={copied ? strings.quiz.copied : strings.quiz.copy}
            style={styles.shareRow}
          >
            <Icon
              name={copied ? 'checkmark-circle' : 'copy'}
              size={18}
              color={copied ? t.success : t.tint}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={[type.callout, { color: copied ? t.success : t.tint, fontFamily: font.w600 }]}
            >
              {copied ? strings.quiz.copied : strings.quiz.copy}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {owner ? (
        <View style={{ gap: 6 }}>
          <Text style={[type.caption, { color: t.secondaryLabel }]}>{strings.quiz.visibility}</Text>
          <Segmented
            value={q.visibility}
            options={[
              { value: 'private', label: strings.quiz.visibilityPrivate },
              { value: 'unlisted', label: strings.quiz.visibilityUnlisted },
              { value: 'public', label: strings.quiz.visibilityPublic },
            ]}
            onChange={(v) => settings.mutate({ visibility: v })}
          />
        </View>
      ) : null}

      {owner ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={[type.caption, { color: t.secondaryLabel }]}>
              {strings.quiz.showAnswers}
            </Text>
            <Segmented
              value={q.show_answers === false ? 'no' : 'yes'}
              options={[
                { value: 'yes', label: strings.quiz.yes },
                { value: 'no', label: strings.quiz.no },
              ]}
              onChange={(v) => settings.mutate({ show_answers: v === 'yes' })}
            />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={[type.caption, { color: t.secondaryLabel }]}>
              {strings.quiz.maxAttempts}
            </Text>
            <Segmented
              value={String(q.max_attempts ?? 0)}
              options={[
                { value: '0', label: strings.quiz.unlimited },
                { value: '1', label: '1x' },
                { value: '2', label: '2x' },
                { value: '3', label: '3x' },
              ]}
              onChange={(v) => settings.mutate({ max_attempts: Number(v) })}
            />
          </View>
        </>
      ) : null}

      <StatsCard
        theme={t}
        loading={stats.isPending && q.status === 'completed'}
        data={stats.data}
        avg10={avg10}
      />

      {deleteControl}
    </ScrollView>,
  );
}

// Rata-rata persen dari server ditampilkan per 10 (74% menjadi 7,4).
function data10(pct?: number | null): string | null {
  return pct == null ? null : (pct / 10).toFixed(1).replace('.', ',');
}

function StatsCard({
  theme: t,
  loading,
  data,
  avg10,
}: {
  theme: Theme;
  loading: boolean;
  data?: api.Stats;
  avg10: string | null;
}) {
  if (loading) return <Loading />;
  if (!data) return null;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.surface, borderColor: t.separator, paddingBottom: 16 },
      ]}
    >
      {data.attempt_count === 0 ? (
        <>
          <Text style={[styles.section, { color: t.label }]}>{strings.quiz.stats}</Text>
          <Text style={{ color: t.secondaryLabel }}>{strings.quiz.statsEmpty}</Text>
        </>
      ) : (
        <>
          <View style={styles.avgRow}>
            <View>
              <Text style={[type.caption, { color: t.secondaryLabel }]}>
                {strings.quiz.average}
              </Text>
              <Text style={[styles.avg, { color: t.tint }]}>{avg10 ?? '0'}</Text>
            </View>
            <Kite
              width={48}
              height={58}
              facets={{ a: t.answers[0], b: t.answers[1], c: t.answers[2], d: t.answers[3] }}
              line={t.label}
            />
          </View>
          <Text style={[styles.recent, { color: t.label }]}>{strings.quiz.recent}</Text>
          {data.recent.map((r, i) => {
            const good = r.total > 0 && r.score / r.total >= 0.7;
            return (
              <View key={i} style={styles.attemptRow}>
                <View style={[styles.initial, { backgroundColor: t.tintSoft }]}>
                  <Text style={[styles.rowText, { color: t.onTintSoft, fontFamily: font.w600 }]}>
                    {(r.participant || '?').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={[styles.rowText, { color: t.label, flex: 1 }]}>{r.participant}</Text>
                <View
                  style={[styles.scorePill, { backgroundColor: good ? t.successSoft : t.sunSoft }]}
                >
                  <Text style={[styles.pillText, { color: good ? t.success : t.onSunSoft }]}>
                    {`${r.score} / ${r.total}`}
                  </Text>
                </View>
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View
      style={[styles.segmentRow, { backgroundColor: t.surfaceAlt }]}
      accessibilityRole="radiogroup"
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={[styles.segment, { backgroundColor: selected ? t.tint : 'transparent' }]}
          >
            <Text
              style={[
                type.callout,
                { color: selected ? t.onTint : t.secondaryLabel, fontFamily: font.w600 },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 16, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 24, lineHeight: 30, fontFamily: font.displaySemi, flex: 1 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 16, paddingBottom: 20, gap: 10 },
  codeRow: { flexDirection: 'row', gap: 5 },
  codeCell: {
    width: 42,
    height: 56,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeChar: { fontFamily: font.displaySemi, fontSize: 28, lineHeight: 34 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 20 },
  section: { fontSize: 18, fontFamily: font.display },
  avgRow: { flexDirection: 'row', justifyContent: 'space-between' },
  avg: { fontFamily: font.display, fontSize: 40, lineHeight: 44 },
  recent: { fontFamily: font.w600, fontSize: 15, lineHeight: 22 },
  rowText: { fontFamily: font.w400, fontSize: 15, lineHeight: 22 },
  attemptRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 34 },
  initial: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scorePill: {
    width: 57,
    height: 21,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: font.w600, fontSize: 13, lineHeight: 18 },
  segmentRow: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.md },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
