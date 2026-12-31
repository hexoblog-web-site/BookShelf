#!/usr/bin/env node
/**
 * lint.mjs —— BookShelf 主题静态质量门禁（不依赖站点生成产物）
 *
 * 用法：node build/lint.mjs
 *
 * 检查项：
 *   1. scripts/ 只能包含顶层 .js 文件（Hexo 会对其内每个条目执行 readFile，子目录会导致 Script load failed）
 *   2. 所有 JS / MJS 通过 node --check；所有 EJS 模板通过 ejs.compile；YAML 可解析
 *   3. src/ 打包产物与 source/js/index.js 同步（调用 build.mjs --check）
 *   4. custom.css 保持 0 字节使用者契约，且由 header.ejs 在所有主题 CSS 之后加载
 *   5. 所有 partial('...') 目标文件存在；_config.yml 中引用的 /images/ 静态文件存在
 *   6. 无 WP 后端死代码、无覆盖 Hexo 原生 __()、默认配置不含开发者私人信息
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const themeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const passes = [];

function ok(msg) { passes.push(msg); console.log('  \x1b[32m✓\x1b[0m ' + msg); }
function fail(msg) { failures.push(msg); console.error('  \x1b[31m✗\x1b[0m ' + msg); }

function makeRequire() {
  const bases = [
    process.env.HEXO_SITE_ROOT && path.join(process.env.HEXO_SITE_ROOT, 'package.json'),
    process.env.HEXO_MODULES_DIR && path.join(process.env.HEXO_MODULES_DIR, 'package.json'),
    path.resolve(themeRoot, '../../package.json'), // 主题位于 <site>/themes/bookshelf 时
    path.join(process.cwd(), 'package.json'),
    path.join(themeRoot, 'package.json')
  ].filter(Boolean);
  for (const p of bases) {
    try {
      const r = createRequire(p);
      r.resolve('js-yaml');
      r.resolve('ejs');
      return r;
    } catch (e) { /* 尝试下一个候选 */ }
  }
  return null;
}

function walk(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p, ext));
    else if (!ext || ext.includes(path.extname(ent.name))) out.push(p);
  }
  return out.sort();
}

console.log('[1/6] 目录结构与 Hexo scripts 加载约束');
const scriptsDir = path.join(themeRoot, 'scripts');
const scriptEntries = fs.readdirSync(scriptsDir, { withFileTypes: true });
const badScriptEntries = scriptEntries.filter(e => !e.isFile() || !e.name.endsWith('.js'));
if (badScriptEntries.length) {
  fail('scripts/ 下存在子目录或非 .js 文件（会导致 Hexo Script load failed）：' + badScriptEntries.map(e => e.name).join(', '));
} else {
  ok(`scripts/ 扁平纯 .js（${scriptEntries.length} 个脚本）`);
}

console.log('[2/6] JS 语法、EJS 编译与 YAML 解析');
const jsFiles = [
  ...walk(scriptsDir, ['.js']),
  ...walk(path.join(themeRoot, 'source/js'), ['.js']),
  ...walk(path.join(themeRoot, 'src'), ['.js']),
  ...walk(path.join(themeRoot, 'build'), ['.mjs', '.js']),
  ...walk(path.join(themeRoot, 'test'), ['.mjs', '.js'])
];
let jsBad = 0;
for (const f of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    jsBad++;
    fail(`JS 语法错误 ${path.relative(themeRoot, f)}：${String(e.stderr || e.message).trim()}`);
  }
}
if (!jsBad) ok(`${jsFiles.length} 个 JS/MJS 文件通过 node --check`);

const req = makeRequire();
if (!req) {
  fail('找不到 js-yaml / ejs（请设置 HEXO_SITE_ROOT 或把主题放在 <site>/themes/bookshelf 下）');
} else {
  const ejs = req('ejs');
  const yaml = req('js-yaml');
  const ejsFiles = walk(path.join(themeRoot, 'layout'), ['.ejs']);
  let ejsBad = 0;
  for (const f of ejsFiles) {
    try {
      ejs.compile(fs.readFileSync(f, 'utf8'), { filename: f });
    } catch (e) {
      ejsBad++;
      fail(`EJS 编译失败 ${path.relative(themeRoot, f)}：${e.message}`);
    }
  }
  if (!ejsBad) ok(`${ejsFiles.length} 个 EJS 模板全部编译通过`);

  try {
    yaml.load(fs.readFileSync(path.join(themeRoot, '_config.yml'), 'utf8'));
    for (const f of walk(path.join(themeRoot, 'languages'), ['.yml'])) {
      yaml.load(fs.readFileSync(f, 'utf8'));
    }
    yaml.load(fs.readFileSync(path.join(themeRoot, '_config.bookshelf.example.yml'), 'utf8'));
    for (const f of walk(path.join(themeRoot, 'docs/examples'), ['.yml'])) {
      yaml.load(fs.readFileSync(f, 'utf8'));
    }
    ok('主题 _config.yml、示例配置/数据与语言包 YAML 全部解析通过');
  } catch (e) {
    fail('YAML 解析失败：' + e.message);
  }
}

console.log('[3/6] 构建产物与 custom.css 契约');
try {
  execFileSync(process.execPath, [path.join(themeRoot, 'build/build.mjs'), '--check'], { stdio: 'pipe' });
  ok('source/js/index.js 与 src/ 同步');
} catch (e) {
  fail('前端 bundle 与 src/ 不同步，请执行 npm run build 后重新检查');
}

const customCss = path.join(themeRoot, 'source/style/custom.css');
const customSize = fs.existsSync(customCss) ? fs.statSync(customCss).size : -1;
if (customSize === 0) ok('source/style/custom.css 保持 0 字节');
else fail(`source/style/custom.css 应为 0 字节空白文件，当前为 ${customSize} 字节`);

console.log('[4/6] 模板引用与默认静态资源完整性');
const layoutDir = path.join(themeRoot, 'layout');
const layoutFiles = walk(layoutDir, ['.ejs']);
let missingPartials = 0;
for (const f of layoutFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const re = /partial\(\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(txt))) {
    const target = path.join(layoutDir, m[1] + '.ejs');
    if (!fs.existsSync(target)) {
      missingPartials++;
      fail(`${path.relative(themeRoot, f)} 引用了不存在的 partial('${m[1]}')`);
    }
  }
}
if (!missingPartials) ok('所有 partial() 引用目标均存在');

if (req) {
  const yaml = req('js-yaml');
  const cfg = yaml.load(fs.readFileSync(path.join(themeRoot, '_config.yml'), 'utf8')) || {};
  const imgRefs = new Set();
  (function collect(v) {
    if (typeof v === 'string') { if (v.startsWith('/images/')) imgRefs.add(v); return; }
    if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  })(cfg);
  let missingImgs = 0;
  for (const p of imgRefs) {
    if (!fs.existsSync(path.join(themeRoot, 'source', p))) {
      missingImgs++;
      fail(`_config.yml 引用了不存在的静态图片：${p}`);
    }
  }
  if (!missingImgs) ok(`_config.yml 引用的 ${imgRefs.size} 个默认图片均存在于 source/`);

  // 主题 CSS 中 url("/images/...") 引用的静态图片必须存在（如首页友链 24h 贴纸）
  const cssImgRefs = new Map();
  for (const f of walk(path.join(themeRoot, 'source/style'), ['.css'])) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const m of txt.matchAll(/url\(\s*['"]?(\/images\/[^'")]+)['"]?\s*\)/g)) {
      if (!cssImgRefs.has(m[1])) cssImgRefs.set(m[1], path.relative(themeRoot, f));
    }
  }
  let missingCssImgs = 0;
  for (const [p, ref] of cssImgRefs) {
    if (!fs.existsSync(path.join(themeRoot, 'source', p))) {
      missingCssImgs++;
      fail(`${ref} 引用了不存在的静态图片：${p}`);
    }
  }
  if (!missingCssImgs) ok(`主题 CSS 引用的 ${cssImgRefs.size} 个图片均存在于 source/`);
}

const forbiddenPersonalAssets = ['logo.png', 'logo-darkness.png', 'avatar.jpg', 'qrcode.jpg', 'default.jpg', 'share-card.jpg', 'about-og.jpg', 'apple-touch-icon.png'];
const presentPersonal = forbiddenPersonalAssets.filter(f => fs.existsSync(path.join(themeRoot, 'source/images', f)));
if (presentPersonal.length) fail('主题 source/images 不应打包站长个人品牌/水印图片：' + presentPersonal.join(', '));
else ok('主题 source/images 不含个人 Logo、水印封面、私人二维码等素材');

console.log('[5/6] 脚本挂载与 i18n 边界');
const headerTxt = fs.readFileSync(path.join(layoutDir, '_partial/header.ejs'), 'utf8');
const swIdx = headerTxt.indexOf('/style/site-width.css');
const ccIdx = headerTxt.indexOf('/style/custom.css');
if (swIdx !== -1 && ccIdx !== -1 && ccIdx > swIdx) {
  ok('custom.css 在所有主题样式之后由核心模板加载');
} else {
  fail('header.ejs 中 custom.css 未在 site-width.css 之后加载');
}

const hlIdx = headerTxt.indexOf('/style/home-links.css');
if (hlIdx !== -1 && swIdx !== -1 && ccIdx !== -1 && hlIdx > swIdx && hlIdx < ccIdx) {
  ok('home-links.css 在 site-width.css 之后、custom.css 之前加载');
} else {
  fail('header.ejs 中 home-links.css 应在 site-width.css 之后、custom.css 之前加载');
}

const helpersTxt = fs.readFileSync(path.join(themeRoot, 'scripts/helpers.js'), 'utf8');
if (helpersTxt.includes("register('__'") || helpersTxt.includes('register("__"')) {
  fail('scripts/helpers.js 不应覆盖 Hexo 内置 __() helper（请使用 vt_t）');
} else if (helpersTxt.includes("register('vt_t'")) {
  ok('未覆盖原生 __()，主题词条统一走 vt_t');
} else {
  fail('未找到 vt_t helper 注册');
}

const footerTxt = fs.readFileSync(path.join(layoutDir, '_partial/footer.ejs'), 'utf8');
const wlCount = (footerTxt.match(/\/js\/widget-loader\.js/g) || []).length;
if (wlCount === 1) ok('footer.ejs 仅输出一次 widget-loader.js');
else fail(`footer.ejs 中 widget-loader.js 出现 ${wlCount} 次`);

console.log('[6/6] WP 死代码与默认配置去私人化');
const deadPatterns = [/wp-json\/vtheme/, /ajax_object/, /admin-ajax\.php/, /users_can_register/];
const scanTargets = [
  ...layoutFiles,
  ...walk(path.join(themeRoot, 'scripts'), ['.js']),
  ...walk(path.join(themeRoot, 'src'), ['.js']),
  path.join(themeRoot, 'source/js/index.js')
];
let deadHits = 0;
for (const f of scanTargets) {
  const txt = fs.readFileSync(f, 'utf8');
  for (const re of deadPatterns) {
    if (re.test(txt)) {
      deadHits++;
      fail(`${path.relative(themeRoot, f)} 残留死代码特征 ${re}`);
    }
  }
}
if (!deadHits) ok('模板、脚本与前端产物均无 WP 后端死代码残留');

const cfgRaw = fs.readFileSync(path.join(themeRoot, '_config.yml'), 'utf8');
const privatePatterns = [/liublog\.cn/, /zhaogushi/, /manimblog/, /229693666/, /老刘/, /itlaoli/i];
const privHits = privatePatterns.filter(re => re.test(cfgRaw)).map(String);
if (privHits.length) fail('默认 _config.yml 仍含开发者私人信息：' + privHits.join(', '));
else ok('默认 _config.yml 不含开发者域名、QQ、站名或个人菜单数据');

// 文档内部相对链接存在性检查
const docFiles = [path.join(themeRoot, 'README.md'), ...walk(path.join(themeRoot, 'docs'), ['.md'])];
let brokenLinks = 0;
for (const f of docFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  const re = /\[[^\]]*\]\(([^)\s#]+)(?:#[^)]*)?\)/g;
  let m;
  while ((m = re.exec(txt))) {
    const href = decodeURIComponent(m[1]);
    if (/^(https?:|mailto:|tel:)/i.test(href)) continue;
    const target = path.resolve(path.dirname(f), href);
    if (!fs.existsSync(target)) {
      brokenLinks++;
      fail(`${path.relative(themeRoot, f)} 存在失效的文档链接：${href}`);
    }
  }
}
if (!brokenLinks) ok('README 与 docs/ 内所有相对链接目标均存在');

console.log('');
if (failures.length) {
  console.error(`Lint 未通过：${failures.length} 个问题，${passes.length} 项通过。`);
  process.exit(1);
}
console.log(`Lint 全部通过（${passes.length} 项检查）。`);
