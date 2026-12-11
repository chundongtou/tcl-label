/**
 * 设置页 —— 可配层：编号分隔符、二维码字段顺序与 SEP、有效期单位、
 * 材料主数据增删改、配置导入导出、恢复默认。
 */

import { useRef, useState } from 'react'
import {
  QR_FIELD_DEFS,
  moveField,
  validateQrConfig,
  describeQrTemplate,
  type QrFieldKey,
  type QrSeparator,
} from '../lib/qrPayload'
import { REMARK_OPTIONS, type Material, DEFAULT_MATERIALS } from '../lib/materials'
import { exportConfig, importConfig, resetAll, type AppSettings } from '../lib/storage'

interface Props {
  settings: AppSettings
  materials: Material[]
  onSettings: (next: AppSettings) => void
  onMaterials: (next: Material[]) => void
  onToast: (msg: string) => void
}

const SEPARATORS: { value: QrSeparator; label: string }[] = [
  { value: ';', label: ';（分号，默认）' },
  { value: ',', label: ',（逗号）' },
  { value: '|', label: '|（竖线）' },
  { value: ' ', label: '（空格）' },
  { value: '', label: '（无分隔）' },
]

export default function SettingsPanel({ settings, materials, onSettings, onMaterials, onToast }: Props) {
  const [dragging, setDragging] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const qrErrors = validateQrConfig(settings.qr)

  const setQrFields = (fields: QrFieldKey[]) => {
    onSettings({ ...settings, qr: { ...settings.qr, fields } })
  }

  const move = (from: number, to: number) => {
    setQrFields(moveField(settings.qr.fields, from, to))
  }

  const handleExport = () => {
    const blob = new Blob([exportConfig()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tcl-label-config-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    onToast('配置已导出')
  }

  const handleImport = async (file: File) => {
    const text = await file.text()
    const result = importConfig(text)
    if (!result.ok) {
      onToast('导入失败：' + result.error)
      return
    }
    if (result.materials) onMaterials(result.materials)
    if (result.settings) onSettings(result.settings)
    onToast('配置已导入')
  }

  const updateMaterial = (id: string, patch: Partial<Material>) => {
    onMaterials(materials.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  return (
    <div className="panel-body">
      {/* 编号 */}
      <div className="group">
        <div className="group-title">编号</div>
        <div className="field">
          <label>段间分隔符</label>
          <div className="seg">
            <button className={settings.separator === '' ? 'on' : ''} onClick={() => onSettings({ ...settings, separator: '' })}>
              无（默认）
            </button>
            <button className={settings.separator === ' ' ? 'on' : ''} onClick={() => onSettings({ ...settings, separator: ' ' })}>
              带空格
            </button>
          </div>
          <div className="hint">
            例：{settings.separator === ' ' ? 'A04800001990 ZXQHD C12 P 261123 001' : 'A04800001990ZXQHDC12P261123001'}
          </div>
        </div>
      </div>

      {/* 二维码 */}
      <div className="group">
        <div className="group-title">二维码内容</div>
        <div className="field">
          <label>分隔符 SEP</label>
          <select
            value={settings.qr.separator}
            onChange={(e) => onSettings({ ...settings, qr: { ...settings.qr, separator: e.target.value as QrSeparator } })}
          >
            {SEPARATORS.map((s) => <option key={s.label} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div className="field">
          <label>字段顺序（拖拽或点箭头调整）</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {settings.qr.fields.map((key, index) => {
              const def = QR_FIELD_DEFS.find((d) => d.key === key)
              return (
                <div
                  key={key}
                  draggable
                  onDragStart={() => setDragging(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragging !== null) move(dragging, index)
                    setDragging(null)
                  }}
                  className="batch-item"
                  style={{ cursor: 'grab', alignItems: 'center' }}
                >
                  <span style={{ width: 18, color: 'var(--c-muted)', flex: 'none' }}>{index + 1}</span>
                  <span style={{ flex: 1 }}>
                    {def?.label ?? key}
                    <span style={{ color: 'var(--c-muted)', marginLeft: 6, fontSize: 11 }}>{def?.hint}</span>
                  </span>
                  <button className="ghost" style={{ padding: '0 6px' }} onClick={() => move(index, index - 1)} disabled={index === 0}>↑</button>
                  <button className="ghost" style={{ padding: '0 6px' }} onClick={() => move(index, index + 1)} disabled={index === settings.qr.fields.length - 1}>↓</button>
                </div>
              )
            })}
          </div>
          <div className="hint" style={{ fontFamily: 'ui-monospace, monospace', wordBreak: 'break-all' }}>
            {describeQrTemplate(settings.qr)}
          </div>
          {qrErrors.length > 0 && <div className="hint err">{qrErrors.join('；')}</div>}
        </div>
      </div>

      {/* 日期 */}
      <div className="group">
        <div className="group-title">有效期</div>
        <div className="field">
          <label>计算单位</label>
          <div className="seg">
            <button className={settings.validityUnit === 'month' ? 'on' : ''} onClick={() => onSettings({ ...settings, validityUnit: 'month' })}>
              按月
            </button>
            <button className={settings.validityUnit === 'day' ? 'on' : ''} onClick={() => onSettings({ ...settings, validityUnit: 'day' })}>
              按天
            </button>
          </div>
        </div>
      </div>

      {/* 托盘条码 */}
      <div className="group">
        <div className="group-title">托盘条码标签</div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={settings.palletBarcodeEnabled}
            onChange={(e) => onSettings({ ...settings, palletBarcodeEnabled: e.target.checked })}
            style={{ width: 16, height: 16, accentColor: 'var(--c-brand)' }}
          />
          玻璃 / 胶膜在标签后另出一张 50×30mm 托盘条码
        </label>
      </div>

      {/* 材料主数据 */}
      <div className="group">
        <div className="group-title">材料主数据（{materials.length} 条）</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {materials.map((m) => (
            <details key={m.id} className="batch-item" style={{ display: 'block' }}>
              <summary style={{ cursor: 'pointer', fontSize: 12.5 }}>
                {m.type}
                {m.defaultPn ? ` · ${m.defaultPn}` : ''}
                {m.remarkVariant !== 'none' ? ` · ${m.remarkVariant === 'border' ? '膜厚' : '玻璃'}` : ''}
              </summary>
              <div style={{ marginTop: 8 }}>
                <div className="field">
                  <label>物料编码</label>
                  <input value={m.defaultPn} onChange={(e) => updateMaterial(m.id, { defaultPn: e.target.value.trim().toUpperCase() })} />
                </div>
                <div className="row2">
                  <div className="field">
                    <label>单位</label>
                    <input value={m.defaultUnit} onChange={(e) => updateMaterial(m.id, { defaultUnit: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>质保（月）</label>
                    <input
                      type="number" min={0} value={m.warrantyMonths}
                      onChange={(e) => updateMaterial(m.id, { warrantyMonths: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                {m.remarkVariant === 'none' && (
                  <div className="field">
                    <label>二级类型默认值</label>
                    <input value={m.defaultSub ?? ''} onChange={(e) => updateMaterial(m.id, { defaultSub: e.target.value.trim().toUpperCase() })} placeholder="如 DB" />
                  </div>
                )}
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12 }}>
                  {([
                    ['boxLabel', '箱标签'],
                    ['palletLabel', '托标签'],
                    ['palletBarcode', '托盘条码'],
                  ] as const).map(([key, label]) => (
                    <label key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <input
                        type="checkbox"
                        checked={m[key]}
                        onChange={(e) => updateMaterial(m.id, { [key]: e.target.checked } as Partial<Material>)}
                        style={{ width: 15, height: 15, accentColor: 'var(--c-brand)' }}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                {m.remarkVariant !== 'none' && (
                  <div className="hint">
                    备注选项：{(m.remarkVariant === 'border' ? REMARK_OPTIONS.border : REMARK_OPTIONS.glass).join(' / ')}
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>

      {/* 配置 */}
      <div className="group">
        <div className="group-title">配置</div>
        <div className="btn-row">
          <button onClick={handleExport}>导出 JSON</button>
          <button onClick={() => fileRef.current?.click()}>导入 JSON</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void handleImport(f)
            e.target.value = ''
          }}
        />
        <div className="btn-row" style={{ marginTop: 8 }}>
          <button
            onClick={() => {
              if (!window.confirm('恢复默认会清空材料改动、设置与批次记录，确定？')) return
              resetAll()
              onMaterials(DEFAULT_MATERIALS.slice())
              onToast('已恢复默认，请刷新页面')
            }}
          >
            恢复默认
          </button>
        </div>
        <div className="hint">配置存在浏览器 localStorage，换电脑用导出/导入。</div>
      </div>
    </div>
  )
}
