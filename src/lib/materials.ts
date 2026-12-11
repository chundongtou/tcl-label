/**
 * 材料主数据 —— 内置 12 条（任务书第 6 节 / xls「标签内容」sheet 的矩阵）。
 *
 * 这些是"可配"层的默认值：用户可以增删改、改完存 localStorage。
 * 编号规则里的 BASE / LINE 不在这里，那是每次填写的参数。
 */

export type RemarkVariant = 'none' | 'border' | 'glass'

export interface Material {
  id: string
  /** 一级材料类型，展示用 */
  type: string
  /** 默认物料编码；空串表示需手填（玻璃、焊带、胶膜等） */
  defaultPn: string
  /** 默认单位 */
  defaultUnit: string
  /** 是否做箱标签 */
  boxLabel: boolean
  /** 是否做托标签 */
  palletLabel: boolean
  /** 是否另出托盘条码标签 */
  palletBarcode: boolean
  /** 备注区变体 */
  remarkVariant: RemarkVariant
  /** 二级材料类型默认值（如接线盒 DB） */
  defaultSub?: string
  /** 默认质保月数；0 表示需手填 */
  warrantyMonths: number
}

/** 备注变体的可选项（固定层：来自 xls 与任务书 3.3） */
export const REMARK_OPTIONS = {
  border: ['AA10', 'AA12', 'AA15', 'AA20'],
  glass: ['有纸', '无纸', '木托', '铁托'],
} as const

export const DEFAULT_MATERIALS: Material[] = [
  {
    id: 'glass',
    type: '玻璃',
    defaultPn: '',
    defaultUnit: 'PCS',
    boxLabel: true,
    palletLabel: false,
    palletBarcode: true,
    remarkVariant: 'glass',
    warrantyMonths: 12,
  },
  {
    id: 'silicone-a',
    type: '硅胶.灌封胶A胶',
    defaultPn: 'A04000001995',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 6,
  },
  {
    id: 'silicone-b',
    type: '硅胶.灌封胶B胶',
    defaultPn: 'A04000001996',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 6,
  },
  {
    id: 'silicone-barrel',
    type: '硅胶.密封胶桶装',
    defaultPn: 'A04800012084',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 6,
  },
  {
    id: 'ribbon-busbar',
    type: '焊带.汇流条',
    defaultPn: '',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 12,
  },
  {
    id: 'ribbon-interconnect',
    type: '焊带.互联条',
    defaultPn: '',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 12,
  },
  {
    id: 'frame',
    type: '边框',
    defaultPn: 'A04800001990',
    defaultUnit: 'PCS',
    boxLabel: true,
    palletLabel: false,
    palletBarcode: false,
    remarkVariant: 'border',
    warrantyMonths: 24,
  },
  {
    id: 'film',
    type: '胶膜',
    defaultPn: '',
    defaultUnit: 'm²',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: true,
    remarkVariant: 'none',
    warrantyMonths: 12,
  },
  {
    id: 'junction-box',
    type: '接线盒',
    defaultPn: 'A04800004255',
    defaultUnit: '套',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    defaultSub: 'DB',
    warrantyMonths: 24,
  },
  {
    id: 'insulation-strip',
    type: '绝缘小条',
    defaultPn: '',
    defaultUnit: 'PCS',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 12,
  },
  {
    id: 'insulation-glue',
    type: '绝缘胶',
    defaultPn: '',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 6,
  },
  {
    id: 'solder-paste',
    type: '锡膏',
    defaultPn: '',
    defaultUnit: 'KG',
    boxLabel: true,
    palletLabel: true,
    palletBarcode: false,
    remarkVariant: 'none',
    warrantyMonths: 6,
  },
]

export function findMaterial(materials: Material[], id: string): Material | undefined {
  return materials.find((m) => m.id === id)
}

/** 该材料能做哪种标签 */
export function canMakeLabel(material: Material, kind: 'box' | 'pallet'): boolean {
  return kind === 'box' ? material.boxLabel : material.palletLabel
}
