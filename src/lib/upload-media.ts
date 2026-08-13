import { supabase } from "@/integrations/supabase/client";

/** Longest signed-URL life Supabase will issue in one call — one year. */
const SIGNED_URL_TTL = 60 * 60 * 24 * 365;

export const MAX_MEDIA_FILES = 10;

/**
 * Upload files to the project-media bucket and return their signed URLs.
 *
 * Shared by the progress-update form and the objection reply, so evidence is
 * attached the same way wherever it is added. Failures are reported per file
 * and skipped rather than aborting the batch — losing one photo should not
 * discard a reply the proponent has already written.
 */
export async function uploadProjectMedia({
  files,
  userId,
  projectId,
  onError,
}: {
  files: File[];
  userId: string;
  projectId: string;
  onError?: (file: File, message: string) => void;
}): Promise<string[]> {
  const urls: string[] = [];
  for (const f of files) {
    const path = `${userId}/${projectId}/${Date.now()}-${f.name}`;
    const { error } = await supabase.storage.from("project-media").upload(path, f);
    if (error) {
      onError?.(f, error.message);
      continue;
    }
    const { data: signed } = await supabase.storage
      .from("project-media")
      .createSignedUrl(path, SIGNED_URL_TTL);
    if (signed?.signedUrl) urls.push(signed.signedUrl);
  }
  return urls;
}

/**
 * Whether a stored media URL points at an image.
 *
 * The URLs are signed, so the extension sits before the query string and the
 * naive `endsWith` check every caller would otherwise write returns false for
 * every single file.
 */
export function isImageUrl(url: string): boolean {
  const path = url.split("?")[0].toLowerCase();
  return /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/.test(path);
}

/** Best-effort original filename, for labelling non-image attachments. */
export function mediaFileName(url: string): string {
  const path = url.split("?")[0];
  const raw = decodeURIComponent(path.slice(path.lastIndexOf("/") + 1));
  // Uploads are prefixed with `${Date.now()}-` — strip it for display.
  return raw.replace(/^\d{10,}-/, "") || "Attachment";
}
