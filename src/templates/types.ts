/** 模板输入数据 —— 界面算好后传进来，模板只负责画。 */

export type RemarkVariant = 'none' | 'border' | 'glass'

export interface LabelData {
  kind: 'box' | 'pallet'
  /** 物料编码 */
  pn: string
  /** 物料名称 */
  name: string
  /** 规格型号 */
  desc: string
  /** 生产商 */
  maker: string
  /** 供应商 ERP 代码 */
  code: string
  /** 数量 */
  qty: string
  /** 单位 */
  unit: string
  /** 生产日期，YYYY/M/D */
  prodDate: string
  /** 材料有效期，YYYY/M/D */
  validDate: string
  /** 箱号 / 托号 */
  serial: string
  /** 条码内容（可单独编辑，默认 = serial） */
  barcodeValue?: string
  /** 标签类型（一道 7 种之一） */
  labelType?: string
  /** 图纸号 */
  drawing: string
  /** 批次号（一道新能源模板用） */
  batchNo?: string
  /** 客户品牌：tcl（默认）/ das */
  brand?: 'tcl' | 'das'
  /** 备注区变体 */
  remarkVariant: RemarkVariant
  /** 已勾选的备注项（AA10 / 有纸 等） */
  remarkChecked: string[]
  /** 玻璃专用：膜液型号 */
  filmModel?: string
  /** 玻璃专用：釉料型号 */
  glazeModel?: string
  /** 自由文本备注（普通辅材用） */
  remarkText?: string
  /** 二维码内容 */
  qrPayload: string
}

/** 规格型号按长度降字号：两行装不下时逐级缩小 */
export function descShrinkClass(text: string): string {
  const len = (text || '').length
  if (len <= 18) return ''
  if (len <= 26) return ' shrink-1'
  if (len <= 34) return ' shrink-2'
  return ' shrink-3'
}
