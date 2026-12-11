/**
 * 左侧表单 —— 用户每次填写的东西（第三类字段）。
 *
 * 派生结果（编号 / 有效期 / 二维码）由 App 算出后作为 props 传进来，
 * 这里只负责展示与回填，不重复计算。
 */

import { useMemo } from 'react'
import type { Material } from '../lib/materials'
import { REMARK_OPTIONS } from '../lib/materials'
import { formatInputDate, today } from '../lib/dateRules'
import type { ValidityResult } from '../lib/dateRules'
import type { NumberingInput } from '../lib/numbering'
import { canMakeLabel } from '../lib/materials'

export interface FormState {
  materialId: string
  kind: 'box' | 'pallet'
  pn: string
  name: string
  desc: string
  maker: string
  code: string
  qty: string
  unit: string
  prodDate: string
  warrantyMonths: number
  validityOverride: string
  base: string
  line: string
  stage: 'P' | 'S'
  sub: string
  startSeq: number
  count: number
  perPallet: number
  drawingNo: string
  remarkChecked: string[]
  filmModel: string
  glazeModel: string
  remarkText: string
}

export const DEFAULT_FORM: FormState = {
  materialId: 'silicone-barrel',
  kind: 'box',
  pn: 'A04800012084',
  name: '硅胶',
  desc: '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云',
  maker: '本产品由TCL中环公司授权生产',
  code: '102018',
  qty: '290',
  unit: 'KG',
  prodDate: formatInputDate(today()),
  warrantyMonths: 9,
  validityOverride: '',
  base: 'BYGZ',
  line: '002',
  stage: 'P',
  sub: '',
  startSeq: 1,
  count: 1,
  perPallet: 0,
  drawingNo: '',
  remarkChecked: [],
  filmModel: '',
  glazeModel: '',
  remarkText: '',
}

/** 表单 → 编号输入（不含 kind / seq） */
export function formToNumbering(form: FormState, separator: string): Omit<NumberingInput, 'kind' | 'seq'> {
  return {
    pn: form.pn.trim(),
    base: form.base.trim().toUpperCase(),
    line: form.line.trim().toUpperCase(),
    stage: form.stage,
    date: form.prodDate,
    sub: form.sub.trim().toUpperCase() || undefined,
    separator,
  }
}

interface Props {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
  materials: Material[]
  material?: Material
  numbering: Omit<NumberingInput, 'kind' | 'seq'>
  range: { ok: boolean; values: string[]; issues: { field: string; message: string }[] }
  validity: ValidityResult
  boxPalletMap: { boxNo: string; palletNo: string; palletIndex: number }[]
  qrPayload: string
}

export default function LabelForm({
  form, setForm, materials, material, numbering, range, validity, boxPalletMap, qrPayload,
}: Props) {
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const issuesByField = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const issue of range.issues) {
      const list = map.get(issue.field) ?? []
      list.push(issue.message)
      map.set(issue.field, list)
    }
    return map
  }, [range.issues])

  const issueFor = (field: string) => issuesByField.get(field)?.[0] ?? ''

  const pickMaterial = (id: string) => {
    const m = materials.find((x) => x.id === id)
    if (!m) return
    setForm((prev) => ({
      ...prev,
      materialId: id,
      pn: m.defaultPn || prev.pn,
      unit: m.defaultUnit || prev.unit,
      warrantyMonths: m.warrantyMonths || prev.warrantyMonths,
      sub: m.defaultSub ?? prev.sub,
      kind: m.boxLabel ? 'box' : 'pallet',
      remarkChecked: [],
    }))
  }

  const currentMaterial = material
  const canPallet = currentMaterial ? currentMaterial.palletLabel : true

  const previewText = range.ok && range.values.length > 0
    ? range.values.length === 1
      ? `将生成：${range.values[0]}`
      : `将生成：${range.values[0]} ～ ${range.values[range.values.length - 1]}（共 ${range.values.length} 张）`
    : ''

  return (
    <div className="panel-body">
      {/* 材料 */}
      <div className="group">
        <div className="group-title">材料与标签类型</div>
        <div className="field">
          <label>材料类型</label>
          <select value={form.materialId} onChange={(e) => pickMaterial(e.target.value)}>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>{m.type}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>标签类型</label>
          <div className="seg">
            <button
              className={form.kind === 'box' ? 'on' : ''}
              onClick={() => set('kind', 'box')}
              disabled={currentMaterial ? !currentMaterial.boxLabel : false}
            >箱标签</button>
            <button
              className={form.kind === 'pallet' ? 'on' : ''}
              onClick={() => set('kind', 'pallet')}
              disabled={!canPallet}
            >托标签</button>
          </div>
          {!canPallet && <div className="hint warn">{currentMaterial?.type} 按材料矩阵不做托标签</div>}
        </div>
      </div>

      {/* 业务数据 */}
      <div className="group">
        <div className="group-title">标签内容</div>

        <div className="field">
          <label>物料编码 Part Number <span className="req">*</span></label>
          <input
            className={issueFor('pn') ? 'bad' : ''}
            value={form.pn}
            onChange={(e) => set('pn', e.target.value.trim().toUpperCase())}
            placeholder="A04800001990"
            spellCheck={false}
          />
          {issueFor('pn') ? <div className="hint err">{issueFor('pn')}</div> : <div className="hint">A + 11 位数字</div>}
        </div>

        <div className="field">
          <label>物料名称 Part Name</label>
          <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="硅胶" />
        </div>

        <div className="field">
          <label>规格型号 Description</label>
          <textarea value={form.desc} onChange={(e) => set('desc', e.target.value)} rows={2} />
          <div className="hint">最多两行，超长自动降字号（14 → 12 → 10.5 → 9pt）</div>
        </div>

        <div className="field">
          <label>生产商 Manufactre</label>
          <input value={form.maker} onChange={(e) => set('maker', e.target.value)} placeholder="本产品由TCL中环公司授权生产" />
        </div>

        <div className="field">
          <label>代码 Code</label>
          <input value={form.code} onChange={(e) => set('code', e.target.value)} placeholder="供应商 ERP 代码" />
        </div>

        <div className="row2">
          <div className="field">
            <label>数量 Quantity</label>
            <input value={form.qty} onChange={(e) => set('qty', e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" />
            <div className="hint">每{form.kind === 'box' ? '箱' : '托'}实际数量</div>
          </div>
          <div className="field">
            <label>单位 Unit</label>
            <input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="KG / PCS / 套 / m²" />
          </div>
        </div>

        <div className="row2">
          <div className="field">
            <label>生产日期 <span className="req">*</span></label>
            <input type="date" value={form.prodDate} onChange={(e) => set('prodDate', e.target.value)} />
            {issueFor('date') && <div className="hint err">{issueFor('date')}</div>}
          </div>
          <div className="field">
            <label>质保周期（月）</label>
            <input
              type="number" min={0} max={120} value={form.warrantyMonths}
              onChange={(e) => set('warrantyMonths', Number(e.target.value) || 0)}
            />
          </div>
        </div>

        <div className="field">
          <label>材料有效期 Vaid Date</label>
          <input
            type="date"
            value={form.validityOverride || ''}
            onChange={(e) => set('validityOverride', e.target.value)}
            placeholder={validity.display}
          />
          <div className={`hint ${validity.overridden ? 'warn' : ''}`}>
            {validity.overridden
              ? `已手工覆盖（原计算：${validity.basis}）`
              : validity.display
                ? `自动：${validity.display}（${validity.basis}）`
                : '未计算，请设生产日期或质保周期'}
          </div>
        </div>

        <div className="field">
          <label>图纸号 Drawing No</label>
          <input value={form.drawingNo} onChange={(e) => set('drawingNo', e.target.value)} placeholder="可空，如 105" />
        </div>
      </div>

      {/* 编号参数 */}
      <div className="group">
        <div className="group-title">编号参数</div>

        <div className="row2">
          <div className="field">
            <label>基地代码 <span className="req">*</span></label>
            <input
              className={issueFor('base') ? 'bad' : ''}
              value={form.base}
              onChange={(e) => set('base', e.target.value.trim().toUpperCase())}
              placeholder="ZXQHD"
              list="base-list"
            />
            <datalist id="base-list">
              <option value="ZXQHD" /><option value="HXYX" /><option value="BYGZ" />
            </datalist>
          </div>
          <div className="field">
            <label>线体（3 位）<span className="req">*</span></label>
            <input
              className={issueFor('line') ? 'bad' : ''}
              value={form.line}
              onChange={(e) => set('line', e.target.value.trim().toUpperCase())}
              placeholder="C12"
              maxLength={3}
            />
          </div>
        </div>

        <div className="row2">
          <div className="field">
            <label>阶段</label>
            <div className="seg">
              <button className={form.stage === 'P' ? 'on' : ''} onClick={() => set('stage', 'P')}>P 批量</button>
              <button className={form.stage === 'S' ? 'on' : ''} onClick={() => set('stage', 'S')}>S 实验</button>
            </div>
          </div>
          <div className="field">
            <label>二级类型（可空）</label>
            <input
              className={issueFor('sub') ? 'bad' : ''}
              value={form.sub}
              onChange={(e) => set('sub', e.target.value.trim().toUpperCase())}
              placeholder="DB"
              maxLength={2}
            />
          </div>
        </div>

        <div className="row2">
          <div className="field">
            <label>起始流水</label>
            <input
              className={issueFor('seq') ? 'bad' : ''}
              type="number" min={1} value={form.startSeq}
              onChange={(e) => set('startSeq', Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className="field">
            <label>张数</label>
            <input
              type="number" min={1} max={999} value={form.count}
              onChange={(e) => set('count', Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>

        {issueFor('seq') && <div className="hint err">{issueFor('seq')}</div>}

        {form.kind === 'box' && (
          <div className="field">
            <label>每托箱数（可选）</label>
            <input
              type="number" min={0} value={form.perPallet}
              onChange={(e) => set('perPallet', Math.max(0, Number(e.target.value) || 0))}
            />
            <div className="hint">填了会推算托号并生成箱-托映射表</div>
          </div>
        )}

        <div className={`hint ${range.ok ? 'ok' : 'err'}`} style={{ marginTop: 8 }}>
          {range.ok ? previewText : (range.issues[0]?.message ?? '编号未通过校验')}
        </div>
        <div className="hint" style={{ fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all' }}>
          {[numbering.pn, numbering.base, numbering.line, numbering.stage, form.prodDate.replace(/-/g, '').slice(2), form.sub, String(form.startSeq).padStart(form.kind === 'box' ? 3 : 2, '0')]
            .filter(Boolean).join(numbering.separator ?? '')}
        </div>
      </div>

      {/* 备注 */}
      {currentMaterial && currentMaterial.remarkVariant !== 'none' && (
        <div className="group">
          <div className="group-title">备注（{currentMaterial.remarkVariant === 'border' ? '膜厚单选' : '玻璃选项'}）</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {(currentMaterial.remarkVariant === 'border' ? REMARK_OPTIONS.border : REMARK_OPTIONS.glass).map((option) => (
              <label key={option} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={form.remarkChecked.includes(option)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [option]
                      : form.remarkChecked.filter((x) => x !== option)
                    set('remarkChecked', next)
                  }}
                  style={{ width: 16, height: 16, accentColor: 'var(--c-brand)' }}
                />
                {option}
              </label>
            ))}
          </div>
          {currentMaterial.remarkVariant === 'glass' && (
            <div style={{ marginTop: 10 }}>
              <div className="field">
                <label>膜液型号</label>
                <input value={form.filmModel} onChange={(e) => set('filmModel', e.target.value)} />
              </div>
              <div className="field">
                <label>釉料型号</label>
                <input value={form.glazeModel} onChange={(e) => set('glazeModel', e.target.value)} />
              </div>
            </div>
          )}
        </div>
      )}

      {currentMaterial && currentMaterial.remarkVariant === 'none' && (
        <div className="group">
          <div className="group-title">备注</div>
          <textarea value={form.remarkText} onChange={(e) => set('remarkText', e.target.value)} rows={2} placeholder="可空" />
        </div>
      )}

      {/* 箱-托映射 */}
      {boxPalletMap.length > 0 && (
        <div className="group">
          <div className="group-title">箱-托映射（{boxPalletMap.length} 箱）</div>
          <div style={{ maxHeight: 160, overflowY: 'auto', fontSize: 11.5, fontFamily: 'ui-monospace, monospace' }}>
            {boxPalletMap.map((row) => (
              <div key={row.boxNo} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0' }}>
                <span style={{ wordBreak: 'break-all' }}>{row.boxNo}</span>
                <span style={{ color: 'var(--c-muted)', flex: 'none' }}>托 {row.palletNo.slice(-2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 二维码内容预览 */}
      <div className="group">
        <div className="group-title">二维码内容（只读）</div>
        <div className="hint" style={{ fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all', fontSize: 11 }}>
          {qrPayload || '—'}
        </div>
      </div>
    </div>
  )
}
