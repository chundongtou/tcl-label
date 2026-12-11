/**
 * 备注区 —— 三种变体（任务书 3.3 / xls 第 10 条）。
 *
 * none  ：自由文本或留空
 * border：□AA10 □AA12 □AA15 □AA20（单选）
 * glass ：第一行四种托/纸单选，第二三行是膜液、釉料型号
 *
 * 备注行高 11.56mm，玻璃三行内容用 9pt/1.0 行距压进去（3×9pt ≈ 9.5mm）。
 */

import { REMARK_OPTIONS } from '../lib/materials'
import type { LabelData } from './types'

export function RemarkCell({ data, row }: { data: LabelData; row: number }) {
  const checked = new Set(data.remarkChecked ?? [])

  if (data.remarkVariant === 'border') {
    return (
      <div
        className="label-cell label-value label-remark col-last row-last"
        style={{ gridRow: row, gridColumn: '2 / span 3' }}
      >
        {REMARK_OPTIONS.border.map((option) => (
          <span className="opt" key={option}>
            <span className="box-char">{checked.has(option) ? '☑' : '□'}</span>
            {option}
          </span>
        ))}
      </div>
    )
  }

  if (data.remarkVariant === 'glass') {
    return (
      <div
        className="label-cell label-value label-remark glass col-last row-last"
        style={{ gridRow: row, gridColumn: '2 / span 3', fontSize: '8pt' }}
      >
        {/* 第一行：四种托/纸单选 */}
        <div className="row-line">
          {REMARK_OPTIONS.glass.map((option) => (
            <span className="opt" key={option}>
              <span className="box-char" style={{ fontSize: '8pt' }}>
                {checked.has(option) ? '☑' : '□'}
              </span>
              {option}
            </span>
          ))}
        </div>
        {/* 第二行：膜液、釉料型号并排（任务书 3.3「两行排布」） */}
        <div className="row-line">
          <span className="fill-line">
            <span>膜液型号：</span>
            <span className="underline">{data.filmModel ?? ''}</span>
          </span>
          <span className="fill-line">
            <span>釉料型号：</span>
            <span className="underline">{data.glazeModel ?? ''}</span>
          </span>
        </div>
      </div>
    )
  }

  return (
    <div
      className="label-cell label-value label-remark col-last row-last"
      style={{ gridRow: row, gridColumn: '2 / span 3', justifyContent: 'flex-start' }}
    >
      {data.remarkText ?? ''}
    </div>
  )
}
