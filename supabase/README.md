# Configuração do Supabase — ControlEasy

## Projeto configurado
- **Project ID:** `yfskpmvbpmyheahzzwgu`
- **Project URL:** `https://yfskpmvbpmyheahzzwgu.supabase.co`

## 1. Conectar a Publishable Key no `.env`
No painel do Supabase (`Project Settings -> API Keys` ou botão **Connect** no topo):
1. Copie a **Publishable Key** (`sb_publishable_...`) ou `anon` key.
2. Cole no arquivo `.env` na raiz do projeto:
   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://yfskpmvbpmyheahzzwgu.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua_chave_aqui
   ```

## 2. Aplicar o Schema + Row Level Security (RLS)
Abra o **SQL Editor** do projeto `yfskpmvbpmyheahzzwgu` no painel do Supabase, copie o conteúdo de:
- `supabase/migrations/20261228000001_initial_schema.sql`

e clique em **Run**.

*(Alternativa automática: caso reconecte o plugin do Supabase no Gerenciador de Plugins autorizando também a organização deste novo projeto, o agente poderá executar migrations, consultas de verificação e advisors automaticamente via MCP).*

## 3. Ativar Login com Google (Opcional para dev imediato)
Em `Authentication -> URL Configuration`:
- Adicione `controleasy://auth/callback` em **Redirect URLs**.
- Em `Authentication -> Providers -> Google`, ative o provedor com seu Client ID e Client Secret do Google Cloud.
