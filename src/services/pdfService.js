import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function loadPdfEngine() {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdf;
}
