import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  changeStaffRole,
  inviteStaff,
  listStaff,
  removeStaff,
  requireSuperAdmin,
  resendStaffInvite,
  setStaffActive,
} from "@/lib/cms/users.server";

export type { StaffMember } from "@/lib/cms/users.server";

const auth = z.object({ accessToken: z.string().min(1) });
const target = auth.extend({ userId: z.uuid() });
const role = z.enum(["super_admin", "editor"]);
const redirectTo = z.url({ protocol: /^https?$/ });

export const listUsers = createServerFn({ method: "POST" })
  .validator(auth)
  .handler(async ({ data }) => listStaff(await requireSuperAdmin(data.accessToken)));

export const inviteUser = createServerFn({ method: "POST" })
  .validator(
    auth.extend({
      email: z.email(),
      fullName: z.string().trim().min(1).max(120),
      role,
      redirectTo,
    }),
  )
  .handler(async ({ data }) => inviteStaff(await requireSuperAdmin(data.accessToken), data));

export const resendInvite = createServerFn({ method: "POST" })
  .validator(target.extend({ redirectTo }))
  .handler(async ({ data }) =>
    resendStaffInvite(await requireSuperAdmin(data.accessToken), data.userId, data.redirectTo),
  );

export const changeUserRole = createServerFn({ method: "POST" })
  .validator(target.extend({ role }))
  .handler(async ({ data }) =>
    changeStaffRole(await requireSuperAdmin(data.accessToken), data.userId, data.role),
  );

export const setUserActive = createServerFn({ method: "POST" })
  .validator(target.extend({ active: z.boolean() }))
  .handler(async ({ data }) =>
    setStaffActive(await requireSuperAdmin(data.accessToken), data.userId, data.active),
  );

export const deleteUser = createServerFn({ method: "POST" })
  .validator(target)
  .handler(async ({ data }) => removeStaff(await requireSuperAdmin(data.accessToken), data.userId));
