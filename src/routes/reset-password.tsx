import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Leaf, Loader2, ArrowLeft, MailCheck } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // "request" = ask for a reset email; "update" = set a new password after
  // arriving from the emailed recovery link.
  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // Recovery token from the emailed link. We DON'T verify it on load — a link
  // scanner/prefetch that opens the page would then burn the single-use token.
  // Instead we verify it only when the user submits the new password (a scanner
  // won't fill in and submit the form), so the token survives until real use.
  const [tokenHash, setTokenHash] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const th = params.get("token_hash");
    const type = params.get("type");
    if (th && type === "recovery") {
      setTokenHash(th);
      setMode("update");
    }

    // Fallback for older hash-style links: supabase parses the URL hash and
    // fires PASSWORD_RECOVERY (a session already exists, so no token to verify).
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("update");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    setSent(true);
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    if (password !== confirm) return toast.error("Passwords do not match");
    setLoading(true);
    // Consume the recovery token now (establishes a short-lived session).
    if (tokenHash) {
      const { error: vErr } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "recovery",
      });
      if (vErr) {
        setLoading(false);
        toast.error("This reset link is invalid or has expired. Please request a new one.");
        setTokenHash(null);
        setMode("request");
        return;
      }
    }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Password updated — please sign in.");
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 shadow-sm">
        <Link to="/" className="mb-6 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Leaf className="h-5 w-5" />
          </div>
          <div className="text-sm">
            <div className="font-semibold leading-tight">Haryana CER Portal</div>
            <div className="text-xs text-muted-foreground leading-tight">Government of Haryana</div>
          </div>
        </Link>

        {mode === "update" ? (
          <form onSubmit={updatePassword} className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose a new password for your account.
              </p>
            </div>
            <div>
              <Label>New password</Label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <Label>Confirm new password</Label>
              <Input
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Update password
            </Button>
          </form>
        ) : sent ? (
          <div className="text-center">
            <div className="mt-2 flex justify-center">
              <MailCheck className="h-10 w-10 text-primary" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Check your email</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              If an account exists for <span className="font-medium">{email}</span>, we've sent a
              link to reset your password.
            </p>
            <Button variant="outline" className="mt-6 gap-2" asChild>
              <Link to="/auth">
                <ArrowLeft className="h-4 w-4" /> Back to sign in
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={sendReset} className="space-y-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight">Reset your password</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter your email and we'll send you a link to set a new password.
              </p>
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button className="w-full" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Send reset link
            </Button>
            <Link
              to="/auth"
              className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" /> Back to sign in
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
