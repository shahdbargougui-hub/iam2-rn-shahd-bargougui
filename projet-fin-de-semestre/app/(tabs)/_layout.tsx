import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glow, gradients } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(outline: IconName, filled: IconName) {
  return ({ focused }: { color: string | unknown; size: number; focused: boolean }) => (
    <View style={[styles.iconPill, focused ? styles.iconPillActive : null]}>
      <Ionicons name={focused ? filled : outline} color={focused ? colors.white : colors.textMuted} size={22} />
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDeep,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.86)',
          backgroundImage: 'linear-gradient(180deg, rgba(255, 255, 255, 1) 0%, rgba(240, 251, 252, 0.6) 100%)',
          borderTopColor: colors.rim,
          borderTopWidth: 1,
          boxShadow: '0px -10px 30px -12px rgba(8, 92, 104, 0.22)',
          height: 72 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 10),
          paddingTop: 8,
        },
        tabBarIconStyle: { width: 56, height: 32 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '700', marginTop: 4 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Aujourd'hui", tabBarIcon: tabIcon('home-outline', 'home') }}
      />
      <Tabs.Screen
        name="medications"
        options={{ title: 'Médicaments', tabBarIcon: tabIcon('medkit-outline', 'medkit') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Historique', tabBarIcon: tabIcon('time-outline', 'time') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Profil', tabBarIcon: tabIcon('person-outline', 'person') }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 54,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: colors.primary,
    backgroundImage: gradients.primary,
    ...glow.primary,
  },
});
