/**
 * 第二页 · 送货单表格（第二层）
 *
 * 上：送货单（14 列 = xlsm Sheet1 去掉「总数」列）
 * 下：托盘清单（托盘号 / 批号 / 物料 / 桶数 / 数量 / 箱号范围）—— 托盘与桶分开列
 */

import type { ShipmentResult } from '../lib/shipment'
import { SHIP_TABLE_HEADER, PALLET_TABLE_HEADER, palletToArray, downloadShipmentXlsx, shipmentFileName } from '../lib/shipmentExport'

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
      <div className="page-inner">
        <header className="page-head">
          <div className="step-badge">2</div>
          <div className="page-head-txt">
            <h2>送货单表格</h2>
            <p className="sub">「送货单」14 列（不含总数）；「托盘清单」单独一个工作表 —— 可直接下载上传</p>
          </div>
        </header>

        <div className="stat-row">
          <div className="stat"><em>箱 / 桶行</em><b>{rows.length}</b></div>
          <div className="stat"><em>数量合计</em><b>{totalQty} <i>KG</i></b></div>
          <div className="stat"><em>桶数合计</em><b>{totalBuckets}</b></div>
          <div className="stat"><em>托盘</em><b>{pallets.length}</b></div>
          {no && <div className="stat"><em>单号</em><b className="small">{no}</b></div>}
        </div>

        <div className="action-bar">
          <button type="button" onClick={onBack}>← 返回录入</button>
          <button
            type="button"
            onClick={() => downloadShipmentXlsx(rows, pallets)}
            disabled={rows.length === 0}
          >
            下载 xlsx（含托盘清单）
          </button>
          <div className="spacer" />
          <button type="button" className="primary" onClick={onNext} disabled={rows.length === 0}>下一步：标签 →</button>
        </div>

        {result.issues.length > 0 && (
          <div className="alert">
            <b>{result.issues.length} 行没有生成（回第 1 页改）：</b>
            {result.issues.map((it, i) => <div key={i} className="alert-line">· {it.message}</div>)}
          </div>
        )}

        <div className="card pad0">
          <div className="card-title">送货单 <span>{rows.length} 行</span></div>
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
        </div>

        <div className="card pad0">
          <div className="card-title">托盘清单 <span>按《托盘标签批量导入.xlsm》模板：数量=一托KG数、总数=一托桶数、箱号=物料编码+基地+YYMMDD+2位流水（托盘号）</span></div>
          {pallets.length === 0
            ? <div className="empty-line">没有可算托的行（支胶不算托）。</div>
            : (
              <div className="ship-table-wrap">
                <table className="ship-table grid-table">
                  <thead>
                    <tr>{PALLET_TABLE_HEADER.map((h) => <th key={h}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {pallets.map((p, i) => {
                      const arr = palletToArray(p)
                      return (
                        <tr key={i}>
                          {arr.map((v, k) => (
                            <td
                              key={k}
                              className={k === 7 || k === 8 ? 'num' : k === 3 ? 'wrap' : k === 14 ? 'wrap qr' : ''}
                            >{v}</td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </div>
    </div>
  )
}
