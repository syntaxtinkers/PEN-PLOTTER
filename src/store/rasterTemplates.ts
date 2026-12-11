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
  const { imageId: _imageId, naturalWidth: _naturalWidth, naturalHeight: _naturalHeight,
    targetWidthMm: _targetWidthMm, targetHeightMm: _targetHeightMm, ...settings } = structuredClone(params)
  const next = [...listRasterTemplates(), {
    id: crypto.randomUUID(),
    name: name.trim(),
    settings,
  }]
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    throw new Error('Could not save the template. Browser storage may be full.')
  }
  return next
}
