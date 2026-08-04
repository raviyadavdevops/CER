import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CER_DEPARTMENTS } from "@/lib/haryana";
import { toast } from "sonner";
import { Leaf, Loader2 } from "lucide-react";

type AuthMode = "signin" | "signup";

export const Route = createFileRoute("/auth")({
  // Read ?mode=signup so the landing-page "Register" / "Get started" links can
  // deep-link straight to the Create account tab. Absent/unknown = sign in.
  validateSearch: (search: Record<string, unknown>): { mode?: "signup" } =>
    search.mode === "signup" ? { mode: "signup" } : {},
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { mode } = Route.useSearch();
  const activeTab: AuthMode = mode === "signup" ? "signup" : "signin";
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  const setTab = (value: string) =>
    navigate({
      to: "/auth",
      search: value === "signup" ? { mode: "signup" } : {},
      replace: true,
    });

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-10">
        <div className="grid w-full gap-10 lg:grid-cols-2">
          <div className="hidden lg:flex flex-col justify-center">
            <Link to="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Leaf className="h-5 w-5" />
              </div>
              <div className="text-sm">
                <div className="font-semibold">Haryana CER Portal</div>
                <div className="text-xs text-muted-foreground">Government of Haryana</div>
              </div>
            </Link>
            <h1 className="mt-8 text-3xl font-bold tracking-tight">
              Manage CER projects with full transparency.
            </h1>
            <p className="mt-3 text-muted-foreground">
              Sign in as a Government Authority, a Business Proponent, or a Government Department to
              review projects assigned to your department.
            </p>
          </div>

          <div className="rounded-xl border bg-card p-6 shadow-sm">
            {/* Mobile-only brand + link home; the left column is hidden below lg. */}
            <Link to="/" className="mb-6 flex items-center gap-2 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Leaf className="h-5 w-5" />
              </div>
              <div className="text-sm">
                <div className="font-semibold leading-tight">Haryana CER Portal</div>
                <div className="text-xs text-muted-foreground leading-tight">
                  Government of Haryana
                </div>
              </div>
            </Link>

            <Tabs value={activeTab} onValueChange={setTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="mt-6">
                <SignInForm
                  loading={loading}
                  setLoading={setLoading}
                  onDone={() => navigate({ to: "/dashboard" })}
                />
              </TabsContent>

              <TabsContent value="signup" className="mt-6">
                <SignUpForm
                  loading={loading}
                  setLoading={setLoading}
                  onSwitchToSignin={() => setTab("signin")}
                />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignInForm({
  loading,
  setLoading,
  onDone,
}: {
  loading: boolean;
  setLoading: (b: boolean) => void;
  onDone: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Welcome back");
    onDone();
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label>Email</Label>
        <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <Label>Password</Label>
        <Input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button className="w-full" disabled={loading}>
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Sign in
      </Button>
      <Link
        to="/reset-password"
        className="block text-center text-sm text-muted-foreground hover:text-foreground"
      >
        Forgot your password?
      </Link>
    </form>
  );
}

type SignupRole = "government" | "business" | "department";

function SignUpForm({
  loading,
  setLoading,
  onSwitchToSignin,
}: {
  loading: boolean;
  setLoading: (b: boolean) => void;
  onSwitchToSignin: () => void;
}) {
  const navigate = useNavigate();
  const [role, setRole] = useState<SignupRole>("business");
  const [fullName, setFullName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [departmentCode, setDepartmentCode] = useState<string>("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    if (role === "department" && !departmentCode) return toast.error("Please select a department");
    setLoading(true);
    const meta: Record<string, string> = { full_name: fullName, org_name: orgName, role };
    if (role === "department") meta.department_code = departmentCode;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin, data: meta },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    // New accounts start pending. If email confirmation is on, there's no
    // session yet — ask the user to confirm, then sign in. Otherwise send them
    // straight to the waiting page.
    if (data.session) {
      toast.success("Account created — pending administrator approval");
      navigate({ to: "/pending" });
    } else {
      toast.success("Account created. Confirm your email, then sign in.");
      onSwitchToSignin();
    }
  };

  const orgLabel =
    role === "government"
      ? "Department / Authority"
      : role === "department"
        ? "Officer designation (optional)"
        : "Company / Organisation";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label>I am a</Label>
        <RadioGroup
          value={role}
          onValueChange={(v) => setRole(v as SignupRole)}
          className="mt-2 grid gap-2"
        >
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm ${role === "government" ? "border-primary bg-primary/5" : ""}`}
          >
            <RadioGroupItem value="government" /> Government Authority (SEAC)
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm ${role === "business" ? "border-primary bg-primary/5" : ""}`}
          >
            <RadioGroupItem value="business" /> Business Proponent
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm ${role === "department" ? "border-primary bg-primary/5" : ""}`}
          >
            <RadioGroupItem value="department" /> Department Login
          </label>
        </RadioGroup>
      </div>

      {role === "department" && (
        <div>
          <Label>Department</Label>
          <Select value={departmentCode} onValueChange={setDepartmentCode}>
            <SelectTrigger>
              <SelectValue placeholder="Select your department" />
            </SelectTrigger>
            <SelectContent>
              {CER_DEPARTMENTS.map((d) => (
                <SelectItem key={d.code} value={d.code}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">
            You will only see projects mapped to this department.
          </p>
        </div>
      )}

      <div>
        <Label>Full name</Label>
        <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div>
        <Label>{orgLabel}</Label>
        <Input
          required={role !== "department"}
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
        />
      </div>
      <div>
        <Label>Email</Label>
        <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <Label>Password</Label>
        <Input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button className="w-full" disabled={loading}>
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create account
      </Button>
      <p className="text-xs text-muted-foreground">
        By continuing you agree to use this portal for official CER activities within Haryana.
      </p>
    </form>
  );
}
