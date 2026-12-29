/**
 * 第二页 · 送货单表格（第二层）
 *
 * 上：送货单（15 列，和 xlsm Sheet1 一致）
 * 下：托盘清单（托盘号 / 批号 / 物料 / 桶数 / 数量 / 箱号范围）—— 托盘与桶分开列
 */

import type { ShipmentResult } from '../lib/shipment'
import { SHIP_TABLE_HEADER, downloadShipmentXlsx, shipmentFileName } from '../lib/shipmentExport'

export interface ShipTablePageProps {
  result: ShipmentResult
  onBack: () => void
  onNext: () => void
}

export default function ShipTablePage({ result, onBack, onNext }: ShipTablePageProps) {
  const { rows, pallets } = result
  const totalBuckets = rows.reduce((s, r) => s + (r.total ?? 0), 0)
  const totalQty = rows.reduce((s, r) => s + r.qty, 0)
  const no = rows[0]?.deliveryNo ?? ''

  return (
    <div className="page-body">
      <div className="card">
        <div className="card-head">
          <h3>② 送货单表格</h3>
          <span className="hint">
            {rows.length} 箱/桶行 · 数量 {totalQty} KG · 桶数 {totalBuckets} · 托盘 {pallets.length} 个
            {no ? ` · 单号 ${no}` : ''}
          </span>
        </div>

        <div className="btn-row" style={{ marginBottom: 12 }}>
          <button onClick={onBack}>← 返回录入</button>
          <button
            onClick={() => downloadShipmentXlsx(rows, pallets)}
            disabled={rows.length === 0}
          >
            下载 {shipmentFileName(no)}（含托盘清单）
          </button>
          <button className="primary" onClick={onNext} disabled={rows.length === 0}>下一步：标签 →</button>
        </div>

        {result.issues.length > 0 && (
          <div className="issue-box">
            {result.issues.map((it, i) => <div key={i}>· {it.message}</div>)}
          </div>
        )}

        <h4 className="sec-title">送货单（{rows.length} 行）</h4>
        <div className="ship-table-wrap">
          <table className="ship-table grid-table">
            <thead>
              <tr>{SHIP_TABLE_HEADER.map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.deliveryNo}</td>
                  <td>{r.pn}</td>
                  <td>{r.name}</td>
                  <td className="wrap">{r.spec}</td>
                  <td>{r.maker}</td>
                  <td>{r.code}</td>
                  <td>{r.base}</td>
                  <td className="num">{r.qty}</td>
                  <td className="num">{r.total ?? ''}</td>
                  <td>{r.unit}</td>
                  <td>{r.batch}</td>
                  <td>{r.prodDate}</td>
                  <td>{r.validDate}</td>
                  <td>{r.boxNo}</td>
                  <td className="wrap qr">{r.qr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="sec-title">托盘清单（{pallets.length} 个托盘）</h4>
        {pallets.length === 0
          ? <div className="hint">没有可算托的行（支胶不算托）。</div>
          : (
            <div className="ship-table-wrap">
              <table className="ship-table grid-table">
                <thead>
                  <tr>
                    <th>托盘号</th><th>供应商批次号</th><th>物料编码</th><th>物料名称</th>
                    <th>桶数</th><th>数量(KG)</th><th>箱号范围</th><th>箱数</th>
                  </tr>
                </thead>
                <tbody>
                  {pallets.map((p, i) => (
                    <tr key={i}>
                      <td className="num strong">{p.palletNo}</td>
                      <td>{p.batch}</td>
                      <td>{p.pn}</td>
                      <td>{p.name}</td>
                      <td className="num">{p.buckets}</td>
                      <td className="num">{p.qty}</td>
                      <td>{p.boxFrom === p.boxTo ? p.boxFrom : `${p.boxFrom}-${p.boxTo}`}</td>
                      <td className="num">{p.boxCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  )
}
