/**
 * 一道新能源 · 硅胶 7 种标签类型（来源：一道标签0808.xlsx）
 *
 * 产品只有硅胶，其它材料（玻璃/边框/焊带/胶膜/接线盒/绝缘/锡膏）全部移出。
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
  /** 物料编码 */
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

export const LABEL_TYPES: LabelTypeDef[] = [
  {
    id: 'drum-body',
    name: '大桶胶桶身标签',
    pn: '24001069',
    materialName: '硅胶–密封胶',
    desc: '白云_SMG533_270KG/桶_0_白',
    unit: 'KG',
    qty: '270',
    serialKind: 'pallet',
    qtyEditable: false,
  },
  {
    id: 'a-body',
    name: 'A组分桶身标签',
    pn: '24002052',
    materialName: '硅胶–灌封胶',
    desc: '白云_SKF323,A胶_12KG/桶_0_白',
    unit: 'KG',
    qty: '12',
    serialKind: 'pallet',
    qtyEditable: false,
  },
  {
    id: 'b-body',
    name: 'B组分桶身标签',
    pn: '24002053',
    materialName: '硅胶–灌封胶',
    desc: '白云_SKF323,B胶_2KG/桶_0_透明',
    unit: 'KG',
    qty: '2',
    serialKind: 'pallet',
    qtyEditable: false,
  },
  {
    id: 'b-box',
    name: 'B组分箱标签',
    pn: '24002053',
    materialName: '硅胶–灌封胶',
    desc: '白云_SKF323,B胶_2KG/桶_0_透明',
    unit: 'KG',
    qty: '12',
    serialKind: 'box',
    qtyEditable: false,
  },
  {
    id: 'drum-pallet',
    name: '大桶胶托盘标签（两桶一托）',
    pn: '24001069',
    materialName: '硅胶–密封胶',
    desc: '白云_SMG533_270KG/桶_0_白',
    unit: 'KG',
    qty: '540',
    serialKind: 'pallet',
    qtyEditable: false,
  },
  {
    id: 'a-pallet',
    name: 'A组分托盘标签',
    pn: '24002052',
    materialName: '硅胶–灌封胶',
    desc: '白云_SKF323,A胶_12KG/桶_0_白',
    unit: 'KG',
    qty: '12',
    serialKind: 'pallet',
    qtyEditable: true,
  },
  {
    id: 'b-pallet',
    name: 'B组分托盘标签',
    pn: '24002053',
    materialName: '硅胶–灌封胶',
    desc: '白云_SKF323,B胶_2KG/桶_0_透明',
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

/** 物料编码 → 该物料默认的桶身标签类型 */
export function typeByMaterial(pn: string): LabelTypeId | undefined {
  if (pn === '24001069') return 'drum-body'
  if (pn === '24002052') return 'a-body'
  if (pn === '24002053') return 'b-body'
  return undefined
}

/** 物料编码 → 该物料默认的托盘标签类型 */
export function palletTypeByMaterial(pn: string): LabelTypeId | undefined {
  if (pn === '24001069') return 'drum-pallet'
  if (pn === '24002052') return 'a-pallet'
  if (pn === '24002052/24002053' || pn === '24002053/24002052') return 'a-pallet'
  if (pn === '24002053') return 'b-pallet'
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
