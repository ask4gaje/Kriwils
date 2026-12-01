import { router } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Kite } from '@/components/Brand';
import { Text } from '@/components/Text';
import { Button, EmptyState, Icon } from '@/components/ui';
import { getLastQuestions, getLastResult } from '@/session/attemptStore';
import { strings } from '@/strings';
import { font, useTheme } from '@/theme/theme';

// Skor besar di langit, layang-layang dengan benang, lalu lembar "Pembahasan".
// Posisi mengikuti frame "05 Hasil" di Figma (status bar 28, jadi dy = inset - 28).
export default function ResultScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const result = getLastResult();
  const questions = getLastQuestions();
  if (!result) {
    return (
      <EmptyState
        icon="help-buoy"
        title={strings.join.notFound}
        action={{ title: strings.result.done, onPress: () => router.dismissAll() }}
      />
    );
  }
  const dy = insets.top - 28;
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <View style={[styles.sky, { height: 360 + dy }]} pointerEvents="none">
        <Svg width={screenW} height={360 + dy}>
          <Defs>
            <LinearGradient id="skyResult" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#15227A" />
              <Stop offset="1" stopColor="#5E7BFF" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={screenW} height={360 + dy} fill="url(#skyResult)" />
        </Svg>
      </View>
      <View style={[styles.abs, { left: 48, top: 192 + dy }]} pointerEvents="none">
        <Svg width={160} height={148} viewBox="0 0 160 148">
          <Path
            d="M 160 0 C 142 40 112 60 82 85 C 52 110 22 130 0 148"
            stroke="#FFFFFF"
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
          />
        </Svg>
      </View>
      <View style={[styles.abs, { left: 150, top: 51 + dy }]} pointerEvents="none">
        <Kite
          width={110}
          height={132}
          facets={{ a: '#E0246A', b: '#FFFFFF', c: '#FFB800', d: '#00C896' }}
          line="#101436"
          rotate={10}
        />
      </View>
      <View style={[styles.abs, { left: 24, top: 36 + dy }]} pointerEvents="none">
        <Text style={styles.label}>{strings.result.title}</Text>
        <Text
          style={styles.score}
          accessibilityLabel={strings.result.score(result.score, result.total)}
        >
          {result.score}
        </Text>
        <Text style={styles.of}>{`dari ${result.total}`}</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingTop: 300 + dy }}>
        <View style={[styles.sheet, { backgroundColor: t.background }]}>
          <Text style={[styles.sheetTitle, { color: t.label }]} accessibilityRole="header">
            Pembahasan
          </Text>
          {result.review.length === 0 ? (
            <Text style={[styles.reviewLine, { color: t.secondaryLabel }]}>
              {strings.result.answersHidden}
            </Text>
          ) : null}
          {result.review.map((r, index) => {
            const correct = r.chosen_index === r.correct_index;
            const q = questions?.find((x) => x.id === r.question_id);
            const chosen = q?.options[r.chosen_index] ?? String(r.chosen_index + 1);
            const right = q?.options[r.correct_index] ?? String(r.correct_index + 1);
            const ink = correct ? t.onSuccessSoft : t.onDangerSoft;
            return (
              <View
                key={r.question_id}
                style={[styles.review, { backgroundColor: correct ? t.successSoft : t.dangerSoft }]}
                accessible
                accessibilityLabel={`${index + 1}. ${correct ? 'Benar' : 'Salah'}. ${q?.text ?? ''}`}
              >
                <View style={styles.reviewHead}>
                  <Icon
                    name={correct ? 'checkmark' : 'close'}
                    size={20}
                    color={correct ? t.success : t.danger}
                  />
                  <Text style={[styles.reviewTitle, { color: ink }]} numberOfLines={2}>
                    {q?.text ?? `Soal ${index + 1}`}
                  </Text>
                </View>
                <Text style={[styles.reviewLine, { color: ink }]}>
                  {`${strings.result.yourAnswer}: ${chosen}`}
                </Text>
                {correct ? null : (
                  <Text style={[styles.reviewLine, { color: ink }]}>
                    {`${strings.result.correctAnswer}: ${right}`}
                  </Text>
                )}
                <Text style={[styles.reviewLine, { color: ink }]}>{r.explanation}</Text>
              </View>
            );
          })}
          <Button title={strings.result.done} onPress={() => router.dismissAll()} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { position: 'absolute', top: 0, left: 0, right: 0 },
  abs: { position: 'absolute' },
  label: { fontFamily: font.w600, fontSize: 15, lineHeight: 22, color: '#DCE2FF' },
  score: { fontFamily: font.display, fontSize: 64, lineHeight: 68, color: '#FFFFFF' },
  of: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 28, color: '#FFD66B' },
  sheet: {
    minHeight: 500,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 10,
  },
  sheetTitle: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26 },
  review: { borderRadius: 16, padding: 14, gap: 6 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewTitle: { flex: 1, fontFamily: font.w600, fontSize: 15, lineHeight: 22 },
  reviewLine: { fontFamily: font.w400, fontSize: 15, lineHeight: 22 },
});
