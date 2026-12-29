/**
 * TCL 中环 · 硅胶标签生成器（7 种标签） + 发货录入 → 送货单 → 标签 三页流程
 *
 * 页签：
 *   ① 发货录入   —— 选项式（单号 / 基地 / 物料编码 / 数量 / 批号），上次上传的数据预填
 *   ② 送货单表格 —— 14 列送货单（不含总数）+ 独立的「托盘清单」工作表，可下载 xlsx
 *   ③ 标签       —— 桶/箱标签 与 托盘标签 分开预览、分开打印
 *   旧版（手动） —— 左侧选标签类型 + 张数 生成 / 导入送货单直接出标签
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import LabelPreview, { labelId } from './components/LabelPreview'
import LabelEditor from './components/LabelEditor'
import ShipEntryPage from './components/ShipEntryPage'
import ShipTablePage from './components/ShipTablePage'
import ShipLabelsPage from './components/ShipLabelsPage'
import { LABEL_TYPES, LABEL_TYPE_MAP, defaultLabelForType, type LabelTypeId } from './lib/labelTypes'
import { parseDeliveryWorkbook, buildDeliveryLabels, shipPnOf } from './lib/deliveryImport'
import { addMonths, formatDisplayDate, today } from './lib/dateRules'
import {
  buildShipment, loadShipDraft, saveShipDraft, loadLastUpload, saveLastUpload, newShipEntry,
  type ShipEntry, type ShipmentResult, type DrumPerPallet,
} from './lib/shipment'
import type { LabelData } from './templates/types'

const LABELS_STORAGE_KEY = 'das-labels:v2'

type PageId = 'entry' | 'table' | 'labels' | 'manual'

const PAGES: { id: PageId; label: string }[] = [
  { id: 'entry', label: '① 发货录入' },
  { id: 'table', label: '② 送货单表格' },
  { id: 'labels', label: '③ 标签' },
  { id: 'manual', label: '手动标签 / 导入送货单' },
]

/** 末段数字递增：`...T1077` → `...T1078`（多张批量生成用） */
function bumpSerial(base: string, offset: number): string {
  const text = (base || '').trim()
  if (offset === 0) return text
  const m = text.match(/^(.*?)(\d+)$/)
  if (!m) return `${text}${offset}`
  const [, prefix, num] = m
  const next = String(Number(num) + offset).padStart(num.length, '0')
  return prefix + next
}

function loadSavedLabels(): LabelData[] {
  try {
    const raw = localStorage.getItem(LABELS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function App() {
  const [page, setPage] = useState<PageId>('entry')

  // ---- 旧版（手动标签）状态 ----
  const [labels, setLabels] = useState<LabelData[]>([])
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [typeId, setTypeId] = useState<LabelTypeId>('drum-body')
  const [count, setCount] = useState(1)
  const [baseSerial, setBaseSerial] = useState('')
  const [toast, setToast] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // ---- 三页流程状态 ----
  const [entries, setEntries] = useState<ShipEntry[]>(() => {
    const d = loadShipDraft()
    return d && d.entries.length > 0 ? d.entries : [newShipEntry()]
  })
  const [drumPerPallet, setDrumPerPallet] = useState<DrumPerPallet>(() => loadShipDraft()?.drumPerPallet ?? 2)
  const [lastUpload, setLastUpload] = useState<ShipEntry[] | null>(() => loadLastUpload())
  const [shipResult, setShipResult] = useState<ShipmentResult | null>(null)
  const [entryIssues, setEntryIssues] = useState<{ index: number; message: string }[]>([])

  // 打印：printQueue = 这次要打印的标签（null = 用 labels）
  const [printQueue, setPrintQueue] = useState<LabelData[] | null>(null)

  // 首次加载：恢复上次标签
  useEffect(() => {
    const saved = loadSavedLabels()
    if (saved.length > 0) {
      setLabels(saved)
      setSelectedIndex(0)
    }
  }, [])

  // 标签变化时落盘
  useEffect(() => {
    try {
      localStorage.setItem(LABELS_STORAGE_KEY, JSON.stringify(labels.slice(0, 500)))
    } catch { /* quota 满了就算了 */ }
  }, [labels])

  // 录入草稿落盘
  useEffect(() => {
    saveShipDraft({ entries, drumPerPallet })
  }, [entries, drumPerPallet])

  // 打印队列就绪 → 调浏览器打印 → 清空
  useEffect(() => {
    if (!printQueue) return
    const t = window.setTimeout(() => {
      window.print()
      setPrintQueue(null)
    }, 50)
    return () => window.clearTimeout(t)
  }, [printQueue])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2600)
  }, [])

  const typeDef = LABEL_TYPE_MAP[typeId]

  /** 按当前类型生成 N 张标签 */
  const handleGenerate = useCallback(() => {
    const base = defaultLabelForType(typeId)
    const n = Math.max(1, Math.min(999, Math.floor(count) || 1))
    const seed = baseSerial.trim() || 'DL0001'
    const todayText = formatDisplayDate(today())
    const batchDefault = ''
    const maker = '广州白云科技股份有限公司'
    const code = '102018'

    const next: LabelData[] = Array.from({ length: n }, (_, i) => {
      const serial = bumpSerial(seed, i)
      const qty = i === 0 ? base.qty : base.qty
      const qrPayload = [base.pn, batchDefault, todayText, `${qty}${base.unit}`, serial]
        .filter(Boolean)
        .join(';')
      return {
        kind: base.kind,
        brand: 'tcl',
        labelType: typeId,
        pn: base.pn,
        name: base.name,
        desc: base.desc,
        batchNo: batchDefault,
        maker,
        code,
        qty,
        unit: base.unit,
        prodDate: todayText,
        validDate: formatDisplayDate(addMonths(today(), 9)),
        serial,
        barcodeValue: serial,
        drawing: '',
        remarkVariant: 'none',
        remarkChecked: [],
        remarkText: '',
        qrPayload,
      }
    })
    setLabels(next)
    setSelectedIndex(0)
    showToast(`已生成 ${n} 张「${typeDef.name}」`)
  }, [typeId, count, baseSerial, typeDef, showToast])

  /** 上传送货单：HZERO 表 或 中环新版标签表格（.xlsx / .xlsm） */
  const handleImportFile = useCallback(async (file: File) => {
    try {
      const buffer = await file.arrayBuffer()
      const parsed = parseDeliveryWorkbook(buffer)
      if (parsed.rows.length === 0) {
        showToast(parsed.issues.length ? `解析失败：${parsed.issues[0].message}` : '没有解析到数据行')
        return
      }
      const { labels: imported } = buildDeliveryLabels(parsed.rows, { includePallet: true })
      setLabels(imported)
      setSelectedIndex(0)
      // 记住这次上传的数据 → 第 1 页「用上次上传的数据预填」
      const uploadEntries = parsed.rows.map((r) => newShipEntry({
        deliveryNo: r.deliveryNo,
        base: r.base || r.factory || '',
        pn: shipPnOf(r.pn),
        qty: r.packageQty ? String(r.packageQty) : '',
        batch: r.batchNo,
      }))
      setLastUpload(uploadEntries)
      saveLastUpload(uploadEntries)
      const boxCount = imported.filter((l) => l.kind === 'box').length
      const palletCount = imported.filter((l) => l.kind === 'pallet').length
      const issueNote = parsed.issues.length ? `；${parsed.issues.length} 条提示` : ''
      const palletNote = palletCount > 0 ? ` + ${palletCount} 张托盘标签` : ''
      showToast(`已导入 ${parsed.rows.length} 行 → ${boxCount} 张箱/桶标签${palletNote}${issueNote}`)
    } catch (err) {
      showToast('解析失败：' + (err as Error).message)
    }
  }, [showToast])

  /** ① 发货录入 → 生成第二层表格 */
  const handleShipGenerate = useCallback(() => {
    const res = buildShipment(entries, { drumPerPallet })
    setShipResult(res)
    setEntryIssues(res.issues)
    if (res.rows.length === 0) {
      showToast(res.issues.length > 0 ? `还不能生成：${res.issues[0].message}` : '还没有填内容')
      return
    }
    if (res.issues.length > 0) showToast(`有 ${res.issues.length} 行没生成，看表格页顶部提示`)
    setPage('table')
  }, [entries, drumPerPallet, showToast])

  const handleUseLastUpload = useCallback(() => {
    if (!lastUpload || lastUpload.length === 0) return
    setEntries(lastUpload.map((e) => newShipEntry(e)))
    showToast(`已用上次上传的数据预填 ${lastUpload.length} 行`)
  }, [lastUpload, showToast])

  const handlePrintGroup = useCallback((group: 'box' | 'pallet') => {
    if (!shipResult) return
    const list = group === 'box' ? shipResult.boxLabels : shipResult.palletLabels
    if (list.length === 0) return
    setPrintQueue(list)
  }, [shipResult])

  const selectedLabel = selectedIndex !== null ? labels[selectedIndex] : null
  const selectedId = selectedLabel ? labelId(selectedLabel, selectedIndex as number) : null

  const handleSelect = useCallback((id: string) => {
    const idx = labels.findIndex((l, i) => labelId(l, i) === id)
    if (idx >= 0) setSelectedIndex(idx)
  }, [labels])

  const handleChange = useCallback((patch: Partial<LabelData>) => {
    if (selectedIndex === null) return
    setLabels((prev) => prev.map((l, i) => (i === selectedIndex ? { ...l, ...patch } : l)))
  }, [selectedIndex])

  const handleDelete = useCallback(() => {
    if (selectedIndex === null) return
    setLabels((prev) => prev.filter((_, i) => i !== selectedIndex))
    setSelectedIndex((prev) => {
      if (prev === null) return null
      const nextIndex = Math.min(prev, Math.max(0, labels.length - 2))
      return nextIndex
    })
  }, [selectedIndex, labels.length])

  const handleDuplicate = useCallback(() => {
    if (selectedIndex === null) return
    setLabels((prev) => {
      const copy = { ...prev[selectedIndex] }
      const next = [...prev]
      next.splice(selectedIndex + 1, 0, copy)
      return next
    })
    setSelectedIndex(selectedIndex + 1)
  }, [selectedIndex])

  const handlePrint = useCallback(() => {
    if (labels.length === 0) return
    setPrintQueue(labels)
  }, [labels])

  const handleExportCsv = useCallback(() => {
    if (labels.length === 0) return
    const head = ['序号', '类型', '物料编码', '物料名称', '规格型号', '批次号', '代码', '数量', '单位', '生产日期', '材料有效期', '箱/托号', '条码内容', '二维码内容', '备注']
    const rows = labels.map((d, i) => [
      i + 1, d.labelType ?? '', d.pn, d.name, d.desc, d.batchNo ?? '', d.code, d.qty, d.unit,
      d.prodDate, d.validDate, d.serial, d.barcodeValue ?? d.serial, d.qrPayload, d.remarkText ?? '',
    ])
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `标签清单-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [labels])

  const noResult = (
    <div className="page-body">
      <div className="card">
        <div className="hint">还没有生成表格，先到第 1 页录入。</div>
        <div className="btn-row" style={{ marginTop: 10 }}>
          <button className="primary" onClick={() => setPage('entry')}>去 ① 发货录入</button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <div className="shell no-print">
        <div className="tabs">
          <div className="brand">TCL 中环 · 硅胶标签</div>
          {PAGES.map((p) => (
            <button
              key={p.id}
              className={page === p.id ? 'on' : ''}
              onClick={() => setPage(p.id)}
            >{p.label}</button>
          ))}
        </div>

        {toast && <div className="toast">{toast}</div>}

        {page === 'entry' && (
          <ShipEntryPage
            entries={entries}
            onChange={setEntries}
            drumPerPallet={drumPerPallet}
            onDrumChange={setDrumPerPallet}
            lastUpload={lastUpload}
            onUseLastUpload={handleUseLastUpload}
            onGenerate={handleShipGenerate}
            issues={entryIssues}
          />
        )}

        {page === 'table' && (shipResult
          ? <ShipTablePage result={shipResult} onBack={() => setPage('entry')} onNext={() => setPage('labels')} />
          : noResult)}

        {page === 'labels' && (shipResult
          ? (
            <ShipLabelsPage
              boxLabels={shipResult.boxLabels}
              palletLabels={shipResult.palletLabels}
              onBack={() => setPage('table')}
              onPrintGroup={handlePrintGroup}
            />
          )
          : noResult)}

        {page === 'manual' && (
          <div className="app">
            <aside className="col col-left">
              <div className="panel-head">
                <h2>TCL 中环 · 硅胶标签</h2>
                <button className="ghost" onClick={() => fileRef.current?.click()}>导入送货单</button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".xlsx,.xlsm,.xls"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handleImportFile(f)
                    e.target.value = ''
                  }}
                />
              </div>

              <div className="panel-body">
                <div className="group">
                  <div className="group-title">标签类型</div>
                  <div className="field">
                    <select value={typeId} onChange={(e) => setTypeId(e.target.value as LabelTypeId)}>
                      {LABEL_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <div className="hint">
                      {typeDef.pn} · {typeDef.materialName} · {typeDef.qty}{typeDef.unit}
                    </div>
                    <div className="hint">{typeDef.desc}</div>
                  </div>
                </div>

                <div className="group">
                  <div className="group-title">生成</div>
                  <div className="row2">
                    <div className="field">
                      <label>张数</label>
                      <input
                        type="number" min={1} max={999} value={count}
                        onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </div>
                    <div className="field">
                      <label>起始编号</label>
                      <input
                        value={baseSerial}
                        onChange={(e) => setBaseSerial(e.target.value)}
                        placeholder="留空 = DL0001"
                      />
                    </div>
                  </div>
                  <div className="hint">多张时末段数字自动递增；生成后每张仍可单独改。</div>
                  <div className="btn-row" style={{ marginTop: 10 }}>
                    <button className="primary" onClick={handleGenerate}>生成标签</button>
                    <button onClick={() => fileRef.current?.click()}>导入送货单</button>
                  </div>
                  {typeDef.qtyEditable && (
                    <div className="hint warn" style={{ marginTop: 8 }}>
                      整托数量可修改：生成后在右侧「数量 Quantity」里改（默认 {typeDef.qty}{typeDef.unit}）
                    </div>
                  )}
                </div>

                <div className="group">
                  <div className="group-title">当前批次</div>
                  <div className="hint">共 {labels.length} 张。</div>
                  {labels.length > 0 && (
                    <div className="btn-row" style={{ marginTop: 8 }}>
                      <button
                        onClick={() => {
                          if (window.confirm('清空当前所有标签？')) {
                            setLabels([])
                            setSelectedIndex(null)
                          }
                        }}
                      >
                        清空
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </aside>

            <main className="col col-center">
              <LabelPreview
                labels={labels}
                selectedId={selectedId}
                onSelect={handleSelect}
                onPrint={handlePrint}
                onExportCsv={handleExportCsv}
                toast={toast}
              />
            </main>

            <aside className="col col-right">
              {selectedLabel && selectedIndex !== null ? (
                <LabelEditor
                  label={selectedLabel}
                  index={selectedIndex}
                  onChange={handleChange}
                  onDelete={handleDelete}
                  onDuplicate={handleDuplicate}
                />
              ) : (
                <div className="empty">
                  还没有选中标签<br />
                  点中间任意一张即可编辑（含二维码、条码）
                </div>
              )}
            </aside>
          </div>
        )}
      </div>

      {/* 打印根：屏幕上隐藏，打印时按 150×120 一页一张 */}
      <div className="print-root">
        <LabelPreview labels={printQueue ?? labels} printOnly />
      </div>
    </>
  )
}
