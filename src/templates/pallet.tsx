/**
 * 托标签 —— 与箱标签同构，第 8 行标题为「托盘号 Pallet Number」，
 * 条码内容为托号全文，数量填整托实际数量。
 */

import type { LabelData } from './types'
import { SerialLabel } from './box'

export function PalletLabel({ data }: { data: LabelData }) {
  return <SerialLabel data={{ ...data, kind: 'pallet' }} />
}
