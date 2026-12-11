// Holds a locally selected PDF while the import dialog loads its page list and raster preview.
// The bytes stay in memory only; no PDF content is uploaded or persisted by this store.
import { create } from 'zustand'

export interface PendingPdf {
  bytes: Uint8Array
  name: string
}

interface Store {
  pending: PendingPdf | null
  open: (p: PendingPdf) => void
  close: () => void
}

export const usePdfImport = create<Store>((set) => ({
  pending: null,
  open: (pending) => set({ pending }),
  close: () => set({ pending: null }),
}))
