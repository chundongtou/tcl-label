# TCL 中环 箱标签 / 托标签 生成器

纯静态网页应用：按客户模板生成箱标签与托标签，屏幕 1:1 预览，按 **150 × 120 mm** 打印或导出 PDF。
构建产物是**单个 HTML 文件**，双击即可离线使用，也能直接丢到 GitHub Pages。

---

## 快速开始

```bash
npm install
npm run dev      # 本地开发 http://localhost:5173
npm test         # 单元测试（54 个）
npm run build    # 产出 dist/index.html（单文件，约 350 KB）
```

`npm run build` 之后：

- **离线用**：双击 `dist/index.html`，`file://` 直接打开即可
- **部署用**：把 `dist/` 整个目录上传到任意静态托管

---

## 字段分层

| 类 | 内容 | 位置 |
|---|---|---|
| **固定** | 版式坐标（行高 11.56mm、列 49.5/27.52/32.22/53.36mm）、字号（20pt / 14pt）、线宽 0.339mm、全部字段名中英文（含 `Manufactre` / `Vaid Date` 原样拼写）、页眉 logo、生产商默认文案、编号结构、Code128 码制、二维码纠错 M | `src/lib/template-spec.ts`、`src/templates/*` |
| **可配** | 分隔符开关、二维码字段顺序与 SEP、有效期按月/按天、托盘条码开关、12 条材料主数据 | 设置页，存 localStorage |
| **用户填** | 物料编码、名称、规格、代码、数量、单位、生产日期、图纸号、备注；基地/线体/阶段/二级类型；起始流水、张数、每托箱数 | 左侧表单 |

---

## 使用说明

**单张**：选材料 → 填内容 → 编号自动算 → 中部预览 → 打印。

**批量**：填「张数 N」，编号区显示 `将生成：…001 ～ …N`；填「每托箱数」会推算托号并给出箱-托映射表。点「加入批次」存进右侧列表，可勾选后只打选中的。

**打印**：`Ctrl/Cmd + P`，打印对话框里必须选 **「实际大小 / 100%」**，并关掉「页眉页脚」。纸面已经设成 150×120mm，不要让它缩放。

**导出**：`导出清单` 出 CSV（含 BOM，Excel 直接打开不乱码）；设置页可导出/导入 JSON 配置，便于换电脑。

**多设备**：手机浏览器打开会自动切成上下布局，表单 → 预览 → 批次依次排列。

---

## 一道新能源 · 送货单批量导入

左上角「导入送货单」直接吃 HZERO（汉得）的「送货单新版批量导入」表，例如 `送货单新版批量导入（巨合0815）.xlsx`。

**字段映射**

| 送货单列 | → 标签字段 |
|---|---|
| 客户物料编码 | 物料编码 |
| 客户物料名称 | 物料名称（`_` → `–`，如 `硅胶_密封胶` → `硅胶–密封胶`） |
| 供应商批次号 | **批次号 Batch Number** |
| 单包装数 | 数量（每箱实际数量） |
| 生产日期 / 有效期至 | 生产日期 / 材料有效期（直接覆盖，不走质保计算） |
| 箱号 | 箱号（**每行一张箱标签**） |
| 托盘码 | 托盘号（**按托盘码去重**，每托一张，数量 = 该托各箱之和） |
| 物料主数据（按编码查） | 规格型号 / 单位 / 代码 / 生产商 |

**内置一道物料主数据**（来自 `一道标签0808.xlsx`）

| 物料编码 | 名称 | 规格型号 | 单位 |
|---|---|---|---|
| 24002053 | 硅胶–灌封胶 | 白云_SKF323,B胶_2KG/桶_0_透明 | KG |
| 24002052 | 硅胶–灌封胶 | 白云_SKF323,A胶_12KG/桶_0_白 | KG |
| 24001069 | 硅胶–密封胶 | 白云_SMG533_270KG/桶_0_白 | KG |
| 24001070 | 硅胶–密封胶 | 白云_SMG533_0_400ML/支_白 | 支 |

代码统一 `CO00022158`，生产商 `本产品由一道公司授权生产`。

**一道模板版式**：与 TCL 中环同一套栅格（162.6×137.46mm 压进 150×120mm），差别在：
- 页眉：`一道新能源科技（衢州）有限公司` / `DAS SOLAR CO.,LTD.`（纯文字，无图形 logo）
- 第 5 行是「批次号 Batch Number」，插在规格型号之后
- 没有图纸号行

**二维码内容**（默认模板，可改）：
`{PN};{BATCH};{PRODDATE};{QTY}{UNIT};{BOXNO}`
例：`24001069;002969BY0025081301;2025/7/19;270KG;002969BY00250719T1077`

用 `送货单新版批量导入（巨合0815）.xlsx` 实测：42 行 → **42 张箱标签 + 8 张托标签**，字段全部对上。

---

## 编号规则

```
箱号 = PN + BASE + LINE + STAGE + YYMMDD + [SUB] + SEQ3
托号 = PN + BASE + LINE + STAGE + YYMMDD + [SUB] + SEQ2
```

| 段 | 含义 | 校验 |
|---|---|---|
| `PN` | 物料编码 | `A` + 11 位数字 |
| `BASE` | 供应商生产基地 | 2-6 位大写字母（ZXQHD / HXYX / BYGZ） |
| `LINE` | 线体 | 恰好 3 位（C12 / 040 / F01 / 002） |
| `STAGE` | `P` 批量 / `S` 实验 | 二者之一 |
| `YYMMDD` | 生产日期 | 由日期选择器派生，补零 |
| `SUB` | 二级材料类型，可空 | 2 位大写字母（如接线盒 `DB`） |
| `SEQ` | 流水 | 箱 3 位 / 托 2 位；**超 999 / 99 直接报错，不回绕** |

分隔符默认空；设置页可开「带空格」：`A04800001990 ZXQHD C12 P 261123 001`

### 已验证的 fixture（对应 `src/__tests__/numbering.test.ts`）

| 材料 | 箱号 | 托号 |
|---|---|---|
| 边框 | `A04800001990ZXQHDC12P261123001` | —（不做托标签） |
| 接线盒 | `A04800004255HXYX040P261123DB001` | `A04800004255HXYX040P261123DB01` |
| 硅胶A胶 | `A04000001995BYGZF01P261123001` | `A04000001995BYGZF01P26112301` |
| 硅胶B胶 | `A04000001996BYGZF02P261123001` | `A04000001996BYGZF02P26112301` |
| 硅胶密封胶桶装 | `A04800012084BYGZ002P261123001` | `A04800012084BYGZ002P26112301` |

---

## 日期与二维码

**日期**
- 展示 `YYYY/M/D`，月日**不补零**（PDF 实测：`2026/11/23`、`2027/8/23`）
- 编号内 `YYMMDD`，全部补零
- 材料有效期 = 生产日期 + 质保周期（月/天），按月时处理月末边界（1/31 + 1 月 = 2/28）
- 有效期可手工覆盖，界面会标「已手工覆盖」

**二维码**（纠错 M、留白 2 模块）
- 默认模板：`{PN};{BASE}{LINE};{YYMMDD};{QTY};{UNIT};{BOX_TOTAL};{BOX_NO};{QTY_PER_BOX}`
- `SEP` 可换 `,` `|` 空格 或 无
- 字段顺序可在设置页拖拽调整，改完立即重算

**条码**：Code128（JsBarcode 自动选 B/C），内容 = 箱号/托号全文，人眼可读与条码同宽。

**玻璃 / 胶膜**：主标签之后另出 `50×30mm` 托盘条码标签，设置页可关。

---

## 部署到 GitHub Pages

仓库已带 `.github/workflows/deploy.yml`：push 到 `main` → 装依赖 → 跑测试 → 构建 → 发 Pages。

一次性设置（仓库 → Settings → Pages → Source 选 **GitHub Actions**），之后每次 push 自动发布。

```bash
git init && git add -A && git commit -m "feat: TCL label generator"
gh repo create <仓库名> --public --source=. --push
gh api -X POST "repos/<owner>/<仓库名>/pages" -f build_type=workflow
```

站点地址：`https://<owner>.github.io/<仓库名>/`

`vite.config.ts` 里 `base: './'`，所以子路径部署不需要额外配置。

---

## 已知限制与踩过的坑

| 问题 | 原因 | 处理 |
|---|---|---|
| 构建产物必须内联成单文件 | `file://` 下 Chrome 按 CORS 拦掉 `type="module"` 的外链脚本（连内联 module 也不执行，且不报错） | 输出 IIFE + 内联进 HTML |
| 普通 `<script>` 丢了 module 的隐式 defer | Vite 把脚本放 `<head>`，同步执行时 `#root` 还不存在 | 脚本统一移到 `</body>` 前 |
| 内联时 bundle 被改坏 | `html.replace('</body>', code)` 里 code 含 `$&`（React 的路径转义），被当成替换模式展开 | 用函数形式 `replace('</body>', () => code)` |
| 200 张生成偏慢 | 预览区把 200 张全画了，每张都要跑 JsBarcode + 二维码 | 预览限流 8 张，打印根渲染全部（实测 3087ms → 1413ms） |
| 物料编码被截断 | 20pt × 12 字符装不进 27.52mm | 值跨 col 2-3（59.74mm） |
| 生产商挤成两行 | 这段文字实测宽 67.35mm，超过内容列 59.74mm | 第 5-11 行跨 col 2-4 |
| 规格型号第二行被裁 | 行距 1.2 时两行 11.86mm 超过行高 11.56mm | 行距收到 0.96（PDF 实测基线间距 13.43pt） |
| 玻璃备注挤不下 | 三行内容塞不进 11.56mm | 按任务书「两行排布」：第一行四选项，第二行膜液+釉料并排 |

**版式依据**：`箱标签.pdf` / `托标签.pdf` 用 PyMuPDF 逐元素提取（页面尺寸、18 条矩形线、35 段文字的 bbox 与字号、3 张内嵌图），量测表见交付说明。不是目测。

**尺寸取舍**：模板外框实测 162.60 × 137.46 mm，成品要求 150 × 120 mm，两者不等比，用 `transform: scale(0.9225, 0.8730)` 压进纸面。14pt 正文压后字高 4.31mm，仍高于 3.5mm 下限；代价是文字纵向略扁。

---

## 项目结构

```
label-generator/
├─ src/
│  ├─ components/   LabelForm / LabelPreview / BatchPanel / SettingsPanel
│  ├─ templates/    LabelFrame（零件+栅格） / box / pallet / boxBorder / boxGlass / palletBarcode / RemarkCell
│  ├─ lib/          numbering / dateRules / qrPayload / barcode / qrRender / materials / storage / template-spec / excelImport
│  ├─ __tests__/    numbering / dateRules / qrPayload（54 个断言）
│  └─ styles/       app.css（外壳） / label.css（版式 + @page）
├─ public/          tcl-logo.svg
├─ scripts/         inline-build.mjs（IIFE 内联单文件）
├─ .github/workflows/deploy.yml
└─ vite.config.ts
```

## 复用

| 库 | 版本 | License | 用途 |
|---|---|---|---|
| JsBarcode | 3.12.3 | MIT | Code128 本地生成 |
| qrcode-generator | 2.0.4 | MIT | 二维码模块矩阵 |
| SheetJS (xlsx) | 0.18.5 | Apache-2.0 | Excel 批量导入 |
| pdf-lib | 1.17.1 | MIT | 依赖已装，PDF 走浏览器打印 |
