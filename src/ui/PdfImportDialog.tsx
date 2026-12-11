// Local PDF page import. PDF.js rasterizes the selected page, then it becomes a normal editable
// raster element that can use every existing tracing method (contours, centerline, hatch, TSP, etc.).
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react'
import { usePdfImport } from '../store/pdfImport'
import { useDoc } from '../store/document'
import { addPdfPageElement, openPdfDocument, renderPdfPage, type PdfDocument, type RenderedPdfPage } from '../canvas/importPdf'
import { Modal, Button, Field, SectionTitle, controlClass } from './primitives'
import { toast } from '../store/toast'

const MAX_PDF_BYTES = 100 * 1024 * 1024

function NumberField({
  value,
  onChange,
  min = 1,
  max,
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
}) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  return (
    <input
      type="number"
      min={min}
      max={max}
      step="1"
      className={controlClass}
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        const parsed = Number(event.target.value)
        if (Number.isFinite(parsed) && parsed >= min && (max === undefined || parsed <= max)) onChange(parsed)
      }}
    />
  )
}

export function PdfImportDialog() {
  const pending = usePdfImport((s) => s.pending)
  const close = usePdfImport((s) => s.close)
  const profile = useDoc((s) => s.profile)
  const [doc, setDoc] = useState<PdfDocument | null>(null)
  const docRef = useRef<PdfDocument | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [pageNumber, setPageNumber] = useState(1)
  const [targetSize, setTargetSize] = useState(150)
  const [loading, setLoading] = useState(false)
  const [rendering, setRendering] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rendered, setRendered] = useState<RenderedPdfPage | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const bed = useMemo(() => ({ width: profile.bed.width, height: profile.bed.height }), [profile.bed.width, profile.bed.height])

  useEffect(() => {
    if (!pending) return
    let cancelled = false
    setDoc(null)
    docRef.current = null
    setRendered(null)
    setPreviewUrl(null)
    setPageCount(0)
    setPageNumber(1)
    setError(null)
    if (pending.bytes.byteLength > MAX_PDF_BYTES) {
      setError('This PDF is larger than the 100 MB import limit.')
      return
    }
    setLoading(true)
    void openPdfDocument(pending.bytes).then((loaded) => {
      if (cancelled) {
        void loaded.destroy()
        return
      }
      docRef.current = loaded
      setDoc(loaded)
      setPageCount(loaded.numPages)
      if (loaded.numPages < 1) setError('This PDF contains no pages.')
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not open this PDF.')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
      const current = docRef.current
      docRef.current = null
      if (current) void current.destroy()
    }
  }, [pending])

  useEffect(() => {
    if (!doc || !pending) return
    let cancelled = false
    setRendering(true)
    setError(null)
    setRendered(null)
    void renderPdfPage(doc, pageNumber, targetSize, bed).then((result) => {
      if (cancelled) return
      setRendered(result)
      setPreviewUrl(URL.createObjectURL(result.blob))
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not render this PDF page.')
    }).finally(() => {
      if (!cancelled) setRendering(false)
    })
    return () => {
      cancelled = true
    }
  }, [doc, pageNumber, targetSize, bed, pending])

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const onClose = () => {
    close()
    setDoc(null)
    setRendered(null)
    setPreviewUrl(null)
  }

  const onImport = async () => {
    if (!pending || !rendered || importing) return
    setImporting(true)
    try {
      await addPdfPageElement(rendered.blob, rendered.widthMm, rendered.heightMm, pending.name, pageNumber)
      toast.success(`Imported PDF page ${pageNumber} as an editable image`)
      onClose()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Could not import that PDF page.')
    } finally {
      setImporting(false)
    }
  }

  if (!pending) return null

  return (
    <Modal title={`Import PDF · ${pending.name}`} onClose={onClose} className="w-[34rem] max-w-[calc(100vw-2rem)]">
      <SectionTitle>Page selection</SectionTitle>
      <div className="flex items-center gap-2">
        <Button variant="ghost" disabled={pageNumber <= 1 || loading} onClick={() => setPageNumber((n) => Math.max(1, n - 1))}>
          <ChevronLeft size={15} /> Previous
        </Button>
        <div className="flex-1 text-center text-sm tabular-nums">
          {loading ? 'Reading PDF…' : pageCount ? `Page ${pageNumber} of ${pageCount}` : '—'}
        </div>
        <Button variant="ghost" disabled={pageNumber >= pageCount || loading} onClick={() => setPageNumber((n) => Math.min(pageCount, n + 1))}>
          Next <ChevronRight size={15} />
        </Button>
      </div>
      <SectionTitle>Placement on the active machine bed</SectionTitle>
      <Field label="Longest page edge (mm)">
        <NumberField value={targetSize} max={Math.ceil(Math.max(bed.width, bed.height) - 10)} onChange={setTargetSize} />
      </Field>
      <div className="mt-3 flex min-h-48 items-center justify-center overflow-hidden rounded-md border border-border bg-bg p-2">
        {loading || rendering ? (
          <div className="flex items-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> Rendering page…</div>
        ) : previewUrl ? (
          <img src={previewUrl} alt={`PDF page ${pageNumber} preview`} className="max-h-64 max-w-full object-contain" />
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted"><FileText size={18} /> No page preview</div>
        )}
      </div>
      {rendered && (
        <p className="mt-2 text-xs text-muted">
          {rendered.widthMm.toFixed(1)} × {rendered.heightMm.toFixed(1)} mm · {rendered.pixelWidth} × {rendered.pixelHeight} px
          · centred on the bed
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        PDF pages are rasterized locally (up to 4 megapixels) and imported as regular images. Use the Image inspector to choose line tracing, centreline, hatching, or another conversion method.
      </p>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={() => void onImport()} disabled={!rendered || loading || rendering || importing}>
          {importing ? 'Importing…' : 'Import page'}
        </Button>
      </div>
    </Modal>
  )
}
