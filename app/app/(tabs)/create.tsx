import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { File as FsFile } from 'expo-file-system';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Spark } from '@/components/Brand';
import { PdfSource, type PickedPdf } from '@/components/PdfSource';
import { Text } from '@/components/Text';
import { ApiError } from '@/api/client';
import * as api from '@/api/endpoints';
import {
  Banner,
  Button,
  EmptyState,
  Field,
  IconBadge,
  LargeTitle,
  Segmented,
  Loading,
  Pill,
  type IconName,
} from '@/components/ui';
import { notify } from '@/lib/dialog';
import { messageFor } from '@/lib/errors';
import { useSession } from '@/session/session';
import { strings } from '@/strings';
import { MIN_TOUCH, cardShadow, radius, type, useTheme, font } from '@/theme/theme';

type Source = 'topic' | 'text' | 'pdf' | 'health' | 'destination';
type Difficulty = api.Difficulty;
const COUNTS = [3, 5, 7, 10];

const SOURCES: { key: Source; label: string; icon: IconName }[] = [
  { key: 'topic', label: strings.create.sourceTopic, icon: 'bulb' },
  { key: 'text', label: strings.create.sourceText, icon: 'document-text' },
  { key: 'pdf', label: strings.create.sourcePdf, icon: 'document-attach' },
  { key: 'health', label: strings.create.sourceHealth, icon: 'heart' },
  { key: 'destination', label: strings.create.sourceDestination, icon: 'compass' },
];

// Berkas dari pemilih: web sudah membawa File, perangkat dibaca lewat expo-file-system
// karena fetch milik Expo tidak menerima bentuk { uri }.
function asBlob(f: PickedPdf): Blob {
  if (f.file) return f.file;
  return new FsFile(f.uri) as unknown as Blob;
}

function pdfError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) return strings.create.pdfTooBig;
    if (err.code === 'pdf_unreadable') return strings.create.pdfUnreadable;
    if (err.status === 0 || err.status >= 500) return strings.create.pdfDown;
  }
  return messageFor(err);
}

// Build a quiz from a topic, pasted text, a PDF, or neighbour material (health topics, destination stories).
export default function CreateScreen() {
  const t = useTheme();
  const { token } = useSession();
  const qc = useQueryClient();
  // Daftar "Kuis Saya" disimpan 60 detik, jadi harus dibatalkan setelah membuat.
  const refreshMyQuizzes = () => qc.invalidateQueries({ queryKey: ['my-quizzes'] });
  const [source, setSource] = useState<Source>('topic');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [materialRef, setMaterialRef] = useState<string | null>(null);

  const [pdf, setPdf] = useState<PickedPdf | null>(null);
  const [pdfMessage, setPdfMessage] = useState<string | null>(null);
  const upload = useMutation({
    mutationFn: (file: PickedPdf) =>
      api.createQuizFromPdf(
        token!,
        { title: title.trim(), question_count: count, difficulty, visibility: 'unlisted' },
        asBlob(file),
        file.name,
      ),
    onSuccess: refreshMyQuizzes,
    onError: (err) => setPdfMessage(pdfError(err)),
  });

  const create = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        title: title.trim(),
        question_count: count,
        difficulty,
        visibility: 'unlisted',
      };
      if (source === 'topic') body.topic = topic.trim();
      else body.material = text;
      return api.createQuiz(token!, body);
    },
    onSuccess: (created) => {
      void refreshMyQuizzes();
      notify(strings.create.created, undefined, () =>
        router.push({ pathname: '/quiz/[id]', params: { id: created.id } }),
      );
      setTitle('');
      setTopic('');
      setText('');
      setMaterialRef(null);
    },
    onError: (err) => setServerError(messageFor(err)),
  });

  if (!token) {
    return (
      <View style={{ flex: 1, backgroundColor: t.background }}>
        <LargeTitle title={strings.create.heading} />
        <EmptyState
          icon="lock-closed"
          title={strings.auth.needLoginTitle}
          message={strings.auth.needLoginMessage}
          action={{ title: strings.auth.submitLogin, onPress: () => router.push('/login') }}
        />
      </View>
    );
  }

  const submit = () => {
    if (source === 'pdf' && upload.data) {
      const { id, truncated } = upload.data;
      upload.reset();
      setPdf(null);
      setTitle('');
      router.push({
        pathname: '/quiz/[id]',
        params: truncated ? { id, truncated: '1' } : { id },
      });
      return;
    }
    const next: { title?: string; body?: string } = {};
    if (title.trim().length < 1 || title.trim().length > 120)
      next.title = strings.create.titleInvalid;
    if (source === 'topic' && (topic.trim().length < 3 || topic.trim().length > 100))
      next.body = strings.create.topicInvalid;
    if (source !== 'topic' && source !== 'pdf' && text.trim().length < 50)
      next.body = strings.create.textInvalid;
    setErrors(next);
    setServerError(null);
    if (Object.keys(next).length > 0) return;
    if (source !== 'pdf') return create.mutate();
    setPdfMessage(null);
    if (pdf) upload.mutate(pdf);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView keyboardShouldPersistTaps="handled">
        <LargeTitle title={strings.create.title} compact />
        <View style={[styles.content, (source === 'topic' || source === 'text') && { gap: 20 }]}>
          {serverError ? <Banner text={serverError} /> : null}
          <View style={styles.segment}>
            {SOURCES.map((s) => (
              <Pill
                key={s.key}
                label={s.label}
                selected={source === s.key}
                onPress={() => {
                  setSource(s.key);
                  setErrors({});
                }}
              />
            ))}
          </View>

          {source === 'topic' || source === 'text' ? (
            <View style={styles.aiHint}>
              <Spark size={18} color={t.secondary} />
              <Text style={[styles.hint, { color: t.secondaryLabel }]}>
                {source === 'topic'
                  ? strings.create.sourceTopicHint
                  : strings.create.sourceTextHint}
              </Text>
            </View>
          ) : null}

          {source === 'pdf' ? (
            <PdfSource
              value={pdf}
              uploading={upload.isPending}
              error={pdfMessage}
              onPick={(f) => {
                upload.reset();
                setPdf(f);
                setPdfMessage(null);
              }}
              onTooBig={() => {
                upload.reset();
                setPdf(null);
                setPdfMessage(strings.create.pdfTooBig);
              }}
            />
          ) : null}
          {source === 'pdf' && upload.data ? (
            <Banner
              text={
                upload.data.truncated ? strings.create.pdfDoneTruncated : strings.create.pdfDone
              }
            />
          ) : null}

          <Field
            containerStyle={styles.flush}
            label={strings.create.titleLabel}
            value={title}
            onChangeText={setTitle}
            maxLength={120}
            error={errors.title}
          />

          {source === 'topic' ? (
            <Field
              containerStyle={styles.flush}
              label={strings.create.topicLabel}
              value={topic}
              onChangeText={setTopic}
              maxLength={100}
              error={errors.body}
            />
          ) : null}
          {source === 'text' ? (
            <Field
              containerStyle={styles.flush}
              label={strings.create.textLabel}
              value={text}
              onChangeText={setText}
              multiline
              style={styles.multiline}
              error={errors.body}
            />
          ) : null}
          {source === 'health' ? (
            <HealthPicker
              onPick={(material) => {
                setTitle(material.title);
                setText(material.text);
                setMaterialRef(material.source_ref);
                setErrors({});
              }}
              selected={materialRef}
            />
          ) : null}
          {source === 'destination' ? (
            <DestinationPicker
              onPick={(material) => {
                setTitle(material.title);
                setText(material.text);
                setMaterialRef(material.source_ref);
                setErrors({});
              }}
              selected={materialRef}
            />
          ) : null}

          {source === 'health' || source === 'destination' ? (
            materialRef ? (
              <Text style={[styles.hint, { color: t.secondaryLabel }]}>
                {strings.create.loadingMaterial}: {materialRef}
              </Text>
            ) : (
              <Text style={[styles.hint, { color: t.secondaryLabel }]}>
                {strings.create.pickHint}
              </Text>
            )
          ) : null}

          <View style={styles.stepRow}>
            <Text style={[styles.plainLabel, { color: t.label }]}>{strings.create.count}</Text>
            <View style={styles.stepper}>
              <StepButton
                icon="chevron-back"
                label="Kurangi jumlah soal"
                disabled={count === COUNTS[0]}
                onPress={() => setCount(COUNTS[Math.max(COUNTS.indexOf(count) - 1, 0)] ?? count)}
              />
              <Text style={[styles.stepValue, { color: t.label }]}>{count}</Text>
              <StepButton
                icon="chevron-forward"
                label="Tambah jumlah soal"
                disabled={count === COUNTS[COUNTS.length - 1]}
                onPress={() =>
                  setCount(COUNTS[Math.min(COUNTS.indexOf(count) + 1, COUNTS.length - 1)] ?? count)
                }
              />
            </View>
          </View>
          <View style={styles.block}>
            <Text style={[styles.smallLabel, { color: t.secondaryLabel }]}>
              {strings.create.difficulty}
            </Text>
            <Segmented
              value={difficulty}
              options={[
                { value: 'easy' as const, label: strings.create.difficultyEasy },
                { value: 'medium' as const, label: strings.create.difficultyMedium },
                { value: 'hard' as const, label: strings.create.difficultyHard },
              ]}
              onChange={setDifficulty}
            />
          </View>

          <Button
            title={
              source === 'pdf' && upload.data
                ? strings.create.pdfSee
                : create.isPending
                  ? strings.play.submitting
                  : strings.create.submit
            }
            onPress={submit}
            disabled={create.isPending || (source === 'pdf' && (!pdf || upload.isPending))}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.stepBtn, { backgroundColor: t.tintSoft, opacity: disabled ? 0.4 : 1 }]}
    >
      <Ionicons name={icon} size={20} color={t.onTintSoft} />
    </Pressable>
  );
}

function HealthPicker({
  onPick,
  selected,
}: {
  onPick: (m: api.Material) => void;
  selected: string | null;
}) {
  const t = useTheme();
  const list = useQuery({ queryKey: ['health-topics'], queryFn: api.healthTopicList });
  const pick = useMutation({
    mutationFn: (id: string) => api.healthTopicMaterial(id),
    onSuccess: (env) => onPick(env.data.material),
  });

  if (list.isPending) return <Loading />;
  if (list.isError)
    return <Text style={{ color: t.danger }}>{strings.create.unavailableHealth}</Text>;
  const partial = list.data.meta.partial;
  return (
    <View>
      {partial ? (
        <Banner text={`${strings.common.partialTitle}: ${strings.common.partialHealth}`} />
      ) : null}
      {list.data.data.items.map((item) => (
        <Pressable
          key={item.ref}
          onPress={() => pick.mutate(item.ref.replace('health-topic:', ''))}
          accessibilityRole="button"
          style={[
            styles.row2,
            cardShadow,
            {
              backgroundColor: selected === item.ref ? t.tintSoft : t.surface,
              borderColor: selected === item.ref ? t.tint : 'transparent',
            },
          ]}
        >
          <IconBadge name="heart" size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: t.label }]}>{item.title}</Text>
            {item.summary ? <Text style={{ color: t.secondaryLabel }}>{item.summary}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function DestinationPicker({
  onPick,
  selected,
}: {
  onPick: (m: api.Material) => void;
  selected: string | null;
}) {
  const t = useTheme();
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const search = useQuery({
    queryKey: ['destinations', term],
    queryFn: () => api.destinationSearch(term),
    enabled: term.length >= 2,
  });
  const pick = useMutation({
    mutationFn: (id: string) => api.destinationMaterial(id),
    onSuccess: (env) => onPick(env.data.material),
  });

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setTimeout(() => setTerm(v.trim()), 300);
        }}
        placeholder={strings.create.searchPlaceholder}
        placeholderTextColor={t.secondaryLabel}
        accessibilityLabel={strings.create.searchPlaceholder}
        style={[styles.search, { backgroundColor: t.surface, color: t.label }]}
      />
      {search.isPending && term.length >= 2 ? <Loading /> : null}
      {search.isError ? (
        <Text style={{ color: t.danger }}>{strings.create.unavailableTourism}</Text>
      ) : null}
      {search.data?.meta.partial ? (
        <Banner text={`${strings.common.partialTitle}: ${strings.common.partialTourism}`} />
      ) : null}
      {search.data && search.data.data.items.length === 0 ? (
        <Text style={{ color: t.secondaryLabel }}>{strings.create.searchEmpty}</Text>
      ) : null}
      {search.data?.data.items.map((item) => (
        <Pressable
          key={item.ref}
          onPress={() => pick.mutate(item.ref.replace('destination:', ''))}
          accessibilityRole="button"
          style={[
            styles.row2,
            cardShadow,
            {
              backgroundColor: selected === item.ref ? t.tintSoft : t.surface,
              borderColor: selected === item.ref ? t.tint : 'transparent',
            },
          ]}
        >
          <IconBadge name="compass" size={40} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: t.label }]}>{item.title}</Text>
            {item.region ? <Text style={{ color: t.secondaryLabel }}>{item.region}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, gap: 16, paddingBottom: 40, paddingTop: 12 },
  flush: { marginBottom: 0 },
  block: { gap: 8 },
  smallLabel: { fontFamily: font.w600, fontSize: 13, lineHeight: 18, letterSpacing: 0.4 },
  segment: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  multiline: { minHeight: 140, paddingTop: 14, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 6 },
  hint: { fontSize: 13 },
  aiHint: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 18 },
  plainLabel: { fontFamily: font.w600, fontSize: 15 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 44,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepValue: {
    fontFamily: font.displaySemi,
    fontSize: 20,
    lineHeight: 26,
    minWidth: 27,
    textAlign: 'center',
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row2: {
    minHeight: MIN_TOUCH,
    borderRadius: radius.md,
    borderWidth: 2,
    padding: 12,
    marginBottom: 8,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemTitle: { ...type.headline },
  search: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    fontSize: 17,
    fontFamily: font.w600,
  },
});
