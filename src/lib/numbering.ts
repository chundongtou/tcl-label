/**
 * 编号规则 —— 纯函数，无副作用、无 DOM 依赖。
 *
 * 结构（xls「标签内容」sheet 与任务书第 4 节一致）:
 *   箱号 = PN + BASE + LINE + STAGE + YYMMDD + [SUB] + SEQ3
 *   托号 = PN + BASE + LINE + STAGE + YYMMDD + [SUB] + SEQ2
 *
 * 分隔符默认空；开启后每段之间插一个空格。
 * 流水溢出（箱 >999 / 托 >99）必须报错，不静默回绕。
 */

export type LabelKind = 'box' | 'pallet'
export type Stage = 'P' | 'S'

export interface NumberingInput {
  /** 物料编码，如 A04800001990（A + 11 位数字） */
  pn: string
  /** 供应商生产基地代码，如 ZXQHD / HXYX / BYGZ */
  base: string
  /** 3 位线体，如 C12 / 040 / F01 / 002 */
  line: string
  /** P 批量 / S 实验 */
  stage: Stage
  /** 生产日期（用于取 YYMMDD） */
  date: Date | string
  /** 二级材料类型，如接线盒 DB；为空则不拼 */
  sub?: string
  /** 流水号，从 1 开始 */
  seq: number
  /** box = 箱号（3 位流水）/ pallet = 托号（2 位流水） */
  kind: LabelKind
  /** 段间分隔符：''（默认）或 ' ' */
  separator?: string
}

export interface NumberingIssue {
  field: 'pn' | 'base' | 'line' | 'stage' | 'date' | 'sub' | 'seq' | 'kind'
  message: string
}

export interface NumberingResult {
  ok: boolean
  value: string
  /** 各段拆分，便于界面展示 */
  parts: { label: string; value: string }[]
  issues: NumberingIssue[]
}

/** 物料编码：A 开头 + 11 位数字 */
const PN_RE = /^A\d{11}$/
/** 基地代码：2-6 位大写字母 */
const BASE_RE = /^[A-Z]{2,6}$/
/** 线体：恰好 3 位，大写字母或数字 */
const LINE_RE = /^[A-Z0-9]{3}$/
/** 二级类型：2 位大写字母 */
const SUB_RE = /^[A-Z]{2}$/

export function seqWidth(kind: LabelKind): number {
  return kind === 'box' ? 3 : 2
}

export function seqMax(kind: LabelKind): number {
  return kind === 'box' ? 999 : 99
}

/** 生产日期 → YYMMDD（补零） */
export function toYYMMDD(input: Date | string): string {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) throw new Error(`无效日期: ${String(input)}`)
  const yy = String(d.getFullYear() % 100).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yy}${mm}${dd}`
}

function padSeq(seq: number, kind: LabelKind): string {
  return String(seq).padStart(seqWidth(kind), '0')
}

/** 只做校验，不拼串 */
export function validateNumbering(input: NumberingInput): NumberingIssue[] {
  const issues: NumberingIssue[] = []

  if (!input.pn) issues.push({ field: 'pn', message: '物料编码不能为空' })
  else if (!PN_RE.test(input.pn)) issues.push({ field: 'pn', message: '物料编码格式应为 A + 11 位数字，如 A04800001990' })

  if (!input.base) issues.push({ field: 'base', message: '基地代码不能为空' })
  else if (!BASE_RE.test(input.base)) issues.push({ field: 'base', message: '基地代码应为 2-6 位大写字母，如 ZXQHD' })

  if (!input.line) issues.push({ field: 'line', message: '线体不能为空' })
  else if (!LINE_RE.test(input.line)) issues.push({ field: 'line', message: '线体应为 3 位大写字母或数字，如 C12' })

  if (input.stage !== 'P' && input.stage !== 'S') {
    issues.push({ field: 'stage', message: '阶段只能是 P（批量）或 S（实验）' })
  }

  try {
    toYYMMDD(input.date)
  } catch {
    issues.push({ field: 'date', message: '生产日期无效' })
  }

  if (input.sub && !SUB_RE.test(input.sub)) {
    issues.push({ field: 'sub', message: '二级材料类型应为 2 位大写字母，如 DB' })
  }

  if (!Number.isInteger(input.seq) || input.seq < 1) {
    issues.push({ field: 'seq', message: '流水号必须是 ≥1 的整数' })
  } else if (input.seq > seqMax(input.kind)) {
    issues.push({
      field: 'seq',
      message: `${input.kind === 'box' ? '箱号' : '托号'}流水上限为 ${seqMax(input.kind)}，当前 ${input.seq}；请换期号或进位后再编`,
    })
  }

  return issues
}

/** 拼编号。校验不过时 value 为空串，issues 带原因。 */
export function buildNumber(input: NumberingInput): NumberingResult {
  const issues = validateNumbering(input)
  const sep = input.separator ?? ''

  const segments: { label: string; value: string }[] = [
    { label: 'pn', value: input.pn },
    { label: 'base', value: input.base },
    { label: 'line', value: input.line },
    { label: 'stage', value: input.stage },
    { label: 'date', value: issues.some((i) => i.field === 'date') ? '' : toYYMMDD(input.date) },
    ...(input.sub ? [{ label: 'sub', value: input.sub }] : []),
    { label: 'seq', value: Number.isInteger(input.seq) && input.seq >= 1 ? padSeq(input.seq, input.kind) : '' },
  ]

  if (issues.length > 0) {
    return { ok: false, value: '', parts: segments, issues }
  }

  return { ok: true, value: segments.map((s) => s.value).join(sep), parts: segments, issues: [] }
}

export function buildBoxNumber(input: Omit<NumberingInput, 'kind'>): NumberingResult {
  return buildNumber({ ...input, kind: 'box' })
}

export function buildPalletNumber(input: Omit<NumberingInput, 'kind'>): NumberingResult {
  return buildNumber({ ...input, kind: 'pallet' })
}

/**
 * 批量预览：从 startSeq 起连续 count 个。
 * 任一流水越界即整体失败并指出第几个超限。
 */
export function buildRange(
  input: Omit<NumberingInput, 'seq'>,
  startSeq: number,
  count: number,
): { ok: boolean; values: string[]; issues: NumberingIssue[] } {
  if (!Number.isInteger(count) || count < 1) {
    return { ok: false, values: [], issues: [{ field: 'seq', message: '张数必须是 ≥1 的整数' }] }
  }
  const max = seqMax(input.kind)
  const last = startSeq + count - 1
  if (last > max) {
    return {
      ok: false,
      values: [],
      issues: [{
        field: 'seq',
        message: `流水将从 ${startSeq} 用到 ${last}，超过${input.kind === 'box' ? '箱' : '托'}号上限 ${max}；请减少张数或换期号`,
      }],
    }
  }
  const values: string[] = []
  for (let i = 0; i < count; i++) {
    const r = buildNumber({ ...input, seq: startSeq + i })
    if (!r.ok) return { ok: false, values, issues: r.issues }
    values.push(r.value)
  }
  return { ok: true, values, issues: [] }
}

/**
 * 每托箱数 → 箱-托映射。
 * 托号从 1 开始，第 n 箱（1-based）落在第 ceil(n / perPallet) 托。
 */
export function buildBoxToPalletMap(
  base: Omit<NumberingInput, 'seq' | 'kind'>,
  startSeq: number,
  boxCount: number,
  perPallet: number,
): { boxNo: string; palletNo: string; palletIndex: number }[] {
  const rows: { boxNo: string; palletNo: string; palletIndex: number }[] = []
  for (let i = 0; i < boxCount; i++) {
    const boxSeq = startSeq + i
    const palletIndex = Math.floor(i / perPallet) + 1
    const box = buildBoxNumber({ ...base, seq: boxSeq })
    const pallet = buildPalletNumber({ ...base, seq: palletIndex })
    rows.push({
      boxNo: box.ok ? box.value : '',
      palletNo: pallet.ok ? pallet.value : '',
      palletIndex,
    })
  }
  return rows
}
