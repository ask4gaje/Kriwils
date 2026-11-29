import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/Text';
import { strings } from '@/strings';
import { Kite, KriwilsLogo } from '@/components/Brand';
import { cardShadow, font, radius, type, useTheme } from '@/theme/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const t = useTheme();
  return (
    <Ionicons
      name={name}
      size={size}
      color={color ?? t.label}
      accessible={false}
      style={{ width: size, height: size, lineHeight: size, textAlign: 'center' }}
    />
  );
}

// Rounded tinted badge holding an icon, used in empty states and list rows.
export function IconBadge({
  name,
  size = 44,
  color,
  background,
}: {
  name: IconName;
  size?: number;
  color?: string;
  background?: string;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        backgroundColor: background ?? t.tintSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={name} size={size * 0.5} color={color ?? t.tint} />
    </View>
  );
}

// Large-title header drawn inside the screen (iOS large title look, works on web too).
export function LargeTitle({
  title,
  subtitle,
  compact,
  gap = 16,
}: {
  title: string;
  subtitle?: string;
  compact?: boolean;
  gap?: number; // jarak ke bagian pertama, mengikuti frame layar
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={
        compact
          ? {
              paddingTop: insets.top,
              height: insets.top + 64,
              paddingHorizontal: 24,
              justifyContent: 'center',
            }
          : { paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: gap, gap: 6 }
      }
    >
      <Text
        accessibilityRole="header"
        style={[
          compact
            ? { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 24 }
            : type.largeTitle,
          { color: t.label },
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={[type.callout, { color: t.secondaryLabel }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export function Loading() {
  const t = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={t.tint} size="large" />
      <Text style={[type.callout, { color: t.secondaryLabel }]}>{strings.common.loading}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.center}>
      <IconBadge name="cloud-offline" size={72} color={t.danger} background={t.dangerSoft} />
      <Text
        style={[type.headline, { color: t.label, textAlign: 'center' }]}
        accessibilityRole="alert"
      >
        {message}
      </Text>
      {onRetry ? <Button title={strings.common.retry} icon="refresh" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({
  title,
  message,
  icon,
  action,
  card,
}: {
  title: string;
  message?: string;
  icon?: IconName;
  action?: { title: string; onPress: () => void };
  card?: boolean;
}) {
  const t = useTheme();
  if (card) {
    return (
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <View style={[styles.emptyCard, { backgroundColor: t.surface, borderColor: t.separator }]}>
          <View
            style={[
              styles.emptyHalo,
              {
                backgroundColor: t.tintSoft,
                width: 120,
                height: 120,
                borderRadius: 60,
                marginBottom: 0,
              },
            ]}
          >
            <Kite
              width={64}
              height={77}
              facets={{ a: t.answers[0], b: t.answers[1], c: t.answers[2], d: t.answers[3] }}
              line={t.label}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: t.label }]}>{title}</Text>
          {message ? (
            <Text style={[styles.emptyMessage, { color: t.secondaryLabel }]}>{message}</Text>
          ) : null}
          {action ? (
            <View style={{ marginTop: 7 }}>
              <Button title={action.title} onPress={action.onPress} />
            </View>
          ) : null}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <View style={[styles.emptyHalo, { backgroundColor: t.tintSoft }]}>
        {icon ? (
          <IconBadge name={icon} size={76} color={t.onSun} background={t.sun} />
        ) : (
          <KriwilsLogo size={72} />
        )}
      </View>
      <Text style={[type.title, { color: t.label, textAlign: 'center' }]}>{title}</Text>
      {message ? (
        <Text style={[type.body, { color: t.secondaryLabel, textAlign: 'center' }]}>{message}</Text>
      ) : null}
      {action ? <Button title={action.title} onPress={action.onPress} /> : null}
    </View>
  );
}

// Inset card: rounded, soft shadow.
export function Card({ style, children }: { style?: object; children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.card,
        cardShadow,
        { backgroundColor: t.surface, borderColor: t.separator, borderWidth: 1 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

// Grouped list: one inset card; children draw their own separators.
export function ListGroup({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.group,
        cardShadow,
        { backgroundColor: t.surface, borderColor: t.separator, borderWidth: 1 },
      ]}
    >
      {children}
    </View>
  );
}

export function SectionLabel({ children }: { children: string }) {
  const t = useTheme();
  return (
    <Text style={[type.caption, styles.sectionLabel, { color: t.secondaryLabel }]}>
      {children.toUpperCase()}
    </Text>
  );
}

export function Banner({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: t.sunSoft }]} accessibilityRole="alert">
      <Icon name="information-circle" size={20} color={t.onSunSoft} />
      <Text style={[type.callout, { color: t.onSunSoft, flex: 1 }]}>{text}</Text>
    </View>
  );
}

// Subtle spring press feedback for anything tappable.
export function usePressScale() {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return { scale, onPressIn: () => to(0.97), onPressOut: () => to(1) };
}

type Variant = 'filled' | 'tinted' | 'plain' | 'outlined';

export function Button({
  title,
  onPress,
  disabled,
  role = 'primary',
  variant = 'filled',
  icon,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  role?: 'primary' | 'destructive';
  variant?: Variant;
  icon?: IconName;
}) {
  const t = useTheme();
  const { scale, onPressIn, onPressOut } = usePressScale();
  const destructive = role === 'destructive';
  const base = destructive ? t.danger : t.tint;
  const edge = destructive ? t.danger : t.tintPressed;
  const filled = variant === 'filled';
  const fg = filled
    ? destructive
      ? '#FFFFFF'
      : t.onTint
    : variant === 'tinted' && !destructive
      ? t.onTintSoft
      : base;
  const soft = destructive ? t.dangerSoft : t.tintSoft;
  const bg = filled
    ? base
    : variant === 'tinted'
      ? soft
      : variant === 'outlined'
        ? t.surface
        : 'transparent';
  return (
    <Animated.View style={{ transform: [{ scale }], opacity: disabled ? 0.45 : 1 }}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        style={[
          styles.button,
          { backgroundColor: bg },
          variant === 'outlined' && {
            borderWidth: 1.5,
            borderColor: destructive ? t.danger : t.outline,
          },
          filled && { borderBottomWidth: 4, borderBottomColor: edge },
        ]}
      >
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        <Text style={[type.headline, { color: fg, fontFamily: font.w600, fontSize: 14 }]}>
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function Field({
  label,
  error,
  style,
  containerStyle,
  ...props
}: TextInputProps & { label: string; error?: string; containerStyle?: object }) {
  const t = useTheme();
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={[type.caption, { color: t.secondaryLabel, marginBottom: 6 }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={t.secondaryLabel}
        style={[
          styles.input,
          {
            backgroundColor: t.surface,
            color: t.label,
            borderColor: error ? t.danger : t.outline,
            borderWidth: error ? 2 : 1,
          },
          style,
        ]}
      />
      {error ? (
        <View style={styles.errorRow}>
          <Icon name="alert-circle" size={14} color={t.danger} />
          <Text style={[type.caption, { color: t.danger }]}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

// Bilah atas layar detail: tombol kembali 48 dan judul 20, sama dengan Figma.
export function TopBar({ title, onBack }: { title: string; onBack: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top,
        height: insets.top + 64,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 8,
        paddingRight: 20,
      }}
    >
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="chevron-back" size={24} color={t.label} />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: font.displaySemi,
          fontSize: 20,
          lineHeight: 24,
          color: t.label,
          marginLeft: 4,
        }}
      >
        {title}
      </Text>
    </View>
  );
}

// Pill option for segmented choices and chips.
export function Pill({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  const t = useTheme();
  const fg = selected ? t.onSecondarySoft : t.secondaryLabel;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: selected ? t.secondarySoft : 'transparent',
          borderColor: selected ? t.secondarySoft : t.outline,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {selected && !icon ? <Icon name="checkmark" size={14} color={fg} /> : null}
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text
        style={[type.callout, { color: fg, fontFamily: font.w600, fontSize: 14, letterSpacing: 0 }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// Lencana status kuis: siap, sedang dibuat, gagal. Selalu ikon + teks, bukan warna saja.
export function StatusBadge({ kind }: { kind: 'ready' | 'pending' | 'failed' }) {
  const t = useTheme();
  const cfg = {
    ready: {
      bg: t.successSoft,
      fg: t.success,
      icon: 'checkmark' as IconName,
      label: strings.myQuizzes.ready,
    },
    pending: {
      bg: t.sunSoft,
      fg: t.onSunSoft,
      icon: 'time-outline' as IconName,
      label: strings.myQuizzes.pending,
    },
    failed: {
      bg: t.dangerSoft,
      fg: t.onDangerSoft,
      icon: 'alert-circle' as IconName,
      label: strings.myQuizzes.failed,
    },
  }[kind];
  return (
    <View style={[styles.statusBadge, { backgroundColor: cfg.bg }]}>
      <Icon name={cfg.icon} size={14} color={cfg.fg} />
      <Text style={[type.caption, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}

// Pilihan bersegmen: wadah lembut, segmen terpilih berisi warna utama.
export function Segmented<T extends string | number>({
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
      accessibilityRole="radiogroup"
      style={{
        flexDirection: 'row',
        gap: 4,
        padding: 4,
        borderRadius: radius.md,
        backgroundColor: t.surfaceAlt,
      }}
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: selected ? t.tint : 'transparent',
            }}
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

export const styles = StyleSheet.create({
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  card: { borderRadius: radius.lg, padding: 18, gap: 10 },
  emptyCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 28,
    paddingBottom: 26,
    alignItems: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontFamily: font.displaySemi,
    fontSize: 20,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: 4,
  },
  emptyMessage: { fontFamily: font.w400, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  group: { borderRadius: radius.lg, overflow: 'hidden' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  emptyHalo: {
    width: 128,
    height: 128,
    borderRadius: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  sectionLabel: { marginLeft: 6, marginTop: 8, letterSpacing: 0.8 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    marginBottom: 12,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { marginBottom: 12 },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: font.w500,
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 15.5,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
