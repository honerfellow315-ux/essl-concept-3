import { useEffect, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getErrorMessage, logActivity } from "@/lib/cms/api";
import { AuthShell } from "@/lib/cms/auth";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password | ESSL Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ResetPasswordPage,
});

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters"),
    confirm: z.string().min(1, "Confirm your new password"),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords do not match",
  });
type FormValues = z.infer<typeof schema>;

type LinkState = "checking" | "ready" | "invalid";

/** Supabase reports expired/invalid links in the URL hash or query string. */
function readLinkError(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const search = new URLSearchParams(window.location.search);
  return params.get("error_description") ?? search.get("error_description");
}

function ResetPasswordPage() {
  const router = useRouter();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirm: "" },
  });

  // The recovery link signs the user in via the URL; wait briefly for that session to appear.
  useEffect(() => {
    let active = true;
    const urlError = readLinkError();
    if (urlError) {
      setLinkError(urlError.replace(/\+/g, " "));
      setLinkState("invalid");
      return;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        session &&
        (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")
      ) {
        setLinkState("ready");
      }
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) setLinkState("ready");
    });

    const timer = window.setTimeout(() => {
      if (active) setLinkState((s) => (s === "checking" ? "invalid" : s));
    }, 4000);

    return () => {
      active = false;
      window.clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  const onSubmit = async (values: FormValues) => {
    setFormError(null);
    const { data, error } = await supabase.auth.updateUser({ password: values.password });
    if (error) {
      setFormError(getErrorMessage(error, "We could not update your password. Please try again."));
      return;
    }
    void logActivity({
      action: "update",
      entity: "profiles",
      entityId: data.user?.id,
      summary: `${data.user?.email ?? "A user"} set a new password`,
    });
    toast.success("Password updated. You are now signed in.");
    router.history.push("/admin");
  };

  if (linkState === "checking") {
    return (
      <AuthShell title="Set a new password">
        <div className="flex items-center gap-2 text-sm text-slate-600" role="status">
          <Loader2 className="animate-spin" size={16} /> Verifying your reset link…
        </div>
      </AuthShell>
    );
  }

  if (linkState === "invalid") {
    return (
      <AuthShell title="Link not valid">
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
          >
            {linkError ?? "This password reset link is invalid or has expired."}
          </div>
          <Button asChild className="h-11 w-full bg-[#101b3d] text-white hover:bg-[#0a1128]">
            <Link to="/admin/forgot-password">Request a new link</Link>
          </Button>
          <Link
            to="/admin/login"
            className="block text-center text-sm font-medium text-[#0b7f98] hover:underline"
          >
            Back to sign in
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password you do not use anywhere else."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
          >
            {formError}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
              className="pr-11"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "password-error" : "password-hint"}
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-slate-500 hover:text-[#101b3d] focus-visible:ring-2 focus-visible:ring-[#21c7e9] focus-visible:outline-none"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password ? (
            <p id="password-error" className="text-sm text-red-600">
              {errors.password.message}
            </p>
          ) : (
            <p id="password-hint" className="text-xs text-slate-500">
              At least 8 characters.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input
            id="confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            aria-invalid={errors.confirm ? true : undefined}
            aria-describedby={errors.confirm ? "confirm-error" : undefined}
            {...register("confirm")}
          />
          {errors.confirm ? (
            <p id="confirm-error" className="text-sm text-red-600">
              {errors.confirm.message}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full bg-[#101b3d] text-white hover:bg-[#0a1128]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" size={16} /> Saving…
            </>
          ) : (
            "Update password"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
