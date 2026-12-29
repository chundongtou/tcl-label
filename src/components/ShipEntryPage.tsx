/**
 * 第一页 · 发货录入（选项式）
 *
 * 单号 / 基地 / 物料编码 / 数量 / 批号 —— 都用选项（datalist / select），
 * 上一次上传的送货单数据会预填进来（localStorage），改改就能出下一单。
 */

import { useMemo } from 'react'
import {
  SHIP_MATERIALS, findShipMaterial, bucketKgOf, totalBuckets, labelCountOf, newShipEntry,
  A_PALLET_BUCKETS, B_PALLET_BUCKETS,
  type ShipEntry, type DrumPerPallet,
} from '../lib/shipment'

export interface ShipEntryPageProps {
  entries: ShipEntry[]
  onChange: (entries: ShipEntry[]) => void
  drumPerPallet: DrumPerPallet
  onDrumChange: (n: DrumPerPallet) => void
  lastUpload: ShipEntry[] | null
  onUseLastUpload: () => void
  onGenerate: () => void
  issues?: { index: number; message: string }[]
}

function unique(list: (string | undefined | null)[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const v of list) {
    const t = String(v ?? '').trim()
    if (!t || seen.has(t)) continue
    seen.add(t)
    out.push(t)
  }
  return out
}

export default function ShipEntryPage({
  entries, onChange, drumPerPallet, onDrumChange, lastUpload, onUseLastUpload, onGenerate, issues,
}: ShipEntryPageProps) {
  const dnOptions = useMemo(
    () => unique([...entries.map((e) => e.deliveryNo), ...(lastUpload ?? []).map((e) => e.deliveryNo)]),
    [entries, lastUpload],
  )
  const baseOptions = useMemo(
    () => unique(['BYGZ003P', 'BYGZ004P', ...entries.map((e) => e.base), ...(lastUpload ?? []).map((e) => e.base)]),
    [entries, lastUpload],
  )
  const batchOptions = useMemo(
    () => unique([...entries.map((e) => e.batch), ...(lastUpload ?? []).map((e) => e.batch)]),
    [entries, lastUpload],
  )

  const patch = (id: string, p: Partial<ShipEntry>) => {
    onChange(entries.map((e) => (e.id === id ? { ...e, ...p } : e)))
  }

  const pickMaterial = (e: ShipEntry, pn: string) => {
    const mat = findShipMaterial(pn)
    const curQty = String(e.qty ?? '').trim()
    const qty = curQty ? e.qty : (mat?.defaultQty ? String(mat.defaultQty) : e.qty)
    patch(e.id, { pn, qty })
  }

  const badIdx = new Set((issues ?? []).map((i) => i.index))

  return (
    <div className="page-body">
      <div className="page-inner">
        <header className="page-head">
          <div className="step-badge">1</div>
          <div className="page-head-txt">
            <h2>发货录入</h2>
            <p className="sub">每行填一个「物料 + 批号 + 数量（KG）」；按桶自动拆张：密封胶 / A组分 一桶一张，B组分 6 桶（12KG）一张</p>
          </div>
        </header>

        <div className="card opt-card">
          <div className="opt-row">
            <span className="opt-title">密封胶每托桶数</span>
            <div className="pill-opts">
              <button
                type="button" className={drumPerPallet === 2 ? 'on' : ''}
                onClick={() => onDrumChange(2)}
              >2 桶/托 · 580KG</button>
              <button
                type="button" className={drumPerPallet === 4 ? 'on' : ''}
                onClick={() => onDrumChange(4)}
              >4 桶/托 · 1160KG</button>
            </div>
            <span className="hint">A组分 {A_PALLET_BUCKETS} 桶/托 · B组分 {B_PALLET_BUCKETS} 桶/托（50 箱×6 桶）· 支胶不算托</span>
          </div>
        </div>

        {issues && issues.length > 0 && (
          <div className="alert">
            <b>还有 {issues.length} 处要改，改完再点生成：</b>
            {issues.map((it, i) => <div key={i} className="alert-line">· {it.message}</div>)}
          </div>
        )}

        <div className="entry-list">
          {entries.map((e, i) => {
            const mat = findShipMaterial(e.pn)
            const kg = mat ? bucketKgOf(mat) : null
            const qty = Number(String(e.qty).replace(/[^\d.-]/g, ''))
            const total = totalBuckets(qty, kg)
            const labelCount = mat && qty > 0 ? labelCountOf(qty, mat) : null
            return (
              <div key={e.id} className={`entry-row${badIdx.has(i) ? ' bad' : ''}`}>
                <div className="entry-no">{i + 1}</div>

                <div className="f">
                  <label>线下送货单单号</label>
                  <input
                    list="ship-dn-list" value={e.deliveryNo} placeholder="2510003118"
                    onChange={(ev) => patch(e.id, { deliveryNo: ev.target.value })}
                  />
                </div>

                <div className="f">
                  <label>基地</label>
                  <input
                    list="ship-base-list" value={e.base} placeholder="BYGZ003P"
                    onChange={(ev) => patch(e.id, { base: ev.target.value.toUpperCase() })}
                  />
                </div>

                <div className="f f-pn">
                  <label>物料编码</label>
                  <select value={e.pn} onChange={(ev) => pickMaterial(e, ev.target.value)}>
                    <option value="">— 选物料 —</option>
                    {SHIP_MATERIALS.map((m) => (
                      <option key={m.pn} value={m.pn}>{m.pn} · {m.name}</option>
                    ))}
                  </select>
                  {mat && <div className="f-hint" title={mat.spec}>{mat.spec}</div>}
                </div>

                <div className="f">
                  <label>数量(KG)</label>
                  <input
                    type="number" min={0} step="1" value={e.qty} placeholder={mat?.defaultQty ? String(mat.defaultQty) : '数量'}
                    onChange={(ev) => patch(e.id, { qty: ev.target.value })}
                  />
                </div>

                <div className="f">
                  <label>批号</label>
                  <input
                    list="ship-batch-list" value={e.batch} placeholder="G261213C3234"
                    onChange={(ev) => patch(e.id, { batch: ev.target.value.toUpperCase() })}
                  />
                </div>

                <div className="chips">
                  <span className="chip"><em>每桶</em><b>{kg ?? '—'}</b></span>
                  <span className="chip"><em>总数</em><b>{total ?? '—'}</b></span>
                  <span className="chip"><em>标签</em><b>{labelCount ?? '—'}</b></span>
                </div>

                <button
                  type="button" className="icon-btn" title="删掉这行"
                  onClick={() => onChange(entries.filter((x) => x.id !== e.id))}
                >✕</button>
              </div>
            )
          })}
        </div>

        <div className="list-foot">
          <button type="button" onClick={() => onChange([...entries, newShipEntry()])}>＋ 添加一行</button>
          <button
            type="button" onClick={onUseLastUpload} disabled={!lastUpload || lastUpload.length === 0}
            title={lastUpload ? '用上次上传的送货单里的 单号/基地/物料/数量/批号 覆盖当前录入' : '还没有上传过送货单（在「手动标签 / 导入送货单」页签上传）'}
          >
            用上次上传的数据预填{lastUpload ? `（${lastUpload.length} 行）` : ''}
          </button>
          <div className="spacer" />
          <button type="button" className="primary lg" onClick={onGenerate}>生成第 2 层表格 →</button>
        </div>

        <datalist id="ship-dn-list">{dnOptions.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="ship-base-list">{baseOptions.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="ship-batch-list">{batchOptions.map((v) => <option key={v} value={v} />)}</datalist>
      </div>
    </div>
  )
}
