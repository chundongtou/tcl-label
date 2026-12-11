import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  computeValidity,
  formatDisplayDate,
  formatInputDate,
  isSameDay,
  today,
} from '../lib/dateRules'

describe('日期展示格式 YYYY/M/D（月日不补零，与 PDF 实测一致）', () => {
  it('2026-11-23 → 2026/11/23', () => {
    expect(formatDisplayDate('2026-11-23')).toBe('2026/11/23')
  })

  it('2027-08-23 → 2027/8/23（月不补零）', () => {
    expect(formatDisplayDate('2027-08-23')).toBe('2027/8/23')
  })

  it('2026-01-05 → 2026/1/5（月日都不补零）', () => {
    expect(formatDisplayDate(new Date(2026, 0, 5))).toBe('2026/1/5')
  })

  it('无效日期返回空串', () => {
    expect(formatDisplayDate('not-a-date')).toBe('')
  })
})

describe('input[type=date] 格式 YYYY-MM-DD', () => {
  it('补零', () => {
    expect(formatInputDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('addMonths 月末边界', () => {
  it('1/31 + 1 月 = 2/28（平年）', () => {
    const r = addMonths('2026-01-31', 1)
    expect(formatDisplayDate(r)).toBe('2026/2/28')
  })

  it('1/31 + 1 月 = 2/29（闰年）', () => {
    const r = addMonths('2028-01-31', 1)
    expect(formatDisplayDate(r)).toBe('2028/2/29')
  })

  it('8/31 + 1 月 = 9/30', () => {
    expect(formatDisplayDate(addMonths('2026-08-31', 1))).toBe('2026/9/30')
  })

  it('12/15 + 3 月跨年', () => {
    expect(formatDisplayDate(addMonths('2026-12-15', 3))).toBe('2027/3/15')
  })

  it('不溢出到下个月（不是 3/3）', () => {
    const r = addMonths('2026-01-31', 1)
    expect(r.getMonth()).toBe(1) // 2 月
  })
})

describe('addDays', () => {
  it('跨月', () => {
    expect(formatDisplayDate(addDays('2026-01-30', 5))).toBe('2026/2/4')
  })
})

describe('computeValidity', () => {
  it('生产日期 + 12 个月 = 2027/11/23', () => {
    const r = computeValidity('2026-11-23', 12, 'month')
    expect(r.display).toBe('2027/11/23')
    expect(r.overridden).toBe(false)
  })

  it('生产 2026/11/23 + 9 个月 = 2027/8/23（与 PDF 示例一致）', () => {
    const r = computeValidity('2026-11-23', 9, 'month')
    expect(r.display).toBe('2027/8/23')
  })

  it('按天计算', () => {
    const r = computeValidity('2026-11-23', 30, 'day')
    expect(r.display).toBe('2026/12/23')
  })

  it('手工覆盖优先，并标记 overridden', () => {
    const r = computeValidity('2026-11-23', 12, 'month', '2027-06-01')
    expect(r.display).toBe('2027/6/1')
    expect(r.overridden).toBe(true)
    expect(r.basis).toBe('手工覆盖')
  })

  it('质保周期为 0 时返回空', () => {
    const r = computeValidity('2026-11-23', 0, 'month')
    expect(r.display).toBe('')
    expect(r.basis).toContain('未设置')
  })
})

describe('isSameDay / today', () => {
  it('同一天判定忽略时间', () => {
    expect(isSameDay(new Date(2026, 10, 23, 1), new Date(2026, 10, 23, 23))).toBe(true)
    expect(isSameDay('2026-11-23', '2026-11-24')).toBe(false)
  })

  it('today 返回当天零点', () => {
    const t = today()
    expect(t.getHours()).toBe(0)
    expect(t.getMinutes()).toBe(0)
  })
})
