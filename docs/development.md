# BookShelf 开发与架构规范

这份文档写给主题维护者与贡献者，目标是保持主题像 Butterfly 一样：**结构清晰、约定唯一、升级稳定、有自动化质量门禁**。

## 一、目录结构

```
bookshelf/
├── _config.yml                     # 面向所有站长的通用默认配置（严禁放个人/演示私有数据）
├── _config.bookshelf.example.yml   # 供站长复制到站点根目录的配置模板
├── package.json                    # 元数据与 npm scripts（版本号唯一来源）
├── CHANGELOG.md                    # 更新日志
├── LICENSE                         # GPL-2.0
├── build/
│   ├── build.mjs                   # 零依赖前端 ESM 打包脚本（src/ -> source/js/index.js）
│   ├── lint.mjs                    # 静态质量门禁（npm run lint）
│   └── smoke-test.mjs              # 针对已生成站点 public/ 的产物冒烟检查（可选工具）
├── test/
│   └── integration.mjs             # 隔离 Hexo 站点真实生成集成测试（不碰宿主站点）
├── .github/workflows/ci.yml        # GitHub Actions CI（Node 20/22 矩阵）
├── scripts/                        # Hexo 服务端脚本（必须扁平，仅放顶层 .js 文件！）
│   ├── helpers.js                  # 模板 helper：vt_get_config / vt_bool / vt_t / 菜单 / 面包屑 / vt_theme_version 等
│   ├── inject.js                   # vt_inject() 自定义代码注入（含 {{asset_version}} 替换）
│   ├── post-cache.js               # 构建级文章列表排序缓存（before_generate priority 1 清空，返回副本防洗牌污染）
│   ├── post-html.js                # 唯一 after_post_render（priority 9）：图片 lazy/alt、H2 序号拆分、导语 class、俗语徽标
│   ├── modified.js                 # SEO dateModified 修正（优先 front-matter updated/lastmod）
│   ├── home-gen.js                 # 首页分页增强（默认参数下委托原生 hexo-generator-index）
│   ├── home-plan.js                # 首页板块文章统一分配与去重（vt_home_plan）
│   ├── flink-remote.js             # 友链本地/远程加载、TTL 缓存、URL 安全过滤（vt_flink_data）
│   ├── post-views.js               # 阅读量多平台配置计算
│   ├── search-index.js             # 生成 /search-meta.json（补充封面/分类/标签元数据）
│   ├── random-posts.js             # 生成 /random-posts.json
│   └── 404-generator.js            # 生成 /404.html
├── layout/                         # EJS 模板（页面模板 + _partial/ 公共片段 + _partial/widgets 小工具 + _partial/home 首页块）
├── languages/
│   └── zh-CN.yml                   # 扁平 msgid 词条，供 vt_t() 精确读取（英文原词即 key）
├── src/                            # 前端主包唯一源码（ES Module）
│   ├── index.js                    # 主入口（只导入主题通用交互，不引入任何 WP 登录/收藏/后端代码）
│   ├── single.js                   # 文章页交互（分享海报、打赏、目录）
│   └── ...                         # header、dark-mode、swiper、lazy-load 等模块
└── source/                         # Hexo 原样拷贝到站点 public 根目录的静态资源
    ├── images/                     # 通用图片资产（Logo/头像等个人图片虽保留兼容路径，但不再是通用默认值）
    ├── js/                         # 直接输出到 /js/：index.js（打包产物，勿手改）、widget-loader.js 及按需小脚本
    ├── lib/                        # 内置第三方库：fontawesome、swiper、prism、twikoo、qrcode、html2canvas
    └── style/                      # 唯一样式真源：style.css、bookshelf-extra.css、site-width.css 等；custom.css 恒为 0 字节
```

## 二、铁律（Single Source of Truth & 使用者契约）

1. **配置隔离**：主题 `_config.yml` 只放干净通用默认值。不得写入开发者私人域名（如 `liublog.cn`）、私人 QQ、个人 Logo/头像路径、个人分类菜单或指向开发者的外链服务默认值。开发者个人站点配置放站点根目录 `_config.bookshelf.yml`。
2. **`custom.css` 恒为 0 字节**：`source/style/custom.css` 是留给站长的扩展入口，由 `header.ejs` 在 `site-width.css` 之后加载。主题开发者的任何规则都必须放进对应职责的 CSS 文件（如通用规则进 `style.css`、版式与增强进 `bookshelf-extra.css`、版心覆盖进 `site-width.css`）。`npm run lint` 强制检查 0 字节。
3. **JS 单一源码**：打包主包只改 `src/`，改完运行 `npm run build` 生成 `source/js/index.js`；CI 的 `lint` 会执行 `build:check` 防止只改产物不改源码。
4. **CSS 无双源目录**：不要新建 `source/style/src` 或恢复合并脚本——直接在 `source/style/*.css` 修改，且加载顺序由 `header.ejs` 显式管理（`site-width.css` 最后覆盖宽度，`custom.css` 在其后）。
5. **`scripts/` 扁平纯 `.js`**：Hexo 对 `scripts/` 内每个直接条目执行 `readFile` 并当 JS 执行，子目录/非 JS 文件会导致 `Script load failed`。需要被复用的非入口模块放在 `scripts/` 之外用 `require('../xxx')` 引入。`lint` 强制检查此约束。
6. **不覆盖全局生态**：不覆盖 Hexo 内置 `__()`（主题翻译用 `vt_t()`），不覆盖内置 generator 除非保留原生成器委托回退（参考 `home-gen.js`）。
7. **按需与去重加载**：组件模板只输出 DOM 与 `data-*`；需要的小部件脚本统一交给 `source/js/widget-loader.js` 判断加载并去重。新增重库（>50KB）不要塞进 `index.js` 或全局 `<head>`，优先点击时按需注入。
8. **外部服务安全默认值**：Twikoo、Beacon、zan、远程友链默认全部 `enable: false` 且服务地址为空，开启时必须显式填地址，绝不向预设第三方域名发请求。

## 三、Hexo 生命周期与构建管道

- `_config.bookshelf.yml` 由 Hexo 原生 `load_theme_config.js` 在 `init()` 阶段深度合并进 `theme.config`，早于所有 `before_generate`。
- `before_generate`：清空 `post-cache.js` 构建缓存、刷新远程友链数据、同步文章修改时间映射。
- 模板渲染期间：调用 `vt_posts_cached()` 获取排序副本（模板洗牌不影响缓存）；`vt_home_plan()` 统一分配首页各板块文章避免重复曝光。
- `after_post_render`：合并为 `scripts/post-html.js` 单一入口（priority 9），内部严格按固定顺序执行（alt/lazy → H2 数字前缀 → 导语 → 俗语徽标），避免过滤器间顺序不确定。

## 四、本地开发与测试命令

在主题目录执行（若不在 Hexo 站点内，需设置 `HEXO_SITE_ROOT` 指向装有 `hexo`、`ejs`、`js-yaml` 及标准生成器插件的站点目录）：

```bash
npm run build          # src/ -> source/js/index.js
npm run build:check    # 校验 bundle 是否最新（CI 必跑）
npm run lint           # 静态门禁：目录约束、语法、EJS/YAML、custom.css、引用完整性、WP 死代码与私人信息扫描
npm run test:integration  # 在系统临时目录创建两个全新 Hexo 站点跑真实 hexo generate 并断言 HTML
npm test               # lint + test:integration（提交前必跑）
npm run test:smoke     # 可选：对已存在的 Hexo public/ 目录做冒烟检查
```

### 集成测试覆盖的场景

`test/integration.mjs` 把主题复制到 OS 临时目录的 `themes/bookshelf`（不软链、不读写开发者的博客），分别验证：
- **场景 A（纯净默认）**：不传个人配置、仅覆盖 `inject` 数组 → 检查导航固定无 `header-hidden`、`custom.css` 唯一且在主题样式后且 0 字节、覆盖 `inject` 后主题脚本依然完好、轮播自动回退真实文章链接、默认菜单零 404、无 `liublog.cn`/QQ/假 `/articles/` 链接、Prism 仅代码页加载、无代码页不加载、未开 Beacon 时友链申请与朋友圈有合理表现、404 与 `search-meta.json` 正常生成。
- **场景 B（局部覆盖）**：只改 `twikoo.enable`/`env_id` 而不写 `js`/`lang` → 验证深度合并保留 `twikoo.js` 默认值并输出 SDK；覆盖 `menu` 数组整体替换；关闭 `user_card` 不影响其他配置合并。

## 五、发版流程（Release Checklist）

1. 更新 `package.json` 的 `version`（语义化版本：不兼容变更升主版本）。**页脚版本号由 `vt_theme_version()` 自动读取 `package.json`**，不需要改任何 EJS。
2. 在 `CHANGELOG.md` 顶部新增对应版本小节，写清变更与迁移提示。
3. 同步更新 `_config.bookshelf.example.yml` 与相关文档（如有新增/废弃配置）。
4. 本地执行 `npm test` 全部通过。
5. 提交并打标签推送：
   ```bash
   git add -A
   git commit -m "chore(release): vX.Y.Z ..."
   git tag vX.Y.Z
   git push origin main --tags
   ```
6. 到 GitHub Releases（可选）基于标签发布 Release Notes。CI 会在每次 push 时自动运行。
