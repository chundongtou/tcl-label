/**
 * 标签渲染零件 —— 所有模板共用。
 *
 * 栅格：3 列 × (1 页眉 + 10 行)，尺寸来自 template-spec 的 PDF 实测值。
 * 二维码跨第 1-3 行（pn / name / desc），所以用 grid-row: 2 / span 3 占位，
 * 那三行的内容只铺前两列。
 */

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { renderBarcodeSvg } from '../lib/barcode'
import { buildQrPath } from '../lib/qrRender'
import { ARTWORK, COPY, DESIGN } from '../lib/template-spec'

export interface FieldCellProps {
  zh: string
  en: string
  row: number
  col?: number
  span?: number
  style?: CSSProperties
}

export function FieldCell({ zh, en, row, col = 1, span = 1, style }: FieldCellProps) {
  return (
    <div
      className={`label-cell label-field${col + span - 1 === 4 ? ' col-last' : ''}`}
      style={{ gridRow: row, gridColumn: `${col} / span ${span}`, ...style }}
    >
      <span className="zh">{zh}</span>
      <span className="en">{en}</span>
    </div>
  )
}

export interface ValueCellProps {
  children: ReactNode
  row: number
  col?: number
  span?: number
  className?: string
  style?: CSSProperties
  /** 最后一行要抹掉底边线 */
  lastRow?: boolean
}

export function ValueCell({ children, row, col = 2, span = 1, className = '', style, lastRow }: ValueCellProps) {
  const colLast = col + span - 1 === 4
  return (
    <div
      className={`label-cell label-value ${className}${colLast ? ' col-last' : ''}${lastRow ? ' row-last' : ''}`}
      style={{ gridRow: row, gridColumn: `${col} / span ${span}`, ...style }}
    >
      {children}
    </div>
  )
}

/** 二维码：跨第 2-4 行（grid 行号），第 3 列 */
export function QrCell({ payload, lastRow }: { payload: string; lastRow?: boolean }) {
  const { path, size } = useMemo(() => buildQrPath(payload, 2, 'M'), [payload])
  return (
    <div
      className={`label-cell label-qr col-last${lastRow ? ' row-last' : ''}`}
      style={{
        gridRow: '2 / span 3',
        gridColumn: 4,
        width: `${ARTWORK.qr.size}mm`,
        marginLeft: 'auto',
        marginRight: 'auto',
      }}
    >
      {path ? (
        <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="二维码">
          <rect width={size} height={size} fill="#fff" />
          <path d={path} fill="#000" />
        </svg>
      ) : (
        <div style={{ fontSize: '8pt', color: '#999' }}>无二维码内容</div>
      )}
    </div>
  )
}

/** 条码：JsBarcode 只画条纹，人眼可读文字单独画（避免 SVG 横向拉伸时把字拉变形）。
 *  inline=true 时不套 label-cell 栅格定位，由外层行容器控制布局（箱号整行加宽用）。 */
export function BarcodeCell({ value, row, lastRow, inline }: {
  value: string
  row?: number
  lastRow?: boolean
  inline?: boolean
}) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    renderBarcodeSvg(ref.current, value, {
      width: 2,
      height: 70,
      margin: 4,
      displayValue: false,
    })
  }, [value])

  const content = (
    <>
      <svg ref={ref} preserveAspectRatio="none" />
      <div className="barcode-text">{value}</div>
    </>
  )

  if (inline) {
    return <div className="barcode-main">{content}</div>
  }

  return (
    <div
      className={`label-cell label-barcode col-last${lastRow ? ' row-last' : ''}`}
      style={{ gridRow: row, gridColumn: '2 / span 3' }}
    >
      {content}
    </div>
  )
}

export function HeaderCell() {
  return (
    <div className="label-header" style={{ gridRow: 1 }}>
      {/* 内联 SVG logo：红 TCL + 黑 中环，按 PDF 比例 44.41×7.15mm */}
      <svg
        className="brand-logo"
        viewBox="0 0 444 72"
        role="img"
        aria-label="TCL 中环"
        preserveAspectRatio="xMidYMid meet"
      >
        <text x="0" y="58" fontFamily="Arial Narrow, Arial, sans-serif" fontWeight="700"
              fontSize="72" fill="#E60012" textLength="156" lengthAdjust="spacingAndGlyphs">TCL</text>
        <text x="176" y="58" fontFamily="SimHei, Microsoft YaHei, sans-serif" fontWeight="700"
              fontSize="66" fill="#000000" textLength="132" lengthAdjust="spacingAndGlyphs">中环</text>
      </svg>
      <div className="brand-sub">{COPY.brandSub}</div>
    </div>
  )
}

/** 整帧：外层 grid */
export function LabelGrid({ children }: { children: ReactNode }) {
  return (
    <div className="label" style={{ width: `${DESIGN.width}mm`, height: `${DESIGN.height}mm` }}>
      {children}
    </div>
  )
}

/** 打印用的外层容器（150×120，含非等比缩放） */
export function LabelPage({ children }: { children: ReactNode }) {
  return (
    <div className="label-page">
      <div className="label-scale">{children}</div>
    </div>
  )
}
