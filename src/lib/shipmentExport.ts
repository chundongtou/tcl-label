/**
 * 第二层导出：一个 xlsx，两个工作表
 *   「送货单」  —— 14 列（xlsm Sheet1 去掉「总数」列；桶标签不需要总数）
 *   「托盘清单」—— 托盘与桶/箱分开列：托盘号、批号、物料、桶数、数量、箱号范围
 */

import * as XLSX from 'xlsx'
import type { ShipPallet, ShipRow } from './shipment'

export const SHIP_TABLE_HEADER = [
  '线下送货单单号', '物料编码', '物料名称', '规格型号', '生产商', '代码', '基地',
  '数量', '单位', '供应商批次号', '生产日期', '有效期至', '箱号', '二维码',
] as const

export const PALLET_TABLE_HEADER = [
  '托盘号', '供应商批次号', '物料编码', '物料名称', '桶数', '数量(KG)', '箱号范围', '箱数',
] as const

export function shipRowToArray(r: ShipRow): (string | number)[] {
  return [
    r.deliveryNo, r.pn, r.name, r.spec, r.maker, r.code, r.base,
    r.qty, r.unit, r.batch, r.prodDate, r.validDate, r.boxNo, r.qr,
  ]
}

export function palletToArray(p: ShipPallet): (string | number)[] {
  return [
    p.palletNo, p.batch, p.pn, p.name, p.buckets, p.qty,
    p.boxFrom === p.boxTo ? p.boxFrom : `${p.boxFrom}-${p.boxTo}`, p.boxCount,
  ]
}

export function buildShipmentWorkbook(rows: ShipRow[], pallets: ShipPallet[]): XLSX.WorkBook {
  const ws = XLSX.utils.aoa_to_sheet([SHIP_TABLE_HEADER as unknown as string[], ...rows.map(shipRowToArray)])
  ws['!cols'] = [
    { wch: 14 }, { wch: 15 }, { wch: 10 }, { wch: 44 }, { wch: 26 }, { wch: 8 }, { wch: 11 },
    { wch: 8 }, { wch: 6 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 34 }, { wch: 50 },
  ]
  const wp = XLSX.utils.aoa_to_sheet([PALLET_TABLE_HEADER as unknown as string[], ...pallets.map(palletToArray)])
  wp['!cols'] = [{ wch: 8 }, { wch: 18 }, { wch: 15 }, { wch: 10 }, { wch: 6 }, { wch: 10 }, { wch: 10 }, { wch: 6 }]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '送货单')
  XLSX.utils.book_append_sheet(wb, wp, '托盘清单')
  return wb
}

export function shipmentFileName(deliveryNo?: string): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const no = (deliveryNo ?? '').trim()
  return no ? `送货单-${no}-${ymd}.xlsx` : `送货单-${ymd}.xlsx`
}

export function downloadShipmentXlsx(rows: ShipRow[], pallets: ShipPallet[], filename?: string): void {
  const wb = buildShipmentWorkbook(rows, pallets)
  XLSX.writeFile(wb, filename ?? shipmentFileName(rows[0]?.deliveryNo))
}
