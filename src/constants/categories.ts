export type TransactionType = 'income' | 'expense';

export type PaymentMethodId = 'pix' | 'credit_card' | 'cash' | 'boleto' | 'transfer';

export interface CategoryMeta {
  id: string;
  label: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  label: string;
  icon: string;
}

export const PAYMENT_METHODS: readonly PaymentMethodMeta[] = [
  { id: 'pix', label: 'Pix', icon: 'Zap' },
  { id: 'credit_card', label: 'Cartão', icon: 'CreditCard' },
  { id: 'cash', label: 'Dinheiro', icon: 'Banknote' },
  { id: 'boleto', label: 'Boleto', icon: 'ScanBarcode' },
  { id: 'transfer', label: 'Transferência', icon: 'ArrowLeftRight' },
] as const;

export const EXPENSE_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'Mercado', label: 'Mercado', type: 'expense', icon: 'ShoppingCart', color: '#10B981' },
  { id: 'Combustível', label: 'Combustível', type: 'expense', icon: 'Fuel', color: '#F59E0B' },
  { id: 'Peças de Carro', label: 'Peças de Carro', type: 'expense', icon: 'Wrench', color: '#FB923C' },
  { id: 'Contas de Casa', label: 'Contas de Casa', type: 'expense', icon: 'Home', color: '#38BDF8' },
  { id: 'Celular', label: 'Celular', type: 'expense', icon: 'Smartphone', color: '#818CF8' },
  { id: 'Internet', label: 'Internet', type: 'expense', icon: 'Wifi', color: '#2DD4BF' },
  { id: 'Cursos', label: 'Cursos', type: 'expense', icon: 'GraduationCap', color: '#A78BFA' },
  { id: 'Lazer', label: 'Lazer', type: 'expense', icon: 'Gamepad2', color: '#F472B6' },
  { id: 'Compras Online', label: 'Compras Online', type: 'expense', icon: 'ShoppingBag', color: '#EC4899' },
  { id: 'Moradia', label: 'Moradia', type: 'expense', icon: 'Building2', color: '#60A5FA' },
  { id: 'Alimentação', label: 'Alimentação', type: 'expense', icon: 'Utensils', color: '#FB7185' },
  { id: 'Saúde', label: 'Saúde', type: 'expense', icon: 'HeartPulse', color: '#F87171' },
  { id: 'Transporte', label: 'Transporte', type: 'expense', icon: 'Car', color: '#FBBF24' },
  { id: 'Vestuário', label: 'Vestuário', type: 'expense', icon: 'Shirt', color: '#C084FC' },
  { id: 'Assinaturas', label: 'Assinaturas', type: 'expense', icon: 'Repeat', color: '#22D3EE' },
  { id: 'Beleza', label: 'Beleza', type: 'expense', icon: 'Sparkles', color: '#F9A8D4' },
  { id: 'Pets', label: 'Pets', type: 'expense', icon: 'PawPrint', color: '#FDBA74' },
  { id: 'Viagem', label: 'Viagem', type: 'expense', icon: 'Plane', color: '#34D399' },
  { id: 'Presentes', label: 'Presentes', type: 'expense', icon: 'Gift', color: '#FDA4AF' },
  { id: 'Impostos', label: 'Impostos', type: 'expense', icon: 'Landmark', color: '#94A3B8' },
  { id: 'Outros', label: 'Outros', type: 'expense', icon: 'MoreHorizontal', color: '#6EE7B7' },
] as const;

export const INCOME_CATEGORIES: readonly CategoryMeta[] = [
  { id: 'Salário', label: 'Salário', type: 'income', icon: 'Briefcase', color: '#10B981' },
  { id: 'Freelance', label: 'Freelance', type: 'income', icon: 'Laptop', color: '#34D399' },
  { id: 'Vendas', label: 'Vendas', type: 'income', icon: 'Store', color: '#2DD4BF' },
  { id: 'Investimentos', label: 'Investimentos', type: 'income', icon: 'TrendingUp', color: '#6EE7B7' },
  { id: 'Reembolso', label: 'Reembolso', type: 'income', icon: 'RotateCcw', color: '#A7F3D0' },
  { id: 'Outros', label: 'Outros', type: 'income', icon: 'PlusCircle', color: '#5EEAD4' },
] as const;

export function getCategoryMeta(categoryName: string, type: TransactionType = 'expense'): CategoryMeta {
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  return (
    list.find((item) => item.id.toLowerCase() === categoryName.toLowerCase()) ??
    list[list.length - 1]
  );
}

export function getPaymentMethodLabel(methodId: PaymentMethodId): string {
  return PAYMENT_METHODS.find((m) => m.id === methodId)?.label ?? 'Pix';
}
