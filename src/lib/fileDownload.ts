import { toast } from "sonner";

function sanitizeFileName(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim();
}

function getExtensionFromUrl(url: string): string {
  try {
    const pathname = new URL(url, window.location.href).pathname;
    const lastSegment = pathname.split("/").pop() || "";
    const dotIndex = lastSegment.lastIndexOf(".");
    if (dotIndex > 0 && dotIndex < lastSegment.length - 1) {
      return lastSegment.slice(dotIndex).toLowerCase();
    }
  } catch {
    // Ignore malformed URL and fall back to string parsing
    const cleanPath = url.split("?")[0].split("#")[0];
    const lastSegment = cleanPath.split("/").pop() || "";
    const dotIndex = lastSegment.lastIndexOf(".");
    if (dotIndex > 0 && dotIndex < lastSegment.length - 1) {
      return lastSegment.slice(dotIndex).toLowerCase();
    }
  }
  return "";
}

function getExtensionFromMimeType(mimeType: string): string {
  const normalized = mimeType.split(";")[0].trim().toLowerCase();
  const mimeMap: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
    "application/pdf": ".pdf",
  };
  return mimeMap[normalized] || "";
}

function buildDownloadFileName(url: string, suggestedName?: string, mimeType?: string): string {
  const urlExt = getExtensionFromUrl(url);
  const mimeExt = mimeType ? getExtensionFromMimeType(mimeType) : "";
  const ext = urlExt || mimeExt;

  if (suggestedName && suggestedName.trim()) {
    const clean = sanitizeFileName(suggestedName);
    if (ext && !clean.toLowerCase().endsWith(ext)) {
      return `${clean}${ext}`;
    }
    return clean;
  }

  try {
    const pathname = new URL(url, window.location.href).pathname;
    const rawName = decodeURIComponent(pathname.split("/").pop() || "");
    if (rawName) return sanitizeFileName(rawName);
  } catch {
    // Ignore and use fallback below
  }

  return `download${ext}`;
}

function triggerAnchorDownload(href: string, fileName: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Forces a direct browser file download even for cross-origin URLs (e.g. Supabase Storage),
 * where the HTML5 `download` attribute alone is ignored by browsers.
 */
export async function downloadFile(url: string, suggestedName?: string): Promise<boolean> {
  if (!url) return false;

  if (url.startsWith("blob:") || url.startsWith("data:")) {
    const fileName = buildDownloadFileName(url, suggestedName);
    triggerAnchorDownload(url, fileName);
    return true;
  }

  try {
    const response = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const blob = await response.blob();
    const fileName = buildDownloadFileName(url, suggestedName, blob.type);
    const blobUrl = URL.createObjectURL(blob);

    triggerAnchorDownload(blobUrl, fileName);
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    return true;
  } catch (err) {
    console.warn("Direct blob download failed, trying Supabase download param fallback:", err);
    const fallbackName = buildDownloadFileName(url, suggestedName);

    if (url.includes("/storage/v1/object/")) {
      const separator = url.includes("?") ? "&" : "?";
      const supabaseDownloadUrl = `${url}${separator}download=${encodeURIComponent(fallbackName)}`;
      triggerAnchorDownload(supabaseDownloadUrl, fallbackName);
      return true;
    }

    toast.error("Could not download file directly. Opening link instead.");
    window.open(url, "_blank", "noopener,noreferrer");
    return false;
  }
}

export function buildDocumentViewerUrl(
  fileUrl: string,
  title: string,
  description?: string,
  fileSize?: string
): string {
  if (!fileUrl || fileUrl.startsWith("blob:") || fileUrl.startsWith("data:")) {
    return fileUrl;
  }

  const params = new URLSearchParams();
  params.set("url", fileUrl);
  if (title) params.set("title", title);
  if (description) params.set("description", description);
  if (fileSize) params.set("size", fileSize);

  return `/document-viewer?${params.toString()}`;
}
