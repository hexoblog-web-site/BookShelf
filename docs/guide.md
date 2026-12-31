# BookShelf 快速上手指南

只想把博客稳稳跑起来、配上自己的内容？跟着这一篇走即可。
更细的配置项查 [完整配置参考](configuration.md)，遇到报错先看 [常见问题 FAQ](faq.md)。

---

## 一、安装与最少配置

要求 Node.js >= 20.19、Hexo 8.x。

```bash
# 1. 克隆主题（放在 themes/bookshelf 下）
git clone https://github.com/hexoblog-web-site/BookShelf.git themes/bookshelf

# 2. 如果需要用站内搜索，安装 searchdb 插件
npm install --save hexo-generator-searchdb
```

修改**站点根目录** `_config.yml`：

```yaml
theme: bookshelf
language: zh-CN
title: 你的博客名
subtitle: 一句话副标题
author: 你的名字
url: https://你的域名.com
per_page: 10
```

接着把主题自带的配置示例复制到站点根目录并改名：

```bash
cp themes/bookshelf/_config.bookshelf.example.yml _config.bookshelf.yml
```

> **黄金原则**：所有主题个性化都写在站点根目录的 `_config.bookshelf.yml`，**不要直接改 `themes/bookshelf/_config.yml`**。这样以后 `git pull` 升级主题永远不会覆盖你的配置，也不会产生合并冲突。

现在运行 `hexo clean && hexo s`，打开 http://localhost:4000 就能看到完整首页：
- 顶部 Logo 未设置时显示你的文字站名，导航默认只有「首页」和「文章归档」，不会出现 404；
- 首页轮播会自动拿最新 6 篇文章展示（`slider_items` 留空时），导读、图文墙、分类卡也会自动从真实文章/分类中取内容；
- 评论、点赞、统计等外部服务默认全部关闭，不会向外发送请求。

---

## 二、最常改的几处配置（都写在 `_config.bookshelf.yml`）

### 1. Logo 与主题色

```yaml
site_logo: "/images/my-logo.png"          # 把图片放到站点 source/images/ 下
site_logo_darkness: "/images/my-logo-w.png" # 夜间 Logo，可留空复用日间 Logo
favicon: "/favicon.ico"
basic_style: "#f45d1d"
dark_mode_type: "1"                      # 0=关闭 1=手动切换 2=跟随系统
```

### 2. 导航菜单

`menu` 是数组，在 `_config.bookshelf.yml` 中书写时会**整体替换**默认菜单，所以要把所有想显示的项写全：

```yaml
menu:
  - title: "首页"
    icon: "fa-solid fa-house"
    url: "/"
  - title: "标签"
    icon: "fa-solid fa-tags"
    url: "/tags/"
  - title: "分类"
    icon: "fa-solid fa-folder-open"
    url: "/categories/"
  - title: "宝藏"
    icon: "fa-solid fa-gem"
    url: "/archives/"
    highlight: true                      # 可选：高亮显示
    children:                            # 可选：下拉子菜单
      - title: "文章归档"
        url: "/archives/"
      - title: "关于我"
        url: "/about/"
```

### 3. 站长名片、页脚社交图标与悬浮按钮

默认头像为通用 SVG，QQ、微信二维码和打赏码默认留空（留空即不显示对应按钮，避免误展示他人联系方式）。

```yaml
user_card:
  avatar: "/images/my-avatar.jpg"
  nickname: "你的名字"          # 留空用站点 author
  description: "写代码，也读闲书。" # 留空用站点 subtitle

sns_items:
  - title: "GitHub"
    image: "/images/sns-github.png"
    link: "https://github.com/yourname"

qrcode_items:
  - title: "微信打赏"
    image: "/images/reward.png"  # 配了图文章页才出现「打赏」按钮

backtop_widget:
  qq: "12345678"                 # 留空不显示 QQ 按钮
  wechat_qr: "/images/wechat.jpg" # 留空不显示微信按钮

footer_copyright: ""             # 留空自动生成 © 年份 站点标题；也可写自定义 HTML
```

### 4. 首页板块开关与顺序

统一由 `sections` 管理（书写顺序即首页板块顺序；注意数组/对象深度合并规则，`sections` 下按键合并，只需写要改的板块）：

```yaml
sections:
  slider:
    show: true
    paged_hide: true     # true = 只在首页第 1 页显示，/page/2/ 不显示
  hot:
    show: false          # 关闭某个板块
```

---

## 三、创建标签页、友链页、关于页、搜索页

在站点 `source/` 下新建目录和 `index.md`，front-matter 写 `layout`：

```bash
mkdir -p source/tags source/categories source/links source/search source/about
```

以 `source/tags/index.md` 为例：

```yaml
---
title: 标签
layout: tags
---
```

各页面与 `layout` 对应关系：
- `tags` → `/tags/`；`categories` → `/categories/`（自动聚合，无需数据文件）
- `search` → `/search/`（需 `hexo-generator-searchdb` 提供 `/search.json`）
- `links` → `/links/`（读站点 `source/_data/link.yml`）
- `about` → `/about/`（读 `about.yml`）
- `vignette` → `/vignette/`（读 `vignette.yml`）
- `recommend` → `/recommend/`（读 `recommend.yml`）
- `equipment` → `/equipment/`（读 `equipment.yml`）

**数据文件一键复制**：主题仓库的 `docs/examples/` 里已经放好了 5 份干净可跑的示例文件，复制到站点 `source/_data/` 改文字即可：

```bash
mkdir -p source/_data
cp themes/bookshelf/docs/examples/*.yml source/_data/
```

### 友链的两种来源

1. **本地文件（推荐，最简单）**：`source/_data/link.yml`（格式与 Butterfly `link.yml` 完全相同）。放好后重新 `hexo generate` 即可。
2. **远程 JSON 接口（可选）**：如果你有一套友链接口，可在 `_config.bookshelf.yml` 配置：
   ```yaml
   flink_remote:
     enable: true
     url: "https://你的接口地址/link.json"
     cache_hours: 6        # 6 小时内复用本地缓存，离线或接口挂掉自动回退缓存/本地文件
   ```

---

## 四、开启评论与互动服务（可选）

### 1. Twikoo 评论

```yaml
comment_provider: "twikoo"
twikoo:
  enable: true
  env_id: "https://你的-twikoo-地址"
```

- `env_id` 必须填 `http(s)://` 开头的服务 URL；主题会自动批量拉取列表页文章的评论数。
- 主题默认只使用 Twikoo，不再内置 WordPress 原生评论表单。

### 2. 阅读量（多平台）

支持不蒜子（无需自建）、Vercount、Waline、Umami 等：

```yaml
post_views:
  enable: true
  provider: "busuanzi"    # busuanzi | vercount | waline | umami | zan | custom
```

### 3. 点赞 / 喜欢与朋友圈（Beacon）

文章页「喜欢」计数与朋友圈页由自建 Beacon 脚本驱动；默认关闭且不指向任何预设服务器。有自建服务时填：

```yaml
beacon:
  enable: true
  server: "https://你的-beacon-域名"   # 不带尾斜杠
```

开启后朋友圈页 `data-moments` 容器才会挂载；未开启时页面会显示清晰的配置提示而不是空白。

---

## 五、自定义 CSS / JS 的推荐方式

主题自带的 `/style/custom.css` 由核心在所有主题 CSS 之后自动引入，且**主题开发者保持它为 0 字节空白文件**。

对于站长，推荐把自定义代码放在**站点仓库**里（这样升级或重装主题也不丢）：

1. 在站点 `source/css/my-custom.css` 写你的覆盖样式；
2. 在站点 `_config.bookshelf.yml` 引入它（`{{asset_version}}` 会自动替换为站点 `_config.yml` 的 `asset_version`）：

```yaml
inject:
  head:
    - <link rel="stylesheet" href="/css/my-custom.css?v={{asset_version}}">
  bottom:
    - <script src="/js/my-extra.js?v={{asset_version}}" defer></script>
```

> 你也可以直接往主题 `source/style/custom.css` 里写小范围覆盖——它固定在所有主题 CSS 之后加载，且主题代码不会往里写东西。但若使用 `git pull` 管理主题，注意先备份或提交你的改动。
> 现在 `inject` 只负责加载你自己的扩展代码：覆盖 `inject.head` / `inject.bottom` **不会**影响 `custom.css`、热评/最新评论、侧栏吸顶或友链随机排序脚本，它们已由主题核心托管。

---

## 六、发布前检查与升级

1. **改了自定义 CSS/JS 后更新 `asset_version`**：在站点 `_config.yml` 修改 `asset_version`（如 `'20270101'`），强制刷新浏览器与 CDN 缓存。
2. **重新生成再部署**：`hexo clean && hexo generate`（若站点文件很多，`clean` 慢时也可直接 `hexo generate`）。确认 `public/index.html` 非空、无 0 字节文件再 deploy。
3. **升级主题**：
   ```bash
   cd themes/bookshelf
   git pull origin main
   ```
   如果你的配置都写在站点 `_config.bookshelf.yml` 和站点 `source/` 里，`git pull` 不会碰到你的任何配置。从 1.x 旧版升级到 1.8.3 请先读 [migration-1.8.md](migration-1.8.md)。

## 许可

GPL-2.0，见 [LICENSE](../LICENSE)。主题源自 Mirage v3.12.0（vtheme）的 Hexo 转写版，原作者署名与许可证完整保留。
