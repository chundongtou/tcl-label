/**
 * 中部预览 —— 全部标签竖列，选中任意一张可在右侧编辑。
 *
 * 两处用途：
 *   1. 界面里：带工具条、缩放、点击选中
 *   2. 打印根：只出标签，不带任何外壳
 */

import { useMemo, useState } from 'react'
import { SerialLabel } from '../templates/box'
import { DasLabel } from '../templates/das'
import type { LabelData } from '../templates/types'

/** 按品牌选模板：默认中环（SerialLabel），仅 data.brand === 'das' 时用一道模板 */
function LabelView({ data }: { data: LabelData }) {
  if (data.brand === 'das') return <DasLabel data={data} />
  return <SerialLabel data={data} />
}

export interface LabelPreviewProps {
  labels: LabelData[]
  /** 当前选中的标签 id */
  selectedId?: string | null
  onSelect?: (id: string) => void
  /** 只渲染标签本身（打印用） */
  printOnly?: boolean
  onPrint?: () => void
  onExportCsv?: () => void
  toast?: string
}

const ZOOMS = [0.5, 0.65, 0.8, 1] as const

/** 给标签生成稳定 id：serial 可能重复（托标签），所以带序号 */
export function labelId(label: LabelData, index: number): string {
  return `${label.labelType ?? label.kind}:${label.serial}:${index}`
}

export default function LabelPreview({
  labels, selectedId, onSelect, printOnly, onPrint, onExportCsv, toast,
}: LabelPreviewProps) {
  const [zoom, setZoom] = useState<number>(0.65)

  const body = useMemo(() => {
    if (labels.length === 0) {
      return (
        <div className="empty">
          还没有标签<br />
          左侧选标签类型生成，或上传送货单批量导入
        </div>
      )
    }
    return labels.map((data, index) => {
      const id = labelId(data, index)
      const selected = selectedId === id
      return (
        <div
          key={id}
          className={`preview-item${selected ? ' selected' : ''}`}
          onClick={() => onSelect?.(id)}
          title={onSelect ? '点击编辑这张标签' : undefined}
        >
          <LabelView data={data} />
        </div>
      )
    })
  }, [labels, selectedId, onSelect])

  if (printOnly) {
    return <>{body}</>
  }

  return (
    <>
      <div className="preview-bar">
        <span style={{ fontSize: 12.5, color: 'var(--c-muted)' }}>
          共 {labels.length} 张{onSelect && labels.length > 0 ? ' · 点击某张可编辑' : ''}
        </span>
        <div className="spacer" />
        <div className="seg" style={{ maxWidth: 220 }}>
          {ZOOMS.map((z) => (
            <button key={z} className={zoom === z ? 'on' : ''} onClick={() => setZoom(z)}>{Math.round(z * 100)}%</button>
          ))}
        </div>
        {onExportCsv && (
          <button onClick={onExportCsv} disabled={labels.length === 0}>
            导出清单
          </button>
        )}
        {onPrint && (
          <button className="primary" onClick={onPrint} disabled={labels.length === 0}>
            打印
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
