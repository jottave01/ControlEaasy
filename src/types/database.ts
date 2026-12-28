import type { PaymentMethodId, TransactionType } from '@/constants/categories';
import type { PlanCode } from '@/constants/plans';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  active_household_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Household {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface HouseholdMember {
  id: string;
  household_id: string;
  user_id: string;
  role: 'owner' | 'partner';
  joined_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'avatar_url'>;
}

export interface HouseholdInvite {
  id: string;
  household_id: string;
  invited_by: string;
  invite_code: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  accepted_by: string | null;
  expires_at: string;
  created_at: string;
}

export interface Subscription {
  id: string;
  household_id: string;
  plan_code: PlanCode;
  status: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  trial_starts_at: string;
  trial_ends_at: string;
  current_period_end: string | null;
  payment_method: 'pix' | 'credit_card' | null;
  mp_preapproval_id: string | null;
  mp_last_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  household_id: string;
  created_by: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  payment_method: PaymentMethodId;
  transaction_date: string;
  source: 'manual' | 'smart_input' | 'invoice_payment' | 'debt_payment';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryBudget {
  id: string;
  household_id: string;
  created_by: string;
  category: string;
  monthly_limit: number;
  created_at: string;
  updated_at: string;
}

export interface CreditCard {
  id: string;
  household_id: string;
  created_by: string;
  name: string;
  color: string;
  total_limit: number;
  closing_day: number;
  due_day: number;
  recovered_limit: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CardInvoice {
  id: string;
  household_id: string;
  card_id: string;
  reference_month: string;
  closing_date: string;
  due_date: string;
  status: 'open' | 'closed' | 'paid';
  paid_amount: number | null;
  paid_at: string | null;
  payment_transaction_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CardPurchase {
  id: string;
  household_id: string;
  card_id: string;
  created_by: string;
  import_id: string | null;
  description: string;
  category: string;
  purchase_date: string;
  total_amount: number;
  installments_count: number;
  status: 'active' | 'completed';
  dedup_fingerprint: string | null;
  created_at: string;
  updated_at: string;
}

export interface CardInstallment {
  id: string;
  household_id: string;
  card_id: string;
  purchase_id: string;
  invoice_id: string;
  installment_number: number;
  installments_count: number;
  amount: number;
  due_date: string;
  is_paid: boolean;
  paid_at: string | null;
  created_at: string;
}

export interface Debt {
  id: string;
  household_id: string;
  created_by: string;
  name: string;
  total_amount: number;
  installment_amount: number;
  total_installments: number;
  paid_installments: number;
  due_day: number;
  next_due_date: string | null;
  status: 'active' | 'paid_off';
  created_at: string;
  updated_at: string;
}
