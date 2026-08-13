import {
  Ban,
  CheckCircle2,
  CircleHelp,
  FileText,
  MessageSquareWarning,
  PlayCircle,
  Reply,
  RotateCcw,
  Timer,
  Trophy,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import type { ComponentType } from "react";
import type { Database } from "@/integrations/supabase/types";
import type { Tone } from "./tone";

type StatusChangeAction = Database["public"]["Enums"]["status_change_action"];

/**
 * Feed presentation for every `status_change_action`.
 *
 * Distinct from `ACTION_META` in projects/$code.tsx, which drives the action
 * dialogs: that map is imperative ("Approve project"), carries dialog-only
 * fields, and covers only the 7 actions a government officer can trigger.
 * The activity feed records what already happened, so it needs past tense and
 * full coverage of the enum — including the trigger-driven `assign`,
 * `work_started` and `completed` transitions no dialog ever fires.
 */
export const ACTIVITY_META: Record<
  StatusChangeAction,
  { label: string; icon: ComponentType<{ className?: string }>; tone: Tone }
> = {
  approve: { label: "Approved", icon: CheckCircle2, tone: "success" },
  reject: { label: "Rejected", icon: Ban, tone: "destructive" },
  revert_to_under_approval: { label: "Objection raised", icon: RotateCcw, tone: "destructive" },
  request_modifications: {
    label: "Modifications requested",
    icon: MessageSquareWarning,
    tone: "warning",
  },
  reopen: { label: "Reopened for approval", icon: RotateCcw, tone: "default" },
  resubmit: { label: "Resubmitted for approval", icon: RotateCcw, tone: "default" },
  decline: { label: "Closed / declined", icon: Ban, tone: "destructive" },
  assign: { label: "Allocated to proponent", icon: UserCheck, tone: "secondary" },
  work_started: { label: "Work started", icon: PlayCircle, tone: "secondary" },
  completed: { label: "Completed", icon: Trophy, tone: "success" },
  other: { label: "Updated", icon: FileText, tone: "default" },
};

/**
 * Feed presentation for events that come from `progress_updates` rather than
 * `project_status_history`.
 *
 * The history table only records project-level transitions, which are almost
 * all officer or trigger driven — so a feed built from it alone never shows
 * the thing the portal actually runs on: a proponent filing a progress update
 * and the review conversation that follows. These keys are synthesised in
 * `buildActivityFeed()`; they are not database enum values.
 */
export const UPDATE_ACTIVITY_META: Record<
  string,
  { label: string; icon: ComponentType<{ className?: string }>; tone: Tone }
> = {
  update_submitted: { label: "Progress update filed", icon: UploadCloud, tone: "default" },
  update_approved: { label: "Update verified", icon: CheckCircle2, tone: "success" },
  update_auto_approved: { label: "Update auto-approved", icon: Timer, tone: "secondary" },
  update_objection: {
    label: "Objection raised on update",
    icon: MessageSquareWarning,
    tone: "destructive",
  },
  update_info_request: { label: "Information requested", icon: CircleHelp, tone: "warning" },
  update_comment: { label: "Reviewer commented", icon: MessageSquareWarning, tone: "default" },
  update_response: { label: "Proponent responded", icon: Reply, tone: "secondary" },
};

/** Safe lookup — an unrecognised action still renders rather than crashing. */
export function activityMeta(action: string) {
  return (
    ACTIVITY_META[action as StatusChangeAction] ??
    UPDATE_ACTIVITY_META[action] ??
    ACTIVITY_META.other
  );
}
