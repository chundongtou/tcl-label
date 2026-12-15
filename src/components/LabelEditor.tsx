/**
 * 右侧编辑面板 —— 选中任意一张标签后，逐字段修改。
 *
 * 特别包含「二维码内容」与「条码内容」两个可编辑项：
 *   条码内容默认 = 箱号/托盘号，改了只影响条码，不改标签上印的编号文字
 *   二维码内容默认 = 导入/生成时算好的载荷
 */

import type { LabelData } from '../templates/types'

export interface LabelEditorProps {
  label: LabelData
  index: number
  onChange: (patch: Partial<LabelData>) => void
  onDelete?: () => void
  onDuplicate?: () => void
}

export default function LabelEditor({ label, index, onChange, onDelete, onDuplicate }: LabelEditorProps) {
  const isBox = label.kind === 'box'
  const set = (key: keyof LabelData, value: string) => onChange({ [key]: value } as Partial<LabelData>)

  return (
    <>
      <div className="panel-head">
        <h2>编辑标签 #{index + 1}</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          {onDuplicate && <button className="ghost" onClick={onDuplicate}>复制</button>}
          {onDelete && <button className="ghost" onClick={onDelete}>删除</button>}
        </div>
      </div>

      <div className="panel-body">
        <div className="group">
          <div className="group-title">标签内容</div>

          <div className="field">
            <label>物料编码 Part Number</label>
            <input value={label.pn} onChange={(e) => set('pn', e.target.value)} />
          </div>

          <div className="field">
            <label>物料名称 Part Name</label>
            <input value={label.name} onChange={(e) => set('name', e.target.value)} />
          </div>

          <div className="field">
            <label>规格型号 Description</label>
            <textarea value={label.desc} onChange={(e) => set('desc', e.target.value)} rows={2} />
          </div>

          <div className="field">
            <label>批次号 Batch Number</label>
            <input value={label.batchNo ?? ''} onChange={(e) => set('batchNo', e.target.value)} />
          </div>

          <div className="field">
            <label>生产商 Manufactre</label>
            <input value={label.maker} onChange={(e) => set('maker', e.target.value)} />
          </div>

          <div className="field">
            <label>代码 Code</label>
            <input value={label.code} onChange={(e) => set('code', e.target.value)} />
          </div>

          <div className="row2">
            <div className="field">
              <label>数量 Quantity</label>
              <input value={label.qty} onChange={(e) => set('qty', e.target.value)} />
              <div className="hint">A/B 组分托盘标签的整托数量可直接改</div>
            </div>
            <div className="field">
              <label>单位 Unit</label>
              <input value={label.unit} onChange={(e) => set('unit', e.target.value)} />
            </div>
          </div>

          <div className="row2">
            <div className="field">
              <label>生产日期 Production Date</label>
              <input value={label.prodDate} onChange={(e) => set('prodDate', e.target.value)} placeholder="YYYY/M/D" />
            </div>
            <div className="field">
              <label>材料有效期 Vaid Date</label>
              <input value={label.validDate} onChange={(e) => set('validDate', e.target.value)} placeholder="YYYY/M/D" />
            </div>
          </div>

          <div className="field">
            <label>{isBox ? '箱号 Box Number' : '托盘号 Pallet Number'}</label>
            <input value={label.serial} onChange={(e) => set('serial', e.target.value)} />
          </div>

          <div className="field">
            <label>备注 Remark</label>
            <textarea value={label.remarkText ?? ''} onChange={(e) => set('remarkText', e.target.value)} rows={2} />
          </div>
        </div>

        <div className="group">
          <div className="group-title">码内容（可单独编辑）</div>

          <div className="field">
            <label>条码内容（Code128）</label>
            <input
              value={label.barcodeValue ?? label.serial}
              onChange={(e) => onChange({ barcodeValue: e.target.value })}
              placeholder={label.serial}
              style={{ fontFamily: 'ui-monospace, monospace' }}
            />
            <div className="hint">留空则跟随本标签的{isBox ? '箱号' : '托盘号'}：{label.serial}</div>
          </div>

          <div className="field">
            <label>二维码内容</label>
            <textarea
              value={label.qrPayload}
              onChange={(e) => onChange({ qrPayload: e.target.value })}
              rows={3}
              style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11.5 }}
            />
            <div className="hint">改完立即重算二维码</div>
          </div>
        </div>
      </div>
    </>
  )
}
