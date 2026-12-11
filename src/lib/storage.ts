/**
 * 持久化 —— localStorage，带 schema 版本号与"恢复默认"。
 *
 * 存三类：材料主数据、设置、最近批次。读的时候做版本检查与结构兜底，
 * 坏数据直接回落默认值，不让界面因为一条脏记录白屏。
 */

import { DEFAULT_MATERIALS, type Material } from './materials'
import { DEFAULT_QR_CONFIG, type QrConfig } from './qrPayload'

export const STORAGE_VERSION = 1

const KEYS = {
  version: 'tcl-label:schema',
  materials: 'tcl-label:materials',
  settings: 'tcl-label:settings',
  batches: 'tcl-label:batches',
} as const

export interface AppSettings {
  /** 编号段间分隔符：'' 或 ' ' */
  separator: string
  /** 二维码配置 */
  qr: QrConfig
  /** 有效期默认单位 */
  validityUnit: 'month' | 'day'
  /** 玻璃/胶膜是否另出托盘条码标签 */
  palletBarcodeEnabled: boolean
  /** 最近使用过的基地/线体，便于快速填 */
  recentBases: string[]
  recentLines: string[]
}

export const DEFAULT_SETTINGS: AppSettings = {
  separator: '',
  qr: DEFAULT_QR_CONFIG,
  validityUnit: 'month',
  palletBarcodeEnabled: true,
  recentBases: ['ZXQHD', 'HXYX', 'BYGZ'],
  recentLines: ['C12', '040', 'F01', 'F02', '002'],
}

export interface BatchItem {
  id: string
  createdAt: string
  /** 箱号或托号 */
  serial: string
  kind: 'box' | 'pallet'
  materialId: string
  materialType: string
  pn: string
  name: string
  desc: string
  code: string
  qty: string
  unit: string
  productionDate: string
  validityDate: string
  drawingNo: string
  remark: string
  /** 备注变体，决定渲染哪套备注区 */
  remarkVariant: 'none' | 'border' | 'glass'
  /** 已勾选的备注项 */
  remarkChecked: string[]
  /** 玻璃专用 */
  filmModel?: string
  glazeModel?: string
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.localStorage
  } catch {
    return false
  }
}

export function readVersion(): number {
  if (!hasStorage()) return STORAGE_VERSION
  const v = Number(window.localStorage.getItem(KEYS.version))
  return Number.isFinite(v) && v > 0 ? v : 0
}

export function ensureVersion(): void {
  if (!hasStorage()) return
  const v = readVersion()
  if (v !== STORAGE_VERSION) {
    // 版本不一致：只刷新版本号，数据读取各自做兜底
    window.localStorage.setItem(KEYS.version, String(STORAGE_VERSION))
  }
}

export function loadMaterials(): Material[] {
  if (!hasStorage()) return DEFAULT_MATERIALS.slice()
  const raw = safeParse<Material[] | null>(window.localStorage.getItem(KEYS.materials), null)
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_MATERIALS.slice()
  return raw.map((m) => ({ ...m }))
}

export function saveMaterials(materials: Material[]): void {
  if (!hasStorage()) return
  window.localStorage.setItem(KEYS.materials, JSON.stringify(materials))
}

export function loadSettings(): AppSettings {
  if (!hasStorage()) return { ...DEFAULT_SETTINGS }
  const raw = safeParse<Partial<AppSettings> | null>(window.localStorage.getItem(KEYS.settings), null)
  if (!raw) return { ...DEFAULT_SETTINGS }
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    qr: {
      ...DEFAULT_QR_CONFIG,
      ...(raw.qr ?? {}),
      fields: Array.isArray(raw.qr?.fields) && raw.qr!.fields.length > 0
        ? raw.qr!.fields
        : DEFAULT_QR_CONFIG.fields,
    },
  }
}

export function saveSettings(settings: AppSettings): void {
  if (!hasStorage()) return
  window.localStorage.setItem(KEYS.settings, JSON.stringify(settings))
}

export function loadBatches(): BatchItem[] {
  if (!hasStorage()) return []
  const raw = safeParse<BatchItem[] | null>(window.localStorage.getItem(KEYS.batches), null)
  if (!Array.isArray(raw)) return []
  return raw.filter((item) => item && typeof item.serial === 'string')
}

export function saveBatches(batches: BatchItem[]): void {
  if (!hasStorage()) return
  // 只留最近 500 条，避免 localStorage 撑爆
  window.localStorage.setItem(KEYS.batches, JSON.stringify(batches.slice(0, 500)))
}

export function resetAll(): void {
  if (!hasStorage()) return
  Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k))
  window.localStorage.setItem(KEYS.version, String(STORAGE_VERSION))
}

/** 导出配置（换电脑用） */
export function exportConfig(): string {
  return JSON.stringify({
    schema: STORAGE_VERSION,
    materials: loadMaterials(),
    settings: loadSettings(),
  }, null, 2)
}

export interface ImportResult {
  ok: boolean
  error?: string
  materials?: Material[]
  settings?: AppSettings
}

export function importConfig(text: string): ImportResult {
  let parsed: { schema?: number; materials?: Material[]; settings?: AppSettings }
  try {
    parsed = JSON.parse(text)
  } catch (err) {
    return { ok: false, error: '不是合法 JSON：' + (err as Error).message }
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '配置内容为空' }
  }
  if (parsed.schema !== STORAGE_VERSION) {
    return { ok: false, error: `配置版本不匹配（文件 ${parsed.schema}，当前 ${STORAGE_VERSION}）` }
  }
  if (parsed.materials && !Array.isArray(parsed.materials)) {
    return { ok: false, error: 'materials 字段不是数组' }
  }
  return {
    ok: true,
    materials: parsed.materials?.map((m) => ({ ...m })) ?? DEFAULT_MATERIALS,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
  }
}
