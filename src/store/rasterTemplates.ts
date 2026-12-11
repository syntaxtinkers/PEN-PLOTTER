import type { RasterParams } from '../elements/raster'

export type RasterTemplateSettings = Omit<RasterParams, 'imageId' | 'naturalWidth' | 'naturalHeight' | 'targetWidthMm' | 'targetHeightMm'>
export interface RasterSettingsTemplate {
  id: string
  name: string
  settings: RasterTemplateSettings
}

const KEY = 'plotter-studio-raster-templates'

export function listRasterTemplates(): RasterSettingsTemplate[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is RasterSettingsTemplate =>
      !!item && typeof item.id === 'string' && typeof item.name === 'string' && !!item.settings,
    )
  } catch {
    return []
  }
}

export function saveRasterTemplate(name: string, params: RasterParams): RasterSettingsTemplate[] {
  const settings = { ...structuredClone(params) } as Partial<RasterParams>
  delete settings.imageId
  delete settings.naturalWidth
  delete settings.naturalHeight
  delete settings.targetWidthMm
  delete settings.targetHeightMm
  const next = [...listRasterTemplates(), {
    id: crypto.randomUUID(),
    name: name.trim(),
    settings: settings as RasterTemplateSettings,
  }]
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    throw new Error('Could not save the template. Browser storage may be full.')
  }
  return next
}
