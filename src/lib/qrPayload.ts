/**
 * 二维码载荷 —— 纯函数。
 *
 * xls 规定第 11 条：内容含「物料编码；基地机台信息；生产日期；总数量；箱/托数；
 * 箱号/托号，箱/托数量」，并强调"注意标点符号"。
 *
 * 默认模板（任务书第 5 节）:
 *   {PN}{SEP}{BASE}{SEP}{YYMMDD}{SEP}{QTY}{UNIT}{SEP}{BOX_TOTAL}{SEP}{BOX_NO}{SEP}{QTY_PER_BOX}
 * SEP 默认 ';'，可换 ',' '|' ' ' 或 ''。
 * 字段顺序可拖拽调整 —— 拖拽只改 fields 数组顺序，模板由它拼出来。
 */

export type QrFieldKey =
  | 'PN'
  | 'BASE'
  | 'LINE'
  | 'YYMMDD'
  | 'QTY'
  | 'UNIT'
  | 'BOX_TOTAL'
  | 'BOX_NO'
  | 'QTY_PER_BOX'

export interface QrFieldDef {
  key: QrFieldKey
  label: string
  /** 取值时用的描述，设置页展示 */
  hint: string
}

/** 固定表：key → 中文名。顺序不代表默认顺序。 */
export const QR_FIELD_DEFS: QrFieldDef[] = [
  { key: 'PN', label: '物料编码', hint: 'Part Number' },
  { key: 'BASE', label: '基地机台', hint: '基地代码 + 线体' },
  { key: 'LINE', label: '线体', hint: '3 位线体单独成段' },
  { key: 'YYMMDD', label: '生产日期', hint: 'YYMMDD 6 位' },
  { key: 'QTY', label: '总数量', hint: '整批/整托实际数量' },
  { key: 'UNIT', label: '单位', hint: 'KG / PCS / 套 / m²' },
  { key: 'BOX_TOTAL', label: '箱/托数', hint: '本批箱数或托数' },
  { key: 'BOX_NO', label: '箱号/托号', hint: '完整编号' },
  { key: 'QTY_PER_BOX', label: '箱/托数量', hint: '单箱或单托数量' },
]

/** 默认字段顺序（与任务书模板一致） */
export const DEFAULT_QR_FIELDS: QrFieldKey[] = [
  'PN', 'BASE', 'YYMMDD', 'QTY', 'UNIT', 'BOX_TOTAL', 'BOX_NO', 'QTY_PER_BOX',
]

export type QrSeparator = ';' | ',' | '|' | ' ' | ''

export interface QrConfig {
  /** 字段顺序 */
  fields: QrFieldKey[]
  /** 分隔符 */
  separator: QrSeparator
}

export const DEFAULT_QR_CONFIG: QrConfig = {
  fields: DEFAULT_QR_FIELDS,
  separator: ';',
}

export interface QrValues {
  PN: string
  BASE: string
  LINE: string
  YYMMDD: string
  QTY: string | number
  UNIT: string
  BOX_TOTAL: string | number
  BOX_NO: string
  QTY_PER_BOX: string | number
}

/** 按当前配置拼二维码内容 */
export function buildQrPayload(values: QrValues, config: QrConfig = DEFAULT_QR_CONFIG): string {
  const sep = config.separator
  return config.fields
    .map((key) => String(values[key] ?? '').trim())
    .filter((v, index) => {
      // 空值保留占位会破坏字段对齐；直接跳过并连带跳过分隔符
      // 但第一段为空时不额外处理，交给调用方保证数据完整
      return v !== '' || config.fields[index] === 'BOX_NO'
    })
    .join(sep)
}

/**
 * 生成"字段顺序"的可读描述，设置页用来显示当前模板。
 * 例：`{PN};{BASE};{YYMMDD};...`
 */
export function describeQrTemplate(config: QrConfig = DEFAULT_QR_CONFIG): string {
  return config.fields.map((k) => `{${k}}`).join(config.separator)
}

/** 校验：字段不能空、不能重复 */
export function validateQrConfig(config: QrConfig): string[] {
  const errors: string[] = []
  if (config.fields.length === 0) errors.push('二维码至少需要一个字段')
  const seen = new Set<string>()
  for (const f of config.fields) {
    if (seen.has(f)) errors.push(`字段重复: ${f}`)
    seen.add(f)
  }
  const known = new Set(QR_FIELD_DEFS.map((d) => d.key))
  for (const f of config.fields) {
    if (!known.has(f)) errors.push(`未知字段: ${f}`)
  }
  return errors
}

/** 移动字段位置（拖拽用），返回新数组 */
export function moveField(fields: QrFieldKey[], from: number, to: number): QrFieldKey[] {
  if (from === to || from < 0 || to < 0 || from >= fields.length || to >= fields.length) {
    return fields.slice()
  }
  const next = fields.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
