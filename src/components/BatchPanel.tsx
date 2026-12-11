/**
 * 右侧批次列表 —— 勾选、单张重打、删除。
 */

import type { BatchItem } from '../lib/storage'

interface Props {
  batches: BatchItem[]
  picked: Set<string>
  onPick: (next: Set<string>) => void
  onDelete: (id: string) => void
  onClear: () => void
}

export default function BatchPanel({ batches, picked, onPick, onDelete, onClear }: Props) {
  const toggle = (serial: string) => {
    const next = new Set(picked)
    if (next.has(serial)) next.delete(serial)
    else next.add(serial)
    onPick(next)
  }

  const pickAll = () => {
    if (picked.size === batches.length) onPick(new Set())
    else onPick(new Set(batches.map((b) => b.serial)))
  }

  return (
    <>
      <div className="panel-head">
        <h2>批次列表（{batches.length}）</h2>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="ghost" onClick={pickAll} disabled={batches.length === 0}>
            {picked.size === batches.length && batches.length > 0 ? '全不选' : '全选'}
          </button>
          <button className="ghost" onClick={onClear} disabled={batches.length === 0}>清空</button>
        </div>
      </div>
      <div className="panel-body">
        {batches.length === 0 ? (
          <div className="empty">还没有批次<br />点中部「加入批次」把当前标签存下来</div>
        ) : (
          <div className="batch-list">
            {batches.map((item) => (
              <div key={item.id} className={`batch-item${picked.has(item.serial) ? ' picked' : ''}`}>
                <input
                  type="checkbox"
                  checked={picked.has(item.serial)}
                  onChange={() => toggle(item.serial)}
                  style={{ marginTop: 2, width: 15, height: 15, accentColor: 'var(--c-brand)', flex: 'none' }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="serial">{item.serial}</div>
                  <div className="meta">
                    {item.materialType} · {item.kind === 'box' ? '箱' : '托'} · {item.qty}{item.unit}
                    {item.productionDate ? ` · ${item.productionDate}` : ''}
                  </div>
                </div>
                <button
                  className="ghost"
                  onClick={() => onDelete(item.id)}
                  title="删除这条"
                  style={{ flex: 'none', padding: '2px 6px', fontSize: 12 }}
                >×</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
