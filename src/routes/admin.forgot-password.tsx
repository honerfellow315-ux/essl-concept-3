import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getErrorMessage } from "@/lib/cms/api";
import { AuthShell } from "@/lib/cms/auth";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset password | ESSL Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ForgotPasswordPage,
});

const schema = z.object({ email: z.email("Enter a valid email address") });
type FormValues = z.infer<typeof schema>;

function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = async (values: FormValues) => {
    setFormError(null);
    const email = values.email.trim();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin/reset-password`,
    });
    if (error) {
      setFormError(getErrorMessage(error, "We could not send the reset link. Please try again."));
      return;
    }
    // Same message whether or not the address exists, so accounts cannot be probed.
    setSentTo(email);
  };

  const backLink = (
    <Link
      to="/admin/login"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0b7f98] hover:underline"
    >
      <ArrowLeft size={14} /> Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthShell title="Check your email">
        <div className="space-y-4">
          <div className="flex gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>
              If an admin account exists for <strong>{sentTo}</strong>, a password reset link is on
              its way. The link expires after a short time.
            </p>
          </div>
          {backLink}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we will send you a link to set a new one."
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

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full bg-[#101b3d] text-white hover:bg-[#0a1128]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin" size={16} /> Sending…
            </>
          ) : (
            "Send reset link"
          )}
        </Button>
        {backLink}
      </form>
    </AuthShell>
  );
}
