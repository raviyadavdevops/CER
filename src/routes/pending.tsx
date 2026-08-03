import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Leaf, Clock, XCircle, LogOut, RefreshCw, Loader2 } from "lucide-react";

export const Route = createFileRoute("/pending")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
  },
  component: PendingPage,
});

type Status = "pending" | "approved" | "rejected" | "unknown";

function PendingPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("unknown");
  const [note, setNote] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  const refresh = async () => {
    setChecking(true);
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) {
      navigate({ to: "/auth" });
      return;
    }
    const uid = sess.session.user.id;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("status, review_note").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    const s = (profile as { status?: Status } | null)?.status ?? "unknown";
    setNote((profile as { review_note?: string | null } | null)?.review_note ?? null);
    // Approved AND role granted -> let them into the portal.
    if (s === "approved" && (roles?.length ?? 0) > 0) {
      navigate({ to: "/dashboard" });
      return;
    }
    setStatus(s);
    setChecking(false);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  const rejected = status === "rejected";

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Leaf className="h-6 w-6" />
        </div>

        {checking ? (
          <div className="mt-8 flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Checking your account status…
          </div>
        ) : rejected ? (
          <>
            <div className="mt-6 flex justify-center">
              <XCircle className="h-10 w-10 text-destructive" />
            </div>
            <h1 className="mt-4 text-xl font-semibold text-foreground">
              Registration not approved
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              An administrator has reviewed and declined your access request.
            </p>
            {note && (
              <p className="mt-3 rounded-md bg-muted p-3 text-left text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Reason: </span>
                {note}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="mt-6 flex justify-center">
              <Clock className="h-10 w-10 text-primary" />
            </div>
            <h1 className="mt-4 text-xl font-semibold text-foreground">Awaiting approval</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your account has been created and is pending review by an administrator. You'll get
              access as soon as it's approved.
            </p>
          </>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {!rejected && (
            <Button variant="outline" onClick={refresh} disabled={checking} className="gap-2">
              <RefreshCw className="h-4 w-4" /> Check again
            </Button>
          )}
          <Button variant="ghost" onClick={signOut} className="gap-2">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
