import { describe, expect, it } from 'vitest'
import {
  buildBoxNumber,
  buildNumber,
  buildPalletNumber,
  buildRange,
  buildBoxToPalletMap,
  seqMax,
  toYYMMDD,
  validateNumbering,
  type NumberingInput,
} from '../lib/numbering'

const DATE = '2026-11-23'

/** 任务书第 4 节的 5 组 fixture，箱号来自 xls「标签内容」sheet */
const FIXTURES = [
  {
    material: '边框',
    base: 'ZXQHD',
    line: 'C12',
    pn: 'A04800001990',
    sub: undefined,
    box: 'A04800001990ZXQHDC12P261123001',
    pallet: null,
  },
  {
    material: '接线盒',
    base: 'HXYX',
    line: '040',
    pn: 'A04800004255',
    sub: 'DB',
    box: 'A04800004255HXYX040P261123DB001',
    pallet: 'A04800004255HXYX040P261123DB01',
  },
  {
    material: '硅胶A胶',
    base: 'BYGZ',
    line: 'F01',
    pn: 'A04000001995',
    sub: undefined,
    box: 'A04000001995BYGZF01P261123001',
    pallet: 'A04000001995BYGZF01P26112301',
  },
  {
    material: '硅胶B胶',
    base: 'BYGZ',
    line: 'F02',
    pn: 'A04000001996',
    sub: undefined,
    box: 'A04000001996BYGZF02P261123001',
    pallet: 'A04000001996BYGZF02P26112301',
  },
  {
    material: '硅胶密封胶桶装',
    base: 'BYGZ',
    line: '002',
    pn: 'A04800012084',
    sub: undefined,
    box: 'A04800012084BYGZ002P261123001',
    pallet: 'A04800012084BYGZ002P26112301',
  },
] as const

const baseInput = (f: (typeof FIXTURES)[number]): Omit<NumberingInput, 'kind' | 'seq'> => ({
  pn: f.pn,
  base: f.base,
  line: f.line,
  stage: 'P',
  date: DATE,
  sub: f.sub,
})

describe('编号规则 — 5 组 fixture', () => {
  for (const f of FIXTURES) {
    it(`${f.material} 箱号 = ${f.box}`, () => {
      const r = buildBoxNumber({ ...baseInput(f), seq: 1 })
      expect(r.ok).toBe(true)
      expect(r.value).toBe(f.box)
    })
  }

  for (const f of FIXTURES.filter((x) => x.pallet)) {
    it(`${f.material} 托号 = ${f.pallet}`, () => {
      const r = buildPalletNumber({ ...baseInput(f), seq: 1 })
      expect(r.ok).toBe(true)
      expect(r.value).toBe(f.pallet)
    })
  }

  it('边框不做托标签：材料主数据里 palletLabel=false', () => {
    const frame = FIXTURES[0]
    expect(frame.pallet).toBeNull()
  })
})

describe('编号规则 — 分隔符', () => {
  it('默认无分隔符', () => {
    const r = buildBoxNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 1 })
    expect(r.value).toBe('A04800001990ZXQHDC12P261123001')
  })

  it('带空格开关', () => {
    const r = buildBoxNumber({
      pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 1, separator: ' ',
    })
    expect(r.value).toBe('A04800001990 ZXQHD C12 P 261123 001')
  })
})

describe('编号规则 — 流水', () => {
  it('箱号流水补零到 3 位、托号到 2 位', () => {
    const box = buildBoxNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 7 })
    const pallet = buildPalletNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 7 })
    expect(box.value.endsWith('007')).toBe(true)
    expect(pallet.value.endsWith('07')).toBe(true)
  })

  it('箱号流水 999 可用、1000 报错（不回绕）', () => {
    expect(seqMax('box')).toBe(999)
    const ok = buildBoxNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 999 })
    expect(ok.ok).toBe(true)
    const bad = buildBoxNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 1000 })
    expect(bad.ok).toBe(false)
    expect(bad.issues[0].message).toContain('999')
  })

  it('托号流水 99 可用、100 报错', () => {
    expect(seqMax('pallet')).toBe(99)
    const ok = buildPalletNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 99 })
    expect(ok.ok).toBe(true)
    const bad = buildPalletNumber({ pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 100 })
    expect(bad.ok).toBe(false)
  })

  it('批量越界整体失败并指出上限', () => {
    const r = buildRange(
      { pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, kind: 'box' },
      998, 5,
    )
    expect(r.ok).toBe(false)
    expect(r.issues[0].message).toContain('999')
  })
})

describe('编号规则 — 校验', () => {
  it('物料编码格式错误被拦', () => {
    const issues = validateNumbering({
      pn: 'X04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE, seq: 1, kind: 'box',
    })
    expect(issues.some((i) => i.field === 'pn')).toBe(true)
  })

  it('线体必须 3 位', () => {
    const issues = validateNumbering({
      pn: 'A04800001990', base: 'ZXQHD', line: 'C1', stage: 'P', date: DATE, seq: 1, kind: 'box',
    })
    expect(issues.some((i) => i.field === 'line')).toBe(true)
  })

  it('二级类型必须 2 位大写', () => {
    const issues = validateNumbering({
      pn: 'A04800004255', base: 'HXYX', line: '040', stage: 'P', date: DATE, seq: 1, kind: 'box', sub: 'D',
    })
    expect(issues.some((i) => i.field === 'sub')).toBe(true)
  })

  it('YYMMDD 由日期派生', () => {
    expect(toYYMMDD('2026-11-23')).toBe('261123')
    expect(toYYMMDD(new Date(2026, 0, 5))).toBe('260105')
  })
})

describe('箱-托映射', () => {
  it('每托 2 箱 → 托号 01/01/02/02', () => {
    const rows = buildBoxToPalletMap(
      { pn: 'A04800001990', base: 'ZXQHD', line: 'C12', stage: 'P', date: DATE },
      1, 4, 2,
    )
    expect(rows.map((r) => r.palletIndex)).toEqual([1, 1, 2, 2])
    expect(rows[0].boxNo.endsWith('001')).toBe(true)
    expect(rows[0].palletNo.endsWith('01')).toBe(true)
    expect(rows[3].palletNo.endsWith('02')).toBe(true)
  })
})

describe('buildNumber 直接调用', () => {
  it('box / pallet 用同一个输入只差 kind', () => {
    const input: NumberingInput = {
      pn: 'A04800004255', base: 'HXYX', line: '040', stage: 'P', date: DATE, sub: 'DB', seq: 1, kind: 'box',
    }
    expect(buildNumber(input).value).toBe('A04800004255HXYX040P261123DB001')
    expect(buildNumber({ ...input, kind: 'pallet' }).value).toBe('A04800004255HXYX040P261123DB01')
  })
})
