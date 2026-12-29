import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'
import {
  SHIP_MATERIALS, findShipMaterial, parseKgFromSpec, bucketKgOf, totalBuckets, palletBucketsOf,
  batchToDate, buildShipment, newShipEntry,
  A_PALLET_BUCKETS, B_PALLET_BUCKETS,
  type ShipEntry,
} from '../lib/shipment'
import {
  buildShipmentWorkbook, SHIP_TABLE_HEADER, PALLET_TABLE_HEADER,
} from '../lib/shipmentExport'

function E(p: Partial<ShipEntry>): ShipEntry {
  return newShipEntry(p)
}

const DRUM_PN = 'A04800003325'      // 硅胶 290KG
const A_PN = 'A04800003676'         // 灌封A胶 12KG
const B_PN = 'A04800003226'         // 灌封B胶 2KG（规格里没写KG）
const STICK_PN = 'A04800000537'     // 支胶 400ml

describe('shipment 物料与规则', () => {
  it('物料对照 13 条', () => {
    expect(SHIP_MATERIALS).toHaveLength(13)
    expect(findShipMaterial(DRUM_PN)?.name).toBe('硅胶')
    expect(findShipMaterial(A_PN)?.name).toBe('灌封A胶')
    expect(findShipMaterial(B_PN)?.name).toBe('灌封B胶')
    expect(findShipMaterial(STICK_PN)?.name).toBe('支胶')
    expect(findShipMaterial('NOPE')).toBeUndefined()
  })

  it('parseKgFromSpec 取规格里的 NNKG', () => {
    expect(parseKgFromSpec('硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云')).toBe(290)
    expect(parseKgFromSpec('硅胶/--/41/4h/桶装/黑/270KG/SMG533-K/白云')).toBe(270)
    expect(parseKgFromSpec('灌封胶@/-/-/-/桶装/黑/12KG/SKF323-A/白云一道')).toBe(12)
    expect(parseKgFromSpec('硅胶/--/41/4h/支装返修/白/400ml/SMG533-K/白云')).toBeNull()
    expect(parseKgFromSpec('')).toBeNull()
  })

  it('每桶KG：规格优先，其次名称 A胶=12 / B胶=2，支胶认不出', () => {
    expect(bucketKgOf(findShipMaterial(DRUM_PN)!)).toBe(290)
    expect(bucketKgOf(findShipMaterial(A_PN)!)).toBe(12)
    expect(bucketKgOf(findShipMaterial(B_PN)!)).toBe(2)
    expect(bucketKgOf(findShipMaterial(STICK_PN)!)).toBeNull()
    // 灌封A胶规格里没写 KG → 按名称
    expect(bucketKgOf(findShipMaterial('A04000001295')!)).toBe(12)
  })

  it('总数 = 数量 ÷ 每桶KG 四舍五入，最少 1', () => {
    expect(totalBuckets(290, 290)).toBe(1)
    expect(totalBuckets(580, 290)).toBe(2)
    expect(totalBuckets(270, 270)).toBe(1)
    expect(totalBuckets(290, 12)).toBe(24)
    expect(totalBuckets(100, 2)).toBe(50)
    expect(totalBuckets(12, 12)).toBe(1)
    expect(totalBuckets(12, null)).toBeNull()
  })

  it('每托桶数：密封胶 2/4 可选、A 48、B 300、支胶不算托', () => {
    expect(palletBucketsOf({ name: '硅胶' }, 2)).toBe(2)
    expect(palletBucketsOf({ name: '硅胶' }, 4)).toBe(4)
    expect(palletBucketsOf({ name: '灌封A胶' }, 2)).toBe(A_PALLET_BUCKETS)
    expect(palletBucketsOf({ name: '灌封B胶' }, 2)).toBe(B_PALLET_BUCKETS)
    expect(palletBucketsOf({ name: '支胶' }, 2)).toBeNull()
    expect(A_PALLET_BUCKETS).toBe(48)
    expect(B_PALLET_BUCKETS).toBe(300)
  })

  it('批号 → 生产日期 / YYMMDD', () => {
    const a = batchToDate('G261213C3234')
    expect(a?.ymd).toBe('261213')
    expect(a?.display).toBe('2026/12/13')
    const b = batchToDate('G270109C3234')
    expect(b?.ymd).toBe('270109')
    expect(b?.display).toBe('2027/1/9')
    expect(batchToDate('G261332C3234')).toBeNull() // 13月
    expect(batchToDate('NO-DATE')).toBeNull()
  })
})

describe('buildShipment 送货单行', () => {
  it('密封胶 290KG × 3 行：总数=1、箱号 3 位流水、二维码第 5 段=总数、日期+9月', () => {
    const entries = [1, 2, 3].map(() => E({
      deliveryNo: '2510003118', base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 2 })
    expect(res.issues).toHaveLength(0)
    expect(res.rows).toHaveLength(3)
    expect(res.rows[0].boxNo).toBe('A04800003325BYGZ003P270109001')
    expect(res.rows[1].boxNo).toBe('A04800003325BYGZ003P270109002')
    expect(res.rows[2].boxNo).toBe('A04800003325BYGZ003P270109003')
    expect(res.rows[0].total).toBe(1)
    expect(res.rows[0].qr).toBe('A04800003325;BYGZ003P;270109;290;1;A04800003325BYGZ003P270109001;290;')
    expect(res.rows[0].prodDate).toBe('2027/1/9')
    expect(res.rows[0].validDate).toBe('2027/10/9')
    expect(res.rows[0].name).toBe('硅胶')
    expect(res.rows[0].spec).toBe('硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云')
    expect(res.rows[0].maker).toBe('广州白云科技股份有限公司')
    expect(res.rows[0].code).toBe('102018')
    expect(res.rows[0].unit).toBe('KG')
  })

  it('密封胶 580KG → 一桶一标签：拆成 2 行（各 290KG/总数1），箱号 01、02', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '580', batch: 'G270109C3234' })], { drumPerPallet: 2 })
    expect(res.rows).toHaveLength(2)
    expect(res.rows.map((r) => r.qty)).toEqual([290, 290])
    expect(res.rows.map((r) => r.total)).toEqual([1, 1])
    expect(res.rows[0].boxNo).toBe('A04800003325BYGZ003P270109001')
    expect(res.rows[1].boxNo).toBe('A04800003325BYGZ003P270109002')
    expect(res.rows[0].qr).toBe('A04800003325;BYGZ003P;270109;290;1;A04800003325BYGZ003P270109001;290;')
    expect(res.boxLabels).toHaveLength(2)
    expect(res.boxLabels.every((l) => l.qty === '290')).toBe(true)
  })

  it('A组分 数量=576KG（48 桶）→ 48 行，每行 12KG、总数 1', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: A_PN, qty: '576', batch: 'G261213C3234' })], { drumPerPallet: 2 })
    expect(res.rows).toHaveLength(48)
    expect(res.rows[0].qty).toBe(12)
    expect(res.rows[47].qty).toBe(12)
    expect(res.rows[47].boxNo).toBe('A04800003676BYGZ003P261213048')
    expect(res.boxLabels).toHaveLength(48)
    expect(res.pallets).toHaveLength(1)
    expect(res.pallets[0].buckets).toBe(48)
    expect(res.pallets[0].boxTo).toBe('048')
  })

  it('B组分 6 桶（12KG）一标签：24KG → 2 行（各 12KG、总数 6）；16KG → 12KG + 4KG', () => {
    const res = buildShipment([E({ base: 'BYGZ004P', pn: B_PN, qty: '24', batch: 'G261213C3234' })], { drumPerPallet: 2 })
    expect(res.rows).toHaveLength(2)
    expect(res.rows.map((r) => r.qty)).toEqual([12, 12])
    expect(res.rows.map((r) => r.total)).toEqual([6, 6])
    expect(res.rows[0].qr).toBe('A04800003226;BYGZ004P;261213;12;6;A04800003226BYGZ004P261213001;12;')
    expect(res.boxLabels[0].labelType).toBe('b-box')

    const res2 = buildShipment([E({ base: 'BYGZ004P', pn: B_PN, qty: '16', batch: 'G261213C3234' })], { drumPerPallet: 2 })
    expect(res2.rows).toHaveLength(2)
    expect(res2.rows.map((r) => r.qty)).toEqual([12, 4])
    expect(res2.rows.map((r) => r.total)).toEqual([6, 2])
  })

  it('同一批号跨物料：箱号流水接着排（与 VBA CountIf 一致）', () => {
    const res = buildShipment([
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: A_PN, qty: '12', batch: 'G270109C3234' }),
    ], { drumPerPallet: 2 })
    expect(res.rows[0].boxNo.slice(-3)).toBe('001')
    expect(res.rows[1].boxNo.slice(-3)).toBe('002')
    // 另一批号重新从 01 开始
    const res2 = buildShipment([
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G261104C1218' }),
    ], { drumPerPallet: 2 })
    expect(res2.rows[0].boxNo.slice(-3)).toBe('001')
    expect(res2.rows[1].boxNo.slice(-3)).toBe('001')
    expect(res2.rows[1].boxNo).toBe('A04800003325BYGZ003P261104001')
  })

  it('支胶：总数空、二维码第 5 段回退 1、不算托', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: STICK_PN, qty: '12', batch: 'G270109C3234' })])
    expect(res.rows[0].total).toBeNull()
    expect(res.rows[0].qr).toBe('A04800000537;BYGZ003P;270109;12;1;A04800000537BYGZ003P270109001;12;')
    expect(res.rows[0].palletNo).toBe('')
    expect(res.pallets).toHaveLength(0)
  })

  it('缺基地 / 批号没日期 / 数量没填 → 跳过并报 issue', () => {
    const res = buildShipment([
      E({ pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'XXXX' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
    ])
    expect(res.rows).toHaveLength(1)
    expect(res.issues).toHaveLength(3)
    expect(res.rows[0].boxNo).toBe('A04800003325BYGZ003P270109001')
  })
})

describe('托盘（两位托盘号，每个 物料+批号 从 01 顺排）', () => {
  it('密封胶 3 桶（2 桶/托）→ 托 01（箱 01-02）、托 02（箱 03）', () => {
    const entries = [1, 2, 3].map(() => E({
      base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 2 })
    expect(res.pallets).toHaveLength(2)
    const [p1, p2] = res.pallets
    expect(p1.palletNo).toBe('01')
    expect(p1.buckets).toBe(2)
    expect(p1.qty).toBe(580)
    expect(p1.boxFrom).toBe('001')
    expect(p1.boxTo).toBe('002')
    expect(p1.boxCount).toBe(2)
    expect(p2.palletNo).toBe('02')
    expect(p2.buckets).toBe(1)
    expect(p2.qty).toBe(290)
    expect(p2.boxFrom).toBe('003')
    expect(p2.boxTo).toBe('003')
    expect(res.rows.map((r) => r.palletNo)).toEqual(['01', '01', '02'])
    // 托盘标签
    expect(res.palletLabels).toHaveLength(2)
    expect(res.palletLabels[0].kind).toBe('pallet')
    expect(res.palletLabels[0].serial).toBe('A04800003325BYGZ003P27010901')
    expect(res.palletLabels[0].qty).toBe('580')
    expect(res.palletLabels[0].qrPayload).toBe('A04800003325;BYGZ003P;270109;580;2;A04800003325BYGZ003P27010901;580;')
    expect(res.palletLabels[0].labelType).toBe('drum-pallet')
    // 桶标签
    expect(res.boxLabels).toHaveLength(3)
    expect(res.boxLabels[0].serial).toBe('A04800003325BYGZ003P270109001')
    expect(res.boxLabels[0].qrPayload).toBe(res.rows[0].qr)
  })

  it('密封胶 3 桶（4 桶/托）→ 只有托 01，箱 01-03，桶 3', () => {
    const entries = [1, 2, 3].map(() => E({
      base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 4 })
    expect(res.pallets).toHaveLength(1)
    expect(res.pallets[0].palletNo).toBe('01')
    expect(res.pallets[0].buckets).toBe(3)
    expect(res.pallets[0].qty).toBe(870)
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('003')
  })

  it('密封胶 580KG 拆 2 桶后 2 桶/托 → 1 托（01-02）', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '580', batch: 'G270109C3234' })], { drumPerPallet: 2 })
    expect(res.pallets).toHaveLength(1)
    expect(res.pallets[0].buckets).toBe(2)
    expect(res.pallets[0].qty).toBe(580)
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('002')
    expect(res.rows.map((r) => r.palletNo)).toEqual(['01', '01'])
  })

  it('密封胶 870KG（3 桶）2 桶/托 → 托 01（01-02 满）+ 托 02（03 不足也算一托）', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '870', batch: 'G270109C3234' })], { drumPerPallet: 2 })
    expect(res.rows).toHaveLength(3)
    expect(res.pallets).toHaveLength(2)
    expect(res.pallets[0].buckets).toBe(2)
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('002')
    expect(res.pallets[1].palletNo).toBe('02')
    expect(res.pallets[1].buckets).toBe(1)
    expect(res.pallets[1].qty).toBe(290)
    expect(res.rows.map((r) => r.palletNo)).toEqual(['01', '01', '02'])
  })

  it('A组分 50 桶（48 桶/托）→ 托 01（01-48），托 02（49-50）', () => {
    const entries = Array.from({ length: 50 }, () => E({
      base: 'BYGZ003P', pn: A_PN, qty: '12', batch: 'G261213C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 2 })
    expect(res.rows).toHaveLength(50)
    expect(res.rows[0].total).toBe(1)
    expect(res.pallets).toHaveLength(2)
    expect(res.pallets[0].palletNo).toBe('01')
    expect(res.pallets[0].buckets).toBe(48)
    expect(res.pallets[0].qty).toBe(576)
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('048')
    expect(res.pallets[1].palletNo).toBe('02')
    expect(res.pallets[1].buckets).toBe(2)
    expect(res.pallets[1].qty).toBe(24)
    expect(res.pallets[1].boxFrom).toBe('049')
    expect(res.pallets[1].boxTo).toBe('050')
    expect(res.palletLabels[0].labelType).toBe('a-pallet')
  })

  it('B组分 50 箱（6 桶/箱，50 箱/托 = 300 桶）→ 1 托，600KG', () => {
    const entries = Array.from({ length: 50 }, () => E({
      base: 'BYGZ004P', pn: B_PN, qty: '12', batch: 'G261213C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 2 })
    expect(res.rows[0].total).toBe(6)
    expect(res.pallets).toHaveLength(1)
    expect(res.pallets[0].buckets).toBe(300)
    expect(res.pallets[0].qty).toBe(600)
    expect(res.pallets[0].boxCount).toBe(50)
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('050')
    expect(res.palletLabels[0].labelType).toBe('b-pallet')
    expect(res.boxLabels[0].labelType).toBe('b-box')
  })

  it('不同批号各自从 01 起排托盘号', () => {
    const res = buildShipment([
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G261104C1218' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G261104C1218' }),
    ], { drumPerPallet: 2 })
    expect(res.pallets.map((p) => p.palletNo)).toEqual(['01', '01'])
    expect(res.pallets.map((p) => p.batch)).toEqual(['G270109C3234', 'G261104C1218'])
    expect(res.rows.map((r) => r.palletNo)).toEqual(['01', '01', '01', '01'])
  })
})

describe('托盘标签：数量=一托KG数、总数=一托桶数、托盘号 01…；其它同桶标签', () => {
  it('密封胶 4 桶 2 桶/托：托盘标签 01（数量 580KG、总数 2 桶）/ 02；二维码同模板', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '1160', batch: 'G261213C3234' })], { drumPerPallet: 2 })
    const box0 = res.boxLabels[0]
    const pal0 = res.palletLabels[0]
    // 两处不同
    expect(pal0.serial).toBe('A04800003325BYGZ003P26121301')
    expect(pal0.qty).toBe('580')
    expect(res.pallets[0].qty).toBe(580)
    expect(res.pallets[0].buckets).toBe(2)
    expect(box0.serial).toBe('A04800003325BYGZ003P261213001')
    expect(box0.qty).toBe('290')
    // 其它一致
    expect(pal0.pn).toBe(box0.pn)
    expect(pal0.name).toBe(box0.name)
    expect(pal0.desc).toBe(box0.desc)
    expect(pal0.code).toBe(box0.code)
    expect(pal0.unit).toBe(box0.unit)
    expect(pal0.prodDate).toBe(box0.prodDate)
    expect(pal0.validDate).toBe(box0.validDate)
    expect(pal0.kind).toBe('pallet')
    // 二维码同格式：物料;基地;YYMMDD;数量;总数;编号;数量;
    expect(box0.qrPayload).toBe('A04800003325;BYGZ003P;261213;290;1;A04800003325BYGZ003P261213001;290;')
    expect(pal0.qrPayload).toBe('A04800003325;BYGZ003P;261213;580;2;A04800003325BYGZ003P26121301;580;')
    expect(res.pallets[0].qr).toBe('A04800003325;BYGZ003P;261213;580;2;A04800003325BYGZ003P26121301;580;')
    expect(res.palletLabels[1].serial).toBe('A04800003325BYGZ003P26121302')
    expect(res.palletLabels[1].qrPayload).toBe('A04800003325;BYGZ003P;261213;580;2;A04800003325BYGZ003P26121302;580;')
  })

  it('密封胶 4 桶 4 桶/托：托盘标签 01，数量=一托 1160KG，总数=4 桶', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '1160', batch: 'G261213C3234' })], { drumPerPallet: 4 })
    expect(res.palletLabels).toHaveLength(1)
    expect(res.palletLabels[0].qty).toBe('1160')
    expect(res.pallets[0].qty).toBe(1160)
    expect(res.palletLabels[0].qrPayload).toBe('A04800003325;BYGZ003P;261213;1160;4;A04800003325BYGZ003P26121301;1160;')
  })

  it('A组分 48 桶/托：托盘标签 01 数量=一托 576KG、总数=48 桶', () => {
    const res = buildShipment(Array.from({ length: 48 }, () => E({ base: 'BYGZ003P', pn: A_PN, qty: '12', batch: 'G261213C3234' })), { drumPerPallet: 2 })
    expect(res.palletLabels).toHaveLength(1)
    expect(res.palletLabels[0].serial).toBe('A04800003676BYGZ003P26121301')
    expect(res.palletLabels[0].qty).toBe('576')
    expect(res.pallets[0].qty).toBe(576)
    expect(res.palletLabels[0].qrPayload).toBe('A04800003676;BYGZ003P;261213;576;48;A04800003676BYGZ003P26121301;576;')
    expect(res.palletLabels[0].desc).toBe(res.boxLabels[0].desc)
  })
})

describe('箱号流水（001…）与托盘流水（01…）两套独立编号', () => {
  it('密封胶 4 桶 2 桶/托：箱号 001-004，托盘 01（001-002）、02（003-004）', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '1160', batch: 'G261213C3234' })], { drumPerPallet: 2 })
    expect(res.rows.map((r) => r.boxNo.slice(-3))).toEqual(['001', '002', '003', '004'])
    expect(res.pallets.map((p) => p.palletNo)).toEqual(['01', '02'])
    expect(res.pallets[0].boxFrom).toBe('001')
    expect(res.pallets[0].boxTo).toBe('002')
    expect(res.pallets[1].boxFrom).toBe('003')
    expect(res.pallets[1].boxTo).toBe('004')
    expect(res.palletLabels.map((l) => l.serial)).toEqual(['A04800003325BYGZ003P26121301', 'A04800003325BYGZ003P26121302'])
    expect(res.pallets.map((p) => p.rowIndexes.length)).toEqual([2, 2])
  })

  it('4 桶/托：箱号仍是 001-004，但托盘只有 01（与箱号不对应）', () => {
    const res = buildShipment([E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '1160', batch: 'G261213C3234' })], { drumPerPallet: 4 })
    expect(res.rows.map((r) => r.boxNo.slice(-3))).toEqual(['001', '002', '003', '004'])
    expect(res.pallets.map((p) => p.palletNo)).toEqual(['01'])
    expect(res.pallets[0].boxTo).toBe('004')
  })

  it('A组分 50 桶：箱号 001-050，托盘 01（001-048）、02（049-050）—— 不是 1:1', () => {
    const res = buildShipment(Array.from({ length: 50 }, () => E({ base: 'BYGZ003P', pn: A_PN, qty: '12', batch: 'G261213C3234' })), { drumPerPallet: 2 })
    expect(res.rows[0].boxNo.slice(-3)).toBe('001')
    expect(res.rows[49].boxNo.slice(-3)).toBe('050')
    expect(res.pallets.map((p) => p.palletNo)).toEqual(['01', '02'])
    expect(res.pallets[0].rowIndexes.length).toBe(48)
    expect(res.pallets[1].rowIndexes.length).toBe(2)
  })

  it('两个批号各自从 001 / 01 起（两套流水都按 物料+批号 重新开始）', () => {
    const res = buildShipment([
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '580', batch: 'G261213C3234' }),
      E({ base: 'BYGZ003P', pn: DRUM_PN, qty: '580', batch: 'G261104C1218' }),
    ], { drumPerPallet: 2 })
    expect(res.rows.map((r) => r.boxNo)).toEqual([
      'A04800003325BYGZ003P261213001', 'A04800003325BYGZ003P261213002',
      'A04800003325BYGZ003P261104001', 'A04800003325BYGZ003P261104002',
    ])
    expect(res.pallets.map((p) => `${p.batch}:${p.palletNo}`)).toEqual([
      'G261213C3234:01', 'G261104C1218:01',
    ])
  })
})

describe('第二层导出 xlsx', () => {
  it('两个工作表：送货单（14 列，不含总数）+ 托盘清单', () => {
    const entries = [1, 2, 3].map(() => E({
      deliveryNo: '2510003118', base: 'BYGZ003P', pn: DRUM_PN, qty: '290', batch: 'G270109C3234',
    }))
    const res = buildShipment(entries, { drumPerPallet: 2 })
    const wb = buildShipmentWorkbook(res.rows, res.pallets)
    expect(wb.SheetNames).toEqual(['送货单', '托盘清单'])

    const s1 = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['送货单'], { header: 1 })
    expect(s1[0]).toEqual([...SHIP_TABLE_HEADER])
    expect(SHIP_TABLE_HEADER).toHaveLength(14)
    expect([...SHIP_TABLE_HEADER]).not.toContain('总数')
    expect(s1).toHaveLength(4) // 表头 + 3 行
    expect((s1[1] as unknown[])[0]).toBe('2510003118')
    expect((s1[1] as unknown[])[7]).toBe(290)   // 数量
    expect((s1[1] as unknown[])[8]).toBe('KG')   // 单位（紧跟数量，中间没有总数）
    expect((s1[1] as unknown[])[9]).toBe('G270109C3234')
    expect((s1[1] as unknown[])[12]).toBe('A04800003325BYGZ003P270109001')  // 箱号
    expect((s1[1] as unknown[])[13]).toBe('A04800003325;BYGZ003P;270109;290;1;A04800003325BYGZ003P270109001;290;')

    const s2 = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['托盘清单'], { header: 1 })
    expect(s2[0]).toEqual([...PALLET_TABLE_HEADER])
    expect(s2).toHaveLength(3)
    expect([...PALLET_TABLE_HEADER]).toEqual([
      '线下送货单单号', '物料编码', '物料名称', '规格型号', '生产商', '代码', '基地',
      '数量', '总数', '单位', '供应商批次号', '生产日期', '有效期至', '箱号', '二维码',
    ])
    expect(s2[1]).toEqual([
      '2510003118', DRUM_PN, '硅胶', '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云', '广州白云科技股份有限公司', '102018', 'BYGZ003P',
      580, 2, 'KG', 'G270109C3234', '2027/1/9', '2027/10/9', 'A04800003325BYGZ003P27010901', 'A04800003325;BYGZ003P;270109;580;2;A04800003325BYGZ003P27010901;580;',
    ])
    expect(s2[2]).toEqual([
      '2510003118', DRUM_PN, '硅胶', '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云', '广州白云科技股份有限公司', '102018', 'BYGZ003P',
      290, 1, 'KG', 'G270109C3234', '2027/1/9', '2027/10/9', 'A04800003325BYGZ003P27010902', 'A04800003325;BYGZ003P;270109;290;1;A04800003325BYGZ003P27010902;290;',
    ])
  })
})
