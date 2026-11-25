import { useState, useEffect, useRef, useCallback } from "react";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import pdfWorkerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Download,
} from "lucide-react";
import { downloadFile } from "@/lib/fileDownload";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  zoomLevel: number;
  containerWidth: number;
  onVisible?: (pageNumber: number) => void;
  registerRef: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  zoomLevel,
  containerWidth,
  onVisible,
  registerRef,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(pageNumber <= 2);
  const [renderedSize, setRenderedSize] = useState<{ width: number; height: number } | null>(null);
  const [rendering, setRendering] = useState(false);

  const setRefs = useCallback(
    (el: HTMLDivElement | null) => {
      (wrapperRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
      registerRef(pageNumber, el);
    },
    [pageNumber, registerRef]
  );

  // Lazy-render pages as they approach the scroll viewport and report visible page
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const renderObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldRender(true);
        }
      },
      { rootMargin: "600px 0px" }
    );
    renderObserver.observe(el);

    const activeObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.35) {
          onVisible?.(pageNumber);
        }
      },
      { threshold: [0.35, 0.65] }
    );
    activeObserver.observe(el);

    return () => {
      renderObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [pageNumber, onVisible]);

  useEffect(() => {
    if (!shouldRender) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max((containerWidth || 800) - 48, 280);
        const fitScale = Math.min(availableWidth / baseViewport.width, 1.8);
        const cssScale = Math.max(fitScale * zoomLevel, 0.35);

        const cssViewport = page.getViewport({ scale: cssScale });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2.5);
        const renderViewport = page.getViewport({ scale: cssScale * outputScale });

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        setRenderedSize({
          width: Math.floor(cssViewport.width),
          height: Math.floor(cssViewport.height),
        });

        const context = canvas.getContext("2d");
        if (!context) return;

        renderTask = page.render({
          canvasContext: context,
          viewport: renderViewport,
        });

        await renderTask.promise;
      } catch (err: unknown) {
        const errName = err instanceof Error ? err.name : "";
        if (errName !== "RenderingCancelledException") {
          console.error(`Error rendering PDF page ${pageNumber}:`, err);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancel errors
        }
      }
    };
  }, [pdfDoc, pageNumber, zoomLevel, containerWidth, shouldRender]);

  return (
    <div
      ref={setRefs}
      className="relative m-auto shrink-0 rounded-lg overflow-hidden shadow-2xl border border-white/10 bg-white"
      style={
        renderedSize
          ? { width: `${renderedSize.width}px`, height: `${renderedSize.height}px` }
          : { minHeight: "320px", width: "min(100%, 720px)" }
      }
    >
      <canvas ref={canvasRef} className="block" />
      {rendering && (
        <div className="absolute inset-0 bg-slate-900/20 flex items-center justify-center pointer-events-none">
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
        </div>
      )}
      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-slate-950/75 text-[10px] font-mono text-slate-200 pointer-events-none">
        {pageNumber}
      </span>
    </div>
  );
}

interface PdfCanvasViewerProps {
  fileUrl: string;
  title?: string;
}

export default function PdfCanvasViewer({ fileUrl, title }: PdfCanvasViewerProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(800);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageNum, el);
    } else {
      pageRefs.current.delete(pageNum);
    }
  }, []);

  // Track container width for responsive initial page fitting
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  // Load PDF bytes via fetch so browser PDF-download settings/extensions never intercept the preview
  useEffect(() => {
    if (!fileUrl) {
      setError("No PDF file URL provided.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    let loadedDoc: pdfjsLib.PDFDocumentProxy | null = null;
    const abortController = new AbortController();

    const loadPdf = async () => {
      setLoading(true);
      setError(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);

      try {
        const response = await fetch(fileUrl, {
          mode: "cors",
          credentials: "omit",
          signal: abortController.signal,
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch PDF (HTTP ${response.status})`);
        }

        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        });

        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          loadedDoc.destroy();
          return;
        }

        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err: unknown) {
        const errName = err instanceof Error ? err.name : "";
        if (cancelled || errName === "AbortError") return;
        console.error("PDF preview load error:", err);
        setError(err instanceof Error ? err.message : "Unable to render PDF preview.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      cancelled = true;
      abortController.abort();
      if (loadedDoc) {
        loadedDoc.destroy();
      }
    };
  }, [fileUrl]);

  const scrollToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(targetPage, numPages));
    setCurrentPage(clamped);
    const targetEl = pageRefs.current.get(clamped);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-950">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <p className="text-xs sm:text-sm font-medium text-slate-300">Loading PDF preview...</p>
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 text-center bg-slate-950">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="max-w-md space-y-1">
          <p className="text-sm font-bold text-white">Could not render PDF inline</p>
          <p className="text-xs text-slate-400">{error || "The PDF file could not be loaded."}</p>
        </div>
        <button
          type="button"
          onClick={() => downloadFile(fileUrl, title)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-primary text-white text-xs font-bold hover:scale-105 transition-transform"
        >
          <Download className="w-4 h-4" /> Download PDF
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 overflow-hidden">
      {/* PDF Controls Toolbar */}
      <div className="px-3 sm:px-5 py-2 border-b border-white/10 bg-slate-900/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 transition-colors"
            title="Previous Page"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] sm:text-xs font-mono text-slate-200 px-2">
            Page <strong className="text-white">{currentPage}</strong> / {numPages}
          </span>
          <button
            type="button"
            onClick={() => scrollToPage(currentPage + 1)}
            disabled={currentPage >= numPages}
            className="p-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-300 hover:text-white disabled:opacity-30 transition-colors"
            title="Next Page"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center bg-slate-950 border border-white/10 rounded-xl p-1 gap-1">
          <button
            type="button"
            onClick={() => setZoomLevel((prev) => Math.max(0.6, Number((prev - 0.2).toFixed(2))))}
            disabled={zoomLevel <= 0.6}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-[11px] font-mono font-bold text-primary">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomLevel((prev) => Math.min(2.4, Number((prev + 0.2).toFixed(2))))}
            disabled={zoomLevel >= 2.4}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoomLevel !== 1 && (
            <button
              type="button"
              onClick={() => setZoomLevel(1)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable PDF Pages */}
      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-auto p-3 sm:p-6 flex flex-col gap-4 scrollbar-thin"
      >
        {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
          <PdfPageCanvas
            key={pageNum}
            pdfDoc={pdfDoc}
            pageNumber={pageNum}
            zoomLevel={zoomLevel}
            containerWidth={containerWidth}
            onVisible={setCurrentPage}
            registerRef={registerPageRef}
          />
        ))}
      </div>
    </div>
  );
}
