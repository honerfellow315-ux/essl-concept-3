import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, useAuth } from "@/lib/cms/auth";
import { getErrorMessage } from "@/lib/cms/api";

export const Route = createFileRoute("/admin/login")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => {
    const redirect = search["redirect"];
    return { redirect: typeof redirect === "string" ? redirect : undefined };
  },
  head: () => ({
    meta: [{ title: "Sign in | ESSL Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: LoginPage,
});

const schema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type FormValues = z.infer<typeof schema>;

/** Only allow redirects back into the admin area (prevents open redirects). */
function safeRedirect(value: string | undefined): string {
  if (!value || !value.startsWith("/admin") || value.startsWith("//")) return "/admin";
  if (/^\/admin\/(login|forgot-password|reset-password)(\/|\?|#|$)/.test(value)) return "/admin";
  return value;
}

function LoginPage() {
  const { redirect } = Route.useSearch();
  const router = useRouter();
  const { signIn, user, profile, loading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const redirected = useRef(false);
  const target = safeRedirect(redirect);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const goToTarget = () => {
    if (redirected.current) return;
    redirected.current = true;
    router.history.push(target);
  };

  // Already signed in (e.g. opened /admin/login with a live session).
  useEffect(() => {
    if (!loading && user && profile) goToTarget();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, profile]);

  const onSubmit = async (values: FormValues) => {
    setFormError(null);
    try {
      await signIn(values.email.trim(), values.password);
      goToTarget();
    } catch (e) {
      setFormError(getErrorMessage(e, "Sign in failed. Please try again."));
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Use your ESSL admin account to manage the website.">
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
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@esslondon.co.uk"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
          {errors.email ? (
            <p id="email-error" className="text-sm text-red-600">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              to="/admin/forgot-password"
              className="text-sm font-medium text-[#0b7f98] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              className="pr-11"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "password-error" : undefined}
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
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full bg-[#101b3d] text-white hover:bg-[#0a1128]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" size={16} /> Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
