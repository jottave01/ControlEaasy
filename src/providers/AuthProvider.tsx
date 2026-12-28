import type { Session, User } from '@supabase/supabase-js';
import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { Household, Profile, Subscription } from '@/types/database';
import { getTrialRemainingInfo } from '@/utils/format';

WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  isReady: boolean;
  isConfigured: boolean;
  isAuthenticated: boolean;
  isPreviewSession: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  household: Household | null;
  subscription: Subscription | null;
  hasPremiumAccess: boolean;
  trialLabel: string;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<{ error?: string; needsEmailConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ error?: string }>;
  enterLocalPreview: () => void;
  signOut: () => Promise<void>;
  refreshAccountContext: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Confira os dados e tente novamente.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail através do link enviado para sua caixa de entrada.';
  }
  if (lower.includes('user already registered')) {
    return 'Este e-mail já possui cadastro. Faça login ou recupere sua senha.';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha deve ter pelo menos 6 caracteres.';
  }
  if (lower.includes('rate limit')) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
  }
  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [isPreviewSession, setIsPreviewSession] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [household, setHousehold] = useState<Household | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);

  const loadUserContext = useCallback(async (userId: string) => {
    if (!isSupabaseConfigured) return;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    const typedProfile = (profileData as Profile | null) ?? null;
    setProfile(typedProfile);

    let householdId = typedProfile?.active_household_id ?? null;

    if (!householdId) {
      const { data: membership } = await supabase
        .from('household_members')
        .select('household_id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();
      householdId = (membership as { household_id: string } | null)?.household_id ?? null;
    }

    if (householdId) {
      const [{ data: householdData }, { data: subData }] = await Promise.all([
        supabase.from('households').select('*').eq('id', householdId).maybeSingle(),
        supabase
          .from('subscriptions')
          .select('*')
          .eq('household_id', householdId)
          .maybeSingle(),
      ]);

      setHousehold((householdData as Household | null) ?? null);
      setSubscription((subData as Subscription | null) ?? null);
    } else {
      setHousehold(null);
      setSubscription(null);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        if (data.session?.user?.id) {
          await loadUserContext(data.session.user.id);
        }
      })
      .finally(() => {
        if (mounted) setIsReady(true);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user?.id) {
          await loadUserContext(nextSession.user.id);
        } else {
          setProfile(null);
          setHousehold(null);
          setSubscription(null);
        }
      },
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Configure EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env para autenticar no Supabase.',
      };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      return { error: translateAuthError(error.message) };
    }
    return {};
  }, []);

  const signUpWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      if (!isSupabaseConfigured) {
        return {
          error:
            'Configure EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env para criar sua conta no Supabase.',
        };
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (error) {
        return { error: translateAuthError(error.message) };
      }

      const needsEmailConfirmation = Boolean(data.user && !data.session);
      return { needsEmailConfirmation };
    },
    [],
  );

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Configure EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env para usar o login com Google.',
      };
    }

    const redirectTo = makeRedirectUri({
      scheme: 'controleasy',
      path: 'auth/callback',
    });

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      return error ? { error: translateAuthError(error.message) } : {};
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data?.url) {
      return {
        error: translateAuthError(error?.message ?? 'Não foi possível iniciar o login com Google.'),
      };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return {};
    }

    const parsedUrl = new URL(result.url);
    const code = parsedUrl.searchParams.get('code');
    if (code) {
      const { error: codeError } = await supabase.auth.exchangeCodeForSession(code);
      if (codeError) {
        return { error: translateAuthError(codeError.message) };
      }
      return {};
    }

    // Fallback para fluxo implícito (#access_token=...&refresh_token=...)
    const hashParams = new URLSearchParams(parsedUrl.hash.replace(/^#/, ''));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    if (accessToken && refreshToken) {
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionError) {
        return { error: translateAuthError(sessionError.message) };
      }
    }

    return {};
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Configure EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env para recuperar a senha.',
      };
    }
    const redirectTo = makeRedirectUri({
      scheme: 'controleasy',
      path: 'auth/callback',
    });
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo },
    );
    if (error) {
      return { error: translateAuthError(error.message) };
    }
    return {};
  }, []);

  const enterLocalPreview = useCallback(() => {
    if (isSupabaseConfigured) return;
    const trialEnds = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    setProfile({
      id: 'preview-user',
      full_name: 'Visitante ControlEasy',
      email: 'demo@controleasy.app',
      avatar_url: null,
      active_household_id: 'preview-household',
      created_at: nowIso,
      updated_at: nowIso,
    });
    setHousehold({
      id: 'preview-household',
      name: 'Meu Controle',
      owner_id: 'preview-user',
      created_at: nowIso,
      updated_at: nowIso,
    });
    setSubscription({
      id: 'preview-sub',
      household_id: 'preview-household',
      plan_code: 'free',
      status: 'trialing',
      trial_starts_at: nowIso,
      trial_ends_at: trialEnds,
      current_period_end: null,
      payment_method: null,
      mp_preapproval_id: null,
      mp_last_payment_id: null,
      created_at: nowIso,
      updated_at: nowIso,
    });
    setIsPreviewSession(true);
  }, []);

  const signOut = useCallback(async () => {
    setIsPreviewSession(false);
    setProfile(null);
    setHousehold(null);
    setSubscription(null);
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
  }, []);

  const currentUserId = session?.user?.id;

  const refreshAccountContext = useCallback(async () => {
    if (currentUserId) {
      await loadUserContext(currentUserId);
    }
  }, [currentUserId, loadUserContext]);

  const trialInfo = useMemo(
    () => getTrialRemainingInfo(subscription?.trial_ends_at),
    [subscription?.trial_ends_at],
  );

  const hasPremiumAccess = useMemo(() => {
    if (!subscription) return true; // Durante criação inicial
    if (subscription.plan_code === 'premium' && subscription.status === 'active') {
      return true;
    }
    return trialInfo.isActive;
  }, [subscription, trialInfo.isActive]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isReady,
      isConfigured: isSupabaseConfigured,
      isAuthenticated: Boolean(session?.user) || isPreviewSession,
      isPreviewSession,
      session,
      user: session?.user ?? null,
      profile,
      household,
      subscription,
      hasPremiumAccess,
      trialLabel:
        subscription?.plan_code === 'premium' && subscription?.status === 'active'
          ? 'Plano Premium Ativo'
          : trialInfo.label,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      enterLocalPreview,
      signOut,
      refreshAccountContext,
    }),
    [
      enterLocalPreview,
      hasPremiumAccess,
      household,
      isPreviewSession,
      isReady,
      profile,
      refreshAccountContext,
      sendPasswordReset,
      session,
      signInWithEmail,
      signInWithGoogle,
      signOut,
      signUpWithEmail,
      subscription,
      trialInfo.label,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de <AuthProvider>');
  }
  return ctx;
}
