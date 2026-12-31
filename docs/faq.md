# 常见问题 FAQ

## 1. 导航菜单点进去 404？

默认菜单只有 `/` 和 `/archives/`（归档由 Hexo 标准 `hexo-generator-archive` 自动生成）。如果你在 `_config.bookshelf.yml` 的 `menu` 里加了 `/tags/`、`/categories/`、`/links/`、`/about/`，必须先在站点 `source/` 下创建对应页面：

- `source/tags/index.md` → front-matter 写 `layout: tags`
- `source/categories/index.md` → `layout: categories`
- `source/links/index.md` → `layout: links`
- `source/about/index.md` → `layout: about`

另外检查站点 `_config.yml` 是否装了 `hexo-generator-category` 和 `hexo-generator-tag`（它们负责分类详情页 `/categories/xxx/` 和标签详情页 `/tags/xxx/`）。

## 2. 改了 `_config.yml` 没效果？（最常见原因）

请确认你改的是**站点根目录的 `_config.bookshelf.yml`** 或**站点 `_config.yml`**，而不是 `themes/bookshelf/_config.yml` 又被后续操作覆盖。
另外注意文件名规则：Hexo 只认 `_config.<站点_config.theme_的值>.yml`。站点 `_config.yml` 写 `theme: bookshelf`，覆盖文件就必须叫 `_config.bookshelf.yml`（都放在站点根目录，不要放进 `themes/bookshelf/` 里）。

## 3. 深色模式下 Logo 看不清 / 想换浅色 Logo

把深色模式用的 Logo 图片放到 `source/images/`（或外链），然后在 `_config.bookshelf.yml` 填 `site_logo_darkness`：

```yaml
site_logo: "/images/logo-black.png"
site_logo_darkness: "/images/logo-white.png"
```

`site_logo_darkness` 留空时会自动复用 `site_logo`。

## 4. Twikoo 评论框不出现？

按顺序检查三点（在 `_config.bookshelf.yml`）：
1. `comment_provider: "twikoo"`（默认是 `"none"`）。
2. `twikoo.enable: true`（只改 `comment_provider` 不够）。
3. `twikoo.env_id: "https://你的服务地址"`（必须非空）。

如果某篇文章单独不出现，检查该文章 front-matter 是否写了 `comments: false`。

## 5. 卡片上的评论数一直是 0，但点进文章能看到评论？

评论数由 `comment-count.js` 批量请求你的 Twikoo 服务拉取。请打开浏览器 F12 → Network，查看发往 Twikoo 地址的请求是否被 **CORS 跨域拦截** 或返回 404：
- `env_id` 末尾不要带多余斜杠。
- Twikoo 服务端允许的来源需包含你的博客域名（含 `www` 与裸域）。
- 腾讯云 CloudBase 的环境 ID（非 `http` 开头的纯字符串）不支持主题侧栏最新评论接口与批量计数接口，建议改用自建 `https://` 服务地址。

## 6. 站内搜索没有结果？

BookShelf 的搜索页是「纯前端检索」，需要两份 JSON：
- `/search.json`：由插件 **`hexo-generator-searchdb`** 生成正文与标题数据。请确认站点已 `npm install hexo-generator-searchdb`。
- `/search-meta.json`：主题自带生成器自动产出（提供封面、分类、标签链接，无需额外配置）。

同时确认站点根目录存在 `source/search/index.md` 且 `layout: search`。搜索框支持 `?s=`、`?q=`、`?keyword=` 参数。

## 7. 轮播没有显示，或者想关掉轮播？

默认 `slider_items: []` 且 `slider_auto_latest: true`，会自动取最新 6 篇文章做轮播。
- 不想用自动文章做轮播：在 `_config.bookshelf.yml` 写 `slider_auto_latest: false`（此时若 `slider_items` 也为空，轮播块自动整块隐藏，不留空白条）。
- 想手动指定轮播：填写 `slider_items`（含 `title`/`image`/`link`）。
- 想彻底关闭：在 `sections.slider` 写 `show: false`。

## 8. 修改了 CSS 或 JS，浏览器刷新还是旧的？

主题所有样式与脚本 URL 都带 `?v=<asset_version>`。请在站点 `_config.yml` 中设置（或修改）`asset_version`：

```yaml
asset_version: '20270101a'
```

重新 `hexo generate` 后 URL 参数变化，浏览器和 CDN 就会重新拉取新文件。

## 9. 自定义 CSS 该写在哪里最稳妥？

最稳妥且完全不影响主题升级的方式：
1. 在站点目录建 `source/css/custom.css`；
2. 在站点 `_config.bookshelf.yml` 写：
   ```yaml
   inject:
     head:
       - <link rel="stylesheet" href="/css/custom.css?v={{asset_version}}">
   ```

主题自带的 `themes/bookshelf/source/style/custom.css` 由核心在 `site-width.css` 之后加载，且主题开发代码不会写入任何规则——它也是可用的覆盖位置，只是如果用 `git pull` 更新主题，改动它会多一处本地未提交文件需要留意。

## 10. 想给主题改 JS（比如调整交互），该改哪个文件？

**不要直接改 `source/js/index.js`**（它是自动生成的压缩前打包产物，每次 `npm run build` 会覆盖）。
请修改主题根目录 `src/` 下对应模块，然后执行：
```bash
cd themes/bookshelf
npm run build
```
`npm run build:check` 可检查产物与源码是否同步。独立按需脚本（如 `widget-loader.js`、`search.js`、`auto-load.js`）直接位于 `source/js/` 下，不经过 `src/` 打包。

## 11. 为什么主题 `scripts/` 目录里不能放子文件夹或 README.md？

Hexo 加载主题脚本时会遍历 `scripts/` 下的**每一个直接条目**并执行 `readFile` 与 JS 解析。如果里面出现子目录或非 `.js` 文件，Hexo 会报 `Script load failed`。开发时请把所有 JS 直接平铺在 `scripts/` 下（公共工具函数可以放 `lib/` 或普通 `.js` 内通过 `require('./xxx')` 引用——注意只要扩展名是 `.js` 就会被执行，所以共享模块可放到主题根目录非 `scripts` 目录后用相对路径 `require`）。主题 `npm run lint` 会自动检查这条规则。

## 12. 构建时报远程友链拉取失败或构建很慢？

`flink_remote.enable` 默认是关闭的。如果你主动开启并配置了 `flink_remote.url`，主题内置 6 小时（可配置 `cache_hours`）TTL 缓存，且单次请求超时 8 秒，超时或失败会自动回退本地缓存 / 本地 `source/_data/link.yml`，不会让构建崩溃。不需要远程接口时保持 `flink_remote.enable: false` 即可完全离线构建。
