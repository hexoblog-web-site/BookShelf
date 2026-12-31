# BookShelf（书架）

一款优雅、克制、适合长文阅读的 Hexo 博客主题。源自 WordPress 主题 Mirage / vtheme 的 Hexo 转写版，现已彻底剥离 WordPress 后端依赖并持续独立演进。

[![CI](https://github.com/hexoblog-web-site/BookShelf/actions/workflows/ci.yml/badge.svg)](https://github.com/hexoblog-web-site/BookShelf/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/tag/hexoblog-web-site/BookShelf?label=version&color=f45d1d)](https://github.com/hexoblog-web-site/BookShelf/tags)
![Hexo](https://img.shields.io/badge/Hexo-8.x-0E83CD?logo=hexo&logoColor=white)
![License](https://img.shields.io/badge/license-GPL--2.0-blue)

- 仓库地址：https://github.com/hexoblog-web-site/BookShelf
- 演示站点：https://www.liublog.cn

---

## 特性

- **阅读优先的排版**：宽松舒适的正文行高与留白、面包屑导航、文章目录 TOC、上下篇导航、相关文章推荐、版权说明。
- **精致的首页编排**：轮播（支持自动取最新文章）、公告栏、精选导读、图文封面墙、分类卡片、友链小工具，板块顺序、开关、翻页隐藏均可配置。
- **深浅双色与个性化**：手动切换或跟随系统的深色模式、主题色自定义、日间/夜间双 Logo。
- **Twikoo 评论与按需小组件**：支持自建 Twikoo 评论、列表评论数批量查询、侧栏热评与最新评论；不配置任何服务时页面干净完整。
- **开箱即用、升级省心**：
  - 默认配置零私人数据、零预置第三方外链服务，新站安装不会出现死链或陌生友链。
  - 站点根目录 `_config.bookshelf.yml` 原生深度覆盖，主题目录 `git pull` 升级不覆盖你的配置。
  - `custom.css` 留空作为使用者入口，主题自身脚本与样式完全由核心托管。
- **性能与安全细节**：
  - Swiper 仅首页加载；Prism 仅含 `<pre>` 代码块的文章加载；分享海报库（`qrcode.js` / `html2canvas.js`）点击生成海报时才加载。
  - 小组件脚本统一由 `widget-loader.js` 按 DOM 去重加载，不会重复注入。
  - 友链远程拉取带 TTL 缓存与本地/缓存降级，离线也能正常构建；外链字段严格过滤防 XSS。
  - 导航固定吸顶不隐藏；支持键盘 `:focus-visible` 与 `prefers-reduced-motion` 无障碍减少动效。

## 关于来源

BookShelf 前身为 WordPress 主题 **Mirage v3.12.0**（vtheme.cn）的 Hexo 转写版，由 **老刘博客** 接手更名维护。自 v1.8.3 起，主题彻底移除 WordPress 会员登录、原生评论、收藏后端、Notyf 弹窗等静态站不可执行的结构，定位为原生 Hexo 主题。原项目署名与 GPL-2.0 许可证完整保留。

---

## 快速开始

### 1. 环境要求

| 依赖 | 要求 | 说明 |
|---|---|---|
| Node.js | **>= 20.19.0**（推荐 20 / 22 LTS） | Hexo 8 官方要求 |
| Hexo | **8.x** | 主题内置 404、搜索元数据索引、首页分页增强等生成器 |
| `hexo-renderer-ejs` / `hexo-renderer-marked` | 已安装 | Hexo 默认自带 |
| `hexo-generator-index` / `archive` / `category` / `tag` | 推荐安装 | Hexo 标准分页/归档/分类/标签生成器 |
| `hexo-generator-searchdb` | **使用站内搜索需安装** | 提供检索正文数据 `/search.json`（主题另自动生成 `/search-meta.json` 提供封面/摘要） |

```bash
# 如果还没安装搜索与标准生成器插件：
npm install --save hexo-generator-searchdb hexo-generator-index hexo-generator-archive hexo-generator-category hexo-generator-tag
```

### 2. 安装主题

```bash
cd 你的Hexo站点目录
git clone https://github.com/hexoblog-web-site/BookShelf.git themes/bookshelf
```

### 3. 启用主题并创建站点覆盖配置

修改**站点根目录** `_config.yml`：

```yaml
theme: bookshelf
language: zh-CN
url: https://你的域名.com          # 重要：影响 canonical、分享链接、og:image
# asset_version: '20261231'      # 可选：改动自定义前端资源时递增它可刷新浏览器缓存
# syntax_highlighter: prismjs    # 代码高亮按你站点原有设置即可
```

在**站点根目录**创建 `_config.bookshelf.yml`（不要直接修改 `themes/bookshelf/_config.yml`）：

```bash
cp themes/bookshelf/_config.bookshelf.example.yml _config.bookshelf.yml
```

Hexo 会自动将 `_config.bookshelf.yml` **深度合并**到主题 `_config.yml` 之上：嵌套对象按键合并，数组（如 `menu`）整体替换。

最少建议先改这几项：

```yaml
site_logo: ""                  # 留空显示文字站名；也可填 "/images/my-logo.png"
menu:
  - title: "首页"
    icon: "fa-solid fa-house"
    url: "/"
  - title: "文章归档"
    icon: "fa-solid fa-box-archive"
    url: "/archives/"
```

### 4. 创建需要的页面

`/`、`/archives/`、分类详情页、标签详情页、文章与分页由 Hexo 标准生成器自动产出，**无需手动建文件**。其他功能页面在站点 `source/<名称>/index.md` 中设置对应 `layout` 即可：

| 页面 | 建议路径 `source/...` | front-matter 关键项 | 数据文件（放在站点 `source/_data/`） |
|---|---|---|---|
| 标签总览 | `tags/index.md` | `layout: tags` `title: 标签` | 自动聚合全站标签 |
| 分类总览 | `categories/index.md` | `layout: categories` `title: 分类` | 自动聚合全站分类 |
| 友情链接 | `links/index.md` | `layout: links` `title: 友情链接` | `link.yml` |
| 站内搜索 | `search/index.md` | `layout: search` `title: 搜索` | 依赖 `/search.json` + `/search-meta.json` |
| 关于 | `about/index.md` | `layout: about` `title: 关于` | `about.yml` |
| 推荐 | `recommend/index.md` | `layout: recommend` `title: 推荐` | `recommend.yml` |
| 装备 | `equipment/index.md` | `layout: equipment` `title: 装备` | `equipment.yml` |
| 即刻短文 | `vignette/index.md` | `layout: vignette` `title: 即刻短文` | `vignette.yml` |

例如创建 `source/tags/index.md`：

```markdown
---
title: 标签
layout: tags
comments: false
---
```

数据驱动页面的 `source/_data/*.yml` 可以直接从主题仓库的 **`docs/examples/`** 复制：

```bash
mkdir -p source/_data
cp themes/bookshelf/docs/examples/link.yml source/_data/link.yml
cp themes/bookshelf/docs/examples/about.yml source/_data/about.yml
# 按需复制 vignette.yml / recommend.yml / equipment.yml
```

创建页面后，再把对应链接加进 `_config.bookshelf.yml` 的 `menu` 中，**避免导航出现 404**。

### 5. 开启 Twikoo 评论（可选）

主题默认关闭评论，不预设任何第三方评论服务器。部署好自建 Twikoo 后，在站点 `_config.bookshelf.yml` 写：

```yaml
comment_provider: "twikoo"
twikoo:
  enable: true
  env_id: "https://你的-twikoo-域名"   # 必须是以 http(s):// 开头的服务地址
  lang: "zh-CN"
  # js: "/lib/twikoo/twikoo.min.js"   # 默认使用主题内置 SDK，也可改成自建 CDN 地址
```

### 6. 生成与预览

```bash
hexo clean && hexo generate
hexo server
```

---

## 文章 front-matter 扩展

| 字段 | 类型 | 说明 |
|---|---|---|
| `cover` / `banner` | 字符串 | 封面图（用于列表卡片、轮播自动回退、分享海报；缺省用 `default_image`） |
| `description` | 字符串 | 摘要与 SEO description（留空自动提取正文） |
| `keywords` | 字符串/数组 | SEO 关键词 |
| `sticky` | 布尔/数字 | 置顶（列表显示「置顶」角标并优先排序） |
| `featured` | 布尔 | 推荐页 `mode: featured` 自动取文的数据源标记 |
| `views` | 数字 | 静态初始阅读量（开启阅读量接口后由接口覆盖） |
| `show_table` | 布尔 | 单篇文章是否显示 TOC 目录（默认显示，受全局 `toc_enable` 控制） |
| `full_width` | 布尔 | 文章或页面全宽显示（不显示侧栏） |
| `updated` / `lastmod` | 日期 | 优先用于 SEO `dateModified`（避免 CI 重新 clone 导致修改时间全变检出时间） |

---

## 文档导航

| 文档 | 内容 |
|---|---|
| [快速上手教程](docs/guide.md) | 面向新站长的分步操作指南与发布前检查 |
| [完整配置参考](docs/configuration.md) | 全部配置项说明、首页/侧栏板块、广告、外部服务、自定义样式方式 |
| [1.8.3 升级与迁移指南](docs/migration-1.8.md) | 从 1.x 升级必读：移除项、默认配置变更、迁移清单 |
| [常见问题 FAQ](docs/faq.md) | 菜单 404、Twikoo 不显示、搜索、缓存、深色模式等排障 |
| [开发与架构规范](docs/development.md) | 源码目录职责、单一真源约定、构建与测试、发版流程 |
| [更新日志](CHANGELOG.md) | 各版本变更记录 |

---

## 开发者与贡献

主题内置零依赖前端打包与自动化测试（测试在系统临时目录运行，不会触碰你的站点 `public/`）：

```bash
npm run build          # 从 src/ 打包生成 source/js/index.js
npm run build:check    # 检查打包产物是否与 src/ 同步
npm run lint           # 静态检查（JS/EJS/YAML、custom.css 0 字节、引用完整性、无 WP 死代码等）
npm test               # lint + 两个隔离 Hexo 站点的真实生成集成测试（需先安装 hexo 等依赖）
```

也可直接配置 `HEXO_SITE_ROOT=/path/to/hexo-site` 后运行 `node test/integration.mjs`。仓库配有 GitHub Actions CI（Node 20 / 22 矩阵），每次推送与 PR 自动执行上述检查。

## 许可证与致谢

- 本主题采用 **GPL-2.0** 开源许可证，详见 [LICENSE](LICENSE)。
- 感谢原 WordPress 主题 **Mirage / vtheme** 作者提供的设计与结构基础，以及 Hexo、Twikoo、Swiper、Font Awesome、Prism 等开源项目。
- 欢迎在 Issues 中反馈 Bug 与使用问题，也欢迎 Star 与 PR。
