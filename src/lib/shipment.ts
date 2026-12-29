/**
 * 发货录入 → 第二层「送货单 / 托盘清单」 → 第三层「桶/箱标签、托盘标签」
 *
 * 规则与《送货单新版批量导入（2位箱号）.xlsm》的 VBA（LabelAuto）一致，唯箱号流水按 3 位（001…）：
 *   总数     = 数量 ÷ 每桶KG 四舍五入取整（最少 1）
 *   生产日期 = 批号里 6 位 YYMMDD（例 G261213C3234 → 2026/12/13）
 *   有效期   = 生产日期 + 9 个月
 *   箱号     = 物料编码 + 基地 + YYMMDD + 3 位流水（同一批号内 001,002,…）
 *   二维码   = 物料编码;基地;YYMMDD;数量;总数;箱号;数量;（托盘标签：数量=一托KG、总数=一托桶数、箱号=托盘号 01，与桶标签同口径）
 *
 * 托盘（新增）:
 *   密封胶：2 桶/托（580KG）或 4 桶/托（1160KG）—— 录入页单独选
 *   A组分 ：48 桶/托（576KG）
 *   B组分 ：50 箱/托 × 6 桶/箱 = 300 桶/托（600KG）
 *   支胶  ：无（不算托）
 *   托盘号 = 每个（物料编码 + 批号）从 01 起顺排，两位（01、02…）；箱号流水 3 位（001、002…）
 */

import { addMonths, formatDisplayDate } from './dateRules'
import type { LabelData } from '../templates/types'

/* ------------------------------------------------------------------ */
/* 物料对照（与 xlsm 隐藏表「物料对照」13 条一致）                      */
/* ------------------------------------------------------------------ */

export interface ShipMaterial {
  pn: string
  name: string
  spec: string
  maker: string
  code: string
  unit: string
  defaultQty: number | null
}

const MAKER = '广州白云科技股份有限公司'
const CODE = '102018'

export const SHIP_MATERIALS: ShipMaterial[] = [
  { pn: 'A04800012084', name: '硅胶', spec: '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: 290 },
  { pn: 'A04800003325', name: '硅胶', spec: '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: 290 },
  { pn: 'A04800003674', name: '硅胶', spec: '硅胶@/-/-/-/桶装/黑/290KG/SMG533/白云一道', maker: MAKER, code: CODE, unit: 'KG', defaultQty: 290 },
  { pn: 'A04800001258', name: '硅胶', spec: '硅胶/--/41/4h/桶装/黑/270KG/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: 270 },
  { pn: 'A04000001295', name: '灌封A胶', spec: '灌封胶/--/--/--/--/白/桶装/SKF323-A/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800003225', name: '灌封A胶', spec: '灌封胶/--/--/--/--/白/桶装/SKF323-A/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800003676', name: '灌封A胶', spec: '灌封胶@/-/-/-/桶装/黑/12KG/SKF323-A/白云一道', maker: MAKER, code: CODE, unit: 'KG', defaultQty: 12 },
  { pn: 'A04000001296', name: '灌封B胶', spec: '灌封胶/--/--/--/--/透明/SKF323-B/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800003226', name: '灌封B胶', spec: '灌封胶/--/--/--/--/透明/SKF323-B/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800000537', name: '支胶', spec: '硅胶/--/41/4h/支装返修/白/400ml/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800003216', name: '支胶', spec: '硅胶/--/41/4h/支装返修/白/400ml/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800001995', name: '支胶', spec: '硅胶/--/41/4h/支装返修/黑/400ml/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
  { pn: 'A04800003675', name: '支胶', spec: '硅胶/--/41/4h/支装返修/黑/400ml/SMG533-K/白云', maker: MAKER, code: CODE, unit: 'KG', defaultQty: null },
]

const MATERIAL_BY_PN: Record<string, ShipMaterial> = Object.fromEntries(
  SHIP_MATERIALS.map((m) => [m.pn, m]),
)

export function findShipMaterial(pn: string): ShipMaterial | undefined {
  return MATERIAL_BY_PN[String(pn ?? '').trim().toUpperCase()]
}

/* ------------------------------------------------------------------ */
/* 每桶 KG                                                             */
/* ------------------------------------------------------------------ */

/** 规格型号里的「NNKG」→ NN（取最后一个，如 .../290KG/... → 290；.../12KG/... → 12） */
export function parseKgFromSpec(spec: string): number | null {
  const s = String(spec ?? '').toUpperCase()
  const re = /(\d+(?:\.\d+)?)\s*KG/g
  let m: RegExpExecArray | null
  let last: number | null = null
  while ((m = re.exec(s))) {
    const n = Number(m[1])
    if (n > 0) last = n
  }
  return last
}

/** 每桶 KG：① 规格里的 NNKG ② 名称里的 A胶=12 / B胶=2 ③ 默认数量 ④ 认不出 = null */
export function bucketKgOf(mat: { name?: string; spec?: string; defaultQty?: number | null }): number | null {
  const fromSpec = parseKgFromSpec(mat.spec ?? '')
  if (fromSpec) return fromSpec
  const nm = mat.name ?? ''
  if (/A胶|A组分/.test(nm)) return 12
  if (/B胶|B组分/.test(nm)) return 2
  if (mat.defaultQty && mat.defaultQty > 0) return mat.defaultQty
  return null
}

/** 总数 = 数量 ÷ 每桶KG，四舍五入取整（最少 1）；算不出（支胶）返回 null */
export function totalBuckets(qty: number, bucketKg: number | null): number | null {
  if (!bucketKg || bucketKg <= 0 || !(qty > 0)) return null
  return Math.max(1, Math.floor(qty / bucketKg + 0.5))
}

/* ------------------------------------------------------------------ */
/* 每托桶数                                                            */
/* ------------------------------------------------------------------ */

export type DrumPerPallet = 2 | 4
export const DRUM_PALLET_OPTIONS: DrumPerPallet[] = [2, 4]

export const A_PALLET_BUCKETS = 48
export const B_BOX_BUCKETS = 6 // 一箱 6 桶（12KG）
export const B_PALLET_BOXES = 50
export const B_PALLET_BUCKETS = B_PALLET_BOXES * B_BOX_BUCKETS // 300 桶 = 600KG

/** 每张桶标签（一箱）含几桶：密封胶 1 桶（290KG 一标签）、A组分 1 桶（12KG 一标签）、B组分 6 桶（12KG 一标签） */
export function boxBucketsOf(mat: { name?: string }): number {
  const nm = mat.name ?? ''
  if (/B胶|B组分/.test(nm)) return 6
  return 1
}

/** 一张桶标签 / 一箱 是多少 KG（密封胶 290、A 12、B 12） */
export function boxQtyOf(mat: { name?: string; spec?: string; defaultQty?: number | null }): number | null {
  const kg = bucketKgOf(mat)
  if (!kg) return null
  return kg * boxBucketsOf(mat)
}

/** 这一行数量一共出几张桶标签（= 箱数）：密封胶/A组分 一桶一张，B组分 6 桶一张 */
export function labelCountOf(qty: number, mat: { name?: string; spec?: string; defaultQty?: number | null }): number {
  const kg = bucketKgOf(mat)
  const total = totalBuckets(qty, kg)
  if (total == null) return 1
  return Math.max(1, Math.ceil(total / boxBucketsOf(mat)))
}

/** 这个物料一托多少桶；支胶/认不出 = null（不算托） */
export function palletBucketsOf(mat: { name?: string }, drumPerPallet: DrumPerPallet): number | null {
  const nm = mat.name ?? ''
  if (/A胶|A组分/.test(nm)) return A_PALLET_BUCKETS
  if (/B胶|B组分/.test(nm)) return B_PALLET_BUCKETS
  if (/硅胶|密封胶/.test(nm)) return drumPerPallet
  return null
}

/* ------------------------------------------------------------------ */
/* 批号 → 日期                                                         */
/* ------------------------------------------------------------------ */

export interface BatchDate {
  date: Date
  /** 2026/12/13 */
  display: string
  /** 261213 */
  ymd: string
}

export function batchToDate(batch: string): BatchDate | null {
  const s = String(batch ?? '').trim()
  for (let i = 0; i + 6 <= s.length; i++) {
    const seg = s.slice(i, i + 6)
    if (!/^\d{6}$/.test(seg)) continue
    const prev = i > 0 ? s[i - 1] : 'X'
    const next = i + 6 < s.length ? s[i + 6] : 'X'
    if (/\d/.test(prev) || /\d/.test(next)) continue
    const yy = Number(seg.slice(0, 2))
    const mm = Number(seg.slice(2, 4))
    const dd = Number(seg.slice(4, 6))
    if (yy < 20 || yy > 49 || mm < 1 || mm > 12 || dd < 1 || dd > 31) continue
    const d = new Date(2000 + yy, mm - 1, dd)
    if (d.getFullYear() !== 2000 + yy || d.getMonth() !== mm - 1 || d.getDate() !== dd) continue
    return { date: d, display: formatDisplayDate(d), ymd: seg }
  }
  return null
}

export const VALID_MONTHS = 9

export function validDateOf(date: Date): string {
  return formatDisplayDate(addMonths(date, VALID_MONTHS))
}

/* ------------------------------------------------------------------ */
/* 录入 → 送货单行 / 托盘清单 / 标签                                    */
/* ------------------------------------------------------------------ */

/** 第一层「发货录入」的一行 */
export interface ShipEntry {
  id: string
  /** 线下送货单单号 */
  deliveryNo: string
  /** 基地（例 BYGZ003P） */
  base: string
  /** 物料编码 */
  pn: string
  /** 数量（KG） */
  qty: string
  /** 供应商批次号 */
  batch: string
}

export interface ShipRow {
  deliveryNo: string
  pn: string
  name: string
  spec: string
  maker: string
  code: string
  base: string
  qty: number
  /** 总数（桶）；算不出 = null */
  total: number | null
  unit: string
  batch: string
  prodDate: string
  validDate: string
  /** 批号里的 YYMMDD（二维码用） */
  ymd: string
  boxNo: string
  qr: string
  /** 托盘号（01…）；不算托的物料为空 */
  palletNo: string
}

export interface ShipPallet {
  /** 托盘流水（01、02…，2 位） */
  palletNo: string
  /** 托盘标签上的「箱号」= 物料编码 + 基地 + YYMMDD + 2位流水（例 A04800003325BYGZ003P27010901） */
  serial: string
  deliveryNo: string
  pn: string
  name: string
  spec: string
  maker: string
  code: string
  unit: string
  batch: string
  base: string
  ymd: string
  /** 总数 = 该托桶数（托盘模板的「总数」列：一托桶数） */
  buckets: number
  /** 数量 = 一托实际重量 KG（托盘模板的「数量」列：一托KG数） */
  qty: number
  /** 二维码 = 物料编码;基地;YYMMDD;数量(一托KG);总数(一托桶数);箱号(托盘号);数量(一托KG); */
  qr: string
  boxFrom: string
  boxTo: string
  boxCount: number
  prodDate: string
  validDate: string
  rowIndexes: number[]
}

export interface ShipIssue {
  /** entries 的下标（-1 表示整体） */
  index: number
  message: string
}

export interface ShipmentResult {
  rows: ShipRow[]
  pallets: ShipPallet[]
  boxLabels: LabelData[]
  palletLabels: LabelData[]
  issues: ShipIssue[]
}

function boxLabelTypeOf(name: string): string | undefined {
  if (/灌封A|A胶|A组分/.test(name)) return 'a-body'
  if (/灌封B|B胶|B组分/.test(name)) return 'b-box'
  if (/硅胶|密封胶/.test(name)) return 'drum-body'
  return undefined
}

function palletLabelTypeOf(name: string): string | undefined {
  if (/灌封A|A胶|A组分/.test(name)) return 'a-pallet'
  if (/灌封B|B胶|B组分/.test(name)) return 'b-pallet'
  if (/硅胶|密封胶/.test(name)) return 'drum-pallet'
  return undefined
}

/** 发货录入 → 送货单行 + 托盘 + 标签 */
export function buildShipment(
  entries: ShipEntry[],
  options: { drumPerPallet?: DrumPerPallet } = {},
): ShipmentResult {
  const drum = options.drumPerPallet ?? 2
  const rows: ShipRow[] = []
  const issues: ShipIssue[] = []
  const batchCount = new Map<string, number>()

  entries.forEach((e, idx) => {
    const pn = String(e.pn ?? '').trim().toUpperCase()
    const base = String(e.base ?? '').trim().toUpperCase()
    const batch = String(e.batch ?? '').trim()
    const qtyText = String(e.qty ?? '').trim()
    // 空行跳过
    if (!pn && !base && !batch && !qtyText) return
    const no = idx + 1
    if (!pn) { issues.push({ index: idx, message: `第 ${no} 行：没选物料编码` }); return }
    const mat = findShipMaterial(pn)
    if (!mat) { issues.push({ index: idx, message: `第 ${no} 行：物料编码 ${pn} 不在物料对照表里` }); return }
    if (!base) { issues.push({ index: idx, message: `第 ${no} 行：没填基地` }); return }
    if (!batch) { issues.push({ index: idx, message: `第 ${no} 行：没填批号` }); return }

    const qty = Number(qtyText.replace(/[^\d.-]/g, ''))
    if (!(qty > 0)) { issues.push({ index: idx, message: `第 ${no} 行：数量要大于 0` }); return }

    const bd = batchToDate(batch)
    if (!bd) { issues.push({ index: idx, message: `第 ${no} 行：批号 ${batch} 里找不到 6 位日期（YYMMDD）` }); return }

    const kg = bucketKgOf(mat)
    const total = totalBuckets(qty, kg)
    const deliveryNo = String(e.deliveryNo ?? '').trim()

    const pushRow = (rowQty: number, rowTotal: number | null) => {
      const seq = (batchCount.get(batch) ?? 0) + 1
      batchCount.set(batch, seq)
      const boxNo = `${pn}${base}${bd.ymd}${String(seq).padStart(3, '0')}`
      const qtyStr = String(rowQty)
      const qr = `${pn};${base};${bd.ymd};${qtyStr};${rowTotal ?? 1};${boxNo};${qtyStr};`
      rows.push({
        deliveryNo,
        pn,
        name: mat.name,
        spec: mat.spec,
        maker: mat.maker,
        code: mat.code,
        base,
        qty: rowQty,
        total: rowTotal,
        unit: mat.unit,
        batch,
        prodDate: bd.display,
        validDate: validDateOf(bd.date),
        ymd: bd.ymd,
        boxNo,
        qr,
        palletNo: '',
      })
    }

    if (total == null) {
      // 支胶等认不出每桶 KG 的：不拆行，一行一张标签
      pushRow(qty, null)
    } else {
      // 桶标签拆分：密封胶 / A组分 一桶一张；B组分 6 桶（12KG）一张
      const perBox = boxBucketsOf(mat)
      let remain = total
      while (remain > 0) {
        const b = Math.min(perBox, remain)
        pushRow(Math.round(b * (kg as number) * 100) / 100, b)
        remain -= b
      }
    }
  })

  // ---- 托盘：同一（物料编码 + 批号）按行序累计桶数，够一托就封托 ----
  const groups: { pn: string; batch: string; rowIdx: number[] }[] = []
  const groupIndex = new Map<string, number>()
  rows.forEach((r, i) => {
    if (r.total == null) return
    const mat = findShipMaterial(r.pn)
    if (!mat) return
    const cap = palletBucketsOf(mat, drum)
    if (!cap) return
    const key = `${r.pn}|${r.batch}`
    const g = groupIndex.get(key)
    if (g === undefined) {
      groupIndex.set(key, groups.length)
      groups.push({ pn: r.pn, batch: r.batch, rowIdx: [i] })
    } else {
      groups[g].rowIdx.push(i)
    }
  })

  const pallets: ShipPallet[] = []
  for (const g of groups) {
    const mat = findShipMaterial(g.pn)
    if (!mat) continue
    const cap = palletBucketsOf(mat, drum)
    const kg = bucketKgOf(mat) ?? 0
    if (!cap) continue
    let seqNo = 0
    let cur: number[] = []
    let curBuckets = 0

    const flush = () => {
      if (cur.length === 0) return
      seqNo += 1
      const palletNo = String(seqNo).padStart(2, '0')
      const first = rows[cur[0]]
      const last = rows[cur[cur.length - 1]]
      const palletSerial = `${first.pn}${first.base}${first.ymd}${palletNo}`
      const palQty = Math.round(curBuckets * kg * 100) / 100
      pallets.push({
        palletNo,
        serial: palletSerial,
        deliveryNo: first.deliveryNo,
        pn: first.pn,
        name: first.name,
        spec: first.spec,
        maker: first.maker,
        code: first.code,
        unit: first.unit,
        batch: first.batch,
        base: first.base,
        ymd: first.ymd,
        buckets: curBuckets,
        qty: palQty,
        qr: `${first.pn};${first.base};${first.ymd};${palQty};${curBuckets};${palletSerial};${palQty};`,
        boxFrom: first.boxNo.slice(-3),
        boxTo: last.boxNo.slice(-3),
        boxCount: cur.length,
        prodDate: first.prodDate,
        validDate: first.validDate,
        rowIndexes: [...cur],
      })
      for (const i of cur) rows[i].palletNo = palletNo
      cur = []
      curBuckets = 0
    }

    for (const i of g.rowIdx) {
      const t = rows[i].total as number
      if (cur.length > 0 && curBuckets + t > cap) flush()
      cur.push(i)
      curBuckets += t
      if (curBuckets >= cap) flush()
    }
    flush()
  }

  // ---- 第三层标签 ----
  const boxLabels: LabelData[] = rows.map((r) => ({
    kind: 'box',
    brand: 'tcl',
    labelType: boxLabelTypeOf(r.name),
    pn: r.pn,
    name: r.name,
    desc: r.spec,
    maker: r.maker,
    code: r.code,
    qty: String(r.qty),
    unit: r.unit,
    prodDate: r.prodDate,
    validDate: r.validDate,
    serial: r.boxNo,
    barcodeValue: r.boxNo,
    batchNo: r.batch,
    drawing: '',
    remarkVariant: 'none',
    remarkChecked: [],
    remarkText: '',
    qrPayload: r.qr,
  }))

  const palletLabels: LabelData[] = pallets.map((p) => ({
    kind: 'pallet',
    brand: 'tcl',
    labelType: palletLabelTypeOf(p.name),
    pn: p.pn,
    name: p.name,
    desc: p.spec,
    maker: p.maker,
    code: p.code,
    qty: String(p.qty),
    unit: p.unit,
    prodDate: p.prodDate,
    validDate: p.validDate,
    serial: p.serial,
    barcodeValue: p.serial,
    batchNo: p.batch,
    drawing: '',
    remarkVariant: 'none',
    remarkChecked: [],
    remarkText: '',
    qrPayload: p.qr,
  }))

  return { rows, pallets, boxLabels, palletLabels, issues }
}

/* ------------------------------------------------------------------ */
/* localStorage：草稿 / 上次上传的数据                                 */
/* ------------------------------------------------------------------ */

const DRAFT_KEY = 'tcl-label:ship-draft'
const LAST_UPLOAD_KEY = 'tcl-label:ship-last-upload'

export interface ShipDraft {
  entries: ShipEntry[]
  drumPerPallet: DrumPerPallet
}

function hasStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage
}

export function newShipEntry(partial: Partial<ShipEntry> = {}): ShipEntry {
  return {
    id: Math.random().toString(36).slice(2) + Date.now().toString(36),
    deliveryNo: '',
    base: '',
    pn: '',
    qty: '',
    batch: '',
    ...partial,
  }
}

export function loadShipDraft(): ShipDraft | null {
  if (!hasStorage()) return null
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ShipDraft
    if (!parsed || !Array.isArray(parsed.entries)) return null
    return {
      entries: parsed.entries.map((e) => newShipEntry(e)),
      drumPerPallet: parsed.drumPerPallet === 4 ? 4 : 2,
    }
  } catch {
    return null
  }
}

export function saveShipDraft(draft: ShipDraft): void {
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
  } catch { /* quota 满了就算了 */ }
}

export function loadLastUpload(): ShipEntry[] | null {
  if (!hasStorage()) return null
  try {
    const raw = window.localStorage.getItem(LAST_UPLOAD_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return null
    return (parsed as Partial<ShipEntry>[]).map((e) => newShipEntry(e))
  } catch {
    return null
  }
}

export function saveLastUpload(entries: ShipEntry[]): void {
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(LAST_UPLOAD_KEY, JSON.stringify(entries.slice(0, 500)))
  } catch { /* quota 满了就算了 */ }
}
