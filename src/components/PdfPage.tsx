import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, ExternalLink, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/language";

/** One page of the original PDF, drawn as a picture, with buttons to turn pages and enlarge. */
export function PdfPage({
  pdf,
  url,
  failed,
  page,
  onPage,
}: {
  pdf?: PDFDocumentProxy;
  url?: string;
  failed?: boolean;
  page: number;
  onPage: (page: number) => void;
}) {
  const { t } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [broken, setBroken] = useState(false);
  // 0 while hidden, e.g. the side panel on a phone.
  const [space, setSpace] = useState(0);

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => setSpace(Math.floor(entry?.contentRect.width ?? 0)));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !space || !canvas.current) return;
    const target = canvas.current;
    const width = space * zoom;
    let task: { promise: Promise<unknown>; cancel: () => void } | undefined;
    let active = true;
    setBroken(false);
    const draw = async () => {
      const source = await pdf.getPage(page);
      if (!active) return;
      const scale = width / source.getViewport({ scale: 1 }).width;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = source.getViewport({ scale: scale * density });
      target.width = viewport.width;
      target.height = viewport.height;
      target.style.width = `${width}px`;
      task = source.render({ canvas: target, viewport });
      await task.promise;
    };
    draw().catch((error: unknown) => {
      if (active && !(error instanceof Error && error.name === "RenderingCancelledException")) setBroken(true);
    });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [pdf, page, zoom, space]);

  return (
    // Without min-w-0 the enlarged page would stretch its dialog, and so itself, without end.
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center">
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("Poprzednia strona PDF")}
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <p role="status" className="text-sm font-semibold">
            {t("Strona")} {page}
            {pdf && ` ${t("z")} ${pdf.numPages}`}
          </p>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("Następna strona PDF")}
            disabled={!pdf || page >= pdf.numPages}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <Button size="sm" variant="ghost" aria-pressed={zoom > 1} onClick={() => setZoom(zoom > 1 ? 1 : 2)}>
          {zoom > 1 ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
          {zoom > 1 ? t("Zmniejsz") : t("Powiększ")}
        </Button>
      </div>
      {failed || broken ? (
        <p role="alert" className="py-4 text-destructive">
          {t("Nie udało się pokazać strony PDF.")}
        </p>
      ) : (
        !pdf && (
          <p role="status" className="py-4 text-muted-foreground">
            {t("Wczytywanie PDF")}…
          </p>
        )
      )}
      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label={t("Strona z PDF")}
        className={`max-h-[65dvh] overflow-auto rounded-lg border border-border lg:max-h-[calc(100dvh-13rem)] ${pdf && !broken ? "" : "h-0 border-0"}`}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label={`${t("Oryginalny PDF, strona")} ${page}`}
          className="block max-w-none"
        />
      </div>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"
        >
          <ExternalLink aria-hidden className="size-4" /> {t("Otwórz cały PDF")}
        </a>
      )}
    </div>
  );
}
