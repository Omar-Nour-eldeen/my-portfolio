import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { downloadFile } from "@/lib/fileDownload";

export interface LightboxItem {
  imageUrl: string;
  title: string;
  description?: string;
  highlights?: string[];
  typeLabel?: string;
}

interface DiagramLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Multiple items gallery support
  items?: LightboxItem[];
  initialIndex?: number;

  // Single item fallback support
  title?: string;
  imageUrl?: string;
  description?: string;
  highlights?: string[];
  typeLabel?: string;
}

export default function DiagramLightboxModal({
  isOpen,
  onClose,
  items,
  initialIndex = 0,
  title,
  imageUrl,
  description,
  highlights,
  typeLabel = "High-Resolution Image Viewer",
}: DiagramLightboxModalProps) {
  const itemsList: LightboxItem[] =
    items && items.length > 0
      ? items
      : imageUrl
      ? [{ imageUrl, title: title || "", description, highlights, typeLabel }]
      : [];

  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [downloading, setDownloading] = useState<boolean>(false);
  const [showInfo, setShowInfo] = useState<boolean>(true);
  const [naturalSize, setNaturalSize] = useState<{ url: string; width: number; height: number } | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
      setZoomLevel(1);
      setShowInfo(true);
    }
  }, [isOpen, initialIndex]);

  const currentItem = itemsList[currentIndex] || itemsList[0];

  // Measure the scrollable viewport cleanly so zoomed dimensions expand layout without overlapping anything
  useEffect(() => {
    if (!isOpen) return;
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      setViewportSize({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };

    updateSize();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [isOpen, showInfo, currentIndex]);

  const handleNextItem = useCallback(() => {
    if (itemsList.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % itemsList.length);
    setZoomLevel(1);
  }, [itemsList.length]);

  const handlePrevItem = useCallback(() => {
    if (itemsList.length <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + itemsList.length) % itemsList.length);
    setZoomLevel(1);
  }, [itemsList.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        handlePrevItem();
      } else if (e.key === "ArrowRight") {
        handleNextItem();
      } else if (e.key === "Escape") {
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        setZoomLevel((prev) => Math.min(prev + 0.5, 3));
      } else if (e.key === "-") {
        setZoomLevel((prev) => Math.max(prev - 0.5, 0.5));
      } else if (e.key === "0") {
        setZoomLevel(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleNextItem, handlePrevItem, onClose]);

  if (!isOpen || !currentItem) return null;

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.5, 3));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.5, 0.5));
  const handleResetZoom = () => setZoomLevel(1);
  const toggleZoom = () => setZoomLevel((prev) => (prev === 1 ? 2 : 1));

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      await downloadFile(currentItem.imageUrl, currentItem.title);
    } finally {
      setDownloading(false);
    }
  };

  const hasDetails = Boolean(
    currentItem.description || (currentItem.highlights && currentItem.highlights.length > 0)
  );

  // Compute exact display size in pixels from the fitted baseline * zoomLevel
  const activeNaturalSize =
    naturalSize && naturalSize.url === currentItem.imageUrl ? naturalSize : null;
  let imageStyle: React.CSSProperties | undefined;
  if (activeNaturalSize && viewportSize.width > 0 && viewportSize.height > 0) {
    const padding = viewportSize.width < 640 ? 24 : 48;
    const availW = Math.max(viewportSize.width - padding, 160);
    const availH = Math.max(viewportSize.height - padding, 160);
    const fitScale = Math.min(availW / activeNaturalSize.width, availH / activeNaturalSize.height);
    const displayWidth = Math.round(activeNaturalSize.width * fitScale * zoomLevel);
    const displayHeight = Math.round(activeNaturalSize.height * fitScale * zoomLevel);

    imageStyle = {
      width: `${displayWidth}px`,
      height: `${displayHeight}px`,
      maxWidth: "none",
      maxHeight: "none",
    };
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/95 backdrop-blur-2xl animate-fade-in overflow-hidden">
      <div className="relative w-full max-w-6xl h-[94vh] sm:h-[90vh] rounded-2xl sm:rounded-3xl bg-slate-900 border border-white/10 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-white/10 flex items-center justify-between bg-slate-950/90 gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
              <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-white text-xs sm:text-base md:text-lg truncate">{currentItem.title}</h3>
                {itemsList.length > 1 && (
                  <span className="text-[10px] font-mono font-semibold text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 shrink-0">
                    {currentIndex + 1} / {itemsList.length}
                  </span>
                )}
              </div>
              <span className="text-[10px] sm:text-xs text-purple-300 block truncate">
                {currentItem.typeLabel || typeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Zoom Controls Bar */}
            <div className="flex items-center bg-slate-950 border border-white/10 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomLevel <= 0.5}
                className="p-1 sm:p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <button
                type="button"
                onClick={toggleZoom}
                className="px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-mono font-bold text-purple-300 hover:text-white transition-colors"
                title="Click to toggle Zoom"
              >
                {Math.round(zoomLevel * 100)}%
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomLevel >= 3}
                className="p-1 sm:p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition-colors"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              {zoomLevel !== 1 && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Download Button */}
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-primary text-white font-bold text-xs hover:scale-105 disabled:opacity-70 transition-all duration-200"
              title="Download Image"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{downloading ? "Saving..." : "Download"}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-xl bg-slate-800 hover:bg-red-500/20 hover:text-red-400 text-white transition-colors duration-200"
              aria-label="Close Lightbox"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Dedicated Image Viewport (isolated from description footer so zoom never overlaps text) */}
        <div className="relative flex-1 min-h-0 bg-slate-950 flex overflow-hidden">
          {itemsList.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevItem}
                className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-primary hover:border-primary hover:scale-110 active:scale-95 transition-all duration-300 shadow-2xl z-20"
                aria-label="Previous Image"
                title="Previous Image (Left Arrow)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <button
                type="button"
                onClick={handleNextItem}
                className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-primary hover:border-primary hover:scale-110 active:scale-95 transition-all duration-300 shadow-2xl z-20"
                aria-label="Next Image"
                title="Next Image (Right Arrow)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            ref={viewportRef}
            className="w-full h-full overflow-auto p-3 sm:p-6 flex scrollbar-thin"
          >
            <div
              onClick={toggleZoom}
              className={`m-auto shrink-0 flex items-center justify-center select-none ${
                zoomLevel > 1 ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
              title={zoomLevel === 1 ? "Click to Zoom In (2x)" : "Click to Fit Screen"}
            >
              <img
                key={currentItem.imageUrl}
                src={currentItem.imageUrl}
                alt={currentItem.title}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    setNaturalSize({
                      url: currentItem.imageUrl,
                      width: img.naturalWidth,
                      height: img.naturalHeight,
                    });
                  }
                }}
                style={imageStyle}
                className={`${
                  imageStyle ? "" : "max-w-full max-h-full object-contain"
                } rounded-xl shadow-2xl border border-white/10 transition-[width,height] duration-200 ease-out`}
              />
            </div>
          </div>
        </div>

        {/* Docked Description Footer - never overlaps the zoomed image */}
        {hasDetails && (
          <div className="shrink-0 border-t border-white/10 bg-slate-900/95">
            <div className="px-4 sm:px-6 py-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
                Diagram Notes & Description
              </span>
              <button
                type="button"
                onClick={() => setShowInfo((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white transition-colors"
              >
                {showInfo ? (
                  <>
                    Hide <ChevronDown className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Show <ChevronUp className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {showInfo && (
              <div className="px-4 sm:px-6 pb-3.5 max-h-28 sm:max-h-36 overflow-y-auto space-y-2.5 scrollbar-thin">
                {currentItem.description && (
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {currentItem.description}
                  </p>
                )}
                {currentItem.highlights && currentItem.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {currentItem.highlights.map((h, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-[10px] sm:text-xs font-semibold text-purple-300"
                      >
                        ✓ {h}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
