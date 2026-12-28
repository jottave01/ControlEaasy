import {
  ArrowLeftRight,
  Banknote,
  Briefcase,
  Building2,
  Car,
  CreditCard,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  MoreHorizontal,
  PawPrint,
  Plane,
  PlusCircle,
  Repeat,
  RotateCcw,
  ScanBarcode,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  TrendingUp,
  Utensils,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import {
  getCategoryMeta,
  type PaymentMethodId,
  type TransactionType,
} from '@/constants/categories';

const ICON_MAP: Record<string, LucideIcon> = {
  ShoppingCart,
  Fuel,
  Wrench,
  Home,
  Smartphone,
  Wifi,
  GraduationCap,
  Gamepad2,
  ShoppingBag,
  Building2,
  Utensils,
  HeartPulse,
  Car,
  Shirt,
  Repeat,
  Sparkles,
  PawPrint,
  Plane,
  Gift,
  Landmark,
  MoreHorizontal,
  Briefcase,
  Laptop,
  Store,
  TrendingUp,
  RotateCcw,
  PlusCircle,
  Zap,
  CreditCard,
  Banknote,
  ScanBarcode,
  ArrowLeftRight,
};

interface CategoryIconBadgeProps {
  category: string;
  type?: TransactionType;
  size?: number;
  iconSize?: number;
}

export function CategoryIconBadge({
  category,
  type = 'expense',
  size = 42,
  iconSize = 20,
}: CategoryIconBadgeProps) {
  const meta = getCategoryMeta(category, type);
  const IconComponent = ICON_MAP[meta.icon] ?? MoreHorizontal;

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.34),
          backgroundColor: `${meta.color}22`,
          borderColor: `${meta.color}48`,
        },
      ]}>
      <IconComponent size={iconSize} color={meta.color} strokeWidth={2.2} />
    </View>
  );
}

export function PaymentMethodIcon({
  method,
  size = 14,
  color = '#86A89B',
}: {
  method: PaymentMethodId;
  size?: number;
  color?: string;
}) {
  switch (method) {
    case 'credit_card':
      return <CreditCard size={size} color={color} strokeWidth={2.2} />;
    case 'cash':
      return <Banknote size={size} color={color} strokeWidth={2.2} />;
    case 'boleto':
      return <ScanBarcode size={size} color={color} strokeWidth={2.2} />;
    case 'transfer':
      return <ArrowLeftRight size={size} color={color} strokeWidth={2.2} />;
    case 'pix':
    default:
      return <Zap size={size} color={color} strokeWidth={2.2} />;
  }
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
