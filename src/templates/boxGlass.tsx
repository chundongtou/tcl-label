/**
 * 玻璃箱标签 —— 备注行三行内容：
 *   第一行 □有纸 □无纸 □木托 □铁托（单选）
 *   第二行 膜液型号：____
 *   第三行 釉料型号：____
 *
 * 玻璃只做箱标签 + 托盘条码（材料矩阵 palletLabel=false / palletBarcode=true）。
 */

import type { LabelData } from './types'
import { SerialLabel } from './box'

export function BoxGlassLabel({ data }: { data: LabelData }) {
  return (
    <SerialLabel
      data={{
        ...data,
        kind: 'box',
        remarkVariant: 'glass',
      }}
    />
  )
}
