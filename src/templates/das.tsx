/**
 * 一道新能源（DAS SOLAR）标签模板。
 *
 * 结构与 TCL 中环一致（同一套栅格），差别：
 *   - 页眉是两行纯文字公司名（无图形 logo）
 *   - 第 5 行是「批次号 Batch Number」，插在规格型号之后
 *   - 没有图纸号行
 *   - 第 10 行是箱号 / 托盘号 + 条码
 *
 * 行号（grid row）：1 页眉 / 2 物料编码 / 3 物料名称 / 4 规格型号 /
 * 5 批次号 / 6 生产商 / 7 代码 / 8 数量+单位 / 9 日期+有效期 /
 * 10 箱号(托盘号) / 11 备注
 */

import { BarcodeCell, FieldCell, LabelGrid, LabelPage, QrCell, ValueCell } from './LabelFrame'
import { descShrinkClass, type LabelData } from './types'
import { RemarkCell } from './RemarkCell'
import { COPY } from '../lib/template-spec'

const F = {
  pn: { zh: '物料编码', en: 'Part Number' },
  name: { zh: '物料名称', en: 'Part Name' },
  desc: { zh: '规格型号', en: 'Description' },
  batchNo: { zh: '批次号', en: 'Batch Number' },
  maker: { zh: '生产商', en: 'Manufactre' },
  code: { zh: '代码', en: 'Code' },
  qty: { zh: '数量', en: 'Quantity' },
  unit: { zh: '单位', en: 'Unit' },
  prodDate: { zh: '生产日期', en: 'Production Date' },
  validDate: { zh: '材料有效期', en: 'Vaid Date' },
  boxNo: { zh: '箱号', en: 'Box Number' },
  palletNo: { zh: '托盘号', en: 'Pallet Number' },
  remark: { zh: '备注', en: 'Remark' },
}

function DasHeader() {
  return (
    <div className="label-header das-header" style={{ gridRow: 1 }}>
      <div className="das-line1">一道新能源科技（衢州）有限公司</div>
      <div className="das-line2">DAS SOLAR CO.,LTD.</div>
    </div>
  )
}

export function DasLabel({ data }: { data: LabelData }) {
  const isPallet = data.kind === 'pallet'
  const serialField = isPallet ? F.palletNo : F.boxNo

  return (
    <LabelPage>
      <LabelGrid>
        <DasHeader />

        {/* 2 物料编码 */}
        <FieldCell zh={F.pn.zh} en={F.pn.en} row={2} />
        <ValueCell row={2} col={2} span={2} className="code-value">{data.pn}</ValueCell>
        <QrCell payload={data.qrPayload} />

        {/* 3 物料名称 */}
        <FieldCell zh={F.name.zh} en={F.name.en} row={3} />
        <ValueCell row={3} col={2} span={2}>{data.name}</ValueCell>

        {/* 4 规格型号 */}
        <FieldCell zh={F.desc.zh} en={F.desc.en} row={4} />
        <ValueCell row={4} col={2} span={2} className={`desc-value${descShrinkClass(data.desc)}`}>
          {data.desc}
        </ValueCell>

        {/* 5 批次号 */}
        <FieldCell zh={F.batchNo.zh} en={F.batchNo.en} row={5} />
        <ValueCell row={5} col={2} span={3}>{data.batchNo ?? ''}</ValueCell>

        {/* 6 生产商（固定模板：不读 data.maker，写死常量） */}
        <FieldCell zh={F.maker.zh} en={F.maker.en} row={6} />
        <ValueCell row={6} col={2} span={3}>{COPY.manufacturerDefault}</ValueCell>

        {/* 7 代码 */}
        <FieldCell zh={F.code.zh} en={F.code.en} row={7} />
        <ValueCell row={7} col={2} span={3}>{data.code}</ValueCell>

        {/* 8 数量 | 单位（四列） */}
        <FieldCell zh={F.qty.zh} en={F.qty.en} row={8} />
        <ValueCell row={8} col={2} span={1}>{data.qty}</ValueCell>
        <FieldCell zh={F.unit.zh} en={F.unit.en} row={8} col={3} />
        <div className="label-cell label-value col-last" style={{ gridRow: 8, gridColumn: 4 }}>
          {data.unit}
        </div>

        {/* 9 生产日期 | 材料有效期（四列） */}
        <FieldCell zh={F.prodDate.zh} en={F.prodDate.en} row={9} />
        <ValueCell row={9} col={2} span={1}>{data.prodDate}</ValueCell>
        <FieldCell zh={F.validDate.zh} en={F.validDate.en} row={9} col={3} />
        <div className="label-cell label-value col-last" style={{ gridRow: 9, gridColumn: 4 }}>
          {data.validDate}
        </div>

        {/* 10 箱号 / 托盘号 + 条码（条码内容可单独改） */}
        <FieldCell zh={serialField.zh} en={serialField.en} row={10} />
        <BarcodeCell value={data.barcodeValue ?? data.serial} row={10} />

        {/* 11 备注 */}
        <FieldCell zh={F.remark.zh} en={F.remark.en} row={11} />
        <RemarkCell data={data} row={11} />
      </LabelGrid>
    </LabelPage>
  )
}
