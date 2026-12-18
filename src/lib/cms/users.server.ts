import type { SupabaseClient } from "@supabase/supabase-js";

import type { ProfileRow, Role } from "@/lib/cms/types";
import { getServiceClient } from "@/lib/supabase/server";

export interface StaffMember {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  last_sign_in_at: string | null;
  invite_pending: boolean;
}

/** Roughly 100 years: Supabase has no "forever" ban. */
const BAN_FOREVER = "876000h";

export interface AdminContext {
  db: SupabaseClient;
  actorId: string;
}

/** Verifies the caller's JWT and that it belongs to an active super admin. */
export async function requireSuperAdmin(accessToken: string): Promise<AdminContext> {
  const db = getServiceClient();
  const { data, error } = await db.auth.getUser(accessToken);
  if (error || !data.user) throw new Error("Your session has expired. Please sign in again.");

  const profile = await db
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profile.error) throw new Error(profile.error.message);
  if (profile.data?.role !== "super_admin" || !profile.data.is_active) {
    throw new Error("Only an active Super Admin can manage users.");
  }
  return { db, actorId: data.user.id };
}

async function getProfile(db: SupabaseClient, userId: string): Promise<ProfileRow> {
  const { data, error } = await db.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("User not found.");
  return data as ProfileRow;
}

async function countActiveSuperAdmins(db: SupabaseClient): Promise<number> {
  const { count, error } = await db
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "super_admin")
    .eq("is_active", true);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Applies a role/active change while keeping at least one active super admin.
 * The count is checked again after the write, so two admins demoting each other
 * at the same moment cannot leave the system without one.
 */
async function updateProfileGuarded(
  { db, actorId }: AdminContext,
  target: ProfileRow,
  patch: Partial<Pick<ProfileRow, "role" | "is_active">>,
): Promise<void> {
  if (target.id === actorId) throw new Error("You cannot change your own role or access.");

  const next = { ...target, ...patch };
  const losesSuperAdmin =
    target.role === "super_admin" &&
    target.is_active &&
    !(next.role === "super_admin" && next.is_active);
  const lastAdminError = "At least one active Super Admin is required.";

  if (losesSuperAdmin && (await countActiveSuperAdmins(db)) <= 1) throw new Error(lastAdminError);

  const { error } = await db.from("profiles").update(patch).eq("id", target.id);
  if (error) throw new Error(error.message);

  if (losesSuperAdmin && (await countActiveSuperAdmins(db)) === 0) {
    await db
      .from("profiles")
      .update({ role: target.role, is_active: target.is_active })
      .eq("id", target.id);
    throw new Error(lastAdminError);
  }
}

export async function listStaff({ db }: AdminContext): Promise<StaffMember[]> {
  const { data, error } = await db.from("profiles").select("*").order("created_at");
  if (error) throw new Error(error.message);

  const authUsers = new Map<string, { lastSignIn: string | null; pending: boolean }>();
  const perPage = 1000;
  for (let page = 1; ; page += 1) {
    const result = await db.auth.admin.listUsers({ page, perPage });
    if (result.error) throw new Error(result.error.message);
    for (const user of result.data.users) {
      authUsers.set(user.id, {
        lastSignIn: user.last_sign_in_at ?? null,
        pending: Boolean(user.invited_at) && !user.email_confirmed_at,
      });
    }
    if (result.data.users.length < perPage) break;
  }

  return (data as ProfileRow[]).map((profile) => ({
    id: profile.id,
    email: profile.email ?? "",
    full_name: profile.full_name ?? "",
    role: profile.role,
    is_active: profile.is_active,
    last_sign_in_at: authUsers.get(profile.id)?.lastSignIn ?? null,
    invite_pending: authUsers.get(profile.id)?.pending ?? false,
  }));
}

export async function inviteStaff(
  { db }: AdminContext,
  input: { email: string; fullName: string; role: Role; redirectTo: string },
): Promise<{ id: string; email: string }> {
  const email = input.email.trim().toLowerCase();

  const existing = await db.from("profiles").select("id").eq("email", email).limit(1);
  if (existing.error) throw new Error(existing.error.message);
  if (existing.data.length > 0) throw new Error("A user with this email already exists.");

  const invite = await db.auth.admin.inviteUserByEmail(email, {
    data: { full_name: input.fullName },
    redirectTo: input.redirectTo,
  });
  if (invite.error) throw new Error(invite.error.message);
  const id = invite.data.user.id;

  const { error } = await db
    .from("profiles")
    .upsert(
      { id, email, full_name: input.fullName, role: input.role, is_active: true },
      { onConflict: "id" },
    );
  if (error) {
    // Do not leave behind an account with the wrong role.
    await db.auth.admin.deleteUser(id);
    throw new Error(error.message);
  }
  return { id, email };
}

export async function resendStaffInvite(
  { db }: AdminContext,
  userId: string,
  redirectTo: string,
): Promise<{ id: string; email: string }> {
  const profile = await getProfile(db, userId);
  if (!profile.is_active) throw new Error("Reactivate this user before resending the invite.");

  const found = await db.auth.admin.getUserById(userId);
  if (found.error) throw new Error(found.error.message);
  const email = found.data.user.email;
  if (!email) throw new Error("This account has no email address.");
  if (found.data.user.email_confirmed_at) {
    throw new Error("This user has already accepted the invite. Use 'Forgot password' instead.");
  }

  const invite = await db.auth.admin.inviteUserByEmail(email, {
    data: { full_name: profile.full_name ?? "" },
    redirectTo,
  });
  if (invite.error) throw new Error(invite.error.message);
  return { id: userId, email };
}

export async function changeStaffRole(
  context: AdminContext,
  userId: string,
  role: Role,
): Promise<{ email: string; previousRole: Role }> {
  const target = await getProfile(context.db, userId);
  await updateProfileGuarded(context, target, { role });
  return { email: target.email ?? userId, previousRole: target.role };
}

export async function setStaffActive(
  context: AdminContext,
  userId: string,
  active: boolean,
): Promise<{ email: string }> {
  const target = await getProfile(context.db, userId);
  await updateProfileGuarded(context, target, { is_active: active });

  // Banning also stops the account from refreshing an existing session.
  const { error } = await context.db.auth.admin.updateUserById(userId, {
    ban_duration: active ? "none" : BAN_FOREVER,
  });
  if (error) {
    await context.db.from("profiles").update({ is_active: target.is_active }).eq("id", userId);
    throw new Error(error.message);
  }
  return { email: target.email ?? userId };
}

export async function removeStaff(
  context: AdminContext,
  userId: string,
): Promise<{ email: string }> {
  const { db, actorId } = context;
  if (userId === actorId) throw new Error("You cannot delete your own account.");
  const target = await getProfile(db, userId);

  // Demote first so deletion goes through the same last-super-admin guard.
  if (target.role === "super_admin") {
    await updateProfileGuarded(context, target, { role: "editor" });
  }
  const restoreRole = () => db.from("profiles").update({ role: target.role }).eq("id", userId);

  const unassign = await db
    .from("enquiries")
    .update({ assigned_to: null })
    .eq("assigned_to", userId);
  if (unassign.error) {
    await restoreRole();
    throw new Error(unassign.error.message);
  }

  const removed = await db.from("profiles").delete().eq("id", userId);
  if (removed.error) {
    await restoreRole();
    throw new Error(
      "This user is linked to existing records and cannot be deleted. Deactivate them instead.",
    );
  }

  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) {
    await db.from("profiles").upsert(target, { onConflict: "id" });
    throw new Error(`Could not delete the account: ${error.message}`);
  }
  return { email: target.email ?? userId };
}
