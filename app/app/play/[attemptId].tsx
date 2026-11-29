import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import * as api from '@/api/endpoints';
import { AnswerBadge } from '@/components/Brand';
import { Banner, Button, EmptyState, Icon, TopBar } from '@/components/ui';
import { ApiError } from '@/api/client';
import { messageFor } from '@/lib/errors';
import { type AnswerMap, answeredCount, toSubmitAnswers } from '@/lib/quiz';
import { clearAttempt, getCurrentAttempt, setLastResult } from '@/session/attemptStore';
import { strings } from '@/strings';
import { font, useTheme } from '@/theme/theme';

const LETTERS = ['A', 'B', 'C', 'D'];

// Satu soal per layar (frame "04 Kerjakan" di Figma). Segmen di atas menunjukkan
// soal yang sudah dijawab dan bisa diketuk untuk pindah soal. Jawaban dikirim sekali.
export default function PlayScreen() {
  const t = useTheme();
  const current = getCurrentAttempt();
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expired, setExpired] = useState(false);

  // Waktu mengerjakan habis: dari penanda expires_at atau dari galat server.
  const expiresAt = current?.attempt.expires_at;
  useEffect(() => {
    if (!expiresAt) return;
    const limit = Date.parse(expiresAt);
    if (Number.isNaN(limit)) return;
    // Diperiksa tiap detik: setState hanya terjadi di dalam callback timer.
    const timer = setInterval(() => {
      if (Date.now() >= limit) setExpired(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const submit = useMutation({
    mutationFn: () => api.submitAttempt(current!.attempt.attempt_id, toSubmitAnswers(answers)),
    onSuccess: (result) => {
      setLastResult(result);
      clearAttempt();
      router.replace('/result');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'attempt_expired') setExpired(true);
      else setError(messageFor(err));
    },
  });

  if (!current) {
    return (
      <EmptyState
        icon="help-buoy"
        title={strings.join.notFound}
        action={{ title: strings.tabs.join, onPress: () => router.back() }}
      />
    );
  }

  const { questions } = current.attempt;
  const done = answeredCount(answers);
  const complete = done === questions.length;
  const q = questions[Math.min(index, questions.length - 1)];
  if (!q) return null;

  const firstUnanswered = (after: number, next: AnswerMap) => {
    for (let step = 1; step <= questions.length; step++) {
      const i = (after + step) % questions.length;
      const item = questions[i];
      if (item && next[item.id] === undefined) return i;
    }
    return -1;
  };

  const choose = (optionIndex: number) => {
    const next = { ...answers, [q.id]: optionIndex };
    setAnswers(next);
    const target = firstUnanswered(index, next);
    if (advance.current) clearTimeout(advance.current);
    if (target >= 0) advance.current = setTimeout(() => setIndex(target), 300);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <TopBar title={strings.play.title} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.progressBlock}>
          <View style={styles.progressHead}>
            <Text style={[styles.headText, { color: t.tint }]} accessibilityLiveRegion="polite">
              {strings.play.progress(done, questions.length)}
            </Text>
            <Text
              style={[styles.headText, { color: t.secondaryLabel }]}
            >{`Soal ${index + 1}`}</Text>
          </View>
          <View style={styles.segments}>
            {questions.map((item, i) => (
              <Pressable
                key={item.id}
                onPress={() => setIndex(i)}
                hitSlop={{ top: 14, bottom: 14 }}
                accessibilityRole="button"
                accessibilityLabel={`Soal ${i + 1}${answers[item.id] !== undefined ? ', sudah dijawab' : ''}`}
                style={[
                  styles.segment,
                  { backgroundColor: answers[item.id] !== undefined ? t.tint : t.separator },
                ]}
              />
            ))}
          </View>
        </View>
        {error ? <Banner text={error} /> : null}
        <View style={[styles.question, { backgroundColor: t.surface, borderColor: t.separator }]}>
          <Text style={[styles.questionText, { color: t.label }]} accessibilityRole="header">
            {q.text}
          </Text>
        </View>
        {q.options.map((option, optionIndex) => {
          const selected = answers[q.id] === optionIndex;
          const slot = optionIndex % 4;
          const bg = t.answers[slot] ?? t.tint;
          const fg = t.onAnswers[slot] ?? t.onTint;
          return (
            <Pressable
              key={optionIndex}
              accessibilityRole="radio"
              accessibilityLabel={`${LETTERS[slot]}. ${option}`}
              accessibilityState={{ checked: selected }}
              onPress={() => choose(optionIndex)}
              style={({ pressed }) => [
                styles.option,
                {
                  opacity: pressed ? 0.85 : 1,
                  backgroundColor: bg,
                  // Tepi bawah keras seperti tuts: 4 saat biasa, 6 saat terpilih.
                  boxShadow: `0 ${selected ? 6 : 4}px 0 0 #000000`,
                },
              ]}
            >
              <AnswerBadge letter={LETTERS[slot] ?? ''} background={fg} color={bg} />
              <Text style={[styles.optionText, { color: fg }]}>{option}</Text>
              {selected ? <Icon name="checkmark" size={22} color={fg} /> : null}
            </Pressable>
          );
        })}
        {complete ? (
          <Button
            title={
              submit.isPending
                ? strings.play.submitting
                : error
                  ? strings.play.retry
                  : strings.play.submit
            }
            onPress={() => submit.mutate()}
            disabled={submit.isPending}
          />
        ) : null}
      </ScrollView>
      {expired ? (
        <View style={styles.scrim} accessibilityViewIsModal>
          <View style={[styles.dialog, { backgroundColor: t.surface }]}>
            <View style={[styles.dialogHalo, { backgroundColor: t.sunSoft }]}>
              <Icon name="time-outline" size={28} color={t.onSunSoft} />
            </View>
            <Text style={[styles.dialogTitle, { color: t.label }]} accessibilityRole="header">
              {strings.play.expired}
            </Text>
            <Text style={[styles.dialogMessage, { color: t.secondaryLabel }]}>
              {strings.play.expiredMessage}
            </Text>
            <Button
              title={strings.play.restart}
              onPress={() => {
                clearAttempt();
                router.back();
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...(StyleSheet.absoluteFill as object),
    backgroundColor: 'rgba(16,20,54,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  dialog: { width: 296, borderRadius: 28, padding: 24, alignItems: 'stretch', gap: 12 },
  dialogHalo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  dialogTitle: {
    fontFamily: font.displaySemi,
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: 4,
  },
  dialogMessage: {
    fontFamily: font.w400,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 3,
  },
  content: { paddingHorizontal: 20, paddingTop: 15, gap: 16, paddingBottom: 40 },
  progressBlock: { gap: 6 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', height: 20 },
  headText: { fontFamily: font.w600, fontSize: 15, lineHeight: 16 },
  segments: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 8, borderRadius: 4 },
  question: {
    minHeight: 132,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    justifyContent: 'center',
  },
  questionText: { fontFamily: font.displaySemi, fontSize: 24, lineHeight: 30 },
  option: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  optionText: { flex: 1, fontFamily: font.w600, fontSize: 16, lineHeight: 22 },
});
