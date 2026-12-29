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
      <div className="page-inner">
        <header className="page-head">
          <div className="step-badge">3</div>
          <div className="page-head-txt">
            <h2>标签打印</h2>
            <p className="sub">桶/箱标签与托盘标签分开两块、各自打印；打印请选「实际大小 / 100%」</p>
          </div>
        </header>

        <div className="action-bar">
          <button type="button" onClick={onBack}>← 返回表格</button>
          <div className="spacer" />
          <span className="pill">桶/箱标签 {boxLabels.length} 张</span>
          <span className="pill">托盘标签 {palletLabels.length} 张</span>
        </div>

        <div className="card labels-sec">
          <div className="sec-head">
            <h4>桶 / 箱标签 <span>{boxLabels.length} 张</span></h4>
            <button type="button" className="primary" onClick={() => onPrintGroup('box')} disabled={boxLabels.length === 0}>打印桶/箱标签</button>
          </div>
          <LabelPreview labels={boxLabels} />
        </div>

        <div className="card labels-sec">
          <div className="sec-head">
            <h4>托盘标签 <span>{palletLabels.length} 张</span></h4>
            <button type="button" className="primary" onClick={() => onPrintGroup('pallet')} disabled={palletLabels.length === 0}>打印托盘标签</button>
          </div>
          <LabelPreview labels={palletLabels} />
        </div>
      </div>
    </div>
  )
}
