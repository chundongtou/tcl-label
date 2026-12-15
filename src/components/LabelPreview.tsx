/**
 * 中部预览 —— 屏幕上看缩放后的 1:1 效果，打印时输出精确尺寸。
 *
 * 两处用途：
 *   1. 界面里：<LabelPreview labels onPrint onGenerate ... />（带工具条、可缩放）
 *   2. 打印根：<LabelPreview labels printOnly />（只出标签，不带任何外壳）
 */

import { useMemo, useState } from 'react'
import { SerialLabel } from '../templates/box'
import { DasLabel } from '../templates/das'
import { PalletBarcodeLabel } from '../templates/palletBarcode'
import type { LabelData } from '../templates/types'

/** 按品牌选模板：一道用 DasLabel（多批次号、无图纸号），其余用 TCL 版 */
function LabelView({ data }: { data: LabelData }) {
  if (data.brand === 'das') return <DasLabel data={data} />
  return <SerialLabel data={data} />
}

export interface LabelPreviewProps {
  labels: LabelData[]
  total: number
  /** 只渲染标签本身（打印用） */
  printOnly?: boolean
  onPrint?: () => void
  onGenerate?: () => void
  onExportCsv?: () => void
  pickedCount?: number
  toast?: string
}

const ZOOMS = [0.5, 0.65, 0.8, 1] as const

/** 屏幕预览最多画这么多张；打印根则渲染全部。 */
const PREVIEW_LIMIT = 8

export default function LabelPreview({
  labels, total, printOnly, onPrint, onGenerate, onExportCsv, pickedCount = 0, toast,
}: LabelPreviewProps) {
  const [zoom, setZoom] = useState<number>(0.65)

  // 打印根渲染全部；屏幕预览只渲染前 PREVIEW_LIMIT 张，
  // 否则 200 张时每个标签都要跑一次 JsBarcode + 二维码，耗时翻倍。
  const visible = printOnly ? labels : labels.slice(0, PREVIEW_LIMIT)

  const body = useMemo(() => {
    if (labels.length === 0) {
      return (
        <div className="empty">
          还没有可预览的标签<br />
          左侧填完参数、编号通过校验后自动出现在这里
        </div>
      )
    }
    const items = visible.map((data, index) => (
      <div key={`${data.serial}-${index}`} className="preview-item">
        <LabelView data={data} />
        {data.brand !== 'das' && data.remarkVariant === 'glass' && (
          <div style={{ marginTop: 6 }}>
            <PalletBarcodeLabel serial={data.serial} />
          </div>
        )}
      </div>
    ))
    const rest = labels.length - visible.length
    if (rest > 0 && !printOnly) {
      items.push(
        <div key="__more" className="hint" style={{ textAlign: 'center', padding: '8px 0' }}>
          预览只画前 {visible.length} 张；另有 {rest} 张在打印时会全部输出
        </div>,
      )
    }
    return items
  }, [labels, visible, printOnly])

  if (printOnly) {
    return <>{body}</>
  }

  return (
    <>
      <div className="preview-bar">
        <span style={{ fontSize: 12.5, color: 'var(--c-muted)' }}>
          共 {total} 张{labels.length !== total ? `（选中 ${labels.length}）` : ''}
        </span>
        <div className="spacer" />
        <div className="seg" style={{ maxWidth: 220 }}>
          {ZOOMS.map((z) => (
            <button key={z} className={zoom === z ? 'on' : ''} onClick={() => setZoom(z)}>{Math.round(z * 100)}%</button>
          ))}
        </div>
        {onGenerate && (
          <button onClick={onGenerate} disabled={labels.length === 0}>
            加入批次
          </button>
        )}
        {onExportCsv && (
          <button onClick={onExportCsv} disabled={labels.length === 0}>
            导出清单
          </button>
        )}
        {onPrint && (
          <button className="primary" onClick={onPrint} disabled={labels.length === 0}>
            打印 {pickedCount > 0 ? `(选中 ${pickedCount})` : ''}
          </button>
        )}
      </div>

      {toast && (
        <div style={{ padding: '6px 14px', fontSize: 12.5, color: 'var(--c-ok)' }}>{toast}</div>
      )}

      <div className="preview-stage">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top center',
            transition: 'transform .15s',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {body}
          </div>
        </div>
        <div className="hint" style={{ marginTop: 'auto', paddingTop: 12, textAlign: 'center' }}>
          屏幕是缩放预览；打印时按 150×120mm 精确输出，请在打印对话框选「实际大小 / 100%」
        </div>
      </div>
    </>
  )
}
