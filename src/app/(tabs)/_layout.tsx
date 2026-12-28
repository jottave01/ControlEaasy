import { LinearGradient } from 'expo-linear-gradient';
import { usePathname, useRouter } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import {
  ArrowLeftRight,
  Home,
  PieChart,
  Plus,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gradients, palette, radii, shadows, typography } from '@/theme/tokens';

interface EmeraldTabContentProps {
  icon: LucideIcon;
  label: string;
  isFocused: boolean;
}

function EmeraldTabContent({ icon: Icon, label, isFocused }: EmeraldTabContentProps) {
  return (
    <View style={styles.tabInner}>
      <View style={[styles.iconPill, isFocused && styles.iconPillActive]}>
        <Icon
          size={20}
          color={isFocused ? palette.emeraldLight : palette.textSubtle}
          strokeWidth={isFocused ? 2.4 : 2}
        />
      </View>
      <Text
        numberOfLines={1}
        style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
        {label}
      </Text>
    </View>
  );
}

function BottomNavigationBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'web' ? 12 : 10);

  const isHome = pathname === '/' || pathname === '/index';
  const isTransactions = pathname.startsWith('/transactions');
  const isBudget = pathname.startsWith('/budget');
  const isAI = pathname.startsWith('/ai');

  return (
    <View style={[styles.outerDock, { paddingBottom: bottomInset }]}>
      <View style={styles.barSurface}>
        {/* 1. Início */}
        <TabTrigger name="home" style={styles.tabItem}>
          <EmeraldTabContent icon={Home} label="Início" isFocused={isHome} />
        </TabTrigger>

        {/* 2. Lançamentos */}
        <TabTrigger name="transactions" style={styles.tabItem}>
          <EmeraldTabContent
            icon={ArrowLeftRight}
            label="Lançamentos"
            isFocused={isTransactions}
          />
        </TabTrigger>

        {/* 3. Botão Central Circular "+" em Destaque */}
        <View style={styles.fabSlot}>
          <Pressable
            onPress={() => router.push('/quick-add')}
            accessibilityRole="button"
            accessibilityLabel="Novo lançamento rápido"
            style={({ pressed }) => [
              styles.fabHalo,
              pressed && styles.fabPressed,
            ]}>
            <LinearGradient
              colors={gradients.fabButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.fabGradient}>
              <Plus size={28} color="#03221A" strokeWidth={2.8} />
            </LinearGradient>
          </Pressable>
        </View>

        {/* 4. Orçamento */}
        <TabTrigger name="budget" style={styles.tabItem}>
          <EmeraldTabContent icon={PieChart} label="Orçamento" isFocused={isBudget} />
        </TabTrigger>

        {/* 5. IA */}
        <TabTrigger name="ai" style={styles.tabItem}>
          <EmeraldTabContent icon={Sparkles} label="IA" isFocused={isAI} />
        </TabTrigger>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs style={styles.tabsRoot}>
      <View style={styles.slotContainer}>
        <TabSlot />
      </View>

      <BottomNavigationBar />

      <TabList style={styles.hiddenTabList}>
        <TabTrigger name="home" href="/" />
        <TabTrigger name="transactions" href="/transactions" />
        <TabTrigger name="budget" href="/budget" />
        <TabTrigger name="ai" href="/ai" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabsRoot: {
    flex: 1,
    backgroundColor: palette.bgPrimary,
  },
  slotContainer: {
    flex: 1,
  },
  hiddenTabList: {
    display: 'none',
  },
  outerDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    alignItems: 'center',
    pointerEvents: 'box-none',
  },
  barSurface: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0A1C16',
    borderRadius: radii.xxl,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.20)',
    paddingHorizontal: 8,
    paddingVertical: 8,
    ...shadows.softCard,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  iconPillActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
  },
  tabLabel: {
    color: palette.textSubtle,
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  tabLabelActive: {
    color: palette.emeraldLight,
    fontFamily: typography.fontFamily.bold,
  },
  fabSlot: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabHalo: {
    marginTop: -28,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: palette.bgPrimary,
    padding: 4,
    ...shadows.fabGlow,
  },
  fabGradient: {
    flex: 1,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabPressed: {
    transform: [{ scale: 0.95 }],
  },
});
