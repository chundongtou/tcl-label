import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { buildDeliveryLabels, parseDeliveryWorkbook } from '../lib/deliveryImport'

/** 与「送货单新版批量导入（巨合0815）.xlsx」同构的最小样例 */
const HEADERS = [
  '线下送货单单号', '厂别', '运单号', '客户物料编码', '客户物料名称', '订单号', '订单行号',
  '发货日期', '预计到货日期', '本次发货数量', '单包装数', '采购方行备注', '供应商批次号',
  '供应商行备注', '生产日期', '有效期至', '箱号', '托盘码', '等级', '电流', '电压', '功率', '电阻率', '颜色',
]

function sampleRows() {
  // 一行密封胶（270 KG / 箱），两行灌封胶 B 胶（2 KG / 箱，同托）
  return [
    HEADERS,
    ['2508002669', '一厂', '', '24001069', '硅胶_密封胶', 'PO202508120036', '1', '2025-08-13', '2025-08-16', 270, 270, '', '002969BY0025081301', '', '2025-07-19', '2026-07-18', '002969BY00250719T1077', '002969BY00250619T054', '', '', '', '', '', ''],
    ['2508002669', '一厂', '', '24002053', '硅胶_灌封胶', 'PO202508120036', '3', '2025-08-13', '2025-08-16', 2, 2, '', '002969BY0025081301', '', '2025-07-15', '2026-01-15', '002969BY00250715T1004', '002969BY00250715T001', '', '', '', '', '', ''],
    ['2508002669', '一厂', '', '24002053', '硅胶_灌封胶', 'PO202508120036', '3', '2025-08-13', '2025-08-16', 2, 2, '', '002969BY0025081301', '', '2025-07-15', '2026-01-15', '002969BY00250715T1005', '002969BY00250715T001', '', '', '', '', '', ''],
  ]
}

function makeWorkbook(rows: unknown[][]): ArrayBuffer {
  const ws = XLSX.utils.aoa_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}

describe('送货单解析（HZERO 批量导入表）', () => {
  const parsed = parseDeliveryWorkbook(makeWorkbook(sampleRows()))

  it('解析出 3 行，无错误', () => {
    expect(parsed.issues).toEqual([])
    expect(parsed.rows).toHaveLength(3)
  })

  it('取到箱号 / 物料编码 / 批次号 / 数量 / 日期', () => {
    const r = parsed.rows[0]
    expect(r.pn).toBe('24001069')
    expect(r.materialName).toBe('硅胶_密封胶')
    expect(r.batchNo).toBe('002969BY0025081301')
    expect(r.boxNo).toBe('002969BY00250719T1077')
    expect(r.palletCode).toBe('002969BY00250619T054')
    expect(r.packageQty).toBe(270)
    expect(r.prodDate).toBe('2025/7/19')
    expect(r.validDate).toBe('2026/7/18')
  })

  it('缺少必需列时报错并返回空行', () => {
    const broken = makeWorkbook([['线下送货单单号', '厂别'], ['x', '一厂']])
    const r = parseDeliveryWorkbook(broken)
    expect(r.rows).toHaveLength(0)
    expect(r.issues.length).toBeGreaterThan(0)
    expect(r.issues[0].message).toContain('缺少必需列')
  })

  it('箱号重复会报错', () => {
    const rows = sampleRows()
    rows[2][16] = rows[1][16]
    const r = parseDeliveryWorkbook(makeWorkbook(rows))
    expect(r.issues.some((i) => i.message.includes('重复'))).toBe(true)
  })
})

describe('送货单 → 一道标签', () => {
  const parsed = parseDeliveryWorkbook(makeWorkbook(sampleRows()))
  const { labels } = buildDeliveryLabels(parsed.rows, { includePallet: true })

  it('3 行 → 3 张箱标签 + 2 张托标签', () => {
    expect(labels.filter((l) => l.kind === 'box')).toHaveLength(3)
    expect(labels.filter((l) => l.kind === 'pallet')).toHaveLength(2)
  })

  it('箱标签字段映射正确（中环模板）', () => {
    const box = labels.find((l) => l.serial === '002969BY00250719T1077')!
    expect(box.brand).toBe('tcl')
    expect(box.pn).toBe('A04800012084')
    expect(box.name).toBe('硅胶')
    expect(box.batchNo).toBe('002969BY0025081301')
    expect(box.qty).toBe('270')
    expect(box.unit).toBe('KG')
    expect(box.code).toBe('102018')
    expect(box.maker).toBe('广州白云科技股份有限公司')
    expect(box.desc).toBe('硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云')
  })

  it('托标签数量 = 该托各箱数量之和', () => {
    const pallet = labels.find((l) => l.kind === 'pallet' && l.serial === '002969BY00250715T001')!
    expect(pallet.qty).toBe('4')   // 2 + 2
  })

  it('二维码内容包含物料编码、批次、日期、箱号', () => {
    const box = labels.find((l) => l.serial === '002969BY00250719T1077')!
    expect(box.qrPayload).toContain('A04800012084')
    expect(box.qrPayload).toContain('002969BY0025081301')
    expect(box.qrPayload).toContain('2025/7/19')
    expect(box.qrPayload).toContain('002969BY00250719T1077')
  })
})

/** 新版中环标签表格（送货单新版批量导入.xlsm）的列 */
const NEW_HEADERS = [
  '线下送货单单号', '物料编码', '物料名称', '规格型号', '生产商', '代码', '数量', '单位',
  '供应商批次号', '生产日期', '有效期至', '箱号', '二维码',
]

const NEW_SPEC = '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云'

function newTableRows(dateCells: (string | number)[] = ['2026/10/7', '2027/7/7', '2026/11/4', '2027/8/4']) {
  // 两行：G261007C3234 第 1 桶、G261104C1218 第 1 桶
  return [
    NEW_HEADERS,
    ['2510003118', 'A04800012084', '硅胶', NEW_SPEC, '广州白云科技股份有限公司', 102018, '290', 'KG', 'G261007C3234',
      dateCells[0], dateCells[1], 'A04800012084BYGZ002P261007001',
      'A04800012084;BYGZ002P;261007;290;1;A04800012084BYGZ002P261007001;290;'],
    ['2510003118', 'A04800012084', '硅胶', NEW_SPEC, '广州白云科技股份有限公司', 102018, '290', 'KG', 'G261104C1218',
      dateCells[2], dateCells[3], 'A04800012084BYGZ002P261104001',
      'A04800012084;BYGZ002P;261104;290;1;A04800012084BYGZ002P261104001;290;'],
  ]
}

/** Excel 日期序列号（1900 日期系统）：模拟宏写进单元格的日期值 */
function excelSerial(y: number, m: number, d: number): number {
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000)
}

describe('新版中环标签表格（xlsx/xlsm）', () => {
  const parsed = parseDeliveryWorkbook(makeWorkbook(newTableRows()))

  it('解析出 2 行，无错误', () => {
    expect(parsed.issues).toEqual([])
    expect(parsed.rows).toHaveLength(2)
  })

  it('取到物料编码/规格型号/生产商/代码/数量/单位/批次号/日期/箱号/二维码', () => {
    const r = parsed.rows[0]
    expect(r.pn).toBe('A04800012084')
    expect(r.materialName).toBe('硅胶')
    expect(r.spec).toBe(NEW_SPEC)
    expect(r.maker).toBe('广州白云科技股份有限公司')
    expect(r.materialCode).toBe('102018')
    expect(r.unit).toBe('KG')
    expect(r.packageQty).toBe(290)
    expect(r.batchNo).toBe('G261007C3234')
    expect(r.prodDate).toBe('2026/10/7')
    expect(r.validDate).toBe('2027/7/7')
    expect(r.boxNo).toBe('A04800012084BYGZ002P261007001')
    expect(r.qrPayload).toBe('A04800012084;BYGZ002P;261007;290;1;A04800012084BYGZ002P261007001;290;')
  })

  it('日期是 Excel 序列号也能解析（宏写入的日期是日期值）', () => {
    const dates = [excelSerial(2026, 10, 7), excelSerial(2027, 7, 7), excelSerial(2026, 11, 4), excelSerial(2027, 8, 4)]
    const p = parseDeliveryWorkbook(makeWorkbook(newTableRows(dates)))
    expect(p.issues).toEqual([])
    expect(p.rows[0].prodDate).toBe('2026/10/7')
    expect(p.rows[0].validDate).toBe('2027/7/7')
    expect(p.rows[1].prodDate).toBe('2026/11/4')
    expect(p.rows[1].validDate).toBe('2027/8/4')
  })

  it('2 行 → 2 张箱标签（新表没有托盘码列，不出托标签）', () => {
    const { labels } = buildDeliveryLabels(parsed.rows, { includePallet: true })
    expect(labels).toHaveLength(2)
    expect(labels.every((l) => l.kind === 'box')).toBe(true)
  })

  it('标签字段取自表格：PN 不再走 CN_MAP，规格/代码/单位/二维码用表里的', () => {
    const { labels } = buildDeliveryLabels(parsed.rows, { includePallet: true })
    const box = labels[0]
    expect(box.brand).toBe('tcl')
    expect(box.labelType).toBe('drum-body')
    expect(box.pn).toBe('A04800012084')
    expect(box.name).toBe('硅胶')
    expect(box.desc).toBe(NEW_SPEC)
    expect(box.maker).toBe('广州白云科技股份有限公司')
    expect(box.code).toBe('102018')
    expect(box.qty).toBe('290')
    expect(box.unit).toBe('KG')
    expect(box.prodDate).toBe('2026/10/7')
    expect(box.validDate).toBe('2027/7/7')
    expect(box.serial).toBe('A04800012084BYGZ002P261007001')
    expect(box.barcodeValue).toBe('A04800012084BYGZ002P261007001')
    expect(box.qrPayload).toBe('A04800012084;BYGZ002P;261007;290;1;A04800012084BYGZ002P261007001;290;')
  })

  it('二维码列空着时按模板拼（PN;BATCH;PRODDATE;QTY UNIT;BOXNO）', () => {
    const rows = newTableRows()
    rows[1][12] = ''
    const p = parseDeliveryWorkbook(makeWorkbook(rows))
    const { labels } = buildDeliveryLabels(p.rows, { includePallet: true })
    expect(labels[0].qrPayload).toBe('A04800012084;G261007C3234;2026/10/7;290KG;A04800012084BYGZ002P261007001')
  })
})
