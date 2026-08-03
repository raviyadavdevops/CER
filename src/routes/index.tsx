import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Leaf, ShieldCheck, MapPin, ClipboardList, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">Haryana CER Portal</div>
              <div className="text-xs text-muted-foreground leading-tight">
                Government of Haryana
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 pt-16 pb-24">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border bg-accent/20 px-3 py-1 text-xs font-medium text-accent-foreground">
              <span className="h-2 w-2 rounded-full bg-secondary" />
              Corporate Environment Responsibility · Haryana
            </div>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Every CER project across Haryana —{" "}
              <span className="text-primary">tracked, verified, transparent.</span>
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              A single portal for Government Authorities and Business Proponents to propose,
              approve, assign, execute, verify and archive CER projects across all 23 districts of
              Haryana.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" asChild>
                <Link to="/auth">
                  Access the portal <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Register your business
                </Link>
              </Button>
            </div>
          </div>
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="grid grid-cols-2 gap-4">
              <StatCard label="Districts covered" value="23" />
              <StatCard label="CER categories" value="15" />
              <StatCard label="Lifecycle stages" value="10" />
              <StatCard label="Audit trail" value="100%" />
            </div>
            <div className="mt-6 border-t pt-6">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Sample Project ID
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-primary">
                CER-HR-2026-00001
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Permanent, searchable, immutable through the entire lifecycle.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/40">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <h2 className="text-3xl font-bold tracking-tight">Built for accountability</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            From proposal to archival, every step is recorded, verified and available to the
            officers accountable for it.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <Feature
              icon={ClipboardList}
              title="Central project repository"
              body="Approved and under-approval projects in one place, filterable by district, category, department and status."
            />
            <Feature
              icon={MapPin}
              title="Haryana-first"
              body="Scoped to all 23 districts with district-wise dashboards and future GIS-ready architecture."
            />
            <Feature
              icon={ShieldCheck}
              title="Verified progress"
              body="Every business update requires officer verification before it becomes part of the official record."
            />
          </div>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-6 text-xs text-muted-foreground sm:flex-row">
          <div>© {new Date().getFullYear()} Government of Haryana — CER Portal (MVP)</div>
          <div>For official demonstration only</div>
        </div>
      </footer>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="text-2xl font-bold text-primary">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
function Feature({
  icon: Icon,
  title,
  body,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
