import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  formatINR,
  statusLabel,
  verificationLabel,
  MILESTONES,
  milestonePercent,
} from "@/lib/haryana";
import { MediaGallery } from "@/components/media-gallery";
import { uploadProjectMedia, MAX_MEDIA_FILES } from "@/lib/upload-media";
import { toast } from "sonner";
import {
  MapPin,
  Calendar,
  Building2,
  Upload,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Loader2,
  ArrowLeft,
  RotateCcw,
  Ban,
  MessageSquareWarning,
  History,
} from "lucide-react";

type ReviewThreadEntry = {
  role: "government" | "business";
  kind: string; // info_request | objection | comment | response
  author: string;
  message: string;
  at: string;
  /** Files attached to this specific reply (absent on older entries). */
  media?: string[];
};

type StatusAction =
  | "approve"
  | "revert_to_under_approval"
  | "reject"
  | "request_modifications"
  | "reopen"
  | "resubmit"
  | "decline";

export const Route = createFileRoute("/_authenticated/projects/$code")({
  component: ProjectDetail,
});

function ProjectDetail() {
  const { code } = Route.useParams();
  const { role, session } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", code],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("project_code", code)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: updates } = useQuery({
    queryKey: ["project", code, "updates"],
    enabled: !!project,
    queryFn: async () => {
      const { data } = await supabase
        .from("progress_updates")
        .select("*")
        .eq("project_id", project!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  // Opening a project reads its notifications. Marks the SAME rows the header
  // bell and the tile badges read, then refreshes both so they clear in sync.
  const projectId = project?.id;
  useEffect(() => {
    if (!projectId) return;
    (async () => {
      const { data } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("project_id", projectId)
        .eq("read", false)
        .select("id");
      if (data && data.length > 0) {
        qc.invalidateQueries({ queryKey: ["notifications-feed"] });
        qc.invalidateQueries({ queryKey: ["notifications", "unread-by-project"] });
      }
    })();
  }, [projectId, qc]);

  const { data: business } = useQuery({
    queryKey: ["biz", project?.assigned_business_id],
    enabled: !!project?.assigned_business_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("businesses")
        .select("*")
        .eq("id", project!.assigned_business_id!)
        .maybeSingle();
      return data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ["project", code, "history"],
    enabled: !!project,
    queryFn: async () => {
      const { data } = await supabase
        .from("project_status_history")
        .select("*")
        .eq("project_id", project!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  if (isLoading) return <div>Loading…</div>;
  if (!project) return <div className="text-sm text-muted-foreground">Project not found.</div>;

  const isGov = role === "government";
  const isAssignedBiz = role === "business" && business?.owner_user_id === session?.user.id;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["project", code] });
    qc.invalidateQueries({ queryKey: ["project", code, "history"] });
    qc.invalidateQueries({ queryKey: ["projects", "list"] });
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={() => nav({ to: "/projects" })}>
        <ArrowLeft className="mr-1 h-4 w-4" />
        Back to repository
      </Button>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-xs text-muted-foreground">{project.project_code}</div>
            <h1 className="mt-1 text-2xl font-bold">{project.title}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge>{project.category}</Badge>
              <Badge variant="outline" className="gap-1">
                <MapPin className="h-3 w-3" />
                {project.district}
                {project.village_town ? ` · ${project.village_town}` : ""}
              </Badge>
              <Badge variant="secondary">{statusLabel(project.approval_status)}</Badge>
              <Badge variant="outline">{statusLabel(project.project_status)}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isGov && project.approval_status === "approved" && !project.assigned_business_id && (
              <AssignDialog
                projectId={project.id}
                expectedCompletion={project.expected_completion}
                onDone={invalidate}
              />
            )}
            {isAssignedBiz &&
              !project.reassignment_requested_at &&
              !["completed", "archived"].includes(project.project_status) && (
                <RequestReassignmentDialog projectId={project.id} onDone={invalidate} />
              )}
            {isAssignedBiz && project.reassignment_requested_at && (
              <Badge variant="outline">Reassignment requested</Badge>
            )}
            {isGov &&
              project.approval_status === "approved" &&
              ["assigned", "in_progress"].includes(project.project_status) && (
                <MarkCompletedButton projectId={project.id} onDone={invalidate} />
              )}
            {isGov && (
              <StatusActionsPanel
                project={project}
                businessOwnerId={business?.owner_user_id ?? null}
                onDone={invalidate}
              />
            )}
          </div>
        </div>
      </Card>

      {project.reassignment_requested_at && (
        <Card className="border-amber-300 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-semibold text-amber-900 dark:text-amber-200">
                Reassignment requested
              </div>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                The assigned business requested reassignment on{" "}
                {new Date(project.reassignment_requested_at).toLocaleDateString("en-IN")}.
                {project.reassignment_reason ? ` Reason: ${project.reassignment_reason}` : ""}
              </p>
            </div>
            {isGov && (
              <div className="flex shrink-0 flex-wrap gap-2">
                <ResolveReassignmentButton projectId={project.id} onDone={invalidate} />
                <RejectReassignmentButton projectId={project.id} onDone={invalidate} />
              </div>
            )}
          </div>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <InfoTile label="Allocated CER Budget" value={formatINR(project.allocated_budget)} />
        <InfoTile
          label="Expected Completion"
          value={project.expected_completion ?? "—"}
          icon={Calendar}
        />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="updates">Progress Updates ({updates?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="history">Status History ({history?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card className="space-y-4 p-6">
            <Field label="Description" value={project.description || "—"} />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Government Department" value={project.government_department ?? "—"} />
              <Field label="Proposal Source" value={statusLabel(project.proposal_source)} />
              <Field label="Additional notes" value={project.pending_department ?? "—"} />
              <Field label="Assigned Business" value={business?.name ?? "—"} icon={Building2} />
              <Field
                label="Created"
                value={new Date(project.created_at).toLocaleDateString("en-IN")}
              />
              {project.archived_at && (
                <Field
                  label="Archived"
                  value={new Date(project.archived_at).toLocaleDateString("en-IN")}
                />
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="timeline" className="mt-4">
          <Timeline project={project} updates={updates ?? []} />
        </TabsContent>

        <TabsContent value="updates" className="mt-4 space-y-4">
          {isAssignedBiz && !["completed", "archived"].includes(project.project_status) && (
            <SubmitUpdate
              projectId={project.id}
              onDone={() => qc.invalidateQueries({ queryKey: ["project", code, "updates"] })}
            />
          )}
          {/* Every update ever filed, newest first and explicitly numbered.
              Nothing is replaced by a later filing — the count and the "#n of
              N" label make that visible, since a stack of similar-looking
              cards otherwise reads as though the newest overwrote the rest. */}
          {(updates ?? []).length > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <History className="h-3.5 w-3.5" />
              {updates!.length} update{updates!.length === 1 ? "" : "s"} on record · newest first
            </div>
          )}
          <div className="space-y-3">
            {(updates ?? []).map((u, i) => (
              <UpdateCard
                key={u.id}
                index={(updates ?? []).length - i}
                total={(updates ?? []).length}
                update={{
                  ...u,
                  review_thread: (u.review_thread ?? null) as ReviewThreadEntry[] | null,
                }}
                isGov={isGov}
                isAssignedBiz={isAssignedBiz}
                onVerify={() => qc.invalidateQueries({ queryKey: ["project", code, "updates"] })}
              />
            ))}
            {(updates ?? []).length === 0 && (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No progress updates yet.
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <StatusHistoryList history={history ?? []} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoTile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-lg font-semibold">
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
        {value}
      </div>
    </Card>
  );
}
function Field({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-sm">
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
        <span>{value}</span>
      </div>
    </div>
  );
}

function Timeline({
  project,
  updates,
}: {
  project: {
    approval_status: string;
    project_status: string;
    assigned_business_id: string | null;
    archived_at: string | null;
    created_at: string;
  };
  updates: { milestone: string; verification_status: string; update_date: string }[];
}) {
  const steps = [
    { key: "proposed", label: "Proposal Submitted", done: true, date: project.created_at },
    {
      key: "under_approval",
      label: "Under Approval",
      done: [
        "under_approval",
        "approved",
        "assigned",
        "in_progress",
        "completed",
        "archived",
      ].includes(
        project.approval_status === "under_approval" ? "under_approval" : project.project_status,
      ),
    },
    {
      key: "approved",
      label: "Approved",
      done:
        project.approval_status === "approved" ||
        ["assigned", "in_progress", "completed", "archived"].includes(project.project_status),
    },
    { key: "assigned", label: "Assigned", done: !!project.assigned_business_id },
    {
      key: "in_progress",
      label: "Work in Progress",
      done: ["in_progress", "completed", "archived"].includes(project.project_status),
    },
    {
      key: "verified",
      label: `Verified Updates (${updates.filter((u) => u.verification_status === "approved").length})`,
      done: updates.some((u) => u.verification_status === "approved"),
    },
    {
      key: "completed",
      label: "Completed",
      done: ["completed", "archived"].includes(project.project_status),
    },
    {
      key: "archived",
      label: "Archived",
      done: project.project_status === "archived",
      date: project.archived_at ?? undefined,
    },
  ];
  return (
    <Card className="p-6">
      <ol className="relative border-l-2 border-border pl-6">
        {steps.map((s, i) => (
          <li key={s.key} className="relative mb-6 last:mb-0">
            <span
              className={`absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full border-2 ${s.done ? "border-secondary bg-secondary text-secondary-foreground" : "border-border bg-background text-muted-foreground"}`}
            >
              {s.done ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <span className="text-xs">{i + 1}</span>
              )}
            </span>
            <div className="text-sm font-medium">{s.label}</div>
            {s.date && (
              <div className="text-xs text-muted-foreground">
                {new Date(s.date).toLocaleDateString("en-IN")}
              </div>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function AssignDialog({
  projectId,
  expectedCompletion,
  onDone,
}: {
  projectId: string;
  expectedCompletion: string | null;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [businessId, setBusinessId] = useState<string>("");
  // Expected completion is optional at creation but required to assign.
  const [expected, setExpected] = useState<string>(expectedCompletion ?? "");
  const [loading, setLoading] = useState(false);
  const { data: businesses } = useQuery({
    queryKey: ["businesses"],
    queryFn: async () =>
      (await supabase.from("businesses").select("id, name, districts")).data ?? [],
  });
  const assign = async () => {
    if (!businessId) return;
    if (!expected)
      return toast.error("An expected completion date is required to assign a project");
    setLoading(true);
    const { error } = await supabase
      .from("projects")
      .update({
        assigned_business_id: businessId,
        project_status: "assigned",
        expected_completion: expected,
      })
      .eq("id", projectId);
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Project assigned");
    setOpen(false);
    onDone();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">Assign to Business</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign Business Proponent</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Select business</Label>
            <Select value={businessId} onValueChange={setBusinessId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a registered business" />
              </SelectTrigger>
              <SelectContent>
                {(businesses ?? []).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(businesses ?? []).length === 0 && (
              <p className="text-xs text-muted-foreground">
                No businesses registered yet. A business account must sign up first.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label>
              Expected completion date <span className="text-destructive">*</span>
            </Label>
            <Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              Required before a project can be assigned.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={assign} disabled={!businessId || !expected || loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RequestReassignmentDialog({
  projectId,
  onDone,
}: {
  projectId: string;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (!reason.trim()) return toast.error("Please provide a reason for the reassignment request");
    setLoading(true);
    const { error } = await supabase.rpc("request_reassignment", {
      _project_id: projectId,
      _reason: reason.trim(),
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Reassignment requested");
    setOpen(false);
    onDone();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Request reassignment</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request reassignment</DialogTitle>
          <DialogDescription>
            Ask the authority to reassign this project to another proponent.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>
            Reason <span className="text-destructive">*</span>
          </Label>
          <Textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why does this project need to be reassigned?"
          />
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={loading || !reason.trim()}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ResolveReassignmentButton({
  projectId,
  onDone,
}: {
  projectId: string;
  onDone: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const resolve = async () => {
    setLoading(true);
    const { error } = await supabase.rpc("resolve_reassignment", { _project_id: projectId });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Project unassigned and reopened for allocation");
    onDone();
  };
  return (
    <Button variant="secondary" onClick={resolve} disabled={loading}>
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Reassign (unassign)
    </Button>
  );
}

function MarkCompletedButton({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const complete = async () => {
    setLoading(true);
    // Setting 'completed' fires the archive trigger, which flips it to 'archived'.
    const { error } = await supabase
      .from("projects")
      .update({ project_status: "completed" })
      .eq("id", projectId);
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Project marked as completed");
    setOpen(false);
    onDone();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <CheckCircle2 className="mr-2 h-4 w-4" />
          Mark as Completed
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark project as completed?</DialogTitle>
          <DialogDescription>
            This closes and archives the project. It will move to the Completed list.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={complete} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Mark completed
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectReassignmentButton({
  projectId,
  onDone,
}: {
  projectId: string;
  onDone: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const reject = async () => {
    setLoading(true);
    const { error } = await supabase.rpc("reject_reassignment", { _project_id: projectId });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Reassignment request declined");
    onDone();
  };
  return (
    <Button variant="outline" onClick={reject} disabled={loading}>
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Reject request
    </Button>
  );
}

function SubmitUpdate({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [milestone, setMilestone] = useState<string>(MILESTONES[0]);
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) {
      setLoading(false);
      return;
    }

    const urls = await uploadProjectMedia({
      files,
      userId: uid,
      projectId,
      onError: (f, m) => toast.error(`${f.name}: ${m}`),
    });

    const { error } = await supabase.from("progress_updates").insert({
      project_id: projectId,
      business_user_id: uid,
      milestone: milestone as never,
      description,
      progress_percent: milestonePercent(milestone),
      media_urls: urls,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Update submitted for verification");
    setOpen(false);
    setDescription("");
    setMilestone(MILESTONES[0]);
    setFiles([]);
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Upload className="mr-2 h-4 w-4" />
          Submit Progress Update
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New Progress Update</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Milestone</Label>
            <Select value={milestone} onValueChange={setMilestone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MILESTONES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              Progress: {milestonePercent(milestone)}% (set automatically from the milestone)
            </p>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <Label>Photos / documents (up to {MAX_MEDIA_FILES})</Label>
            <Input
              type="file"
              multiple
              accept="image/*,application/pdf"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, MAX_MEDIA_FILES))}
            />
            {files.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">{files.length} file(s) selected</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UpdateCard({
  update,
  index,
  total,
  isGov,
  isAssignedBiz,
  onVerify,
}: {
  /** Position in the stack, counting up from the oldest filing. */
  index: number;
  total: number;
  update: {
    id: string;
    project_id: string;
    milestone: string;
    description: string;
    progress_percent: number;
    update_date: string;
    verification_status: string;
    verifier_comment: string | null;
    business_response: string | null;
    review_thread: ReviewThreadEntry[] | null;
    media_urls: string[] | null;
  };
  isGov: boolean;
  isAssignedBiz: boolean;
  onVerify: () => void;
}) {
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [respondOpen, setRespondOpen] = useState(false);
  const [response, setResponse] = useState("");
  const [replyFiles, setReplyFiles] = useState<File[]>([]);
  const [responding, setResponding] = useState(false);

  const respond = async () => {
    if (!response.trim()) return toast.error("Please enter a response");
    setResponding(true);

    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id;
    if (!uid) {
      setResponding(false);
      return toast.error("Not authenticated.");
    }

    const media = replyFiles.length
      ? await uploadProjectMedia({
          files: replyFiles,
          userId: uid,
          projectId: update.project_id,
          onError: (f, m) => toast.error(`${f.name}: ${m}`),
        })
      : [];

    const { error } = await supabase.rpc("respond_to_review", {
      _update_id: update.id,
      _response: response.trim(),
      _media: media,
    });
    setResponding(false);
    if (error) return toast.error(error.message);
    toast.success("Response submitted");
    setRespondOpen(false);
    setResponse("");
    setReplyFiles([]);
    onVerify();
  };

  const verify = async (status: "approved" | "rejected" | "info_requested") => {
    setLoading(true);
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user.id ?? null;
    // Append the officer's message to the thread so every question/objection is
    // kept, not just the last one.
    let thread = update.review_thread ?? [];
    const text = comment.trim();
    if (text) {
      let author = "Government Officer";
      if (uid) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", uid)
          .maybeSingle();
        author = prof?.full_name || author;
      }
      thread = [
        ...thread,
        {
          role: "government",
          kind:
            status === "info_requested"
              ? "info_request"
              : status === "rejected"
                ? "objection"
                : "comment",
          author,
          message: text,
          at: new Date().toISOString(),
        },
      ];
    }
    const { error } = await supabase
      .from("progress_updates")
      .update({
        verification_status: status,
        // Only overwrite when the officer actually wrote something. Sending
        // `text || null` wiped the standing objection the moment anyone
        // approved with an empty box — on pre-thread updates that column is
        // the only copy of the message, so the exchange was lost outright.
        ...(text ? { verifier_comment: text } : {}),
        verified_by: uid,
        verified_at: new Date().toISOString(),
        review_thread: thread as never,
      })
      .eq("id", update.id);
    setLoading(false);
    if (error) return toast.error(error.message);
    setComment("");
    toast.success("Update reviewed");
    onVerify();
  };

  const cls =
    update.verification_status === "approved"
      ? "border-secondary/40 bg-secondary/5"
      : update.verification_status === "rejected"
        ? "border-destructive/40 bg-destructive/5"
        : update.verification_status === "info_requested"
          ? "border-accent/60 bg-accent/10"
          : "";

  return (
    <Card className={`p-5 ${cls}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
              #{index} of {total}
            </span>
            <Badge>{update.milestone}</Badge>
            <span className="text-xs text-muted-foreground">
              {new Date(update.update_date).toLocaleDateString("en-IN")}
            </span>
          </div>
          <p className="mt-2 text-sm">{update.description || "—"}</p>
          <div className="mt-2 text-xs text-muted-foreground">
            Progress: {update.progress_percent}%
          </div>
        </div>
        <Badge variant="outline">{verificationLabel(update.verification_status)}</Badge>
      </div>
      {(update.media_urls ?? []).length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">
            Evidence ({(update.media_urls ?? []).length})
          </div>
          <MediaGallery urls={update.media_urls ?? []} />
        </div>
      )}
      <ReviewThread
        thread={update.review_thread ?? []}
        legacyComment={update.verifier_comment}
        legacyResponse={update.business_response}
      />

      {isAssignedBiz && ["info_requested", "rejected"].includes(update.verification_status) && (
        <div className="mt-4 border-t pt-4">
          <Dialog open={respondOpen} onOpenChange={setRespondOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                {update.business_response ? "Update response" : "Respond"}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Respond to the authority</DialogTitle>
                <DialogDescription>
                  Provide the requested information or address the objection. The authority will
                  review it and close the request.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <Textarea
                  rows={4}
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  placeholder="Your response…"
                />
                <div>
                  <Label>Attach photos / documents (up to {MAX_MEDIA_FILES})</Label>
                  <Input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    onChange={(e) =>
                      setReplyFiles(Array.from(e.target.files ?? []).slice(0, MAX_MEDIA_FILES))
                    }
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {replyFiles.length > 0
                      ? `${replyFiles.length} file(s) selected`
                      : "Added to this update's evidence — earlier attachments are kept."}
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={respond} disabled={responding || !response.trim()}>
                  {responding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Submit response
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {isGov && ["pending", "info_requested", "rejected"].includes(update.verification_status) && (
        <div className="mt-4 space-y-2 border-t pt-4">
          <Textarea
            placeholder="Comment (optional)"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => verify("approved")} disabled={loading}>
              <CheckCircle2 className="mr-1 h-3 w-3" />
              {update.verification_status === "pending" ? "Approve" : "Approve & close"}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => verify("rejected")}
              disabled={loading}
            >
              <XCircle className="mr-1 h-3 w-3" />
              Object
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => verify("info_requested")}
              disabled={loading}
            >
              <HelpCircle className="mr-1 h-3 w-3" />
              Request info
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

const REVIEW_KIND_LABEL: Record<string, string> = {
  info_request: "Information requested",
  objection: "Objection",
  comment: "Comment",
  response: "Business response",
};

// Full back-and-forth on a progress update. Falls back to the legacy single
// comment/response columns for updates created before threads existed.
function ReviewThread({
  thread,
  legacyComment,
  legacyResponse,
}: {
  thread: ReviewThreadEntry[];
  legacyComment: string | null;
  legacyResponse: string | null;
}) {
  const entries: ReviewThreadEntry[] =
    thread.length > 0
      ? thread
      : [
          ...(legacyComment
            ? [
                {
                  role: "government" as const,
                  kind: "comment",
                  author: "Government Officer",
                  message: legacyComment,
                  at: "",
                },
              ]
            : []),
          ...(legacyResponse
            ? [
                {
                  role: "business" as const,
                  kind: "response",
                  author: "Business",
                  message: legacyResponse,
                  at: "",
                },
              ]
            : []),
        ];
  if (entries.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      {entries.map((e, i) => (
        <div
          key={i}
          className={`rounded-md p-3 text-xs ${
            e.role === "government" ? "bg-muted/50" : "bg-primary/5"
          }`}
        >
          <div className="mb-1 flex flex-wrap items-center gap-2 text-muted-foreground">
            <b className="text-foreground">{REVIEW_KIND_LABEL[e.kind] ?? e.kind}</b>
            <span>·</span>
            <span>{e.author}</span>
            {e.at && (
              <>
                <span>·</span>
                <span>{new Date(e.at).toLocaleString("en-IN")}</span>
              </>
            )}
          </div>
          <div className="text-foreground">{e.message}</div>
          {/* Evidence that arrived with this reply, shown in place so it is
              clear which message it answers. */}
          {(e.media ?? []).length > 0 && <MediaGallery urls={e.media ?? []} className="mt-2" />}
        </div>
      ))}
    </div>
  );
}

// ============================================================
// Government Status Actions
// ============================================================

type ProjectLite = {
  id: string;
  title: string;
  approval_status: string;
  project_status: string;
  assigned_business_id: string | null;
  government_department: string | null;
  created_by: string | null;
};

const ACTION_META: Record<
  StatusAction,
  {
    label: string;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    variant: "default" | "secondary" | "outline" | "destructive";
    requiresReason: boolean;
  }
> = {
  approve: {
    label: "Approve project",
    title: "Approve project",
    description: "Mark this project as approved for implementation.",
    icon: CheckCircle2,
    variant: "default",
    requiresReason: false,
  },
  revert_to_under_approval: {
    label: "Raise Objection",
    title: "Raise Objection",
    description:
      "Return this project to Under Approval for further departmental review. A reason is mandatory and will be recorded in the audit trail.",
    icon: RotateCcw,
    variant: "outline",
    requiresReason: true,
  },
  reject: {
    label: "Reject proposal",
    title: "Reject project proposal",
    description: "Reject this proposal. Provide a clear reason for the record.",
    icon: Ban,
    variant: "destructive",
    requiresReason: true,
  },
  request_modifications: {
    label: "Request modifications",
    title: "Request modifications from proposer",
    description:
      "Send this proposal back to the proposer for revision. It moves to “Needs Revision” and the proposer is notified with your requested changes.",
    icon: MessageSquareWarning,
    variant: "secondary",
    requiresReason: true,
  },
  reopen: {
    label: "Reopen for approval",
    title: "Reopen rejected proposal",
    description:
      "Move this rejected proposal back to Under Approval for reconsideration. The proposer is notified.",
    icon: RotateCcw,
    variant: "outline",
    requiresReason: false,
  },
  resubmit: {
    label: "Resubmit for approval",
    title: "Resubmit revised proposal",
    description: "Send this revised proposal back to Under Approval for review.",
    icon: RotateCcw,
    variant: "default",
    requiresReason: false,
  },
  decline: {
    label: "Close / Decline project",
    title: "Close / decline project",
    description:
      "Terminate this assigned project: the business is unassigned and the project is marked Rejected. A reason is mandatory. It can be reopened later.",
    icon: Ban,
    variant: "destructive",
    requiresReason: true,
  },
};

function StatusActionsPanel({
  project,
  businessOwnerId,
  onDone,
}: {
  project: ProjectLite;
  businessOwnerId: string | null;
  onDone: () => void;
}) {
  const [action, setAction] = useState<StatusAction | null>(null);
  const canApprove = project.approval_status === "under_approval";
  // Raise Objection only applies to an approved project that has NOT been
  // assigned to a business yet. Once assigned, use Close / Decline instead.
  const canRevert =
    project.approval_status === "approved" &&
    !project.assigned_business_id &&
    !["completed", "archived"].includes(project.project_status);
  // Close / Decline: terminate an assigned project (unassign + mark Rejected).
  const canDecline =
    !!project.assigned_business_id &&
    !["completed", "archived"].includes(project.project_status) &&
    project.approval_status !== "rejected";
  const canReject = project.approval_status === "under_approval";
  // Request modifications is an Under-Approval action now (it changes state);
  // for already-approved projects, "Raise Objection" is the equivalent.
  const canRequestMods = project.approval_status === "under_approval";
  const canReopen = project.approval_status === "rejected";
  const canResubmit = project.approval_status === "needs_revision";
  return (
    <>
      {canApprove && (
        <Button size="sm" onClick={() => setAction("approve")}>
          <CheckCircle2 className="mr-1 h-4 w-4" />
          Approve
        </Button>
      )}
      {canRevert && (
        <Button size="sm" variant="outline" onClick={() => setAction("revert_to_under_approval")}>
          <RotateCcw className="mr-1 h-4 w-4" />
          Raise Objection
        </Button>
      )}
      {canReject && (
        <Button size="sm" variant="destructive" onClick={() => setAction("reject")}>
          <Ban className="mr-1 h-4 w-4" />
          Reject
        </Button>
      )}
      {canDecline && (
        <Button size="sm" variant="destructive" onClick={() => setAction("decline")}>
          <Ban className="mr-1 h-4 w-4" />
          Close / Decline
        </Button>
      )}
      {canRequestMods && (
        <Button size="sm" variant="secondary" onClick={() => setAction("request_modifications")}>
          <MessageSquareWarning className="mr-1 h-4 w-4" />
          Request modifications
        </Button>
      )}
      {canResubmit && (
        <Button size="sm" onClick={() => setAction("resubmit")}>
          <RotateCcw className="mr-1 h-4 w-4" />
          Resubmit for approval
        </Button>
      )}
      {canReopen && (
        <Button size="sm" variant="outline" onClick={() => setAction("reopen")}>
          <RotateCcw className="mr-1 h-4 w-4" />
          Reopen for approval
        </Button>
      )}
      {action && (
        <StatusActionDialog
          action={action}
          project={project}
          businessOwnerId={businessOwnerId}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            onDone();
          }}
        />
      )}
    </>
  );
}

function StatusActionDialog({
  action,
  project,
  businessOwnerId,
  onClose,
  onDone,
}: {
  action: StatusAction;
  project: ProjectLite;
  businessOwnerId: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const meta = ACTION_META[action];
  // Actions that terminate/pause work on a project that is currently assigned
  // to a business need an explicit confirmation (the business is notified).
  const needsAssignedConfirm =
    !!project.assigned_business_id &&
    (action === "revert_to_under_approval" || action === "decline");
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [department, setDepartment] = useState(project.government_department ?? "");
  const [confirmed, setConfirmed] = useState(!needsAssignedConfirm);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (meta.requiresReason && reason.trim().length < 3) {
      toast.error("Please provide a reason (at least 3 characters).");
      return;
    }
    if (needsAssignedConfirm && !confirmed) {
      toast.error("Please confirm this action.");
      return;
    }
    setLoading(true);
    const { data: sess } = await supabase.auth.getSession();
    const uid = sess.session?.user.id;
    if (!uid) {
      setLoading(false);
      return toast.error("Not authenticated.");
    }
    const { data: prof } = await supabase
      .from("profiles")
      .select("full_name, org_name")
      .eq("id", uid)
      .maybeSingle();

    const prevApproval = project.approval_status as
      "under_approval" | "approved" | "rejected" | "needs_revision";
    const prevStatus = project.project_status as
      "proposed" | "approved" | "assigned" | "in_progress" | "completed" | "archived";

    const update: Partial<{
      approval_status: "under_approval" | "approved" | "rejected" | "needs_revision";
      project_status:
        "proposed" | "approved" | "assigned" | "in_progress" | "completed" | "archived";
      pending_department: string | null;
      assigned_business_id: string | null;
    }> = {};
    let newApproval = prevApproval;
    let newStatus = prevStatus;
    if (action === "approve") {
      newApproval = "approved";
      newStatus = project.assigned_business_id
        ? prevStatus === "proposed"
          ? "approved"
          : prevStatus
        : "approved";
      update.approval_status = newApproval;
      update.project_status = newStatus;
    } else if (action === "revert_to_under_approval") {
      newApproval = "under_approval";
      newStatus = "proposed";
      update.approval_status = newApproval;
      update.project_status = newStatus;
    } else if (action === "reject") {
      newApproval = "rejected";
      update.approval_status = newApproval;
    } else if (action === "request_modifications") {
      // Send back to the proposer for revision as a distinct review state.
      newApproval = "needs_revision";
      update.approval_status = newApproval;
    } else if (action === "reopen" || action === "resubmit") {
      // Rejected → reconsider, or revised proposal → back into the queue.
      newApproval = "under_approval";
      newStatus = "proposed";
      update.approval_status = newApproval;
      update.project_status = newStatus;
    } else if (action === "decline") {
      // Terminate an assigned project: unassign the business and mark Rejected.
      newApproval = "rejected";
      newStatus = "proposed";
      update.approval_status = newApproval;
      update.project_status = newStatus;
      update.assigned_business_id = null;
    }

    if (Object.keys(update).length > 0) {
      const { error } = await supabase.from("projects").update(update).eq("id", project.id);
      if (error) {
        setLoading(false);
        return toast.error(error.message);
      }
    }

    const { error: histErr } = await supabase.from("project_status_history").insert({
      project_id: project.id,
      action,
      previous_approval_status: prevApproval,
      new_approval_status: newApproval,
      previous_project_status: prevStatus,
      new_project_status: newStatus,
      reason: reason.trim() || null,
      remarks: remarks.trim() || null,
      officer_user_id: uid,
      officer_name: prof?.full_name || "Government Officer",
      officer_department: department.trim() || prof?.org_name || null,
    });
    if (histErr) {
      setLoading(false);
      return toast.error(histErr.message);
    }

    const title = project.title || "your project";

    // Notify the (previously) assigned business when a live project is reverted
    // or declined.
    if (businessOwnerId && (action === "revert_to_under_approval" || action === "decline")) {
      await supabase.from("notifications").insert({
        user_id: businessOwnerId,
        type: action === "decline" ? "project_declined" : "project_reverted",
        project_id: project.id,
        message:
          action === "decline"
            ? `Project “${title}” has been closed/declined by the authority. Reason: ${reason.trim()}`
            : `Project has been moved back to Under Approval. Reason: ${reason.trim()}`,
      });
    }

    // Notify the proposer (project creator) of review outcomes — skip if the
    // officer is acting on their own proposal (no point self-notifying).
    const notifyCreator = async (type: string, message: string) => {
      if (project.created_by && project.created_by !== uid) {
        await supabase.from("notifications").insert({
          user_id: project.created_by,
          type,
          project_id: project.id,
          message,
        });
      }
    };
    if (action === "reject") {
      await notifyCreator(
        "project_rejected",
        `Proposal “${title}” was rejected. Reason: ${reason.trim()}`,
      );
    } else if (action === "request_modifications") {
      await notifyCreator(
        "project_needs_revision",
        `Modifications requested on “${title}”. ${reason.trim()}`,
      );
    } else if (action === "reopen") {
      await notifyCreator(
        "project_reopened",
        `Proposal “${title}” has been reopened for approval.`,
      );
    } else if (action === "decline") {
      await notifyCreator(
        "project_declined",
        `Project “${title}” was closed/declined. Reason: ${reason.trim()}`,
      );
    }

    setLoading(false);
    toast.success("Status change recorded");
    onDone();
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{meta.title}</DialogTitle>
          <DialogDescription>{meta.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {needsAssignedConfirm && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs">
              <b>This project is currently assigned to a business.</b>{" "}
              {action === "decline"
                ? "Closing/declining it will unassign the business, stop execution, and mark the project Rejected. The business will be notified."
                : "Moving it back to Under Approval will notify the assigned business that execution is temporarily paused."}
              <label className="mt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>I confirm this action and understand the business will be notified.</span>
              </label>
            </div>
          )}
          <div>
            <Label>
              Reason {meta.requiresReason && <span className="text-destructive">*</span>}
            </Label>
            <Textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Revised cost estimates require re-approval by Finance."
            />
          </div>
          <div>
            <Label>Department</Label>
            <Input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Officer's department"
            />
          </div>
          <div>
            <Label>Remarks (optional)</Label>
            <Textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StatusHistoryList({
  history,
}: {
  history: Array<{
    id: string;
    action: string;
    previous_approval_status: string | null;
    new_approval_status: string | null;
    previous_project_status: string | null;
    new_project_status: string | null;
    reason: string | null;
    remarks: string | null;
    officer_name: string;
    officer_department: string | null;
    created_at: string;
  }>;
}) {
  if (history.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No status changes recorded yet.
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {history.map((h) => (
        <Card key={h.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <Badge>{statusLabel(h.action)}</Badge>
              <span className="text-xs text-muted-foreground">
                {statusLabel(h.previous_approval_status ?? "—")} /{" "}
                {statusLabel(h.previous_project_status ?? "—")}
                {" → "}
                {statusLabel(h.new_approval_status ?? "—")} /{" "}
                {statusLabel(h.new_project_status ?? "—")}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {new Date(h.created_at).toLocaleString("en-IN")}
            </span>
          </div>
          {h.reason && (
            <p className="mt-2 text-sm">
              <b>Reason:</b> {h.reason}
            </p>
          )}
          {h.remarks && (
            <p className="mt-1 text-sm text-muted-foreground">
              <b>Remarks:</b> {h.remarks}
            </p>
          )}
          <div className="mt-2 text-xs text-muted-foreground">
            By <b>{h.officer_name}</b>
            {h.officer_department ? ` · ${h.officer_department}` : ""}
          </div>
        </Card>
      ))}
    </div>
  );
}
