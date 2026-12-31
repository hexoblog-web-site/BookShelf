#!/usr/bin/env node
/**
 * integration.mjs —— 在系统临时目录创建隔离 Hexo 站点，跑真实的 hexo init / generate 流程。
 *
 * 特点：
 *   - 完全不读取、不写入开发者的博客目录（不触碰 public/ 与 db.json）；
 *   - 把当前主题完整复制到临时站点的 themes/bookshelf（等同于站长 git clone 全新安装）；
 *   - 覆盖两个场景：
 *       场景 A：新站长纯净默认安装（含覆盖 inject 数组后主题脚本仍完好的回归测试）
 *       场景 B：站长局部覆盖 _config.bookshelf.yml（Twikoo / Logo / 菜单 / 关闭名片）
 *
 * 环境变量：
 *   HEXO_SITE_ROOT —— 已安装 hexo 及插件的 Hexo 站点根目录（默认自动探测 ../../ 与当前目录）
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const themeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function findSite() {
  const bases = [
    process.env.HEXO_SITE_ROOT,
    path.resolve(themeRoot, '../..'),
    process.cwd()
  ].filter(Boolean);
  for (const dir of bases) {
    try {
      const req = createRequire(path.join(dir, 'package.json'));
      req.resolve('hexo');
      req.resolve('ejs');
      req.resolve('js-yaml');
      return { root: dir, req };
    } catch (e) { /* 继续查找 */ }
  }
  throw new Error('未找到 hexo。请设置 HEXO_SITE_ROOT 指向已安装 hexo 及插件的站点目录。');
}

const { root: siteRoot, req: siteReq } = findSite();
const Hexo = siteReq('hexo');
const yaml = siteReq('js-yaml');

const WANTED_PLUGINS = [
  'hexo-generator-index',
  'hexo-generator-archive',
  'hexo-generator-category',
  'hexo-generator-tag',
  'hexo-generator-searchdb',
  'hexo-renderer-ejs',
  'hexo-renderer-marked',
  'hexo-renderer-stylus'
].filter(name => {
  try { siteReq.resolve(name); return true; } catch (e) { return false; }
});

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bookshelf-it-'));
let hexo = null;

function copyTheme(dest) {
  fs.cpSync(themeRoot, dest, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(themeRoot, src).replace(/\\/g, '/');
      if (!rel) return true;
      const top = rel.split('/')[0];
      return top !== '.git' && top !== 'node_modules' && top !== '_tmp' && top !== '.backups';
    }
  });
}

function writeFixtureSite(name, extraSiteConfig, themeOverride) {
  const dir = path.join(tmpRoot, name);
  fs.mkdirSync(path.join(dir, 'source/_posts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'themes'), { recursive: true });
  fs.symlinkSync(path.join(siteRoot, 'node_modules'), path.join(dir, 'node_modules'), 'junction');

  // Hexo update_package.js 要求 package.json 顶层存在 hexo 对象才会置 env.init = true（真实 hexo init 会写入该字段）
  const hexoPkg = siteReq('hexo/package.json');
  const pkg = {
    name: 'bookshelf-it-fixture',
    private: true,
    hexo: { version: hexoPkg.version },
    dependencies: Object.fromEntries(['hexo', ...WANTED_PLUGINS].map(p => [p, '*']))
  };
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2), 'utf8');

  const siteCfg = {
    title: '测试书屋',
    subtitle: '灯下读书，纸上相逢',
    description: '一个干净的新站',
    author: '测试站长',
    language: 'zh-CN',
    url: 'https://demo.example.com',
    root: '/',
    theme: 'bookshelf',
    per_page: 10,
    syntax_highlighter: 'prismjs',
    asset_version: 'it1',
    ...(extraSiteConfig || {})
  };
  fs.writeFileSync(path.join(dir, '_config.yml'), yaml.dump(siteCfg, { lineWidth: 120 }), 'utf8');
  if (themeOverride !== undefined) {
    fs.writeFileSync(path.join(dir, '_config.bookshelf.yml'), yaml.dump(themeOverride, { lineWidth: 120 }), 'utf8');
  }

  fs.mkdirSync(path.join(dir, 'source/js'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'source/js/user-extra-test.js'), 'window.__bookshelfItUserExtra = true;\n', 'utf8');

  // 8 篇文章：覆盖多分类/多标签、有封面/无封面、含代码块与正文无代码块
  const cats = ['前端随笔', '读书笔记', '生活记录'];
  for (let i = 1; i <= 8; i++) {
    const cat = cats[i % cats.length];
    const hasCode = i === 1;
    const lines = [
      '---',
      `title: 测试文章标题${i}号`,
      `date: 2026-12-0${i} 10:00:00`,
      `categories: ["${cat}"]`,
      `tags: [Hexo, 阅读]`,
      `description: 这是第 ${i} 篇文章的测试简介，用来验证导读与卡片摘要。`,
      ...(i === 3 ? ['comments: false'] : []),
      ...(i % 3 === 1 ? [`cover: https://picsum.photos/seed/bookshelf${i}/640/360`] : []),
      '---',
      '',
      `正文第 ${i} 段。夜幕降临，灯火初上，适合安静地读几页书。<img src="https://picsum.photos/seed/inbody${i}/800/450" alt="">`,
      '',
      hasCode ? '```js\nfunction greet(name) {\n  return "你好，" + name;\n}\n```\n' : '第二段文字，用于测试目录、摘要与版式。\n'
    ];
    fs.writeFileSync(path.join(dir, 'source/_posts', `post-${i}.md`), lines.join('\n'), 'utf8');
  }

  const pages = [
    ['tags', 'layout: tags\ntitle: 标签'],
    ['links', 'layout: links\ntitle: 友情链接'],
    ['search', 'layout: search\ntitle: 搜索'],
    ['about', 'layout: about\ntitle: 关于'],
    ['fcircle', 'layout: moments\ntitle: 朋友圈']
  ];
  for (const [slug, fm] of pages) {
    fs.mkdirSync(path.join(dir, 'source', slug), { recursive: true });
    fs.writeFileSync(path.join(dir, 'source', slug, 'index.md'), `---\n${fm}\n---\n\n页面正文。\n`, 'utf8');
  }

  copyTheme(path.join(dir, 'themes/bookshelf'));
  return dir;
}

async function buildSite(dir) {
  hexo = new Hexo(dir, { _: ['generate'], silent: true });
  await hexo.init();
  // bail: true —— 任何路由渲染错误直接抛出，不被流错误处理静默吞掉
  await hexo.call('generate', { force: true, bail: true });
  await hexo.exit();
  hexo = null;
}

function readPub(dir, rel) {
  const p = path.join(dir, 'public', rel);
  assert.ok(fs.existsSync(p), `缺少生成文件：${rel}`);
  return fs.readFileSync(p, 'utf8');
}

function assertCommonHealth(dir, label) {
  const pubDir = path.join(dir, 'public');
  const htmlFiles = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) htmlFiles.push(p);
    }
  })(pubDir);

  assert.ok(htmlFiles.length >= 15, `${label}: 生成 HTML 页面过少（${htmlFiles.length}）`);
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, 'utf8');
    const rel = path.relative(pubDir, f);
    assert.ok(html.length > 1000, `${label}: ${rel} 内容异常短（${html.length} 字节）`);
    assert.ok(html.includes('<header class="header pc mobile top-header">'), `${label}: ${rel} 缺少顶部导航 header`);
    assert.equal((html.match(/\/style\/custom\.css\?v=/g) || []).length, 1, `${label}: ${rel} custom.css 链接必须恰好出现一次`);
    assert.equal((html.match(/\/js\/widget-loader\.js\?v=/g) || []).length, 1, `${label}: ${rel} widget-loader.js 必须恰好出现一次`);
    assert.ok(html.indexOf('/style/site-width.css') < html.indexOf('/style/custom.css'), `${label}: ${rel} custom.css 应在主题样式之后`);
    const scriptSrcs = [...html.matchAll(/<script\b[^>]*>/g)].map(m => (m[0].match(/\ssrc="([^"]*)"/) || [])[1]).filter(Boolean);
    assert.equal(scriptSrcs.filter(u => u.includes('/js/flink.js')).length, 0, `${label}: ${rel} 不应直接硬编码 flink.js script 标签`);
    assert.equal(scriptSrcs.filter(u => u.includes('/js/sider-follow.js')).length, 0, `${label}: ${rel} 不应直接硬编码 sider-follow.js script 标签`);
    for (const bad of ['/wp-json/vtheme', 'ajax_object', 'admin-ajax.php', 'liublog.cn', '229693666', 'users_can_register']) {
      assert.ok(!html.includes(bad), `${label}: ${rel} 不应包含残留/私人信息 ${bad}`);
    }
  }
  assert.equal(fs.statSync(path.join(pubDir, 'style/custom.css')).size, 0, `${label}: public/style/custom.css 必须为 0 字节`);
  assert.ok(!fs.readFileSync(path.join(pubDir, 'style/style.css'), 'utf8').includes('.header.pc.header-hidden'), `${label}: style.css 不应再含导航隐藏规则`);
  return htmlFiles;
}

try {
  console.log('[Scenario A] 新站长纯净默认安装 + 覆盖 inject 数组');
  const siteA = writeFixtureSite('fresh-default', {}, {
    inject: {
      head: ['<meta name="user-inject-test" content="ok">'],
      bottom: ['<script src="/js/user-extra-test.js?v={{asset_version}}" defer></script>']
    }
  });
  const tA = Date.now();
  await buildSite(siteA);
  console.log(`  生成耗时 ${((Date.now() - tA) / 1000).toFixed(2)}s`);
  assertCommonHealth(siteA, 'A');

  const homeA = readPub(siteA, 'index.html');
  // 默认菜单只有首页与文章归档（均无 404），Logo 留空显示文字站名
  assert.ok(homeA.includes('class="logo"'), 'A: 缺少 Logo 容器');
  assert.ok(/class="logo"[^>]*>\s*测试书屋\s*</.test(homeA), 'A: site_logo 留空时应渲染文字站名「测试书屋」');
  assert.ok(!homeA.includes('/categories/民俗传说/'), 'A: 不应出现旧默认个人分类菜单');
  // 轮播空配置自动取最新真实文章，链接指向真实生成的文章路径而非假 /articles/ 链接
  assert.ok(homeA.includes('swiper-slide'), 'A: 自动轮播应渲染 swiper-slide');
  assert.ok(!homeA.includes('href="/articles/'), 'A: 不应出现预设假文章链接 /articles/');
  // 默认广告位代码留空：即使 _enable 默认 true 也不输出任何广告容器
  assert.ok(!homeA.includes('vt-theme-ad'), 'A: 默认广告代码留空时不应输出广告容器');
  assert.ok(!readPub(siteA, '2026/12/01/post-1/index.html').includes('vt-theme-ad'), 'A: 文章页默认也不应输出广告容器');
  // 首页友链为空时整块隐藏
  assert.ok(!homeA.includes('main-container links'), 'A: links_data 为空时不应输出空友链板块');
  // 覆盖 inject.head / inject.bottom 后：用户内容生效，且主题资源未被挤掉
  assert.ok(homeA.includes('<meta name="user-inject-test" content="ok">'), 'A: 用户 inject.head 未输出');
  assert.ok(homeA.includes('/js/user-extra-test.js?v=it1'), 'A: 用户 inject.bottom 未输出或 asset_version 占位符未替换');
  // Prism 按需：第 1 篇含代码块页面加载，普通文章不加载
  const codeHtml = readPub(siteA, '2026/12/01/post-1/index.html');
  assert.ok(codeHtml.includes('<pre'), 'A: 代码测试文章应有 <pre>');
  assert.ok(codeHtml.includes('/lib/prism/'), 'A: 含代码文章应加载 Prism 资源');
  const plainHtml = readPub(siteA, '2026/12/02/post-2/index.html');
  assert.ok(!plainHtml.includes('/lib/prism/'), 'A: 无代码文章不应加载 Prism 资源');
  // 友情链接页：Beacon 未开时不输出友链申请空块
  const linksHtml = readPub(siteA, 'links/index.html');
  assert.ok(!linksHtml.includes('data-friend-apply'), 'A: 未开启 Beacon 时不应输出友链申请表单');
  // 朋友圈页：Beacon 未开时给出友好提示而非空容器
  const fcHtml = readPub(siteA, 'fcircle/index.html');
  assert.ok(fcHtml.includes('朋友圈功能依赖 Beacon 服务'), 'A: 未开启 Beacon 时朋友圈页应给出配置提示');
  // 404 页面与搜索索引
  assert.ok(readPub(siteA, '404.html').length > 1000, 'A: 404.html 应正常生成');
  assert.ok(Array.isArray(JSON.parse(readPub(siteA, 'search-meta.json'))), 'A: search-meta.json 应为数组');
  // 同时运行产物级冒烟门禁脚本，确保 test:smoke 工具与当前版本产物兼容
  try {
    execFileSync(process.execPath, [path.join(themeRoot, 'build/smoke-test.mjs'), '--site', siteA], { stdio: 'pipe' });
    console.log('  ✓ 产物冒烟脚本 smoke-test.mjs 通过');
  } catch (e) {
    console.error(String(e.stdout || ''), String(e.stderr || ''));
    throw new Error('产物冒烟脚本 smoke-test.mjs 失败：' + (e.message || ''));
  }
  console.log('  ✓ Scenario A 通过');

  console.log('[Scenario B] 站长局部覆盖 _config.bookshelf.yml');
  const siteB = writeFixtureSite('override-tw', {
    per_page: 5
  }, {
    comment_provider: 'twikoo',
    twikoo: {
      enable: true,
      env_id: 'https://twikoo.example.com'
    },
    site_logo: '/images/custom-logo.png',
    menu: [
      { title: '首页', url: '/' },
      { title: '友链', url: '/links/' }
    ],
    user_card: {
      enable: false
    }
  });
  await buildSite(siteB);
  assertCommonHealth(siteB, 'B');

  const homeB = readPub(siteB, 'index.html');
  assert.ok(homeB.includes('/images/custom-logo.png'), 'B: 自定义 site_logo 未生效');
  assert.ok(!homeB.includes('href="/archives/"') || !homeB.includes('>文章归档<'), 'B: 覆盖 menu 数组后旧归档项不应残留');
  const postB = readPub(siteB, '2026/12/01/post-1/index.html');
  assert.ok(postB.includes('/lib/twikoo/twikoo.min.js'), 'B: 开启 Twikoo 后应加载默认合并保留的 twikoo.js 路径');
  assert.ok(!postB.includes('data-friend-apply'), 'B: 文章页不应输出友链申请');
  assert.ok(postB.includes('id="tcomment"'), 'B: 开启 Twikoo 后普通文章应输出评论区容器');
  const post3B = readPub(siteB, '2026/12/03/post-3/index.html');
  assert.ok(!post3B.includes('id="tcomment"'), 'B: front-matter comments: false 的文章不应输出评论区');
  console.log('  ✓ Scenario B 通过');

  console.log('[Scenario C] 首页友链：本地 link.yml + 数量/副标题/头像 + 专用样式');
  const siteC = writeFixtureSite('home-links-yml', {}, {
    sections: {
      links: {
        subtitle: '新站友情链接副标题',
        num: 3,
        avatar: true
      }
    }
  });
  fs.mkdirSync(path.join(siteC, 'source/_data'), { recursive: true });
  fs.writeFileSync(path.join(siteC, 'source/_data/link.yml'), yaml.dump([
    {
      class_name: '朋友们',
      class_desc: '测试分组',
      link_list: [
        { name: '友链甲', link: 'https://a.example.com', avatar: '/images/avatar-default.svg', descr: '甲说明' },
        { name: '友链乙', link: 'https://b.example.com', avatar: 'https://b.example.com/favicon.ico', descr: '乙说明' }
      ]
    },
    {
      class_name: '更多朋友',
      link_list: [
        { name: '友链丙', link: 'https://c.example.com', avatar: '', descr: '' },
        { name: '友链丁', link: 'https://d.example.com', avatar: '', descr: '' }
      ]
    }
  ], { lineWidth: 200 }), 'utf8');
  await buildSite(siteC);
  assertCommonHealth(siteC, 'C');

  const homeC = readPub(siteC, 'index.html');
  assert.ok(homeC.includes('main-container links'), 'C: 应输出首页友链板块');
  assert.ok(homeC.includes('/style/home-links.css?v=it1'), 'C: 首页应加载 home-links.css');
  assert.ok(!readPub(siteC, '2026/12/01/post-1/index.html').includes('/style/home-links.css'), 'C: 文章页不应加载 home-links.css');
  const linksBlockC = (homeC.match(/<ul id="links-home"[\s\S]*?<\/ul>/) || [''])[0];
  assert.equal((linksBlockC.match(/<li>/g) || []).length, 3, 'C: num=3 应只输出 3 条友链');
  assert.ok(linksBlockC.includes('友链甲') && linksBlockC.includes('友链乙') && linksBlockC.includes('友链丙'), 'C: 应按顺序输出本地 link.yml 前 3 条');
  assert.ok(!linksBlockC.includes('友链丁'), 'C: 超出 num 的友链不应出现在首页');
  assert.ok(linksBlockC.includes('/images/avatar-default.svg'), 'C: 应保留 link.yml 指定的头像');
  assert.ok(linksBlockC.includes('src="/images/link.png"'), 'C: 未填头像时应回退默认图标');
  assert.ok(homeC.includes('新站友情链接副标题'), 'C: 副标题配置未生效');
  assert.ok(homeC.includes('class="linksub"') && homeC.includes('class="suburl"'), 'C: 标题栏应输出副标题与「更多」按钮');
  assert.ok(homeC.includes('href="/links/"') && homeC.includes('suburl-icon'), 'C: 「更多」应指向存在的 /links/ 页');
  assert.ok(fs.existsSync(path.join(siteC, 'public/images/24h.webp')), 'C: 24h 贴纸应随主题发布到 public/images/');
  assert.ok(readPub(siteC, 'links/index.html').includes('友链丁'), 'C: /links/ 页仍应展示完整 link.yml 数据');
  console.log('  ✓ Scenario C 通过');

  console.log('[Scenario D] 首页友链：单独添加 items + 关闭头像 + 无副标题/无更多');
  const siteD = writeFixtureSite('home-links-items', {}, {
    sections: {
      links: {
        subtitle: '',
        num: 2,
        avatar: false,
        more_link: '/not-exist-page/',
        items: [
          { name: '单独甲', url: 'https://one.example.com', description: '单独说明', image: '/images/avatar-default.svg' },
          { name: '单独乙', url: 'https://two.example.com' },
          { name: '单独丙', url: 'https://three.example.com' }
        ]
      }
    }
  });
  await buildSite(siteD);
  assertCommonHealth(siteD, 'D');

  const homeD = readPub(siteD, 'index.html');
  const linksBlockD = (homeD.match(/<ul id="links-home"[\s\S]*?<\/ul>/) || [''])[0];
  assert.ok(homeD.includes('main-container links'), 'D: items 非空应输出首页友链');
  assert.ok(homeD.includes('links-no-avatar'), 'D: avatar=false 应输出 links-no-avatar 类');
  assert.ok(linksBlockD.includes('单独甲') && linksBlockD.includes('单独乙'), 'D: 应输出单独添加的友链');
  assert.ok(!linksBlockD.includes('单独丙'), 'D: num=2 应截断到前 2 条');
  assert.ok(!/<img\b/i.test(linksBlockD), 'D: avatar=false 时不应输出头像 img');
  assert.ok(!homeD.includes('class="linksub"'), 'D: 副标题留空时不应输出 linksub');
  assert.ok(!homeD.includes('class="suburl"'), 'D: more_link 指向不存在的站内页面时应自动隐藏「更多」');
  console.log('  ✓ Scenario D 通过');

  console.log('[Scenario E] 首页友链：旧版 links_data 兼容回退');
  const siteE = writeFixtureSite('home-links-legacy', {}, {
    links_data: [
      { name: '旧版友链', url: 'https://legacy.example.com', description: '旧说明', image: '/images/link.png', target: '_blank' }
    ]
  });
  await buildSite(siteE);
  assertCommonHealth(siteE, 'E');
  const homeE = readPub(siteE, 'index.html');
  const linksBlockE = (homeE.match(/<ul id="links-home"[\s\S]*?<\/ul>/) || [''])[0];
  assert.ok(linksBlockE.includes('旧版友链'), 'E: 无 items/link.yml 时应回退旧版 links_data');
  assert.ok(linksBlockE.includes('href="https://legacy.example.com"'), 'E: 旧版 links_data 的链接地址应正确输出');
  console.log('  ✓ Scenario E 通过');

  console.log('[Scenario F] 广告位：单码双端共用 / 分端 / 仅桌面 / 临时关闭');
  const siteF = writeFixtureSite('ads-slots', {}, {
    // 分端：移动与桌面各一份
    ad_header_code: '<span class="ad-head-m">HEAD-M</span>',
    ad_header_code_pc: '<span class="ad-head-pc">HEAD-PC</span>',
    // 仅 PC：只填 _code_pc，不填 _code
    ad_footer_code_pc: '<span class="ad-foot-pc">FOOT-PC-ONLY</span>',
    // 单份代码：两端共用，只输出一次
    ad_sidebar_code: '<span class="ad-side-once">SIDE-ONCE</span>',
    ad_single_top_code: '<span class="ad-top-once">TOP-ONCE</span>',
    // 填了代码但显式关闭
    ad_single_bottom_enable: false,
    ad_single_bottom_code: '<span class="ad-bottom-off">BOTTOM-OFF</span>'
  });
  await buildSite(siteF);
  assertCommonHealth(siteF, 'F');

  const homeF = readPub(siteF, 'index.html');
  const headerAdF = (homeF.match(/<div class="vt-theme-ad ad-ad_header">[\s\S]*?<\/div><\/div>/) || [''])[0];
  assert.ok(headerAdF.includes('ad-mobile') && headerAdF.includes('HEAD-M'), 'F: 分端时移动代码应输出在 .ad-mobile');
  assert.ok(headerAdF.includes('ad-pc') && headerAdF.includes('HEAD-PC'), 'F: 分端时桌面代码应输出在 .ad-pc');
  const footerAdF = (homeF.match(/<div class="vt-theme-ad ad-ad_footer">[\s\S]*?<\/div><\/div>/) || [''])[0];
  assert.ok(footerAdF.includes('ad-pc') && footerAdF.includes('FOOT-PC-ONLY'), 'F: 只填 _code_pc 应在 .ad-pc 输出');
  assert.ok(!footerAdF.includes('ad-mobile') && !footerAdF.includes('ad-both'), 'F: 只填 _code_pc 时移动端不应输出广告内容');
  const sidebarAdF = (homeF.match(/<div class="vt-theme-ad ad-ad_sidebar">[\s\S]*?<\/div><\/div>/) || [''])[0];
  assert.ok(sidebarAdF.includes('ad-both') && sidebarAdF.includes('SIDE-ONCE'), 'F: 单份代码应输出在 .ad-both（两端共用）');
  assert.equal((homeF.match(/SIDE-ONCE/g) || []).length, 1, 'F: 单份代码只应输出一次，避免重复触发广告脚本');
  assert.ok(!homeF.includes('TOP-ONCE'), 'F: 文章正文顶部广告不应出现在首页');

  const postF = readPub(siteF, '2026/12/01/post-1/index.html');
  assert.ok(postF.includes('TOP-ONCE'), 'F: 文章正文顶部广告应在文章页输出');
  assert.ok(!postF.includes('BOTTOM-OFF'), 'F: 广告位 _enable: false 时不应输出代码');
  const cssF = fs.readFileSync(path.join(siteF, 'public/style/style.css'), 'utf8');
  assert.ok(cssF.includes('.vt-theme-ad .ad-both'), 'F: 广告设备样式应作用于 .vt-theme-ad 内部（.ad-both）');
  assert.ok(!/\.vt-theme-ad\.ad-ad_sidebar\s+\.ad-pc\s*\{\s*display:\s*none/.test(cssF), 'F: 不应再有强制隐藏侧栏桌面广告的规则');
  console.log('  ✓ Scenario F 通过');

  console.log('\n集成测试全部通过（六个隔离 Hexo 站点真实渲染验证成功）。');
} catch (err) {
  console.error('\n集成测试失败：', err && err.stack ? err.stack : err);
  process.exitCode = 1;
} finally {
  if (hexo) {
    try { await hexo.exit(); } catch (e) { /* ignore */ }
  }
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (e) { console.warn('清理临时目录失败：' + e.message); }
}
