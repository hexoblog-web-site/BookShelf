# 更新日志（Changelog）

本文件记录 BookShelf 主题的重要变更。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循语义化版本。

## [1.8.3] - 2026-12-31

这是面向「多站长分发使用」的一次架构与工程化大版本更新，修复了单站转写遗留的个人配置耦合与 WordPress 死代码问题。

### 重大变更（Breaking Changes，从 1.x 升级请阅读 `docs/migration-1.8.md`）

- **移除整套 WordPress 后端死代码**：删除 `login.ejs`、登录/注册/原生评论弹窗、`starInit` 收藏按钮与收藏接口请求、`Notyf` 弹窗库、`window.__` 前端字典、`ajax_object` 补丁、`home.js`（请求 `/wp-json/vtheme/v1/...`）等；`comments.ejs` 只保留 Twikoo 输出逻辑。
- **默认 `_config.yml` 彻底去个人化**：不再预置开发者的分类菜单、文章链接轮播、手写导读条目、站群友链、QQ 号、个人 Logo/头像/二维码、品牌水印封面图、个人 SEO 分类描述与广告 HTML。现有站点请使用 `_config.bookshelf.yml` 覆盖（详见迁移指南）。
- **主题自身资源不再依赖 `inject`**：`custom.css` 改为由 `header.ejs` 在所有主题样式之后直接加载；`flink.js` 与 `sider-follow.js` 移入 `widget-loader.js` 按页面 DOM 按需加载；`inject.head` / `inject.bottom` 默认改为 `[]`，仅作为用户扩展入口（站长覆盖 `inject` 不再弄坏主题脚本）。
- **i18n 不再覆盖 Hexo 内置 `__()`**：改用独立的 `vt_t()` 读取语言包，避免干扰第三方插件的 i18n；`languages/zh-CN.yml` 改为标准扁平结构并剔除未使用的 WP 词条。
- **默认前端/配置基线调整**：`posts_per_page` 默认 `0`（跟随站点 `per_page`）；`flink.apply` 默认 `false`（需 Beacon 服务）；`zan.server` / `beacon.server` / `flink_remote.url` 默认留空，开启时必须显式填写，绝不请求预设第三方域名。

### 新增

- **首页友情链接板块重构（版式对标 itlaoli `.link-box`）**：蓝色竖条标题 + 副标题 + 右上角「24h 营业」小动物贴纸（`source/images/24h.webp`）+「更多 ⊕」按钮 + 细线分隔 + favicon 文字列表，圆角与阴影统一走主题全局变量 `--vt-border-radius`；深色模式与 ≤1023px 自动隐藏贴纸。
- **首页友链数据源统一**：与 `/links/` 页共用 `vt_flink_data()`，优先读取本地 `source/_data/link.yml` 或远程 `flink_remote.url`（远程现在同时支持 JSON 与 YAML），并支持在 `sections.links.items` 中单独添加友链地址；旧版 `links_data` 保留为兼容回退。
- **首页友链可调项**：主题 `_config.yml` 的 `sections.links` 新增 `subtitle` / `num`（显示条数，0 = 全部）/ `avatar`（是否显示图标）/ `more_text` / `more_link` / `items`。
- **开箱即用的首页轮播兜底**：`slider_auto_latest: true`（默认）且 `slider_items` 为空时，自动取最新 6 篇真实文章作为轮播，链接永不 404；打赏二维码 `qrcode_items` 为空时自动隐藏打赏按钮。
- **外部服务守卫**：友链申请表单仅在开启 Beacon 且有 `server` 时渲染；朋友圈页未开启 Beacon 时显示友好配置提示而非空白容器。
- **通用默认视觉资产**：新增无品牌信息的 `source/images/avatar-default.svg` 通用头像；Logo 留空时显示文字站名，夜间 Logo 留空时自动复用日间 Logo；分享海报无 Logo 时显示站名文字。
- **页脚自动化**：`footer_copyright` 留空自动生成 `© 年份 站点标题`；页脚主题版本号直接读取 `package.json`（`vt_theme_version()`），不再手写维护。
- **前端与模板治理（延续并纳入正式发布）**：
  - 单一 JS 源码与零依赖构建：`src/` 为源码，通过 `npm run build`（`build/build.mjs`）生成 `source/js/index.js`，支持 `npm run build:check` 校验同步；移除旧的 `source/js/src` 与 CSS `source/style/src` 双源目录。
  - `after_post_render` 多个过滤器合并为单一 `post-html.js`（priority 9），维持原执行顺序；构建级 `post-cache.js` 避免模板重复排序全站文章。
  - CSS 规范统一与 `custom.css` 0 字节契约恢复：字体、字号、字距、间距、图标间距变量收口，正文链接字号与 `h5` 字号修正。
  - Prism 仅含 `<pre>` 的文章加载；Swiper 仅首页加载；海报库 `qrcode.js` / `html2canvas.js` 点击生成海报时再加载；`widget-loader.js` 杜绝热评/最新评论脚本重复注入。
  - SEO `dateModified` 优先读取 front-matter `updated`/`lastmod`；远程友链支持 TTL 缓存与离线回退，缓存写入 `node_modules/.cache/bookshelf/` 不污染站点目录。
- **工程化与质量门禁**：
  - `build/lint.mjs`（`npm run lint`）：校验 `scripts/` 扁平约束、JS 语法、EJS 编译、YAML、bundle 同步、`custom.css` 0 字节、partial 与默认图片引用完整性、WP 死代码与去个人化检查。
  - `test/integration.mjs`（`npm run test:integration`）：在系统临时目录创建隔离 Hexo 站点执行真实生成，覆盖纯净默认安装、覆盖 `inject` 回归、Twikoo/局部配置深度合并、首页友链多数据源与广告位分端渲染，不触碰开发者本机站点。
  - GitHub Actions CI（`.github/workflows/ci.yml`）：Node 20/22 矩阵在每次推送和 PR 上自动执行 Lint 与隔离 Hexo 生成测试。
- **站长文档体系**：新增 `_config.bookshelf.example.yml`、配置参考（`docs/configuration.md`）、升级迁移指南（`docs/migration-1.8.md`）、FAQ（`docs/faq.md`）、开发规范（`docs/development.md`）以及 5 个数据页示例文件（`docs/examples/`）。

### 修复与改进

- **广告位对站长更友好**：
  - 修复只填 `<位置>_code` 时桌面端不显示（此前桌面只显示 `_code_pc`，未填则整块空白）；现在单份代码两端共用且只输出一次，不重复触发广告脚本。
  - 修复侧边栏 `_code_pc` 永远不生效（此前 CSS 强制 `.ad-ad_sidebar .ad-pc { display: none }`，桌面端反而显示移动端代码）。
  - 支持仅桌面端投放：只填 `<位置>_code_pc`、不填 `<位置>_code` 即可，移动端不输出广告内容。
  - `ad_*_enable` 默认改为 `true`：填码即生效；设 `false` 可临时关闭某位置（此前需同时改两个键，漏改会静默不显示）。
  - 广告设备样式收窄为 `.vt-theme-ad .ad-*` 作用域，避免与页面其它 `.ad-pc`/`.ad-mobile` 类冲突。
  - `_config.bookshelf.example.yml` 增加完整广告段，`docs/configuration.md` 补充 5 个位置对照表、分端规则与示例。

## [1.8.2] 及更早

详见 Git 提交历史。
