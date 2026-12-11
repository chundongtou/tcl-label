/**
 * Excel 批量导入 —— SheetJS 解析 .xlsx/.xls/.csv。
 *
 * 列（任务书第 6 节）:
 *   物料编码, 物料名称, 规格型号, 代码, 数量, 单位, 生产日期,
 *   质保月数, 基地代码, 线体, 阶段, 二级类型, 起始流水, 张数, 图纸号, 备注
 *
 * 导入流程：解析 → 预览表（标出错误行）→ 用户确认 → 生成。
 */

import * as XLSX from 'xlsx'

export const IMPORT_COLUMNS = [
  '物料编码', '物料名称', '规格型号', '代码', '数量', '单位', '生产日期',
  '质保月数', '基地代码', '线体', '阶段', '二级类型', '起始流水', '张数', '图纸号', '备注',
] as const

export type ImportColumn = (typeof IMPORT_COLUMNS)[number]

export interface RawRow {
  rowNumber: number
  values: Record<ImportColumn, string>
}

export interface RowIssue {
  rowNumber: number
  field: string
  message: string
}

export interface ParsedRow {
  rowNumber: number
  raw: Record<ImportColumn, string>
  /** 规范化后的值 */
  normalized: {
    pn: string
    name: string
    desc: string
    code: string
    qty: string
    unit: string
    prodDate: string
    warrantyMonths: number
    base: string
    line: string
    stage: 'P' | 'S'
    sub: string
    startSeq: number
    count: number
    drawingNo: string
    remark: string
  }
  ok: boolean
  issues: RowIssue[]
}

/** 把各种日期写法统一成 YYYY-MM-DD；失败返回空串 */
function normalizeDate(value: string): string {
  const text = String(value ?? '').trim()
  if (!text) return ''
  // Excel 序列号（不是日期格式的单元格会被 SheetJS 读成数字）
  if (/^\d{5}$/.test(text)) {
    const parsed = XLSX.SSF.parse_date_code(Number(text))
    if (parsed) {
      const mm = String(parsed.m).padStart(2, '0')
      const dd = String(parsed.d).padStart(2, '0')
      return `${parsed.y}-${mm}-${dd}`
    }
  }
  const normalized = text.replace(/[./]/g, '-').replace(/\s+.*$/, '')
  const m = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  }
  const d = new Date(text)
  if (!Number.isNaN(d.getTime())) {
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${d.getFullYear()}-${mm}-${dd}`
  }
  return ''
}

export function parseWorkbook(buffer: ArrayBuffer): RawRow[] {
  const book = XLSX.read(buffer, { type: 'array', cellDates: false })
  const sheet = book.Sheets[book.SheetNames[0]]
  if (!sheet) return []
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false })
  return rows.map((row, index) => {
    const values = {} as Record<ImportColumn, string>
    for (const col of IMPORT_COLUMNS) {
      values[col] = String(row[col] ?? '').trim()
    }
    return { rowNumber: index + 2, values }
  })
}

const PN_RE = /^A\d{11}$/
const BASE_RE = /^[A-Z]{2,6}$/
const LINE_RE = /^[A-Z0-9]{3}$/
const SUB_RE = /^[A-Z]{2}$/

export function validateRows(rows: RawRow[]): ParsedRow[] {
  return rows.map((row) => {
    const issues: RowIssue[] = []
    const v = row.values

    const pn = v['物料编码'].toUpperCase()
    const name = v['物料名称']
    const desc = v['规格型号']
    const code = v['代码']
    const qty = v['数量']
    const unit = v['单位']
    const prodDate = normalizeDate(v['生产日期'])
    const warrantyMonths = Number(v['质保月数']) || 0
    const base = v['基地代码'].toUpperCase()
    const line = v['线体'].toUpperCase()
    const stageRaw = v['阶段'].toUpperCase()
    const stage: 'P' | 'S' = stageRaw === 'S' ? 'S' : 'P'
    const sub = v['二级类型'].toUpperCase()
    const startSeq = Number(v['起始流水']) || 1
    const count = Number(v['张数']) || 1
    const drawingNo = v['图纸号']
    const remark = v['备注']

    if (!pn) issues.push({ rowNumber: row.rowNumber, field: '物料编码', message: '为空' })
    else if (!PN_RE.test(pn)) issues.push({ rowNumber: row.rowNumber, field: '物料编码', message: '应为 A + 11 位数字' })

    if (!prodDate) issues.push({ rowNumber: row.rowNumber, field: '生产日期', message: '无法解析为日期' })

    if (!base) issues.push({ rowNumber: row.rowNumber, field: '基地代码', message: '为空' })
    else if (!BASE_RE.test(base)) issues.push({ rowNumber: row.rowNumber, field: '基地代码', message: '应为 2-6 位大写字母' })

    if (!line) issues.push({ rowNumber: row.rowNumber, field: '线体', message: '为空' })
    else if (!LINE_RE.test(line)) issues.push({ rowNumber: row.rowNumber, field: '线体', message: '应为 3 位大写字母或数字' })

    if (sub && !SUB_RE.test(sub)) issues.push({ rowNumber: row.rowNumber, field: '二级类型', message: '应为 2 位大写字母' })

    if (stageRaw && stageRaw !== 'P' && stageRaw !== 'S') {
      issues.push({ rowNumber: row.rowNumber, field: '阶段', message: '只能是 P 或 S' })
    }

    if (!Number.isInteger(startSeq) || startSeq < 1) {
      issues.push({ rowNumber: row.rowNumber, field: '起始流水', message: '必须是 ≥1 的整数' })
    }
    if (!Number.isInteger(count) || count < 1) {
      issues.push({ rowNumber: row.rowNumber, field: '张数', message: '必须是 ≥1 的整数' })
    }
    // 箱号流水上限 999：起始 + 张数 - 1 不能越界
    if (Number.isInteger(startSeq) && Number.isInteger(count) && startSeq + count - 1 > 999) {
      issues.push({ rowNumber: row.rowNumber, field: '起始流水', message: `起始 ${startSeq} + ${count} 张会超过箱号上限 999` })
    }

    return {
      rowNumber: row.rowNumber,
      raw: v,
      normalized: {
        pn, name, desc, code, qty, unit, prodDate, warrantyMonths,
        base, line, stage, sub, startSeq, count, drawingNo, remark,
      },
      ok: issues.length === 0,
      issues,
    }
  })
}

/** 生成一张空白模板（下载用） */
export function buildTemplateWorkbook(): ArrayBuffer {
  const sheet = XLSX.utils.aoa_to_sheet([
    [...IMPORT_COLUMNS],
    ['A04800001990', '边框', '边框/银/AA15', '102018', '100', 'PCS', '2026-11-23', 24, 'ZXQHD', 'C12', 'P', '', 1, 3, '105', '示例行，可删'],
  ])
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '标签批量导入')
  return XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}
