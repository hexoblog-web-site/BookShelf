#!/usr/bin/env node
/**
 * smoke-test.mjs —— BookShelf 构建产物回归门禁
 *
 * 用法（在主题目录执行）：
 *   node build/smoke-test.mjs                 默认检查 ../../public（站点 public/）
 *   node build/smoke-test.mjs --site <路径>    指定站点根目录
 *
 * 检查项（失败返回非 0 退出码）：
 *   1. source/style/custom.css 保持 0 字节（使用者覆盖文件不被主题代码污染）
 *   2. source/js/index.js 与 src/ 可复现构建结果完全一致
 *   3. 全部 HTML 无重复的本地 <script src> 标签
 *   4. 全部本地 css/js 引用带 ?v= 版本号，且对应文件在 public/ 中存在
 *   5. 非首页/分页不加载 Swiper；无 <pre> 的文章页不加载 Prism，有 <pre> 的加载 Prism
 *   6. 每页 <h1> 数量不超过 1（文章页必须恰好 1 个）
 *   7. style.css 的导航条保持 position: fixed，且无 header-hidden 隐藏规则
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBundle } from './build.mjs';

const THEME_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const siteIdx = argv.indexOf('--site');
const SITE_DIR = siteIdx >= 0 ? path.resolve(argv[siteIdx + 1]) : path.resolve(THEME_DIR, '..', '..');
const PUBLIC_DIR = path.join(SITE_DIR, 'public');

const errors = [];
function fail(msg) { errors.push(msg); }

// 1. custom.css 空白
const customFile = path.join(THEME_DIR, 'source', 'style', 'custom.css');
if (!fs.existsSync(customFile) || fs.statSync(customFile).size !== 0) {
  fail('source/style/custom.css 应为 0 字节空白文件（主题代码请放到对应主题样式文件）');
}

// 2. JS 源码与产物同步
const builtFile = path.join(THEME_DIR, 'source', 'js', 'index.js');
if (!fs.existsSync(builtFile) || fs.readFileSync(builtFile, 'utf8') !== buildBundle()) {
  fail('source/js/index.js 与 src/ 不同步，请运行 npm run build');
}

// 收集所有 HTML
function walkHtml(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkHtml(p, out);
    else if (ent.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const htmlFiles = walkHtml(PUBLIC_DIR);
if (!htmlFiles.length) {
  fail('未找到 public HTML 产物：' + PUBLIC_DIR + '（请先执行 hexo generate）');
}

let prismLoadedPages = 0;
let checkedPages = 0;

for (const file of htmlFiles) {
  const rel = path.relative(PUBLIC_DIR, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');
  checkedPages++;

  // 3. 重复 script src
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
  const seen = new Set();
  const dups = new Set();
  for (const u of srcs) {
    if (seen.has(u)) dups.add(u);
    seen.add(u);
  }
  if (dups.size) fail(`${rel}: 存在重复 <script src>: ${[...dups].join(', ')}`);

  // 4. 本地资源 ?v= 与文件存在性
  const refs = [...html.matchAll(/<(?:link|script)\b[^>]*(?:href|src)="([^"]+)"[^>]*>/g)]
    .map(m => m[1])
    .filter(u => u.startsWith('/') && /\.(css|js)(\?|$)/.test(u));
  for (const u of refs) {
    if (!/[?&]v=/.test(u)) fail(`${rel}: 本地资源缺少 ?v= 版本号: ${u}`);
    const cleanPath = u.split('?')[0].replace(/^\/+/, '');
    if (!fs.existsSync(path.join(PUBLIC_DIR, cleanPath))) {
      fail(`${rel}: 引用的本地资源不存在: ${u}`);
    }
  }

  // 5. Swiper / Prism 按需
  const isHomeOrPage = rel === 'index.html' || /^page\/\d+\/index\.html$/.test(rel);
  if (!isHomeOrPage && html.includes('swiper-bundle.min')) {
    fail(`${rel}: 非首页加载了 swiper-bundle`);
  }
  const hasPre = html.includes('<pre');
  const hasPrismJs = html.includes('prism.js');
  if (hasPre && !hasPrismJs) fail(`${rel}: 含 <pre> 但未加载 Prism`);
  if (!hasPre && hasPrismJs) fail(`${rel}: 无 <pre> 却加载了 prism.js`);
  if (hasPrismJs) prismLoadedPages++;

  // 6. h1 数量
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count > 1) fail(`${rel}: 存在 ${h1Count} 个 <h1>`);
  if (/^articles\/.+\.html$/.test(rel) && h1Count !== 1) {
    fail(`${rel}: 文章页 <h1> 数量应为 1，实际为 ${h1Count}`);
  }
}

// 7. 导航条吸顶 CSS 检查
const styleCssPath = path.join(PUBLIC_DIR, 'style', 'style.css');
if (fs.existsSync(styleCssPath)) {
  const css = fs.readFileSync(styleCssPath, 'utf8');
  if (/\.header\.pc\.header-hidden/.test(css) || /initHeaderScrollBehavior/.test(css)) {
    fail('style.css 中残留导航条滚动隐藏规则');
  }
  const m = /\.header\.pc\s*\{([^}]*)\}/.exec(css);
  if (!m || !/position:\s*fixed/.test(m[1])) {
    fail('.header.pc 主规则缺少 position: fixed');
  }
} else {
  fail('缺少 public/style/style.css');
}

console.log(`[smoke-test] 检查页面 ${checkedPages} 个，加载 Prism 页面 ${prismLoadedPages} 个`);
if (errors.length) {
  console.error(`[smoke-test] 失败（${errors.length} 项问题）:`);
  for (const e of errors.slice(0, 30)) console.error('  - ' + e);
  if (errors.length > 30) console.error(`  ... 其余 ${errors.length - 30} 条省略`);
  process.exit(1);
}
console.log('[smoke-test] 全部通过 ✓');
