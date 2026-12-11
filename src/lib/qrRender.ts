/**
 * 二维码渲染 —— 本地生成，零依赖云端。
 *
 * 用 qrcode-generator（MIT，2.0.4）产出模块矩阵，自己拼 SVG path。
 * 纠错等级 M、留白 2 模块（任务书第 5 节）。
 */

import qrcode from 'qrcode-generator'

export interface QrRenderResult {
  /** SVG path 的 d 属性（单位 = 模块） */
  path: string
  /** 模块数（含留白） */
  size: number
  /** 不含留白的模块数 */
  modules: number
}

/**
 * 生成二维码 path。
 * @param text   内容
 * @param margin 留白模块数，默认 2
 * @param level  纠错等级，默认 M
 */
export function buildQrPath(text: string, margin = 2, level: 'L' | 'M' | 'Q' | 'H' = 'M'): QrRenderResult {
  const content = (text || '').trim()
  if (!content) {
    return { path: '', size: 0, modules: 0 }
  }

  const qr = qrcode(0, level) // 0 = 自动选版本
  qr.addData(content)
  qr.make()

  const count = qr.getModuleCount()
  const total = count + margin * 2
  const parts: string[] = []

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) {
        const x = col + margin
        const y = row + margin
        parts.push(`M${x} ${y}h1v1h-1z`)
      }
    }
  }

  return { path: parts.join(''), size: total, modules: count }
}

/** 生成完整 SVG 字符串，便于导出或塞进 <img> */
export function buildQrSvg(text: string, sizePx = 200, margin = 2): string {
  const { path, size } = buildQrPath(text, margin)
  if (!path) return ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
}
