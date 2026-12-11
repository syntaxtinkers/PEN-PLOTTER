import { useEffect, useState } from 'react'
import { Check, Copy, Download, Loader2, Printer, RefreshCw } from 'lucide-react'
import { runPipeline } from '../core/pipeline'
import { emitGrbl } from '../core/pipeline/emitGrbl'
import { validateProfile } from '../core/profileValidation'
import { useDoc } from '../store/document'
import { useSerial } from '../store/serial'
import { usePlotSession } from '../store/plotSession'
import { useDocuments } from '../store/documents'
import { downloadBlob, safeFilename } from '../output/download'
import { plotGcode } from '../output/export'
import { toast } from '../store/toast'
import { Modal, Button } from './primitives'

export function PrintPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const elements = useDoc((s) => s.elements)
  const profile = useDoc((s) => s.profile)
  const fiducial = useDoc((s) => s.fiducial)
  const connected = useSerial((s) => s.connected)
  const connecting = useSerial((s) => s.connecting)
  const phase = usePlotSession((s) => s.phase)
  const [code, setCode] = useState('')
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setGenerating(true)
    setError(null)
    setCode('')
    if (!elements.length) {
      setError('Add an image or drawing before opening Print.')
      setGenerating(false)
      return
    }
    const problems = validateProfile(profile)
    if (problems.length) {
      setError('Machine settings need attention before G-code can be prepared.')
      setGenerating(false)
      return
    }
    void runPipeline(elements, profile, fiducial).then((out) => {
      if (cancelled) return
      if (out.kind === 'gcode') setCode(out.gcode)
      else if (out.kind === 'grbl' && profile.kind === 'grbl') setCode(emitGrbl(out.tape, profile))
      else setError('This plotter uses live motion streaming rather than a G-code file. You can still start it from this panel.')
    }).catch((cause) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'Could not prepare the print job.')
    }).finally(() => {
      if (!cancelled) setGenerating(false)
    })
    return () => { cancelled = true }
  }, [open, elements, profile, fiducial, refreshKey])

  if (!open) return null
  const start = () => {
    if (profile.kind === 'grbl' || profile.kind === 'axidraw') {
      void usePlotSession.getState().start()
      onClose()
    } else if (profile.device) {
      void plotGcode().then(onClose).catch((cause) => toast.error(cause instanceof Error ? cause.message : 'Could not send the job.'))
    } else {
      toast.info('Connect a printer in Machine settings first.')
    }
  }
  const download = () => {
    if (!code) return
    const name = safeFilename(useDocuments.getState().activeName, 'plotter-studio')
    downloadBlob(name + '.gcode', new Blob([code], { type: 'text/plain;charset=utf-8' }))
  }
  const copy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      toast.error('Clipboard access was blocked by the browser.')
    }
  }
  const canStream = (profile.kind === 'grbl' || profile.kind === 'axidraw') && connected
  const isRunning = phase !== 'idle'

  return (
    <Modal title="Print · UGS workspace" onClose={onClose} className="w-[min(58rem,calc(100vw-2rem))]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-bg px-3 py-2">
        <div className="min-w-0">
          <div className="text-sm font-medium">{profile.name}</div>
          <div className="text-xs text-muted">{profile.bed.width} × {profile.bed.height} mm · {profile.kind.toUpperCase()}</div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className={connected ? 'h-2 w-2 rounded-full bg-green-500' : 'h-2 w-2 rounded-full bg-muted'} />
          {connecting ? 'Connecting…' : connected ? 'Plotter connected' : 'Plotter not connected'}
          {!connected && (profile.kind === 'grbl' || profile.kind === 'axidraw') && (
            <Button variant="ghost" disabled={connecting} onClick={() => void useSerial.getState().connect(profile.kind === 'grbl' ? 'grbl' : 'axidraw', profile.kind === 'grbl' ? profile.baudRate : undefined)}>
              Connect
            </Button>
          )}
        </div>
      </div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted">Generated G-code</div>
        <div className="flex gap-1">
          <Button variant="ghost" disabled={generating} onClick={() => setRefreshKey((value) => value + 1)}><RefreshCw size={14} /> Refresh</Button>
          <Button variant="ghost" disabled={!code} onClick={() => void copy()}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</Button>
          <Button variant="ghost" disabled={!code} onClick={download}><Download size={14} /> Save G-code</Button>
        </div>
      </div>
      <textarea
        readOnly
        value={generating ? 'Preparing toolpath…' : code}
        spellCheck={false}
        className="h-64 w-full resize-y rounded-md border border-border bg-bg p-3 font-mono text-xs leading-5 text-text outline-none"
        aria-label="Generated G-code"
      />
      {generating && <div className="mt-2 flex items-center gap-2 text-xs text-muted"><Loader2 size={14} className="animate-spin" /> Building optimized toolpath…</div>}
      {error && <p role="status" className="mt-2 text-xs text-muted">{error}</p>}
      {profile.kind === 'grbl' && !connected && <p className="mt-2 text-xs text-muted">The app will automatically reconnect to the previously authorized GRBL port when the browser allows it. If it is not connected, use Machine settings to grant the port once.</p>}
      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={onClose}>Back to design</Button>
        <Button variant="primary" disabled={generating || isRunning || (!canStream && !profile.device) || (profile.kind !== 'axidraw' && !code && !profile.device)} onClick={start}>
          <Printer size={15} /> {isRunning ? 'Plot running…' : 'Start print'}
        </Button>
      </div>
    </Modal>
  )
}
