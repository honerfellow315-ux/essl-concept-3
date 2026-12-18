import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/cms/auth";

export function RequireRole({ children }: { role: "super_admin"; children: ReactNode }) {
  const { loading, isSuperAdmin } = useAuth();
  if (loading) return <Skeleton className="h-40 w-full" />;
  if (!isSuperAdmin) {
    return (
      <div className="adm-card adm-empty">
        <Lock aria-hidden />
        <p className="font-medium">Access restricted</p>
        <p className="text-sm text-muted-foreground">Only a Super Admin can open this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
