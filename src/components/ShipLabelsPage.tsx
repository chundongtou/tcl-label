/**
 * 第三页 · 标签打印（第三层）
 *
 * 桶/箱标签 与 托盘标签分开两块，各自预览、各自打印（不混在一起）。
 */

import LabelPreview from './LabelPreview'
import type { LabelData } from '../templates/types'

export interface ShipLabelsPageProps {
  boxLabels: LabelData[]
  palletLabels: LabelData[]
  onBack: () => void
  onPrintGroup: (group: 'box' | 'pallet') => void
}

export default function ShipLabelsPage({ boxLabels, palletLabels, onBack, onPrintGroup }: ShipLabelsPageProps) {
  return (
    <div className="page-body">
      <div className="card">
        <div className="card-head">
          <h3>③ 标签打印</h3>
          <span className="hint">桶/箱标签 {boxLabels.length} 张 · 托盘标签 {palletLabels.length} 张（两组分开打印，打印请选「实际大小 / 100%」）</span>
        </div>
        <div className="btn-row" style={{ marginBottom: 10 }}>
          <button onClick={onBack}>← 返回表格</button>
        </div>
      </div>

      <div className="card labels-sec">
        <div className="sec-head">
          <h4>桶 / 箱标签（{boxLabels.length} 张）</h4>
          <button className="primary" onClick={() => onPrintGroup('box')} disabled={boxLabels.length === 0}>打印桶/箱标签</button>
        </div>
        <LabelPreview labels={boxLabels} />
      </div>

      <div className="card labels-sec">
        <div className="sec-head">
          <h4>托盘标签（{palletLabels.length} 张）</h4>
          <button className="primary" onClick={() => onPrintGroup('pallet')} disabled={palletLabels.length === 0}>打印托盘标签</button>
        </div>
        <LabelPreview labels={palletLabels} />
      </div>
    </div>
  )
}
