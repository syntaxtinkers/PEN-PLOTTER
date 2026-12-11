// Built-in reusable plotter setup sheets. They are inserted as ordinary editable SVG-derived paths,
// so the result is saved with the document and uses the normal preview/optimization/G-code pipeline.
import { useDoc } from '../store/document'
import { addSvgElements } from './importSvg'
import { toast } from '../store/toast'

export type StarterTemplateId = 'calibration' | 'registration' | 'engineering' | 'drawing-sheet'

function makeTemplateSvg(id: StarterTemplateId, width: number, height: number): string {
  const m = 10
  const right = width - m
  const bottom = height - m
  const paths: string[] = []
  const add = (d: string) => paths.push(`<path d="${d}"/>`)
  const line = (x1: number, y1: number, x2: number, y2: number) => add(`M${x1} ${y1} L${x2} ${y2}`)
  const rect = (x: number, y: number, w: number, h: number) => add(`M${x} ${y} h${w} v${h} h-${w} Z`)

  if (id === 'calibration') {
    rect(m, m, width - 2 * m, height - 2 * m)
    // Reference rulers along the top and left edges.
    for (let x = 20; x <= right - 5; x += 5) {
      const tick = x % 25 === 0 ? 5 : x % 10 === 0 ? 3 : 1.5
      line(x, m, x, m + tick)
    }
    for (let y = 20; y <= bottom - 5; y += 5) {
      const tick = y % 25 === 0 ? 5 : y % 10 === 0 ? 3 : 1.5
      line(m, y, m + tick, y)
    }
    // Straight-line, circle and curve samples.
    for (let i = 0; i < 5; i++) line(22, 35 + i * 8, Math.min(width - 25, 105), 35 + i * 8)
    for (let i = 0; i < 4; i++) add(`M${Math.min(width - 55, 145 + i * 12)} ${48} a${5 + i * 2} ${5 + i * 2} 0 1 0 ${(10 + i * 4)} 0 a${5 + i * 2} ${5 + i * 2} 0 1 0 -${(10 + i * 4)} 0`)
    let wave = ''
    const wx = Math.min(220, right - 35)
    const ww = Math.max(10, right - wx - 5)
    for (let i = 0; i <= 40; i++) {
      const x = wx + ww * i / 40
      const y = height * 0.38 + Math.sin(i / 40 * Math.PI * 4) * 8
      wave += `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)} `
    }
    add(wave)
    let zig = ''
    const zy = Math.min(bottom - 18, height * 0.68)
    const zx = 22
    const zw = Math.max(30, width - 44)
    for (let i = 0; i <= 24; i++) zig += `${i ? 'L' : 'M'}${(zx + zw * i / 24).toFixed(2)} ${(zy + (i % 2 ? 6 : -6)).toFixed(2)} `
    add(zig)
  } else if (id === 'registration') {
    rect(m, m, width - 2 * m, height - 2 * m)
    const marks = [[m + 8, m + 8], [right - 8, m + 8], [m + 8, bottom - 8], [right - 8, bottom - 8], [width / 2, height / 2]]
    for (const [x, y] of marks) {
      line(x - 6, y, x + 6, y)
      line(x, y - 6, x, y + 6)
      add(`M${x - 2} ${y} a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0`)
    }
    // Edge scale marks make it easier to square the sheet by eye.
    for (let x = width / 2 - 40; x <= width / 2 + 40; x += 10) line(x, m, x, m + 3)
    for (let y = height / 2 - 40; y <= height / 2 + 40; y += 10) line(m, y, m + 3, y)
  } else if (id === 'engineering') {
    rect(m, m, width - 2 * m, height - 2 * m)
    for (let x = m + 5; x < right; x += 5) if ((x - m) % 20 !== 0) line(x, m, x, bottom)
    for (let y = m + 5; y < bottom; y += 5) if ((y - m) % 20 !== 0) line(m, y, right, y)
    for (let x = m + 20; x < right; x += 20) line(x, m, x, bottom)
    for (let y = m + 20; y < bottom; y += 20) line(m, y, right, y)
  } else {
    // A clean drawing-sheet border and an empty title/revision block, all geometry not typography.
    rect(m, m, width - 2 * m, height - 2 * m)
    const titleW = Math.min(120, width * 0.38)
    const titleH = Math.min(34, height * 0.19)
    const tx = right - titleW
    const ty = bottom - titleH
    rect(tx, ty, titleW, titleH)
    line(tx, ty + titleH * 0.48, right, ty + titleH * 0.48)
    line(tx + titleW * 0.63, ty + titleH * 0.48, tx + titleW * 0.63, bottom)
    line(tx + titleW * 0.82, ty + titleH * 0.48, tx + titleW * 0.82, bottom)
    // A small centre mark in the drawing field.
    line(width / 2 - 5, height / 2, width / 2 + 5, height / 2)
    line(width / 2, height / 2 - 5, width / 2, height / 2 + 5)
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}"><g fill="none" stroke="#000000" stroke-width="0.22" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</g></svg>`
}

const TEMPLATE_NAMES: Record<StarterTemplateId, string> = {
  calibration: 'Pen calibration sheet',
  registration: 'Registration & alignment frame',
  engineering: 'Engineering grid',
  'drawing-sheet': 'Technical drawing sheet',
}

/** Insert one starter sheet, scaled to the active machine's bed, as a single undoable vector group. */
export function insertStarterTemplate(id: StarterTemplateId): void {
  const { profile } = useDoc.getState()
  const svg = makeTemplateSvg(id, profile.bed.width, profile.bed.height)
  try {
    const count = addSvgElements(new TextEncoder().encode(svg), {
      occlude: false,
      targetSize: Math.max(profile.bed.width, profile.bed.height),
      pxToMm: 25.4 / 96,
      fillStyle: 'none',
      density: 0.8,
      mapDensity: false,
      colorToPen: false,
      groupName: TEMPLATE_NAMES[id],
    })
    if (count > 0) toast.success(`${TEMPLATE_NAMES[id]} added to the document`)
    else toast.error('The starter template could not be parsed.')
  } catch {
    toast.error('The starter template could not be inserted.')
  }
}
