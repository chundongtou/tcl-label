/**
 * 送货单批量导入 —— 解析两种表:
 *   A. HZERO（汉得）「送货单新版批量导入」xlsx（24 列）
 *   B. 中环新版标签表格 xlsx/xlsm（13 列，带「二维码」列，见下）
 *
 * 实际表头（24 列，来自「送货单新版批量导入（巨合0815）.xlsx」）:
 *   线下送货单单号, 厂别, 运单号, 客户物料编码, 客户物料名称, 订单号, 订单行号,
 *   发货日期, 预计到货日期, 本次发货数量, 单包装数, 采购方行备注, 供应商批次号,
 *   供应商行备注, 生产日期, 有效期至, 箱号, 托盘码, 等级, 电流, 电压, 功率, 电阻率, 颜色
 *
 * 新版中环标签表格（送货单新版批量导入.xlsm，带 VBA 宏自动出日期/箱号/二维码）:
 *   线下送货单单号, 物料编码, 物料名称, 规格型号, 生产商, 代码, 数量, 单位,
 *   供应商批次号, 生产日期, 有效期至, 箱号, 二维码
 *   物料编码已是中环 PN（不走 CN_MAP）；规格型号 / 生产商 / 代码 / 单位 直接取列；
 *   二维码列有内容就直接当二维码载荷用（没这一列才按模板拼）。
 *
 * 映射（每行 = 一张箱标签）:
 *   物料编码 ← 客户物料编码（HZERO 表按 CN_MAP 映射）/ 物料编码（新表，原样）
 *   物料名称 ← 客户物料名称（下划线 → 全角连接符）/ 物料名称
 *   批次号   ← 供应商批次号
 *   数量     ← 单包装数（每箱实际数量）/ 数量
 *   生产日期 ← 生产日期
 *   有效期   ← 有效期至（直接覆盖，不走质保计算）
 *   箱号     ← 箱号
 *   规格型号 / 单位 / 代码 ← 一道物料主数据（HZERO 表按物料编码查）/ 新表直接取列
 *
 * 托标签：按「托盘码」去重，每托一张，数量 = 该托各箱数量之和（新表无托盘码列，不出托标签）。
 */

import * as XLSX from 'xlsx'
import { DAS_MATERIALS, findDasMaterial, normalizeDasName } from './brands'
import { typeByMaterial, palletTypeByMaterial, type LabelTypeId } from './labelTypes'
import { formatDisplayDate } from './dateRules'
import type { LabelData } from '../templates/types'

/**
 * 表头别名（兼容不同厂区的导出，也兼容「中环标签表格」新表）。
 *
 * 两套表头：
 *   HZERO 送货单新版批量导入：客户物料编码 / 客户物料名称 / 单包装数 / 托盘码 …
 *   中环标签表格（中环自己维护）：物料编码 / 物料名称 / 规格型号 / 生产商 / 代码 /
 *     数量 / 单位 / 供应商批次号 / 生产日期 / 有效期至 / 箱号 / 二维码
 * 同名列除外，新增列只在新表里出现，不会和 HZERO 表冲突。
 */
const COLUMN_ALIASES: Record<string, string> = {
  线下送货单单号: 'deliveryNo',
  厂别: 'factory',
  基地: 'base',
  运单号: 'waybillNo',
  客户物料编码: 'pn',
  客户物料名称: 'materialName',
  物料编码: 'pn',
  物料名称: 'materialName',
  规格型号: 'spec',
  生产商: 'maker',
  代码: 'materialCode',
  数量: 'packageQty',
  单位: 'unit',
  二维码: 'qrPayload',
  订单号: 'poNo',
  订单行号: 'lineNo',
  发货日期: 'shipDate',
  预计到货日期: 'expectedArriveDate',
  本次发货数量: 'shipQty',
  单包装数: 'packageQty',
  采购方行备注: 'buyerRemark',
  供应商批次号: 'batchNo',
  供应商行备注: 'supplierRemark',
  生产日期: 'prodDate',
  有效期至: 'validDate',
  箱号: 'boxNo',
  托盘码: 'palletCode',
}

export interface DeliveryRow {
  rowNumber: number
  deliveryNo: string
  factory: string
  /** 基地（新版中环表格 G 列，例 BYGZ003P） */
  base: string
  pn: string
  materialName: string
  /** 规格型号（新版中环表格） */
  spec: string
  /** 生产商（新版中环表格） */
  maker: string
  /** 代码（新版中环表格） */
  materialCode: string
  /** 单位（新版中环表格） */
  unit: string
  /** 二维码内容（新版中环表格；HZERO 表没有这一列） */
  qrPayload: string
  poNo: string
  shipQty: number
  packageQty: number
  batchNo: string
  prodDate: string
  validDate: string
  boxNo: string
  palletCode: string
  raw: Record<string, string>
}

export interface DeliveryIssue {
  rowNumber: number
  field: string
  message: string
}

export interface ParsedDelivery {
  rows: DeliveryRow[]
  issues: DeliveryIssue[]
  total: number
}

function normHeader(text: string): string {
  return String(text ?? '').replace(/\s+/g, '').trim()
}

function parseDate(value: unknown): string {
  if (value instanceof Date) return formatDisplayDate(value)
  const text = String(value ?? '').trim()
  if (!text) return ''
  // Excel 序列号
  if (/^\d{5}$/.test(text)) {
    const parsed = XLSX.SSF.parse_date_code(Number(text))
    if (parsed) return `${parsed.y}/${parsed.m}/${parsed.d}`
  }
  const m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) return `${m[1]}/${Number(m[2])}/${Number(m[3])}`
  const d = new Date(text)
  if (!Number.isNaN(d.getTime())) return formatDisplayDate(d)
  return ''
}

function parseNumber(value: unknown): number {
  const text = String(value ?? '').replace(/[^\d.-]/g, '')
  const n = Number(text)
  return Number.isFinite(n) ? n : 0
}

/** 读工作簿第一张表，返回规范化行。 */
export function parseDeliveryWorkbook(buffer: ArrayBuffer): ParsedDelivery {
  const book = XLSX.read(buffer, { type: 'array', cellDates: false })
  const sheet = book.Sheets[book.SheetNames[0]]
  const issues: DeliveryIssue[] = []
  if (!sheet) {
    return { rows: [], issues: [{ rowNumber: 0, field: '文件', message: '没有读到工作表' }], total: 0 }
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: true })
  if (matrix.length < 2) {
    return { rows: [], issues: [{ rowNumber: 1, field: '表头', message: '只有表头，没有数据行' }], total: 0 }
  }

  const headerRow = (matrix[0] as unknown[]).map((h) => normHeader(String(h)))
  const indexOf: Record<string, number> = {}
  headerRow.forEach((h, i) => {
    const key = COLUMN_ALIASES[h]
    if (key) indexOf[key] = i
  })

  // 必需列
  const required: [string, string][] = [
    ['pn', '客户物料编码/物料编码'],
    ['batchNo', '供应商批次号'],
    ['boxNo', '箱号'],
    ['prodDate', '生产日期'],
  ]
  for (const [key, label] of required) {
    if (indexOf[key] === undefined) {
      issues.push({ rowNumber: 1, field: label, message: `缺少必需列「${label}」，请确认是 HZERO 送货单批量导入表` })
    }
  }
  if (issues.length > 0) {
    return { rows: [], issues, total: 0 }
  }

  const rows: DeliveryRow[] = []
  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i] as unknown[]
    if (!line || line.every((c) => String(c ?? '').trim() === '')) continue
    const get = (key: string): string => {
      const idx = indexOf[key]
      return idx === undefined ? '' : String(line[idx] ?? '').trim()
    }
    const raw: Record<string, string> = {}
    headerRow.forEach((h, j) => { raw[h] = String(line[j] ?? '').trim() })

    const row: DeliveryRow = {
      rowNumber: i + 1,
      deliveryNo: get('deliveryNo'),
      factory: get('factory'),
      base: get('base'),
      pn: get('pn'),
      materialName: get('materialName'),
      spec: get('spec'),
      maker: get('maker'),
      materialCode: get('materialCode'),
      unit: get('unit'),
      qrPayload: get('qrPayload'),
      poNo: get('poNo'),
      shipQty: parseNumber(get('shipQty')),
      packageQty: parseNumber(get('packageQty')),
      batchNo: get('batchNo'),
      prodDate: parseDate(line[indexOf.prodDate]),
      validDate: parseDate(line[indexOf.validDate]),
      boxNo: get('boxNo'),
      palletCode: get('palletCode'),
      raw,
    }

    if (!row.pn) issues.push({ rowNumber: row.rowNumber, field: '客户物料编码', message: '为空' })
    if (!row.boxNo) issues.push({ rowNumber: row.rowNumber, field: '箱号', message: '为空' })
    if (!row.prodDate) issues.push({ rowNumber: row.rowNumber, field: '生产日期', message: '无法解析为日期' })
    if (row.packageQty <= 0) issues.push({ rowNumber: row.rowNumber, field: '单包装数', message: '必须大于 0' })

    rows.push(row)
  }

  // 箱号重复检查
  const seen = new Map<string, number>()
  for (const row of rows) {
    if (!row.boxNo) continue
    const prev = seen.get(row.boxNo)
    if (prev !== undefined) {
      issues.push({ rowNumber: row.rowNumber, field: '箱号', message: `与第 ${prev} 行重复：${row.boxNo}` })
    } else {
      seen.set(row.boxNo, row.rowNumber)
    }
  }

  return { rows, issues, total: rows.length }
}

/** 一道客户物料编码 → 中环物料（标签上印中环的 PN / 名称 / 规格） */
const CN_MAP: Record<string, { pn: string; name: string; desc: string; unit: string }> = {
  '24001069': { pn: 'A04800012084', name: '硅胶', desc: '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云', unit: 'KG' },
  '24002052': { pn: 'A04000001995', name: '硅胶', desc: '硅胶/灌封胶A胶/12KG/桶', unit: 'KG' },
  '24002053': { pn: 'A04000001996', name: '硅胶', desc: '硅胶/灌封胶B胶/2KG/桶', unit: 'KG' },
}

/** 一道客户物料编码 → 中环物料编码（不是一道的编码就原样返回） */
export function shipPnOf(pn: string): string {
  const key = String(pn ?? '').trim()
  return CN_MAP[key]?.pn ?? key
}

/** 行 → LabelData（箱标签或托标签），标签模板按中环出 */
function rowToLabelData(
  row: DeliveryRow,
  kind: 'box' | 'pallet',
  serial: string,
  qty: number,
  qrTemplate: string,
  labelType?: LabelTypeId,
): LabelData {
  const mapped = CN_MAP[row.pn]
  const pn = mapped?.pn ?? row.pn
  const name = mapped?.name ?? normalizeDasName(row.materialName)
  // 规格型号 / 单位 / 代码 / 生产商：新版中环表格自带这些列，旧 HZERO 表按物料主数据补
  const desc = mapped?.desc ?? row.spec
  const unit = mapped?.unit ?? (row.unit.trim() || 'KG')
  const code = row.materialCode.trim() || '102018'
  const maker = row.maker.trim() || '广州白云科技股份有限公司'

  // 二维码：新版表格自带「二维码」列，原样用；没有这一列（HZERO 表）才按模板拼
  //   默认模板 {PN};{BATCH};{PRODDATE};{QTY};{UNIT};{BOXNO}
  const qrPayload = row.qrPayload.trim()
    ? row.qrPayload.trim()
    : qrTemplate
        .replace('{PN}', pn)
        .replace('{BATCH}', row.batchNo)
        .replace('{PRODDATE}', row.prodDate)
        .replace('{QTY}', String(qty))
        .replace('{UNIT}', unit)
        .replace('{BOXNO}', serial)

  return {
    kind,
    brand: 'tcl',
    labelType,
    pn,
    name,
    desc,
    maker,
    code,
    qty: String(qty),
    unit,
    prodDate: row.prodDate,
    validDate: row.validDate,
    serial,
    barcodeValue: serial,
    batchNo: row.batchNo,
    drawing: '',
    remarkVariant: 'none',
    remarkChecked: [],
    remarkText: [row.raw['采购方行备注'], row.raw['供应商行备注']].filter(Boolean).join(' '),
    qrPayload,
  }
}

export interface BuildLabelsOptions {
  /** 是否生成托标签（按托盘码去重，每托一张） */
  includePallet?: boolean
  /** 二维码模板（占位符：{PN} {BATCH} {PRODDATE} {QTY} {UNIT} {BOXNO}） */
  qrTemplate?: string
}

export interface BuildLabelsResult {
  labels: LabelData[]
  issues: DeliveryIssue[]
}

/** 送货单行 → 一批标签（每行一张箱标签；可选按托盘码去重出托标签） */
export function buildDeliveryLabels(rows: DeliveryRow[], options: BuildLabelsOptions = {}): BuildLabelsResult {
  const { includePallet = true, qrTemplate = '{PN};{BATCH};{PRODDATE};{QTY}{UNIT};{BOXNO}' } = options
  const labels: LabelData[] = []
  const issues: DeliveryIssue[] = []

  for (const row of rows) {
    if (!row.boxNo || !row.pn) continue
    const boxPn = CN_MAP[row.pn]?.pn ?? row.pn
    labels.push(rowToLabelData(row, 'box', row.boxNo, row.packageQty, qrTemplate, typeByMaterial(boxPn)))
  }

  if (includePallet) {
    // 按托盘码分组（保持出现顺序）
    const groups = new Map<string, DeliveryRow[]>()
    for (const row of rows) {
      if (!row.palletCode) continue
      const list = groups.get(row.palletCode) ?? []
      list.push(row)
      groups.set(row.palletCode, list)
    }
    for (const [palletCode, list] of groups) {
      const qty = list.reduce((sum, r) => sum + r.packageQty, 0)
      const first = list[0]
      const palletPn = CN_MAP[first.pn]?.pn ?? first.pn
      const palletType = palletTypeByMaterial(palletPn) ?? 'drum-pallet'
      labels.push(rowToLabelData(first, 'pallet', palletCode, qty, qrTemplate, palletType))
    }
  }

  return { labels, issues }
}

/** 下载模板时用的列说明 */
export const DELIVERY_COLUMNS = [
  '线下送货单单号', '厂别', '运单号', '客户物料编码', '客户物料名称', '订单号', '订单行号',
  '发货日期', '预计到货日期', '本次发货数量', '单包装数', '采购方行备注', '供应商批次号',
  '供应商行备注', '生产日期', '有效期至', '箱号', '托盘码',
] as const

/** 已知的一道物料编码（用于导入时提示） */
export const DAS_KNOWN_PNS = DAS_MATERIALS.map((m) => m.pn)
