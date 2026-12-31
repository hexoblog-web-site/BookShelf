# BookShelf 完整配置参考

## 1. 配置文件的优先级与合并规则

| 文件 | 位置 | 作用 | 升级主题（`git pull`）是否会被覆盖 |
|---|---|---|---|
| 主题默认配置 `_config.yml` | `themes/bookshelf/_config.yml` | 通用兜底默认值，面向所有站长 | **会**，请勿直接修改 |
| 站点主题覆盖配置 `_config.bookshelf.yml` | 站点根目录 | 你的所有个性化设置（推荐全部写这里） | 不会（在站点仓库里） |

Hexo 原生在加载阶段（`before_generate` 之前）使用 `deepMerge` 把 `_config.<theme>.yml` 合并到主题配置，并把结果也写入站点 `theme_config`。规则：

- **普通对象（对象嵌套对象）**：按键递归合并，只写你要改的键即可。例如只写 `twikoo: { enable: true, env_id: ... }`，默认的 `lang`、`js` 等其余键依然保留。
- **数组（如 `menu`、`slider_items`、`qrcode_items`、`links_data`）**：**整体替换**，不会逐项追加。要加菜单项必须把完整菜单写全。
- 如果你使用的主题文件夹名不是 `bookshelf`（例如改名 `BookShelf`），则覆盖文件名为 `_config.<你的文件夹名>.yml`。

模板读取配置通过内置 helper `vt_get_config(key, default)`（支持旧扁平键映射到 `sections`）与 `vt_bool(key, default)`（把 `"1"`/`"0"`/`true`/`false` 正确解析成布尔值）。如果你直接写字符串 `"0"` 配置布尔开关，用 `vt_bool` 判断的项不会误开。

---

## 2. 基础外观与品牌

| 键 | 默认值 | 说明 |
|---|---|---|
| `basic_style` | `"#f45d1d"` | 主题主色（自动注入 `--vt-color-primary`） |
| `dark_mode_type` | `"1"` | `0`=关闭夜间模式按钮；`1`=手动切换；`2`=跟随系统 |
| `site_logo` | `""` | 顶部 Logo 图片路径；留空显示文字站名（`config.title`）；同时用于分享海报角标 |
| `site_logo_darkness` | `""` | 夜间模式 Logo；留空复用 `site_logo` |
| `favicon` | `""` | 浏览器标签图标；留空用主题自带 `/images/apple-touch-icon.png`，也可填 `/favicon.ico` |
| `default_image` | `/images/default-cover.webp` | 文章无封面时的默认缩略图（默认是无文字的柿子插画） |
| `share_image` | `/images/default-cover.webp` | og:image / 社交分享兜底图 |
| `background_image` | `""` | 自定义全局背景图（留空用主题自带装饰底纹） |
| `lazy_load_enabled` | `true` | 图片懒加载 |
| `sticky_header` | `false` | 兼容保留键；导航吸顶固定逻辑已固化，不会随滚动隐藏 |

---

## 3. 导航与菜单

`menu` 数组元素字段：

```yaml
menu:
  - title: "菜单文字"          # 必填
    icon: "fa-solid fa-house"  # 可选：FontAwesome 6 图标类名
    url: "/path/"              # 必填：站内路径或 http(s) 外链
    highlight: true            # 可选：高亮样式
    target: true               # 可选：新窗口打开
    children:                  # 可选：子菜单（支持多级嵌套）
      - title: "子菜单"
        url: "/child/"
side_menu: []                  # 侧栏菜单；为空时分类小工具自动列出站点文章分类
```

默认菜单只包含 `/`（首页）与 `/archives/`（归档，由 `hexo-generator-archive` 生成），保证新站不出现 404。

---

## 4. 首页板块、轮播与文章列表

### 4.1 `sections`（统一板块管理）

首页显示顺序 = `sections` 中各首页键的**书写顺序**（如果你想调整 `guide_box` 等独立块的落位，看其自身 `position` 或模板 `last.ejs` 的 inline 嵌入逻辑）。

| 子字段 | 含义 |
|---|---|
| `show` | 总开关：`true` 显示 / `false` 全站隐藏 |
| `paged_hide` | `true` 仅在首页第 1 页显示（`/page/2/` 起隐藏）；`false` 所有分页显示 |
| `title` / `icon` / `num` | 板块标题 / 图标 / 条数（仅部分板块使用） |

键包括：`slider`（轮播）、`notices`（公告）、`hot`（图文推荐，默认关）、`random`（侧栏图文资讯）、`guide`（精选导读）、`last`（最新文章列表，建议常开）、`gallery`（封面图文墙）、`guide_cards`（分类三列卡）、`links`（首页友链）、`popular`（侧栏热评）、`recent`（侧栏最新）、`tags`（侧栏标签）、`category`（侧栏分类）。

### 4.2 轮播 `slider_*`

- `slider_height`（默认 `300`）、`slider_autoplay`（`true` 默认 5s；数字 = 毫秒间隔；`false`/`0` = 不自动播放）、`slider_effect`（`slide` 等 Swiper effect）。
- `slider_items`：`[{ title, image, link, target }]`。为空且 `slider_auto_latest: true`（默认）时自动取最新 6 篇真实文章。
- `top_items`：右侧两个推荐位（最多取前 2 条）；`slider_items` 与 `top_items` 都为空且回退关闭时整块不输出。

### 4.3 精选导读 `guide_box`、图文墙 `home_gallery`、分类卡 `home_guide_cards`

- `guide_box`：
  - `position`: `last`（默认，嵌进最新文章主栏第一篇上方）| `standalone`（独占通栏）。
  - `category`: 分类名数组（如 `["读书笔记"]`），只从这些分类取文。
  - `items`: 手写条目数组（`category/title/date/desc/link`），留空自动按发布日期倒序选文并去重补位。
  - `count`（默认 6）、`desc_lines`（摘要行数，默认 2）、`colors`（分类胶囊配色循环）。
- `home_gallery`：`title` 胶囊名、`hero_title`/`hero_desc`/`hero_image` 左侧门面卡、`hero_link`（默认 `/archives/`）、`list_category`（留空自动全站分配）、`count`、`default_cover`。
- `home_guide_cards`：`num`（每类几篇，默认 6）、`limit`（最多几个分类，0 不限）、`categories`（分类名或 `{name, deco}` 数组；`[]` = 自动按文章数从多到少循环所有分类）。

### 4.4 列表过滤与分页

- `posts_ids` / `posts_not_in_ids`：按分类名**只显示 / 排除**文章，过滤发生在分页**之前**（不会出现某一页被滤空的问题）。
- `posts_per_page`：默认 `0`（跟随站点 `_config.yml` 的 `per_page`）；设为具体数字则覆盖首页每页篇数。
- `posts_auto_load`：`"1"` 开启滚动自动加载下一页，`"0"` 普通分页；`posts_auto_load_limit` 自动加载页数上限。
- `notice_items`: `[{ title, link }]` 顶部滚动公告；空数组自动隐藏公告条。

---

## 5. 友情链接

首页底部（页脚上方）的「友情链接」板块与 `/links/` 友链页**共用同一份数据**，数据来源按以下优先级自动选择：

| 优先级 | 来源 | 配置方式 |
|---|---|---|
| 1 | **单独添加友链地址** | `sections.links.items: [{ name, url, description, image }]`（也兼容 `{ link, descr, avatar }` 或只写 URL 字符串） |
| 2 | **本地 `link.yml`** | 站点 `source/_data/link.yml`（路径可通过 `flink_remote.local_file` 修改） |
| 3 | **网络 `link.yml` / JSON** | `flink_remote.enable: true` + `flink_remote.url`（如 `https://example.com/link.yml`），支持 JSON 或 YAML，失败自动回退本地缓存 / 本地 yml |
| 4 | 旧版 `links_data` | 仅当前三者为空时兼容回退（建议迁移到上面任一方式） |

`sections.links` 主要字段（主题 `_config.yml` 已给出默认值，可在站点 `_config.bookshelf.yml` 中覆盖）：

- `title: "友情链接"`：板块标题；`subtitle: "以文会友，以友辅仁"`：标题右侧副标题（留空隐藏）。
- `num: 10`：首页**最多显示几条**友链；`0` 表示全部，填 `6` 则只取前 6 条（不影响 `/links/` 页）。
- `avatar: true`：首页是否显示站点图标/头像；设为 `false` 变成纯文字列表。
- `more_text: "更多"` / `more_link: "/links/"`：右上角「更多 ⊕」按钮；`more_text` 留空隐藏，`more_link` 指向的站内页面不存在时自动隐藏（避免死链）。
- `items: []`：单独添加的友链数组，优先级最高（填写后不再读取 link.yml / 远程数据）。
- 兼容旧扁平键：`links_title`、`links_subtitle`、`links_num`、`links_avatar`、`links_items`、`links_more_text`、`links_more_link` 也可在主题/站点配置顶层直接写（顶层键优先于 `sections.links`）。

`link.yml` 结构（与 Butterfly 一致，见 `docs/examples/link.yml`）：

```yaml
- class_name: "朋友们"
  class_desc: "常来常往的站点"
  link_list:
    - name: "示例站点"
      link: "https://example.com"
      avatar: "https://example.com/favicon.ico"
      descr: "一句话介绍"
```

`flink` 主要字段：
- `random: true`：友链页每次刷新随机排序（开启后模板给 `.flink` 加 `data-shuffle="true"`，`widget-loader.js` 自动加载 `flink.js`）。
- `columns: 3`、`error_img`（头像 404 兜底图）、`sidebar: false`（友链页是否显示侧栏）。
- `wall: true`：页顶头像墙滚动展示。
- `banner`（默认 `false`）：顶部大图横幅，文案 `banner_tips` / `banner_btn` / `banner_link`。
- `apply`（默认 `false`）：友链申请表单。**需要同时开启 `beacon.enable: true` 并配置 `beacon.server`** 才会渲染，否则自动隐藏避免空块。

`flink_remote` 字段：
- `enable: false`、`url: ""`（开启时必须填自己的 URL，支持 JSON 或 YAML 内容）、`cache_hours: 6`、`bypass_cache: false`（是否加时间戳绕过 CDN）。
- 缓存文件写入站点 `node_modules/.cache/bookshelf/flink-links.json`（不会污染你的 `source/` 或提交进 Git），拉取失败自动回退缓存与本地 `link.yml`。

---

## 6. 评论、点赞、阅读量与外部服务

### 6.1 Twikoo 评论

- `comment_provider`: `"none"`（默认）| `"twikoo"`。
- `twikoo.enable` 必须同步为 `true`，并填 `twikoo.env_id`（自建服务 `https://...` 地址）。
- `twikoo.js` 默认 `/lib/twikoo/twikoo.min.js`（内置 SDK），可改自建 CDN；`twikoo.lang` 默认 `zh-CN`。
- 单篇文章/独立页在 front-matter 写 `comments: false` 可单独关闭该页评论区。
- 侧栏「最新评论」小工具（`recent_comments`）与列表卡片评论数（`comment-count.js`）在 `twikoo.enable` 且 `env_id` 为 `http(s)://` 时自动工作。

### 6.2 文章阅读量 `post_views`

`post_views.enable: true` 后按 `provider` 生效：`busuanzi`（默认 provider，免自建）/ `vercount` / `waline` / `umami` / `zan` / `custom`。各 provider 的参数都在 `_config.yml` 的 `post_views.<provider>` 子节中填写。

### 6.3 其他外部服务（默认全部关闭，且默认地址为空）

- `zan`: BookShelf-Box 点赞/计数服务，需 `zan.enable: true` 且填 `zan.server`（不带尾斜杠），`zan.js` 留空默认用 `<server>/api/js/zan.js`。
- `beacon`: 聚合脚本（浏览上报、点赞喜欢、友链申请、朋友圈），需 `beacon.enable: true` 且填 `beacon.server`。开启后文章页「喜欢」按钮才带计数交互。

---

## 7. 侧栏、站长名片、页脚与悬浮按钮

- `sidebar.default-sidebar`（首页/归档/列表页侧栏）与 `sidebar.posts-sidebar`（文章页侧栏）：小工具模板名数组，可选值见 `layout/_partial/widgets/`（如 `user-widget`、`user-card`、`random-posts`、`category-list`、`tags-widget`、`hot-comments`、`recent-comments`、`hot-list`、`image-article-list`）。
- `user_card`：名片头像（默认通用 `avatar-default.svg`）、昵称/简介（留空取站点 `author`/`subtitle`）、`hover_effect`（`burst`/`gif`/`none`）、`social_items`（为空回退页脚 `sns_items`）、`buttons`。
- 页脚：`footer_bg_type`（`light`/`darkness`）、`footer_copyright`（留空自动生成）、`footer_js`（自定义 JS/HTML 原样输出）、`sns_items`、`footer_links`。
- 悬浮工具条 `backtop_widget`：`enable`、`qq`（空则不显示）、`wechat_qr`（空则不显示）、`show_bottom`、`labels`。
- 打赏二维码 `qrcode_items`：`[{ title, image }]`。留空时文章底部自动隐藏「打赏」按钮。

---

## 8. 广告位

共 5 个位置，**代码留空即不显示**，填入代码立刻生效（无需再手动打开开关）：

| 位置（`<位置>`） | 显示区域 | 说明 |
|---|---|---|
| `ad_header` | 首页左栏顶部，轮播 / 公告下方 | 宽横幅位 |
| `ad_footer` | 首页左栏文章列表底部（分页导航下方） | 宽横幅位 |
| `ad_sidebar` | 各页面侧栏（首页 / 文章 / 列表 / 独立页面） | 移动端 `<=481px` 自动隐藏 |
| `ad_single_top` | 文章正文顶部（标题信息下方） | 仅文章页 |
| `ad_single_bottom` | 文章正文末尾（标签下方、版权声明上方） | 仅文章页 |

每个位置有 3 个配置键：

| 键 | 默认 | 作用 |
|---|---|---|
| `<位置>_code` | `""` | 通用代码 / 移动端代码。**只填这一项时桌面与移动共用同一份**（只输出一次，不会重复触发广告脚本） |
| `<位置>_code_pc` | `""` | 可选。与 `_code` 同时填写时分端：`<482px` 显示 `_code`，`>=482px` 显示 `_code_pc`；**只填 `_code_pc` 不填 `_code` 表示仅桌面端投放** |
| `<位置>_enable` | `true` | 临时关闭该广告位时设 `false`（需重新生成） |

```yaml
# 例 1：一份自适应图片广告，桌面/移动都用它（最简单）
ad_header_code: '<a href="https://example.com" target="_blank" rel="noopener sponsored"><img src="/images/ad-header.png" alt="" style="width:100%"></a>'

# 例 2：分端投放，移动用轻量图、桌面用大图
ad_footer_code: '<a href="https://example.com"><img src="/images/ad-footer-m.png" alt="" style="width:100%"></a>'
ad_footer_code_pc: '<a href="https://example.com"><img src="/images/ad-footer-pc.png" alt="" style="width:100%"></a>'

# 例 3：仅桌面端投放（移动端不输出广告容器）
ad_sidebar_code_pc: '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"></script><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-xxxxxxxx"></ins>'

# 例 4：暂时关闭某个位置
ad_single_bottom_enable: false
```

说明：
- 代码按 HTML **原样输出**（支持 `<script>` 异步广告、AdSense、联盟 JS 代码），主题不会清洗或改写；请只填自己信任的广告代码。
- 广告容器 `.vt-theme-ad` 自带主题圆角、阴影与最大宽度约束；图片用 `width:100%` 即可自适应。侧栏位与首页顶部/底部位的间距已在主题样式中处理，一般无需额外写行内样式。
- 桌面 / 移动切换断点为 `482px`（与主题一致）；`ad_sidebar` 在移动端整块隐藏。

---

## 9. SEO 与代码高亮

- `seo.keywords` / `seo.description`：首页 SEO 兜底（留空取站点 `_config.yml`）。
- `seo.auto_generate`（默认 `true`）：分类/标签/归档页无单独描述时自动生成。
- `seo.tag_noindex_max`（默认 `0`）：文章数 `<=` 该值的标签页输出 `noindex`；`0` 表示不额外屏蔽标签页。
- `seo.categories` / `seo.tags`：为特定分类/标签指定 `keywords` 和 `description`。
- `highlight_is_on`：`"1"` 时含 `<pre>` 的文章自动加载内置 Prism CSS/JS（默认行号结构兼容 Hexo `syntax_highlighter: prismjs` 服务端高亮）。

---

## 10. 自定义注入 `inject` 与 `custom.css`

```yaml
inject:
  head:
    - <link rel="stylesheet" href="/css/my.css?v={{asset_version}}">
  bottom:
    - <script src="/js/my.js?v={{asset_version}}" defer></script>
```

- `{{asset_version}}` 自动替换为站点 `_config.yml` 的 `asset_version`。
- `inject` **只放你自己的扩展**：主题 `custom.css`（0 字节）由 `header.ejs` 在 `site-width.css` 之后、`inject.head` 之前固定引入；热评、最新评论、侧栏吸顶 `sider-follow.js` 和友链洗牌 `flink.js` 由 `widget-loader.js` 按 DOM 加载。因此在 `_config.bookshelf.yml` 里覆盖 `inject` 数组不会弄坏任何主题功能。
