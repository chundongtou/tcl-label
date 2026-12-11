/**
 * 把 vite build 的产物内联成单个 HTML，供 file:// 双击打开。
 *
 * 必须内联的原因：file:// 下浏览器按 CORS 拦掉 `<script type="module" src="...">`
 * （origin 是 null），连内联的 module 脚本也不执行。所以构建输出 IIFE，
 * 这里改成普通 <script>。
 *
 * 两个必须处理的坑：
 *   1. 普通 <script> 没有 module 的隐式 defer。Vite 把脚本放在 <head>，
 *      若原地内联会在 DOM 解析前执行，`document.getElementById('root')` 拿到 null。
 *      → 收集起来统一插到 </body> 前。
 *   2. JS 里若出现 `</script>` 会提前闭合标签 → 转义成 `<\/script>`。
 */
import { readFile, writeFile, stat } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const distDir = join(here, '..', 'dist')

const escapeForScript = (code) => code.replace(/<\/script>/gi, '<\\/script>')

const htmlPath = join(distDir, 'index.html')
let html = await readFile(htmlPath, 'utf8')

// 1) 摘掉所有外链脚本，记住顺序
const scriptRe = /<script\b[^>]*?\bsrc="([^"]+)"[^>]*>\s*<\/script>/gi
const scriptSrcs = []
html = html.replace(scriptRe, (_m, src) => {
  scriptSrcs.push(src)
  return ''
})

// 2) 摘掉外链样式
const linkRe = /<link\b[^>]*?rel="stylesheet"[^>]*?href="([^"]+)"[^>]*>/gi
const styleHrefs = []
html = html.replace(linkRe, (_m, href) => {
  styleHrefs.push(href)
  return ''
})

// 3) modulepreload 内联后无意义
html = html.replace(/<link\b[^>]*rel="modulepreload"[^>]*>/gi, '')

// 4) 读文件内容
const styleBlocks = []
for (const href of styleHrefs) {
  const css = await readFile(join(distDir, href.replace(/^\.?\//, '')), 'utf8')
  styleBlocks.push(`<style>\n${css}\n</style>`)
}

const scriptBlocks = []
for (const src of scriptSrcs) {
  const code = await readFile(join(distDir, src.replace(/^\.?\//, '')), 'utf8')
  // 包一层 try/catch：file:// 下任何启动期异常都不该是白屏，
  // 把栈直接打到页面上，方便用户/我定位（生产环境也不影响正常路径）。
  scriptBlocks.push(`<script>
try {
${escapeForScript(code)}
} catch (e) {
  window.__bootError = e;
  var pre = document.createElement('pre');
  pre.id = 'boot-error';
  pre.style.cssText = 'color:#b91c1c;background:#fff5f5;padding:16px;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;margin:0';
  pre.textContent = 'BOOT ERROR: ' + (e && e.stack ? e.stack : e);
  document.body.insertBefore(pre, document.body.firstChild);
  document.title = 'BOOT ERROR';
}
</script>`)
}

// 5) 样式仍放 head（CSS 不依赖 DOM），脚本放 body 末尾
//
// ⚠️ 必须用「函数形式」的 replace：被插入的内容是整份 bundle，
// 里面含 React 的 `replace(se, "$&/")` 这类字符串。若传字符串当替换值，
// JS 会把 $&、$'、$`、$1 当特殊模式展开，bundle 会被静默改坏（语法错误、白屏）。
if (styleBlocks.length > 0) {
  const styleHTML = styleBlocks.join('\n')
  html = html.replace('</head>', () => `${styleHTML}\n</head>`)
}
const scriptHTML = scriptBlocks.join('\n')
html = html.replace('</body>', () => `${scriptHTML}\n</body>`)

await writeFile(htmlPath, html, 'utf8')

const size = (await stat(htmlPath)).size
console.log(`[inline-build] scripts=${scriptBlocks.length} styles=${styleBlocks.length}`)
console.log(`[inline-build] dist/index.html -> ${(size / 1024).toFixed(1)} KB (single file, file:// ready)`)
