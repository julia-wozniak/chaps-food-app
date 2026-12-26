import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { supabase } from "@/integrations/supabase/client";
import { PDF_BUCKET } from "./pdf-import";

/** Opens a PDF in the browser. The viewer is loaded only when a PDF is shown. */
export async function openPdf(data: ArrayBuffer) {
  // The "legacy" build also runs on phones that are a few years old.
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs.getDocument({ data }).promise;
}

async function readTexts(pdf: PDFDocumentProxy) {
  const texts: string[] = [];
  for (let page = 1; page <= pdf.numPages; page++) {
    const { items } = await (await pdf.getPage(page)).getTextContent();
    texts.push(items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  return texts;
}

type PdfState = {
  pdf?: PDFDocumentProxy;
  /** Link to the whole file, valid while the screen is open. */
  url?: string;
  /** Text of every page; empty strings for scans. */
  texts?: string[];
  failed?: boolean;
};

/** The person's private meal plan, kept only in this tab's memory. */
export function useStoredPdf(path: string | null): PdfState {
  const [state, setState] = useState<PdfState>({});
  useEffect(() => {
    if (!path) return;
    let active = true;
    let close = () => {};
    const load = async () => {
      const { data: file, error } = await supabase.storage.from(PDF_BUCKET).download(path);
      if (error || !file) throw new Error("PDF not loaded");
      const pdf = await openPdf(await file.arrayBuffer());
      const url = URL.createObjectURL(new Blob([file], { type: "application/pdf" }));
      close = () => {
        URL.revokeObjectURL(url);
        void pdf.loadingTask.destroy();
      };
      if (!active) return close();
      setState({ pdf, url });
      const texts = await readTexts(pdf);
      if (active) setState({ pdf, url, texts });
    };
    load().catch(() => {
      if (active) setState((current) => ({ ...current, failed: !current.pdf }));
    });
    return () => {
      active = false;
      close();
      setState({});
    };
  }, [path]);
  return state;
}
