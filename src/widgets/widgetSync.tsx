import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import {
  registerWidgetTaskHandler,
  requestPinWidget,
  requestWidgetUpdate,
} from 'react-native-android-widget';

import { useMonthlyTransactions } from '@/hooks/useTransactions';
import { useAuth } from '@/providers/AuthProvider';
import { useAppStore } from '@/stores/useAppStore';
import { formatMonthYearPTBR } from '@/utils/format';
import {
  ControlEasyBalanceWidget,
  type BalanceWidgetData,
} from '@/widgets/ControlEasyBalanceWidget';

const WIDGET_STORAGE_KEY = '@controleasy/android_widget_snapshot';
export const CONTROLEASY_WIDGET_NAME = 'ControlEasyBalance';

async function readCachedWidgetData(): Promise<BalanceWidgetData> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as BalanceWidgetData;
    }
  } catch {
    // Fallback padrão
  }
  const now = new Date();
  return {
    monthLabel: formatMonthYearPTBR(now.getFullYear(), now.getMonth()),
    balance: 0,
    income: 0,
    expense: 0,
    hasPremiumAccess: true,
  };
}

let widgetHandlerRegistered = false;

export function ensureAndroidWidgetTaskRegistered() {
  if (Platform.OS !== 'android' || widgetHandlerRegistered) return;
  widgetHandlerRegistered = true;

  try {
    registerWidgetTaskHandler(async (props) => {
      if (props.widgetInfo.widgetName !== CONTROLEASY_WIDGET_NAME) return;
      if (
        props.widgetAction === 'WIDGET_ADDED' ||
        props.widgetAction === 'WIDGET_UPDATE' ||
        props.widgetAction === 'WIDGET_RESIZED'
      ) {
        const snapshot = await readCachedWidgetData();
        props.renderWidget(<ControlEasyBalanceWidget {...snapshot} />);
      }
    });
  } catch {
    // No Expo Go (sem prebuild nativo), ignora silenciosamente sem afetar o app
  }
}

export async function pushBalanceWidgetUpdate(snapshot: BalanceWidgetData) {
  if (Platform.OS !== 'android') return;
  try {
    await AsyncStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(snapshot));
    await requestWidgetUpdate({
      widgetName: CONTROLEASY_WIDGET_NAME,
      renderWidget: () => <ControlEasyBalanceWidget {...snapshot} />,
    });
  } catch {
    // Ignora silenciosamente caso o módulo nativo ainda não tenha passado por prebuild
  }
}

export async function pinControlEasyAndroidWidget(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    return await requestPinWidget({
      widgetName: CONTROLEASY_WIDGET_NAME,
    });
  } catch {
    return false;
  }
}

export function AndroidWidgetAutoSync() {
  const { isAuthenticated, hasPremiumAccess } = useAuth();
  const year = useAppStore((s) => s.selectedYear);
  const month = useAppStore((s) => s.selectedMonth);
  const { balance, totalIncome, totalExpense } = useMonthlyTransactions(
    year,
    month,
  );

  useEffect(() => {
    if (!isAuthenticated || Platform.OS !== 'android') return;
    const monthLabel = formatMonthYearPTBR(year, month);
    pushBalanceWidgetUpdate({
      monthLabel,
      balance,
      income: totalIncome,
      expense: totalExpense,
      hasPremiumAccess,
    });
  }, [balance, hasPremiumAccess, isAuthenticated, month, totalExpense, totalIncome, year]);

  return null;
}
