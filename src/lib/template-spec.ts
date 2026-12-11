/**
 * 版式常量 —— 全部来自 PDF 实测（PyMuPDF 提取，单位 mm，见 README 的量测表）。
 *
 * 固定层：这些值不随用户输入变化。改版式才动这里。
 *
 * 模板原始尺寸 162.60 × 137.46 mm，成品要求 150 × 120 mm，
 * 因此用非等比 scale 压进纸面：x × 0.9225、y × 0.8730。
 * 14pt 正文压后字高 = 4.94 × 0.8730 ≈ 4.31mm，仍高于 3.5mm 下限。
 */

export const MM_PER_PT = 25.4 / 72
export const PT_PER_MM = 72 / 25.4

/** 模板设计尺寸（PDF 外框实测） */
export const DESIGN = {
  width: 162.6,
  height: 137.46,
} as const

/** 成品尺寸（任务书硬约束，@page 也用这组） */
export const TARGET = {
  width: 150,
  height: 120,
} as const

/** 压进成品纸面的非等比缩放 */
export const SCALE = {
  x: TARGET.width / DESIGN.width,
  y: TARGET.height / DESIGN.height,
} as const

/** 竖向结构 */
export const ROWS = {
  /** 页眉（logo + TCL SOLAR） */
  header: 21.55,
  /** 10 个业务行，等高 */
  body: 11.56,
  bodyCount: 10,
} as const

/** 横向结构 */
export const COLS = {
  /** 字段名列（中英两行居中） */
  field: 49.5,
  /** 内容列 */
  value: 59.74,
  /** 二维码列 */
  qr: 53.36,
  /** 第 6、7 行内容列内的中缝（相对左边界） */
  valueSplit: 77.02,
} as const

/** 字体（固定层） */
export const FONTS = {
  /** 中文与数字：黑体 */
  cjk: '"SimHei", "Microsoft YaHei", sans-serif',
  /** 英文：Arial Narrow（xls 第 13 条） */
  latin: '"Arial Narrow", "Arial", sans-serif',
  /** 物料编码值字号（20 号） */
  codeSizePt: 20,
  /** 其余单元格字号（14 号） */
  bodySizePt: 14,
  /** 页眉 TCL SOLAR（20 号） */
  headerSizePt: 20,
} as const

/** 线宽：PDF 实测 0.96pt */
export const STROKE = {
  pt: 0.96,
  mm: 0.96 * MM_PER_PT,
} as const

/** 图片占位（PDF 内嵌图像 bbox 实测） */
export const ARTWORK = {
  logo: { width: 44.41, height: 7.15, x: 61.4, y: 1.86 },
  qr: { size: 34.6, x: 118.6, y: 21.9 },
  barcode: { width: 100.54, height: 11.43, barHeight: 7, x: 55.9, y: 102.8 },
} as const

/**
 * 固定的文案（模板字样零改动）。
 * Manufactre / Vaid Date 是客户模板原样拼写，不许"修正"。
 */
export const COPY = {
  brandTop: '中环',
  brandTopEn: 'TCL',
  brandSub: 'TCL SOLAR',
  manufacturerDefault: '本产品由TCL中环公司授权生产',
  fields: {
    pn: { zh: '物料编码', en: 'Part Number' },
    name: { zh: '物料名称', en: 'Part Name' },
    desc: { zh: '规格型号', en: 'Description' },
    maker: { zh: '生产商', en: 'Manufactre' },
    code: { zh: '代码', en: 'Code' },
    qty: { zh: '数量', en: 'Quantity' },
    unit: { zh: '单位', en: 'Unit' },
    prodDate: { zh: '生产日期', en: 'Production Date' },
    validDate: { zh: '材料有效期', en: 'Vaid Date' },
    boxNo: { zh: '箱号', en: 'Box Number' },
    palletNo: { zh: '托盘号', en: 'Pallet Number' },
    drawing: { zh: '图纸号', en: 'Drawing No' },
    remark: { zh: '备注', en: 'Remark' },
  },
} as const

/** 行定义：顺序即渲染顺序，与 PDF 的 1-10 行一一对应 */
export const ROW_KEYS = [
  'pn',
  'name',
  'desc',
  'maker',
  'code',
  'qty',
  'date',
  'serial',
  'drawing',
  'remark',
] as const

export type RowKey = (typeof ROW_KEYS)[number]

/** 第 6、7 行是四列结构（字段名｜值｜字段名｜值） */
export const SPLIT_ROWS: RowKey[] = ['qty', 'date']

/** 二维码跨第 1-3 行（pn / name / desc） */
export const QR_SPAN_ROWS: RowKey[] = ['pn', 'name', 'desc']

/** 把一个设计态 mm 值换算成成品 mm（打印时用） */
export function toTargetX(mm: number): number {
  return mm * SCALE.x
}

export function toTargetY(mm: number): number {
  return mm * SCALE.y
}

/** CSS 用的缩放表达式，模板容器直接套 */
export const SCALE_TRANSFORM = `scale(${SCALE.x.toFixed(6)}, ${SCALE.y.toFixed(6)})`
