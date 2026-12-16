/**
 * 箱标签 / 托标签 —— 结构完全相同，只有第 8 行的标题与条码内容不同。
 *
 * 行号（grid row）：1 页眉 / 2 物料编码 / 3 物料名称 / 4 规格型号 / 5 生产商 /
 * 6 代码 / 7 数量+单位 / 8 生产日期+有效期 / 9 箱号(托号) / 10 图纸号 / 11 备注
 *
 * 二维码占第 2-4 行的第 3 列，所以这 3 行的值只铺到第 2 列；
 * 第 5 行起值可以铺满第 2-3 列。
 */

import { BarcodeCell, FieldCell, HeaderCell, LabelGrid, LabelPage, QrCell, ValueCell } from './LabelFrame'
import { COPY } from '../lib/template-spec'
import { descShrinkClass, type LabelData } from './types'
import { RemarkCell } from './RemarkCell'

export function SerialLabel({ data }: { data: LabelData }) {
  const isPallet = data.kind === 'pallet'
  const serialField = isPallet ? COPY.fields.palletNo : COPY.fields.boxNo

  return (
    <LabelPage>
      <LabelGrid>
        <HeaderCell />

        {/* 2 物料编码 */}
        <FieldCell zh={COPY.fields.pn.zh} en={COPY.fields.pn.en} row={2} />
        <ValueCell row={2} col={2} span={2} className="code-value">{data.pn}</ValueCell>
        <QrCell payload={data.qrPayload} />

        {/* 3 物料名称 */}
        <FieldCell zh={COPY.fields.name.zh} en={COPY.fields.name.en} row={3} />
        <ValueCell row={3} col={2} span={2}>{data.name}</ValueCell>

        {/* 4 规格型号 */}
        <FieldCell zh={COPY.fields.desc.zh} en={COPY.fields.desc.en} row={4} />
        <ValueCell row={4} col={2} span={2} className={`desc-value${descShrinkClass(data.desc)}`}>{data.desc}</ValueCell>

        {/* 5 生产商 */}
        <FieldCell zh={COPY.fields.maker.zh} en={COPY.fields.maker.en} row={5} />
        <ValueCell row={5} col={2} span={3}>{data.maker}</ValueCell>

        {/* 6 代码 */}
        <FieldCell zh={COPY.fields.code.zh} en={COPY.fields.code.en} row={6} />
        <ValueCell row={6} col={2} span={3}>{data.code}</ValueCell>

        {/* 7 数量 | 单位（四列） */}
        <FieldCell zh={COPY.fields.qty.zh} en={COPY.fields.qty.en} row={7} />
        <ValueCell row={7} col={2} span={1}>{data.qty}</ValueCell>
        <FieldCell zh={COPY.fields.unit.zh} en={COPY.fields.unit.en} row={7} col={3} />
        <div className="label-cell label-value col-last" style={{ gridRow: 7, gridColumn: 4 }}>
          {data.unit}
        </div>

        {/* 8 生产日期 | 材料有效期（四列） */}
        <FieldCell zh={COPY.fields.prodDate.zh} en={COPY.fields.prodDate.en} row={8} />
        <ValueCell row={8} col={2} span={1}>{data.prodDate}</ValueCell>
        <FieldCell zh={COPY.fields.validDate.zh} en={COPY.fields.validDate.en} row={8} col={3} />
        <div className="label-cell label-value col-last" style={{ gridRow: 8, gridColumn: 4 }}>
          {data.validDate}
        </div>

        {/* 9 箱号 / 托盘号 + 条码（整行贯通：字段名缩成左侧小标签，条码铺满剩余宽度） */}
        <div
          className="label-cell label-serial-row col-last"
          style={{ gridRow: 9, gridColumn: '1 / span 4' }}
        >
          <div className="serial-tag">
            <span className="zh">{serialField.zh}</span>
            <span className="en">{serialField.en}</span>
          </div>
          <BarcodeCell value={data.barcodeValue ?? data.serial} inline />
        </div>

        {/* 10 图纸号 */}
        <FieldCell zh={COPY.fields.drawing.zh} en={COPY.fields.drawing.en} row={10} />
        <ValueCell row={10} col={2} span={3}>{data.drawing}</ValueCell>

        {/* 11 备注 */}
        <FieldCell zh={COPY.fields.remark.zh} en={COPY.fields.remark.en} row={11} />
        <RemarkCell data={data} row={11} />
      </LabelGrid>
    </LabelPage>
  )
}
