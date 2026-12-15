/**
 * TCL 中环 · 硅胶 7 种标签类型（中环模板）。
 *
 * 产品只有硅胶，其它材料（玻璃/边框/焊带/胶膜/接线盒/绝缘/锡膏）全部移出。
 * 物料编码是中环的 PN（A04800012084 / A04000001995 / A04000001996）。
 *
 * 每种类型决定默认物料、数量、第 10 行是「箱号」还是「托盘号」。
 * A/B 组分托盘标签的整托数量可修改（qtyEditable）。
 */

export type LabelTypeId =
  | 'drum-body'     // 大桶胶桶身标签
  | 'a-body'        // A组分桶身标签
  | 'b-body'        // B组分桶身标签
  | 'b-box'         // B组分箱标签
  | 'drum-pallet'   // 大桶胶托盘标签（两桶一托）
  | 'a-pallet'      // A组分托盘标签
  | 'b-pallet'      // B组分托盘标签

export interface LabelTypeDef {
  id: LabelTypeId
  name: string
  /** 物料编码（中环） */
  pn: string
  /** 物料名称 */
  materialName: string
  /** 规格型号 */
  desc: string
  /** 单位 */
  unit: string
  /** 默认数量 */
  qty: string
  /** 第 10 行的标题是箱号还是托盘号 */
  serialKind: 'box' | 'pallet'
  /** 整托数量是否可修改（A/B 组分托盘标签） */
  qtyEditable: boolean
}

const DRUM_DESC = '硅胶/--/41/4h/桶装/白/290KG/SMG533-K/白云'
const A_DESC = '硅胶/灌封胶A胶/12KG/桶'
const B_DESC = '硅胶/灌封胶B胶/2KG/桶'

export const LABEL_TYPES: LabelTypeDef[] = [
  {
    id: 'drum-body',
    name: '大桶胶桶身标签',
    pn: 'A04800012084',
    materialName: '硅胶',
    desc: DRUM_DESC,
    unit: 'KG',
    qty: '290',
    serialKind: 'box',
    qtyEditable: false,
  },
  {
    id: 'a-body',
    name: 'A组分桶身标签',
    pn: 'A04000001995',
    materialName: '硅胶',
    desc: A_DESC,
    unit: 'KG',
    qty: '12',
    serialKind: 'box',
    qtyEditable: false,
  },
  {
    id: 'b-body',
    name: 'B组分桶身标签',
    pn: 'A04000001996',
    materialName: '硅胶',
    desc: B_DESC,
    unit: 'KG',
    qty: '2',
    serialKind: 'box',
    qtyEditable: false,
  },
  {
    id: 'b-box',
    name: 'B组分箱标签',
    pn: 'A04000001996',
    materialName: '硅胶',
    desc: B_DESC,
    unit: 'KG',
    qty: '12',
    serialKind: 'box',
    qtyEditable: false,
  },
  {
    id: 'drum-pallet',
    name: '大桶胶托盘标签（两桶一托）',
    pn: 'A04800012084',
    materialName: '硅胶',
    desc: DRUM_DESC,
    unit: 'KG',
    qty: '580',
    serialKind: 'pallet',
    qtyEditable: false,
  },
  {
    id: 'a-pallet',
    name: 'A组分托盘标签',
    pn: 'A04000001995',
    materialName: '硅胶',
    desc: A_DESC,
    unit: 'KG',
    qty: '12',
    serialKind: 'pallet',
    qtyEditable: true,
  },
  {
    id: 'b-pallet',
    name: 'B组分托盘标签',
    pn: 'A04000001996',
    materialName: '硅胶',
    desc: B_DESC,
    unit: 'KG',
    qty: '12',
    serialKind: 'pallet',
    qtyEditable: true,
  },
]

export const LABEL_TYPE_MAP: Record<LabelTypeId, LabelTypeDef> = Object.fromEntries(
  LABEL_TYPES.map((t) => [t.id, t]),
) as Record<LabelTypeId, LabelTypeDef>

export function findLabelType(id: LabelTypeId): LabelTypeDef | undefined {
  return LABEL_TYPE_MAP[id]
}

/** 中环物料编码 → 该物料默认的桶身标签类型 */
export function typeByMaterial(pn: string): LabelTypeId | undefined {
  if (pn === 'A04800012084') return 'drum-body'
  if (pn === 'A04000001995') return 'a-body'
  if (pn === 'A04000001996') return 'b-body'
  return undefined
}

/** 中环物料编码 → 该物料默认的托盘标签类型 */
export function palletTypeByMaterial(pn: string): LabelTypeId | undefined {
  if (pn === 'A04800012084') return 'drum-pallet'
  if (pn === 'A04000001995') return 'a-pallet'
  if (pn === 'A04000001996') return 'b-pallet'
  return undefined
}

/** 标签类型的一行默认 LabelData（供手动生成） */
export function defaultLabelForType(typeId: LabelTypeId): {
  pn: string; name: string; desc: string; unit: string; qty: string; kind: 'box' | 'pallet'
} {
  const t = LABEL_TYPE_MAP[typeId]
  return {
    pn: t.pn,
    name: t.materialName,
    desc: t.desc,
    unit: t.unit,
    qty: t.qty,
    kind: t.serialKind,
  }
}
