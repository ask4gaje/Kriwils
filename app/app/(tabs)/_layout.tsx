import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { strings } from '@/strings';
import { font, useTheme } from '@/theme/theme';

type Glyph = keyof typeof Ionicons.glyphMap;

// Bilah navigasi bawah gaya Material 3: ikon di dalam pil indikator (64x32)
// bila aktif, label wajib, hanya satu tab aktif.
const tab = (title: string, off: Glyph) => ({
  title,
  tabBarIcon: function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    const t = useTheme();
    return (
      <View
        style={{
          width: 64,
          height: 32,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: focused ? t.tintSoft : 'transparent',
        }}
      >
        <Ionicons name={off} size={24} color={focused ? t.onTintSoft : (color as string)} />
      </View>
    );
  },
});

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.background },
        tabBarAllowFontScaling: false,
        tabBarActiveTintColor: t.label,
        tabBarInactiveTintColor: t.secondaryLabel,
        tabBarLabelStyle: { fontSize: 13, lineHeight: 18, fontFamily: font.w600, marginTop: 3 },
        tabBarStyle: {
          backgroundColor: t.surface,
          borderTopColor: t.separator,
          borderTopWidth: 1,
          height: 80 + insets.bottom,
          paddingTop: 12,
          paddingHorizontal: 8,
          paddingBottom: Math.max(insets.bottom, 12),
        },
      }}
    >
      <Tabs.Screen name="index" options={tab(strings.tabs.join, 'people-outline')} />
      <Tabs.Screen name="my-quizzes" options={tab(strings.tabs.myQuizzes, 'list-outline')} />
      <Tabs.Screen name="create" options={tab(strings.tabs.create, 'add-outline')} />
      <Tabs.Screen name="profile" options={tab(strings.tabs.profile, 'person-outline')} />
    </Tabs>
  );
}
