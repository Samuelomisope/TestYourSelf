// Loads the PDF reader's code while there is internet, so a saved file can still be opened later with no data.
// The service worker keeps these files, so the reader works offline.
export async function warmOfflineViewer() {
  try {
    await import("pdfjs-dist");
    const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    await fetch(worker);
  } catch {
    /* best effort: the file is still saved */
  }
}
