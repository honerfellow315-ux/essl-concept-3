import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MoreHorizontal, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { DataTable } from "@/components/admin/data-table";
import { Field } from "@/components/admin/field";
import { AdminPageHeader } from "@/components/admin/page-header";
import { RequireRole } from "@/components/admin/require-role";
import { StatusBadge } from "@/components/admin/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { logActivity } from "@/lib/cms/api";
import { useAuth } from "@/lib/cms/auth";
import type { Role } from "@/lib/cms/types";
import {
  changeUserRole,
  deleteUser,
  inviteUser,
  listUsers,
  resendInvite,
  setUserActive,
  type StaffMember,
} from "@/lib/cms/users.functions";
import { supabase } from "@/lib/supabase/client";

export const Route = createFileRoute("/admin/users")({
  head: () => ({ meta: [{ name: "robots", content: "noindex,nofollow" }] }),
  component: UsersPage,
});

const ROLE_LABELS: Record<Role, string> = { super_admin: "Super Admin", editor: "Editor" };

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  return token;
}

const inviteRedirect = () => `${window.location.origin}/admin/reset-password`;

/** The user change has already succeeded, so a logging failure is only reported to the console. */
async function log(action: string, userId: string, summary: string) {
  try {
    await logActivity({ action, entity: "profiles", entityId: userId, summary });
  } catch (error) {
    console.error("Activity log failed", error);
  }
}

type UserAction =
  | { kind: "role"; user: StaffMember; role: Role }
  | { kind: "active"; user: StaffMember; active: boolean }
  | { kind: "delete"; user: StaffMember }
  | { kind: "resend"; user: StaffMember };

async function runAction(action: UserAction): Promise<string> {
  const accessToken = await getAccessToken();
  const userId = action.user.id;
  switch (action.kind) {
    case "role": {
      const result = await changeUserRole({ data: { accessToken, userId, role: action.role } });
      const summary = `Changed role of ${result.email} to ${ROLE_LABELS[action.role]}`;
      await log("update", userId, summary);
      return summary;
    }
    case "active": {
      const result = await setUserActive({
        data: { accessToken, userId, active: action.active },
      });
      const summary = `${action.active ? "Reactivated" : "Deactivated"} ${result.email}`;
      await log("update", userId, summary);
      return summary;
    }
    case "delete": {
      const result = await deleteUser({ data: { accessToken, userId } });
      const summary = `Deleted user ${result.email}`;
      await log("delete", userId, summary);
      return summary;
    }
    case "resend": {
      const result = await resendInvite({
        data: { accessToken, userId, redirectTo: inviteRedirect() },
      });
      const summary = `Resent invite to ${result.email}`;
      await log("update", userId, summary);
      return summary;
    }
  }
}

function confirmCopy(action: UserAction) {
  const who = action.user.full_name || action.user.email;
  if (action.kind === "delete") {
    return {
      title: `Delete ${who}?`,
      description: "The account is removed permanently. Activity history is kept.",
      confirmLabel: "Delete user",
      destructive: true,
    };
  }
  if (action.kind === "active") {
    return action.active
      ? {
          title: `Reactivate ${who}?`,
          description: "They will be able to sign in again.",
          confirmLabel: "Reactivate",
          destructive: false,
        }
      : {
          title: `Deactivate ${who}?`,
          description: "They lose access to the admin panel until reactivated.",
          confirmLabel: "Deactivate",
          destructive: true,
        };
  }
  const role = action.kind === "role" ? action.role : action.user.role;
  return {
    title: `Make ${who} ${ROLE_LABELS[role]}?`,
    description:
      role === "super_admin"
        ? "Super Admins have full access, including users and settings."
        : "Editors can only manage content and enquiries.",
    confirmLabel: "Change role",
    destructive: false,
  };
}

function UsersPage() {
  return (
    <RequireRole role="super_admin">
      <UsersScreen />
    </RequireRole>
  );
}

function UsersScreen() {
  const { user: me } = useAuth();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [confirming, setConfirming] = useState<UserAction | null>(null);

  const users = useQuery({
    queryKey: ["staff-users"],
    queryFn: async () => listUsers({ data: { accessToken: await getAccessToken() } }),
  });

  const action = useMutation({
    mutationFn: runAction,
    onSuccess: (message) => toast.success(message),
    onError: (error) => toast.error(error.message),
    onSettled: () => users.refetch(),
  });

  const copy = confirming ? confirmCopy(confirming) : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Users & roles"
        description="Invite staff and control what they can access."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" /> Invite user
          </Button>
        }
      />

      {users.error ? (
        <Alert variant="destructive">
          <AlertTitle>Users could not be loaded</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{users.error.message}</p>
            <Button variant="outline" size="sm" onClick={() => void users.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <DataTable<StaffMember>
          loading={users.isPending}
          rows={users.data ?? []}
          emptyTitle="No users yet"
          emptyText="Invite a colleague to get started."
          columns={[
            {
              key: "name",
              header: "Name",
              render: (row) => (
                <span className="font-medium">
                  {row.full_name || "—"}
                  {row.id === me?.id ? <span className="text-slate-500"> (you)</span> : null}
                </span>
              ),
            },
            { key: "email", header: "Email" },
            { key: "role", header: "Role", render: (row) => ROLE_LABELS[row.role] },
            {
              key: "is_active",
              header: "Status",
              render: (row) => (
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={row.is_active ? "active" : "disabled"} />
                  {row.invite_pending ? (
                    <span className="text-xs text-slate-500">Invite pending</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: "last_sign_in_at",
              header: "Last sign-in",
              render: (row) =>
                row.last_sign_in_at
                  ? new Date(row.last_sign_in_at).toLocaleString("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "Never",
            },
            {
              key: "actions",
              header: "",
              className: "text-right",
              render: (row) => (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={action.isPending}
                      aria-label={`Actions for ${row.email}`}
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {row.invite_pending && row.is_active ? (
                      <DropdownMenuItem
                        onSelect={() => action.mutate({ kind: "resend", user: row })}
                      >
                        Resend invite
                      </DropdownMenuItem>
                    ) : null}
                    {row.id === me?.id ? (
                      <DropdownMenuItem disabled>
                        You cannot change your own access
                      </DropdownMenuItem>
                    ) : (
                      <>
                        <DropdownMenuItem
                          onSelect={() =>
                            setConfirming({
                              kind: "role",
                              user: row,
                              role: row.role === "editor" ? "super_admin" : "editor",
                            })
                          }
                        >
                          Make {ROLE_LABELS[row.role === "editor" ? "super_admin" : "editor"]}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            setConfirming({ kind: "active", user: row, active: !row.is_active })
                          }
                        >
                          {row.is_active ? "Deactivate" : "Reactivate"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-red-600"
                          onSelect={() => setConfirming({ kind: "delete", user: row })}
                        >
                          Delete user
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
            },
          ]}
        />
      )}

      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvited={() => void users.refetch()}
      />

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        title={copy?.title ?? ""}
        description={copy?.description ?? ""}
        confirmLabel={copy?.confirmLabel ?? "Confirm"}
        destructive={copy?.destructive ?? false}
        onConfirm={() => {
          if (confirming) action.mutate(confirming);
          setConfirming(null);
        }}
      />
    </div>
  );
}

const inviteSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the person's name").max(120),
  email: z.string().trim().pipe(z.email("Enter a valid email address")),
  role: z.enum(["super_admin", "editor"]),
});
type InviteValues = z.infer<typeof inviteSchema>;

function InviteDialog(props: {
  open: boolean;
  onOpenChange(open: boolean): void;
  onInvited(): void;
}) {
  const form = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { fullName: "", email: "", role: "editor" },
  });
  const { errors } = form.formState;

  const invite = useMutation({
    mutationFn: async (values: InviteValues) => {
      const accessToken = await getAccessToken();
      const result = await inviteUser({
        data: { ...values, accessToken, redirectTo: inviteRedirect() },
      });
      await log("create", result.id, `Invited ${result.email} as ${ROLE_LABELS[values.role]}`);
      return result;
    },
    onSuccess: (result) => {
      toast.success(`Invite sent to ${result.email}`);
      form.reset();
      props.onOpenChange(false);
      props.onInvited();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite user</DialogTitle>
          <DialogDescription>
            They receive an email with a link to set a password.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="space-y-4"
          onSubmit={form.handleSubmit((values) => invite.mutate(values))}
        >
          <Field
            label="Full name"
            {...(errors.fullName?.message ? { error: errors.fullName.message } : {})}
          >
            <Input aria-label="Full name" autoComplete="off" {...form.register("fullName")} />
          </Field>
          <Field label="Email" {...(errors.email?.message ? { error: errors.email.message } : {})}>
            <Input aria-label="Email" type="email" autoComplete="off" {...form.register("email")} />
          </Field>
          <Field label="Role" hint="Editors cannot access users, settings or system pages.">
            <Select
              value={form.watch("role")}
              onValueChange={(value) => form.setValue("role", value as Role)}
            >
              <SelectTrigger aria-label="Role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">{ROLE_LABELS.editor}</SelectItem>
                <SelectItem value="super_admin">{ROLE_LABELS.super_admin}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => props.onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={invite.isPending}>
              {invite.isPending ? "Sending…" : "Send invite"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
