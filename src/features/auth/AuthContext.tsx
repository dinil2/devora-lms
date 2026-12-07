import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/shared/lib/supabase';
import type { Profile, StudentRecord, Tenant } from '@/shared/lib/database.types';
import { setAppLanguage } from '@/i18n';

const SESSION_TOKEN_KEY = 'devora_active_session_token';

function getOrCreateSessionToken(): string {
  let token = sessionStorage.getItem(SESSION_TOKEN_KEY);
  if (!token) {
    token = crypto.randomUUID();
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  }
  return token;
}

export function getActiveSessionToken(): string {
  return getOrCreateSessionToken();
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  student: StudentRecord | null;
  tenant: Tenant | null;
  loading: boolean;
  sessionReplaced: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearSessionReplaced: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionReplaced, setSessionReplaced] = useState(false);

  const loadUserContext = useCallback(async (uid: string) => {
    const { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle<Profile>();

    setProfile(prof ?? null);

    if (prof?.preferred_language) {
      setAppLanguage(prof.preferred_language);
    }

    if (prof?.tenant_id) {
      const { data: tData } = await supabase
        .from('tenants')
        .select('*')
        .eq('id', prof.tenant_id)
        .maybeSingle<Tenant>();
      setTenant(tData ?? null);
      if (tData?.accent_color) {
        document.documentElement.style.setProperty('--tenant-accent', tData.accent_color);
      }
    } else {
      setTenant(null);
    }

    if (prof?.role === 'student') {
      const { data: sData } = await supabase
        .from('students')
        .select('*')
        .eq('id', uid)
        .maybeSingle<StudentRecord>();
      setStudent(sData ?? null);
    } else {
      setStudent(null);
    }
  }, []);

  const registerDeviceSession = useCallback(async (action: 'register' | 'heartbeat') => {
    const token = getOrCreateSessionToken();
    try {
      const { data, error } = await supabase.functions.invoke('manage-session', {
        body: {
          action,
          sessionToken: token,
          deviceLabel: navigator.userAgent.includes('Android')
            ? 'Android Phone'
            : navigator.userAgent.includes('iPhone')
              ? 'iPhone'
              : 'Web Browser',
        },
      });
      if (!error && data && data.valid === false && data.reason === 'SESSION_REPLACED') {
        setSessionReplaced(true);
        await supabase.auth.signOut();
      }
    } catch {
      // Non-fatal if offline; playback function enforces session server-side too
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await loadUserContext(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadUserContext(nextSession.user.id);
      } else {
        setProfile(null);
        setStudent(null);
        setTenant(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  // Periodic heartbeat for students (single active session enforcement)
  useEffect(() => {
    if (!session?.user || profile?.role !== 'student') return;
    const interval = window.setInterval(() => {
      void registerDeviceSession('heartbeat');
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [session?.user, profile?.role, registerDeviceSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setSessionReplaced(false);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error || !data.user) {
        return { error: error?.message ?? 'Invalid email or password.' };
      }

      // Generate a fresh token for this login so older sessions are invalidated
      const freshToken = crypto.randomUUID();
      sessionStorage.setItem(SESSION_TOKEN_KEY, freshToken);
      await loadUserContext(data.user.id);
      void registerDeviceSession('register');
      return { error: null };
    },
    [loadUserContext, registerDeviceSession]
  );

  const signOut = useCallback(async () => {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    await supabase.auth.signOut();
    setProfile(null);
    setStudent(null);
    setTenant(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session?.user) {
      await loadUserContext(session.user.id);
    }
  }, [session?.user, loadUserContext]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        student,
        tenant,
        loading,
        sessionReplaced,
        signIn,
        signOut,
        refreshProfile,
        clearSessionReplaced: () => setSessionReplaced(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
