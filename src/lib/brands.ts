/**
 * 品牌（客户）维度 —— 一道新能源 vs TCL 中环。
 *
 * 两套版式共用同一套栅格（162.6×137.46mm，11 行，四列），
 * 差别只在页眉文案、行序和字段集合：
 *   TCL 中环：… 生产商 / 代码 / 数量 / 日期 / 箱号 / 图纸号 / 备注
 *   一道    ：… 批次号 / 生产商 / 代码 / 数量 / 日期 / 箱号 / 备注
 * 即「一道 = TCL 把图纸号行换成批次号，并插到规格型号之后」。
 */

export type BrandId = 'tcl' | 'das'

export interface BrandDef {
  id: BrandId
  /** 展示名 */
  label: string
  /** 页眉两行 */
  header: { line1: string; line2: string }
  /** 页眉是否用图形 logo（TCL 有，一道是纯文字） */
  logoSvg: boolean
  /** 是否有批次号行 */
  hasBatchNo: boolean
  /** 是否有图纸号行 */
  hasDrawingNo: boolean
  /** 生产商默认文案 */
  makerDefault: string
  /** 代码默认值 */
  codeDefault: string
}

export const BRANDS: Record<BrandId, BrandDef> = {
  tcl: {
    id: 'tcl',
    label: 'TCL 中环',
    header: { line1: '中环', line2: 'TCL SOLAR' },
    logoSvg: true,
    hasBatchNo: false,
    hasDrawingNo: true,
    makerDefault: '本产品由TCL中环公司授权生产',
    codeDefault: '',
  },
  das: {
    id: 'das',
    label: '一道新能源',
    header: {
      line1: '一道新能源科技（衢州）有限公司',
      line2: 'DAS SOLAR CO.,LTD.',
    },
    logoSvg: false,
    hasBatchNo: true,
    hasDrawingNo: false,
    makerDefault: '本产品由一道公司授权生产',
    codeDefault: 'CO00022158',
  },
}

/** 一道新能源物料主数据（来自「一道标签0808.xlsx」各 sheet） */
export interface DasMaterial {
  pn: string
  name: string
  desc: string
  unit: string
  code: string
}

export const DAS_MATERIALS: DasMaterial[] = [
  {
    pn: '24002053',
    name: '硅胶–灌封胶',
    desc: '白云_SKF323,B胶_2KG/桶_0_透明',
    unit: 'KG',
    code: 'CO00022158',
  },
  {
    pn: '24002052',
    name: '硅胶–灌封胶',
    desc: '白云_SKF323,A胶_12KG/桶_0_白',
    unit: 'KG',
    code: 'CO00022158',
  },
  {
    pn: '24001069',
    name: '硅胶–密封胶',
    desc: '白云_SMG533_270KG/桶_0_白',
    unit: 'KG',
    code: 'CO00022158',
  },
  {
    pn: '24001070',
    name: '硅胶–密封胶',
    desc: '白云_SMG533_0_400ML/支_白',
    unit: '支',
    code: 'CO00022158',
  },
]

/** 客户物料名称归一化：送货单用下划线，标签用全角连接符 */
export function normalizeDasName(raw: string): string {
  return (raw || '').replace(/_/g, '–').trim()
}

export function findDasMaterial(pn: string): DasMaterial | undefined {
  return DAS_MATERIALS.find((m) => m.pn === pn)
}
