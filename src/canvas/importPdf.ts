// PDF import uses Mozilla PDF.js in the browser to render one selected page to a PNG.
// The PDF remains local: only the PDF.js runtime is fetched from jsDelivr on first use. Rendered
// pages enter the same IndexedDB-backed raster tracing workflow as ordinary images.
import { useDoc } from '../store/document'
import { importImage } from '../store/images'
import { defaultRasterParams } from '../elements/raster'

const PDFJS_VERSION = '4.10.38'
const PDFJS_BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build/`
const MAX_RENDER_PIXELS = 4_000_000
const MAX_RENDER_EDGE = 4096
const RENDER_PIXELS_PER_MM = 8

interface PdfViewport {
  width: number
  height: number
}
interface PdfPage {
  getViewport: (options: { scale: number }) => PdfViewport
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }) => { promise: Promise<void> }
}
export interface PdfDocument {
  numPages: number
  getPage: (pageNumber: number) => Promise<PdfPage>
  destroy: () => Promise<void>
}
interface PdfJsModule {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (options: { data: Uint8Array; isEvalSupported: boolean; verbosity: number }) => {
    promise: Promise<PdfDocument>
  }
}

let pdfJsPromise: Promise<PdfJsModule> | null = null

async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfJsPromise) {
    pdfJsPromise = (async () => {
      // @vite-ignore: this is an intentionally lazy, version-pinned browser ESM dependency.
      const pdfjs = (await import(/* @vite-ignore */ `${PDFJS_BASE}pdf.min.mjs`)) as PdfJsModule
      pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`
      return pdfjs
    })().catch((error) => {
      pdfJsPromise = null
      throw error
    })
  }
  return pdfJsPromise
}

/** Load the document in the browser. A copy is passed because PDF.js may transfer its input buffer. */
export async function openPdfDocument(bytes: Uint8Array): Promise<PdfDocument> {
  const pdfjs = await loadPdfJs()
  return pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise
}

export interface RenderedPdfPage {
  blob: Blob
  widthMm: number
  heightMm: number
  pixelWidth: number
  pixelHeight: number
}

/** Render a PDF page with an 8 px/mm target, capped to a 4 MP canvas for predictable memory use. */
export async function renderPdfPage(
  doc: PdfDocument,
  pageNumber: number,
  targetLongestSideMm: number,
  bed: { width: number; height: number },
): Promise<RenderedPdfPage> {
  const page = await doc.getPage(pageNumber)
  const unitViewport = page.getViewport({ scale: 1 })
  if (!(unitViewport.width > 0 && unitViewport.height > 0)) throw new Error('The selected PDF page has invalid dimensions.')

  // PDF user-space units are 1/72 inch. Preserve the page aspect ratio and fit within the machine bed.
  const physicalWidthMm = unitViewport.width * 25.4 / 72
  const physicalHeightMm = unitViewport.height * 25.4 / 72
  const desiredScale = Math.max(1, targetLongestSideMm) / Math.max(physicalWidthMm, physicalHeightMm)
  const bedScale = Math.min(
    1,
    Math.max(1, bed.width - 10) / (physicalWidthMm * desiredScale),
    Math.max(1, bed.height - 10) / (physicalHeightMm * desiredScale),
  )
  const sizeFactor = desiredScale * bedScale
  const widthMm = physicalWidthMm * sizeFactor
  const heightMm = physicalHeightMm * sizeFactor

  const requestedScale = Math.max(0.1, widthMm * RENDER_PIXELS_PER_MM / unitViewport.width)
  const pixelBudgetScale = Math.sqrt(MAX_RENDER_PIXELS / (unitViewport.width * unitViewport.height))
  const edgeBudgetScale = MAX_RENDER_EDGE / Math.max(unitViewport.width, unitViewport.height)
  const scale = Math.min(requestedScale, pixelBudgetScale, edgeBudgetScale)
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(viewport.width))
  canvas.height = Math.max(1, Math.ceil(viewport.height))
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Could not create a canvas for PDF rendering.')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: context, viewport }).promise
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not encode the rendered PDF page.')), 'image/png')
  })
  const result = {
    blob,
    widthMm,
    heightMm,
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
  }
  canvas.width = 0
  canvas.height = 0
  return result
}

/** Add the rendered page as an editable raster element, centred on the active machine bed. */
export async function addPdfPageElement(
  blob: Blob,
  widthMm: number,
  heightMm: number,
  fileName: string,
  pageNumber: number,
): Promise<string> {
  const { imageId, width, height } = await importImage(blob)
  const { profile } = useDoc.getState()
  const params = defaultRasterParams(imageId, width, height, widthMm, heightMm)
  const id = useDoc.getState().addElement(
    'raster',
    params,
    {
      x: (profile.bed.width - widthMm) / 2,
      y: (profile.bed.height - heightMm) / 2,
    },
  )
  // Raster params are intentionally shared with image tracing; the element label remains "Image".
  void fileName
  void pageNumber
  return id
}
