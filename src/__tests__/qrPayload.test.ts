import { describe, expect, it } from 'vitest'
import {
  DEFAULT_QR_CONFIG,
  buildQrPayload,
  describeQrTemplate,
  moveField,
  validateQrConfig,
  type QrConfig,
  type QrValues,
} from '../lib/qrPayload'

const values: QrValues = {
  PN: 'A04800012084',
  BASE: 'BYGZ002',
  LINE: '002',
  YYMMDD: '261123',
  QTY: 290,
  UNIT: 'KG',
  BOX_TOTAL: 3,
  BOX_NO: 'A04800012084BYGZ002P261123001',
  QTY_PER_BOX: 290,
}

describe('二维码默认模板', () => {
  it('默认 SEP 为分号，字段顺序按任务书', () => {
    expect(describeQrTemplate()).toBe(
      '{PN};{BASE};{YYMMDD};{QTY};{UNIT};{BOX_TOTAL};{BOX_NO};{QTY_PER_BOX}',
    )
  })

  it('拼出完整载荷', () => {
    const payload = buildQrPayload(values)
    expect(payload).toBe(
      'A04800012084;BYGZ002;261123;290;KG;3;A04800012084BYGZ002P261123001;290',
    )
  })

  it('字段数 = 8 段', () => {
    expect(buildQrPayload(values).split(';')).toHaveLength(8)
  })
})

describe('SEP 可切换', () => {
  for (const sep of [';', ',', '|', ' '] as const) {
    it(`SEP=${JSON.stringify(sep)}`, () => {
      const cfg: QrConfig = { fields: DEFAULT_QR_CONFIG.fields, separator: sep }
      const payload = buildQrPayload(values, cfg)
      expect(payload.split(sep).length).toBe(cfg.fields.length)
    })
  }

  it('SEP 为空时直接连写', () => {
    const cfg: QrConfig = { fields: ['PN', 'YYMMDD', 'BOX_NO'], separator: '' }
    expect(buildQrPayload(values, cfg)).toBe(
      'A04800012084261123A04800012084BYGZ002P261123001',
    )
  })
})

describe('字段顺序可调整', () => {
  it('把 BOX_NO 提到第一位', () => {
    const cfg: QrConfig = {
      fields: ['BOX_NO', 'PN', 'YYMMDD', 'QTY', 'UNIT', 'BOX_TOTAL', 'QTY_PER_BOX', 'BASE'],
      separator: ';',
    }
    const payload = buildQrPayload(values, cfg)
    expect(payload.startsWith('A04800012084BYGZ002P261123001;')).toBe(true)
  })

  it('moveField 移动位置', () => {
    const base = DEFAULT_QR_CONFIG.fields
    expect(base[2]).toBe('YYMMDD')
    const moved = moveField(base, 2, 0) // YYMMDD → 首位
    expect(moved[0]).toBe('YYMMDD')
    expect(moved).toHaveLength(base.length)
  })

  it('moveField 越界原样返回', () => {
    const base = DEFAULT_QR_CONFIG.fields
    expect(moveField(base, 0, 99)).toEqual(base)
    expect(moveField(base, -1, 0)).toEqual(base)
  })
})

describe('配置校验', () => {
  it('空字段列表报错', () => {
    expect(validateQrConfig({ fields: [], separator: ';' })).toHaveLength(1)
  })

  it('重复字段报错', () => {
    const errors = validateQrConfig({ fields: ['PN', 'PN'], separator: ';' })
    expect(errors.some((e) => e.includes('重复'))).toBe(true)
  })

  it('默认配置合法', () => {
    expect(validateQrConfig(DEFAULT_QR_CONFIG)).toEqual([])
  })
})
