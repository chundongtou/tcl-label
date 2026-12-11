/**
 * 边框箱标签 —— 版式与普通箱标签一致，只有备注行换成膜厚单选
 * □AA10 □AA12 □AA15 □AA20（xls 第 10 条、任务书 3.3）。
 *
 * 边框不做托标签（材料矩阵 palletLabel=false），所以没有 pallet 版本。
 */

import type { LabelData } from './types'
import { SerialLabel } from './box'

export function BoxBorderLabel({ data }: { data: LabelData }) {
  return (
    <SerialLabel
      data={{
        ...data,
        kind: 'box',
        remarkVariant: 'border',
      }}
    />
  )
}
