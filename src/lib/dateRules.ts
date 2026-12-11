/**
 * 日期规则 —— 纯函数。
 *
 * 展示格式 `YYYY/M/D`：月、日**不补零**（实测 PDF：2026/11/23、2027/8/23）。
 * 编号内格式 `YYMMDD`：全部补零。
 * 有效期 = 生产日期 + 质保周期（按月或按天），按月时处理月末越界。
 */

export type ValidityUnit = 'month' | 'day'

/** 展示用：YYYY/M/D，月日不补零 */
export function formatDisplayDate(input: Date | string): string {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

/** input[type=date] 用：YYYY-MM-DD，全部补零 */
export function formatInputDate(input: Date | string): string {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/**
 * 加月份，保持"日月对齐、不溢出到下个月"的语义：
 * 1/31 + 1 月 = 2/28（或闰年 2/29），不是 3/3。
 */
export function addMonths(input: Date | string, months: number): Date {
  const d = input instanceof Date ? new Date(input.getTime()) : new Date(input)
  if (Number.isNaN(d.getTime())) throw new Error(`无效日期: ${String(input)}`)
  const day = d.getDate()
  const target = new Date(d.getTime())
  target.setDate(1)
  target.setMonth(target.getMonth() + months)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(day, lastDay))
  return target
}

export function addDays(input: Date | string, days: number): Date {
  const d = input instanceof Date ? new Date(input.getTime()) : new Date(input)
  if (Number.isNaN(d.getTime())) throw new Error(`无效日期: ${String(input)}`)
  const target = new Date(d.getTime())
  target.setDate(target.getDate() + days)
  return target
}

export interface ValidityResult {
  /** 计算出的有效期；输入无效时为空串 */
  display: string
  /** 是否被手工覆盖 */
  overridden: boolean
  /** 计算依据，便于界面提示 */
  basis: string
}

/**
 * 算材料有效期。
 * @param production 生产日期
 * @param amount     质保周期数值
 * @param unit       month（默认）/ day
 * @param override   手工覆盖值（YYYY/M/D 或 Date），给了就直接用
 */
export function computeValidity(
  production: Date | string,
  amount: number,
  unit: ValidityUnit = 'month',
  override?: Date | string | null,
): ValidityResult {
  if (override) {
    const text = formatDisplayDate(override)
    return { display: text, overridden: true, basis: '手工覆盖' }
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { display: '', overridden: false, basis: '质保周期未设置' }
  }
  const target = unit === 'month' ? addMonths(production, amount) : addDays(production, amount)
  return {
    display: formatDisplayDate(target),
    overridden: false,
    basis: `生产日期 + ${amount} ${unit === 'month' ? '个月' : '天'}`,
  }
}

/** 判断两个日期是否是同一天（本地时区） */
export function isSameDay(a: Date | string, b: Date | string): boolean {
  const da = a instanceof Date ? a : new Date(a)
  const db = b instanceof Date ? b : new Date(b)
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth()
    && da.getDate() === db.getDate()
}

/** 打印友好的当天日期，用于默认值 */
export function today(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}
