/**
 * 条码渲染 —— 本地生成，不调云端。
 *
 * Code128 自动选 B/C 子集（JsBarcode 内部处理）。
 * 模块窄条 ≥0.25mm：由 width 参数（每模块像素）与渲染尺寸共同保证；
 * 左右静区由 margin 参数控制。
 */

import JsBarcode from 'jsbarcode'

export interface BarcodeOptions {
  /** 每模块宽度（px）。打印 150mm 宽时建议 2 */
  width?: number
  /** 条码高（px，不含人眼可读文字） */
  height?: number
  /** 静区（px） */
  margin?: number
  fontSize?: number
  textMargin?: number
  /** 是否由 JsBarcode 画人眼可读文字（标签里文字单独画，避免随 SVG 拉伸变形） */
  displayValue?: boolean
}

const DEFAULTS: Required<BarcodeOptions> = {
  width: 2,
  height: 70,
  margin: 8,
  fontSize: 14,
  textMargin: 2,
  displayValue: true,
}

/** 渲染到已有 SVG 元素（浏览器）。返回是否成功。 */
export function renderBarcodeSvg(
  svg: SVGSVGElement | null,
  value: string,
  options: BarcodeOptions = {},
): boolean {
  if (!svg) return false
  const text = (value || '').trim()
  if (!text) {
    svg.innerHTML = ''
    return false
  }
  try {
    JsBarcode(svg, text, {
      format: 'CODE128',
      ...DEFAULTS,
      ...options,
      valid: (valid: boolean) => {
        if (!valid) throw new Error('Code128 无法编码该内容')
      },
    })
    return true
  } catch {
    svg.innerHTML = ''
    return false
  }
}

/** 校验一段文本能否被 Code128 编码（不渲染） */
export function canEncodeBarcode(value: string): boolean {
  const text = (value || '').trim()
  if (!text) return false
  // Code128 支持 ASCII 0-127；编号只用大写字母数字，这里做保守判断
  return /^[\x20-\x7E]+$/.test(text)
}
