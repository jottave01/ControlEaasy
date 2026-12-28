# ControlEasy — Aplicativo Mobile de Controle Financeiro Pessoal e em Casal

Aplicativo mobile completo em **português brasileiro (`pt-BR`)**, construído com **React Native + Expo SDK 58 + TypeScript + Expo Router**, **Supabase (Auth, PostgreSQL com Row Level Security, Storage e Edge Functions)**, **Zustand + TanStack React Query**, **Mercado Pago (Pix e Cartão Recorrente)** e **Widget Nativo Android**.

---

## Como Rodar o Aplicativo

1. **Configurar a chave pública do Supabase no `.env`**:
   A URL do seu projeto (`https://yfskpmvbpmyheahzzwgu.supabase.co`) já está configurada em `.env`. Cole sua **Publishable Key** (ou `anon` key):
   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://yfskpmvbpmyheahzzwgu.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua_publishable_key_aqui
   EXPO_PUBLIC_REDIRECT_SCHEME=controleasy
   ```
   *(Mesmo antes de colar a chave, você já pode abrir o app e clicar em **"Explorar interface em modo prévia"** na tela de login para testar todas as telas localmente).*

2. **Aplicar o Banco de Dados e RLS no Supabase**:
   No painel do projeto `yfskpmvbpmyheahzzwgu` -> **SQL Editor**, execute em ordem:
   - `supabase/migrations/20261228000001_initial_schema.sql`
   - `supabase/migrations/20261228000002_accept_family_invite_rpc.sql`

3. **Iniciar o servidor de desenvolvimento**:
   ```bash
   npx expo start
   ```
   > **Nota sobre o Widget Nativo Android:** todas as telas rodam no Expo Go e Web; para testar o **Widget na Tela Inicial do Android**, gere um Development Build ou APK (`npx @expo/agent-cli dev --android` ou `npx eas-cli@latest build -p android`), pois widgets de tela inicial utilizam código nativo Android (`AppWidgetProvider`).

---

## Como Definir o Valor do Plano Premium e Ativar Mercado Pago + IA

1. **Definir o preço do Plano Premium**:
   Abra `src/constants/plans.ts` e altere `monthlyPriceBRL` e `priceLabel`:
   ```ts
   monthlyPriceBRL: 19.90,
   priceLabel: 'R$ 19,90/mês',
   ```

2. **Publicar as Edge Functions no Supabase**:
   ```bash
   npx supabase secrets set GEMINI_API_KEY=sua_chave_gemini MERCADOPAGO_ACCESS_TOKEN=seu_token_mp --project-ref yfskpmvbpmyheahzzwgu
   npx supabase functions deploy ai-assistant --project-ref yfskpmvbpmyheahzzwgu
   npx supabase functions deploy mercadopago-checkout --project-ref yfskpmvbpmyheahzzwgu
   npx supabase functions deploy mercadopago-webhook --project-ref yfskpmvbpmyheahzzwgu --no-verify-jwt
   ```
