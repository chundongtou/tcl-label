/**
 * 第一页 · 发货录入（选项式）
 *
 * 单号 / 基地 / 物料编码 / 数量 / 批号 —— 都用选项（datalist / select），
 * 上一次上传的送货单数据会预填进来（localStorage），改改就能出下一单。
 */

import { useMemo } from 'react'
import {
  SHIP_MATERIALS, findShipMaterial, bucketKgOf, totalBuckets, newShipEntry,
  palletBucketsOf, A_PALLET_BUCKETS, B_PALLET_BUCKETS,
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
  entries, onChange, drumPerPallet, onDrumChange, lastUpload, onUseLastUpload, onGenerate,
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

  return (
    <div className="page-body">
      <div className="card">
        <div className="card-head">
          <h3>① 发货录入</h3>
          <span className="hint">每一行 = 一个「物料 + 批号 + 数量」；总数、生产日期、有效期、箱号、二维码自动算</span>
        </div>

        <div className="ship-toolbar">
          <div className="ship-opt">
            <span className="ship-opt-label">密封胶每托桶数</span>
            <label className="radio">
              <input
                type="radio" name="drumPallet" checked={drumPerPallet === 2}
                onChange={() => onDrumChange(2)}
              /> 2 桶/托（580KG）
            </label>
            <label className="radio">
              <input
                type="radio" name="drumPallet" checked={drumPerPallet === 4}
                onChange={() => onDrumChange(4)}
              /> 4 桶/托（1160KG）
            </label>
            <span className="hint">A组分 {A_PALLET_BUCKETS} 桶/托 · B组分 {B_PALLET_BUCKETS} 桶/托（50 箱×6 桶）· 支胶不算托</span>
          </div>
        </div>

        <div className="ship-table-wrap">
          <table className="ship-table">
            <thead>
              <tr>
                <th style={{ width: 34 }}>#</th>
                <th>线下送货单单号</th>
                <th>基地</th>
                <th>物料编码</th>
                <th style={{ width: 86 }}>数量(KG)</th>
                <th>批号</th>
                <th style={{ width: 62 }}>每桶KG</th>
                <th style={{ width: 54 }}>总数</th>
                <th style={{ width: 44 }} />
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => {
                const mat = findShipMaterial(e.pn)
                const kg = mat ? bucketKgOf(mat) : null
                const qty = Number(String(e.qty).replace(/[^\d.-]/g, ''))
                const total = totalBuckets(qty, kg)
                const cap = mat ? palletBucketsOf(mat, drumPerPallet) : null
                return (
                  <tr key={e.id}>
                    <td className="num">{i + 1}</td>
                    <td>
                      <input
                        list="ship-dn-list" value={e.deliveryNo} placeholder="2510003118"
                        onChange={(ev) => patch(e.id, { deliveryNo: ev.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        list="ship-base-list" value={e.base} placeholder="BYGZ003P"
                        onChange={(ev) => patch(e.id, { base: ev.target.value.toUpperCase() })}
                      />
                    </td>
                    <td>
                      <select value={e.pn} onChange={(ev) => pickMaterial(e, ev.target.value)}>
                        <option value="">— 选物料 —</option>
                        {SHIP_MATERIALS.map((m) => (
                          <option key={m.pn} value={m.pn}>{m.pn}｜{m.name}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number" min={0} step="1" value={e.qty}
                        onChange={(ev) => patch(e.id, { qty: ev.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        list="ship-batch-list" value={e.batch} placeholder="G261213C3234"
                        onChange={(ev) => patch(e.id, { batch: ev.target.value.toUpperCase() })}
                      />
                    </td>
                    <td className="num">{kg ?? '—'}</td>
                    <td className="num">{total ?? '—'}</td>
                    <td>
                      <button
                        className="ghost" title="删掉这行"
                        onClick={() => onChange(entries.filter((x) => x.id !== e.id))}
                      >✕</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="hint" style={{ margin: '6px 0 10px' }}>
          {entries.some((e) => e.pn && findShipMaterial(e.pn) && palletBucketsOf(findShipMaterial(e.pn)!, drumPerPallet))
            ? `每托桶数：密封胶按 ${drumPerPallet} 桶/托 算托盘号`
            : ''}
        </div>

        <div className="btn-row">
          <button onClick={() => onChange([...entries, newShipEntry()])}>＋ 添加一行</button>
          <button onClick={onUseLastUpload} disabled={!lastUpload || lastUpload.length === 0}
            title={lastUpload ? '用上次上传的送货单里的 单号/基地/物料/数量/批号 覆盖当前录入' : '还没有上传过送货单'}>
            用上次上传的数据预填{lastUpload ? `（${lastUpload.length} 行）` : ''}
          </button>
          <button className="primary" onClick={onGenerate}>生成第 2 层表格 →</button>
        </div>

        <datalist id="ship-dn-list">{dnOptions.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="ship-base-list">{baseOptions.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id="ship-batch-list">{batchOptions.map((v) => <option key={v} value={v} />)}</datalist>
      </div>
    </div>
  )
}
