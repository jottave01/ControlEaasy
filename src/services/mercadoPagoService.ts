import { PLANS } from '@/constants/plans';
import { supabase } from '@/lib/supabase';

export type MercadoPagoCheckoutMethod = 'pix' | 'credit_card';

export interface MercadoPagoCheckoutResponse {
  method: MercadoPagoCheckoutMethod;
  paymentId?: string;
  pixCopyPaste?: string | null;
  pixQrBase64?: string | null;
  ticketUrl?: string | null;
  preapprovalId?: string;
  checkoutUrl?: string | null;
}

export async function startMercadoPagoSubscriptionCheckout(params: {
  householdId: string;
  payerEmail: string;
  paymentMethod: MercadoPagoCheckoutMethod;
  isSupabaseConfigured: boolean;
}): Promise<MercadoPagoCheckoutResponse> {
  const amountBRL = PLANS.premium.monthlyPriceBRL;

  if (amountBRL === null || amountBRL <= 0) {
    throw new Error(
      'O valor mensal do Plano Premium ainda está marcado como "Valor a definir" em src/constants/plans.ts. Assim que você definir o preço e a chave MERCADOPAGO_ACCESS_TOKEN, a cobrança real via Pix e Cartão Recorrente será gerada automaticamente aqui.',
    );
  }

  if (!params.isSupabaseConfigured) {
    throw new Error(
      'Conecte a chave EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env para iniciar o checkout com Mercado Pago.',
    );
  }

  const { data, error } = await supabase.functions.invoke(
    'mercadopago-checkout',
    {
      body: {
        householdId: params.householdId,
        payerEmail: params.payerEmail,
        paymentMethod: params.paymentMethod,
        amountBRL,
      },
    },
  );

  if (error) {
    throw new Error(error.message);
  }
  if (data?.error) {
    throw new Error(String(data.error));
  }

  return data as MercadoPagoCheckoutResponse;
}
