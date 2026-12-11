/**
 * 托盘条码标签 —— 50×30mm，内容是托号全文（任务书 3.1 / 第 5 节）。
 *
 * 玻璃、胶膜这类材料在主标签之外另贴一张；是否输出由设置里的
 * palletBarcodeEnabled 与材料主数据的 palletBarcode 共同决定。
 */

import { useEffect, useRef } from 'react'
import { renderBarcodeSvg } from '../lib/barcode'

export function PalletBarcodeLabel({ serial, title = '托盘号 Pallet Number' }: { serial: string; title?: string }) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    renderBarcodeSvg(ref.current, serial, {
      width: 2,
      height: 90,
      fontSize: 11,
      margin: 4,
      textMargin: 1,
    })
  }, [serial])

  return (
    <div className="pallet-barcode-page">
      <div className="pb-title">{title}</div>
      <svg ref={ref} />
      <div className="pb-serial">{serial}</div>
    </div>
  )
}
