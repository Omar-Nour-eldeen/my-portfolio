import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Download, FileText, Loader2 } from "lucide-react";
import PdfCanvasViewer from "@/components/PdfCanvasViewer";
import { downloadFile } from "@/lib/fileDownload";

const DocumentViewerPage = () => {
  const [searchParams] = useSearchParams();
  const fileUrl = searchParams.get("url") || "";
  const title = searchParams.get("title") || "PDF Document";
  const description = searchParams.get("description") || "";
  const fileSize = searchParams.get("size") || "";
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!fileUrl || downloading) return;
    setDownloading(true);
    try {
      await downloadFile(fileUrl, title);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="h-screen w-screen bg-slate-950 text-white flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="px-3 sm:px-6 py-3 border-b border-white/10 bg-slate-900/95 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 hover:text-white transition-colors shrink-0"
            title="Back to Portfolio"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-primary" />
            <span className="hidden sm:inline">Portfolio</span>
          </Link>

          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <FileText className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <h1 className="font-bold text-white text-xs sm:text-base truncate">{title}</h1>
            {fileSize && (
              <span className="text-[10px] sm:text-xs text-slate-400 block truncate">
                PDF Document • {fileSize}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {fileUrl && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-primary text-white font-bold text-xs hover:scale-105 disabled:opacity-70 transition-all duration-200"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{downloading ? "Saving..." : "Download"}</span>
            </button>
          )}
        </div>
      </header>

      {description && (
        <div className="px-4 sm:px-6 py-2 bg-slate-900/50 border-b border-white/5 text-xs text-slate-300 max-h-20 overflow-y-auto shrink-0">
          {description}
        </div>
      )}

      {/* Fullscreen PDF Canvas Viewer */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {fileUrl ? (
          <PdfCanvasViewer fileUrl={fileUrl} title={title} />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm font-semibold text-slate-300">No document URL was specified.</p>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl bg-gradient-primary text-white text-xs font-bold"
            >
              Back to Home
            </Link>
          </div>
        )}
      </main>
    </div>
  );
};

export default DocumentViewerPage;
