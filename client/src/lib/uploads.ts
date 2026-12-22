import { apiFetch } from "@/lib/api";
import type { PresignResponse, UploadSlot } from "@/types/beat";

const FALLBACK_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  zip: "application/zip",
};

export function resolveMimeType(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return FALLBACK_MIME_BY_EXTENSION[ext] ?? "application/octet-stream";
}

function putFileWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`S3 upload failed with status ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during direct S3 upload"));
    xhr.send(file);
  });
}

export async function uploadFileToS3(params: {
  slot: UploadSlot;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const contentType = resolveMimeType(params.file);

  const presign = await apiFetch<PresignResponse>("/api/uploads/presign", {
    method: "POST",
    body: JSON.stringify({
      slot: params.slot,
      contentType,
      fileSize: params.file.size,
    }),
  });

  await putFileWithProgress(presign.uploadUrl, params.file, contentType, params.onProgress);
  return presign.key;
}
