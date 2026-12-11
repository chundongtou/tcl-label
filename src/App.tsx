import { useCallback, useEffect, useMemo, useState } from 'react'
import LabelForm, { type FormState, DEFAULT_FORM, formToNumbering } from './components/LabelForm'
import LabelPreview from './components/LabelPreview'
import BatchPanel from './components/BatchPanel'
import SettingsPanel from './components/SettingsPanel'
import { buildRange, buildBoxToPalletMap, toYYMMDD } from './lib/numbering'
import { computeValidity, formatDisplayDate, formatInputDate, today } from './lib/dateRules'
import { buildQrPayload, type QrValues } from './lib/qrPayload'
import { findMaterial } from './lib/materials'
import {
  ensureVersion,
  loadBatches,
  loadMaterials,
  loadSettings,
  saveBatches,
  saveMaterials,
  saveSettings,
  type AppSettings,
  type BatchItem,
} from './lib/storage'
import type { LabelData } from './templates/types'
import type { Material } from './lib/materials'

export default function App() {
  const [materials, setMaterials] = useState<Material[]>([])
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [form, setForm] = useState<FormState>(DEFAULT_FORM)
  const [batches, setBatches] = useState<BatchItem[]>([])
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [showSettings, setShowSettings] = useState(false)
  const [toast, setToast] = useState('')

  // 首次加载：读 localStorage
  useEffect(() => {
    ensureVersion()
    const m = loadMaterials()
    const s = loadSettings()
    setMaterials(m)
    setSettings(s)
    setBatches(loadBatches())
    setForm((prev) => ({ ...prev, materialId: m[0]?.id ?? prev.materialId }))
  }, [])

  const persistMaterials = useCallback((next: Material[]) => {
    setMaterials(next)
    saveMaterials(next)
  }, [])

  const persistSettings = useCallback((next: AppSettings) => {
    setSettings(next)
    saveSettings(next)
  }, [])

  const material = useMemo(
    () => (materials.length ? findMaterial(materials, form.materialId) ?? materials[0] : undefined),
    [materials, form.materialId],
  )

  // ---- 派生：编号 ----
  const numberingBase = useMemo(() => formToNumbering(form, settings?.separator ?? ''), [form, settings?.separator])

  const range = useMemo(() => {
    if (!settings) return { ok: false, values: [] as string[], issues: [{ field: 'seq' as const, message: '加载中' }] }
    return buildRange(
      { ...numberingBase, kind: form.kind },
      form.startSeq,
      form.count,
    )
  }, [numberingBase, form.kind, form.startSeq, form.count, settings])

  // ---- 派生：有效期 ----
  const validity = useMemo(
    () => computeValidity(form.prodDate, form.warrantyMonths, settings?.validityUnit ?? 'month', form.validityOverride || null),
    [form.prodDate, form.warrantyMonths, form.validityOverride, settings?.validityUnit],
  )

  // ---- 派生：二维码 ----
  const firstSerial = range.ok && range.values.length > 0 ? range.values[0] : ''
  const qtyNum = Number(form.qty) || 0
  const totalQty = qtyNum * form.count

  const qrPayload = useMemo(() => {
    if (!settings) return ''
    const qrValues: QrValues = {
      PN: form.pn,
      BASE: `${form.base}${form.line}`,
      LINE: form.line,
      YYMMDD: (() => { try { return toYYMMDD(form.prodDate) } catch { return '' } })(),
      QTY: totalQty,
      UNIT: form.unit,
      BOX_TOTAL: form.count,
      BOX_NO: firstSerial,
      QTY_PER_BOX: qtyNum,
    }
    return buildQrPayload(qrValues, settings.qr)
  }, [settings, form.pn, form.base, form.line, form.prodDate, totalQty, form.unit, form.count, firstSerial, qtyNum])

  // ---- 派生：箱-托映射 ----
  const boxPalletMap = useMemo(() => {
    if (form.kind !== 'box' || form.perPallet < 1) return []
    return buildBoxToPalletMap(
      numberingBase,
      form.startSeq,
      form.count,
      form.perPallet,
    )
  }, [numberingBase, form.kind, form.startSeq, form.count, form.perPallet])

  // ---- 组装每张标签的数据 ----
  const labelDataList: LabelData[] = useMemo(() => {
    if (!range.ok) return []
    return range.values.map((serial) => ({
      kind: form.kind,
      pn: form.pn,
      name: form.name,
      desc: form.desc,
      maker: form.maker || '本产品由TCL中环公司授权生产',
      code: form.code,
      qty: form.qty,
      unit: form.unit,
      prodDate: formatDisplayDate(form.prodDate),
      validDate: validity.display,
      serial,
      drawing: form.drawingNo,
      remarkVariant: material?.remarkVariant ?? 'none',
      remarkChecked: form.remarkChecked,
      filmModel: form.filmModel,
      glazeModel: form.glazeModel,
      remarkText: form.remarkText,
      qrPayload,
    }))
  }, [range, form, validity.display, material, qrPayload])

  const selectedLabels = useMemo(
    () => (picked.size > 0 ? labelDataList.filter((l) => picked.has(l.serial)) : labelDataList),
    [labelDataList, picked],
  )

  // ---- 动作 ----
  const handleGenerate = useCallback(() => {
    if (!range.ok || labelDataList.length === 0) {
      setToast('编号未通过校验，先看左侧提示')
      return
    }
    const next: BatchItem[] = labelDataList.map((d, i) => ({
      id: `${Date.now()}-${i}-${d.serial}`,
      createdAt: new Date().toISOString(),
      serial: d.serial,
      kind: d.kind,
      materialId: form.materialId,
      materialType: material?.type ?? '',
      pn: d.pn,
      name: d.name,
      desc: d.desc,
      code: d.code,
      qty: d.qty,
      unit: d.unit,
      productionDate: formatInputDate(form.prodDate),
      validityDate: d.validDate,
      drawingNo: d.drawing,
      remark: form.remarkText,
      remarkVariant: d.remarkVariant,
      remarkChecked: form.remarkChecked,
      filmModel: form.filmModel,
      glazeModel: form.glazeModel,
    }))
    const merged = [...next, ...batches].slice(0, 500)
    setBatches(merged)
    saveBatches(merged)
    setPicked(new Set(next.map((n) => n.serial)))
    setToast(`已加入 ${next.length} 张到批次列表`)
  }, [range.ok, labelDataList, form, material, batches])

  const handlePrint = useCallback(() => {
    if (selectedLabels.length === 0) {
      setToast('没有可打印的标签')
      return
    }
    window.print()
  }, [selectedLabels.length])

  const handleExportCsv = useCallback(() => {
    if (selectedLabels.length === 0) return
    const head = ['序号', '箱/托号', '类型', '物料编码', '物料名称', '规格型号', '代码', '数量', '单位', '生产日期', '材料有效期', '图纸号', '备注']
    const rows = selectedLabels.map((d, i) => [
      i + 1, d.serial, d.kind === 'box' ? '箱' : '托', d.pn, d.name, d.desc, d.code, d.qty, d.unit, d.prodDate, d.validDate, d.drawing, d.remarkText ?? '',
    ])
    const csv = [head, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `批次清单-${formatInputDate(today())}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [selectedLabels])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2600)
  }, [])

  if (!settings) {
    return <div className="empty">加载中…</div>
  }

  return (
    <>
      <div className="app no-print">
        <aside className="col col-left">
          <div className="panel-head">
            <h2>TCL 中环 标签生成器</h2>
            <button className="ghost" onClick={() => setShowSettings((v) => !v)}>
              {showSettings ? '返回' : '设置'}
            </button>
          </div>
          {showSettings ? (
            <SettingsPanel
              settings={settings}
              materials={materials}
              onSettings={persistSettings}
              onMaterials={persistMaterials}
              onToast={showToast}
            />
          ) : (
            <LabelForm
              form={form}
              setForm={setForm}
              materials={materials}
              material={material}
              numbering={numberingBase}
              range={range}
              validity={validity}
              boxPalletMap={boxPalletMap}
              qrPayload={qrPayload}
            />
          )}
        </aside>

        <main className="col col-center">
          <LabelPreview
            labels={selectedLabels}
            total={labelDataList.length}
            onPrint={handlePrint}
            onGenerate={handleGenerate}
            onExportCsv={handleExportCsv}
            pickedCount={picked.size}
            toast={toast}
          />
        </main>

        <aside className="col col-right">
          <BatchPanel
            batches={batches}
            picked={picked}
            onPick={setPicked}
            onDelete={(id) => {
              const next = batches.filter((b) => b.id !== id)
              setBatches(next)
              saveBatches(next)
            }}
            onClear={() => {
              setBatches([])
              saveBatches([])
              setPicked(new Set())
            }}
          />
        </aside>
      </div>

      {/* 打印根：屏幕上隐藏，打印时按 150×120 一页一张 */}
      <div className="print-root">
        <LabelPreview labels={selectedLabels} total={labelDataList.length} printOnly />
      </div>
    </>
  )
}
