import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";

import { logActivity } from "@/lib/cms/api";
import type { ProfileRow, Role } from "@/lib/cms/types";
import { supabase } from "@/lib/supabase/client";

type AuthContextValue = {
  user: User | null;
  profile: ProfileRow | null;
  role: Role | null;
  loading: boolean;
  isSuperAdmin: boolean;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const DEACTIVATED_MESSAGE = "Your account has been deactivated. Please contact a super admin.";
const NO_ACCESS_MESSAGE = "This account does not have admin access. Please contact a super admin.";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profileFor, setProfileFor] = useState<string | null>(null);
  const signingIn = useRef(false);

  // Session: initial load + subscription.
  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setSessionReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const next = session?.user ?? null;
      // Keep the same object when only the token refreshed, to avoid needless re-renders.
      setUser((prev) => (prev && next && prev.id === next.id ? prev : next));
      setSessionReady(true);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Profile: (re)load whenever the signed-in user changes. Disabled users are signed out at once.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setProfileFor(null);
      return;
    }
    let active = true;

    void (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (!active) return;

      let failure: string | null = null;
      if (error) failure = "We could not verify your account. Please sign in again.";
      else if (!data) failure = NO_ACCESS_MESSAGE;
      else if (!(data as ProfileRow).is_active) failure = DEACTIVATED_MESSAGE;

      if (failure) {
        if (!signingIn.current) toast.error(failure);
        await supabase.auth.signOut();
        return;
      }
      setProfile(data as ProfileRow);
      setProfileFor(userId);
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  const signIn = useCallback(async (email: string, password: string) => {
    signingIn.current = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw new Error(
          /invalid login credentials/i.test(error.message)
            ? "Incorrect email or password."
            : error.message,
        );
      }

      const { data: row, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profileError || !row) {
        await supabase.auth.signOut();
        throw new Error(
          profileError ? "We could not verify your account. Please try again." : NO_ACCESS_MESSAGE,
        );
      }
      if (!(row as ProfileRow).is_active) {
        await supabase.auth.signOut();
        throw new Error(DEACTIVATED_MESSAGE);
      }

      setUser(data.user);
      setProfile(row as ProfileRow);
      setProfileFor(data.user.id);
      await logActivity({
        action: "login",
        entity: "profiles",
        entityId: data.user.id,
        summary: `${data.user.email ?? email} signed in`,
      });
    } finally {
      signingIn.current = false;
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setProfileFor(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const role = profile?.role ?? null;
    return {
      user,
      profile,
      role,
      loading: !sessionReady || (user !== null && profileFor !== user.id),
      isSuperAdmin: role === "super_admin",
      signIn,
      signOut,
    };
  }, [user, profile, profileFor, sessionReady, signIn, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}

/** Branded full-screen shell shared by the login, forgot-password and reset-password pages. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#0a1128] via-[#101b3d] to-[#0a1128] px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-[#21c7e9]/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-48 -left-32 h-[26rem] w-[26rem] rounded-full bg-[#21c7e9]/10 blur-3xl"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src="/images/brand/essl-emblem.png"
            alt="ESSL"
            className="h-20 w-auto object-contain"
          />
          <p className="mt-2 text-xs font-semibold tracking-[0.24em] text-[#21c7e9] uppercase">
            ESSL Admin
          </p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl shadow-black/40 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[#101b3d]">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-white/50">
          European Security Services (London) Limited. Authorised staff only.
        </p>
      </div>
    </div>
  );
}
