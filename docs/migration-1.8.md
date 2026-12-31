# 升级到 BookShelf 1.8.3（从 1.x 旧版迁移指南）

v1.8.3 把主题从「个人站点转写仓库」整理为「可供任意站长直接安装、持续升级的主题仓库」。如果你之前在使用 1.x 版本，请花 3 分钟按下面清单核对。

## 一、最省心的升级路径

如果你一直是 `git clone` 安装且**直接改过 `themes/bookshelf/_config.yml`**，请先把你的自定义内容搬出来：

1. 备份旧主题目录（例如复制一份到站点外的临时目录），特别注意把你改过的 `_config.yml` 和 `source/style/custom.css` 备份好。
2. 查看 `git diff`（如果你在主题目录内提交过）或对比备份的 `_config.yml` 与 1.x 默认配置的差异。
3. 将差异项写入**站点根目录** `_config.bookshelf.yml`（可先复制 `themes/bookshelf/_config.bookshelf.example.yml` 再按你旧值修改）。
4. 更新主题代码：
   ```bash
   cd themes/bookshelf
   git fetch origin
   git checkout v1.8.3        # 稳定标签；或跟踪 main：git pull origin main
   ```
5. 清理并重新生成：`hexo clean && hexo generate`。

> 如果你直接把 `custom.css` 写在了主题 `source/style/custom.css`，1.8.3 仍然会自动加载它（位置在 `site-width.css` 之后）。但更推荐放到站点 `source/css/` 并通过 `_config.bookshelf.yml` 的 `inject.head` 引入，以后升级零冲突。

## 二、破坏性变更与应对

### 1. 默认配置不再预置开发者的个人数据

1.x 的默认 `_config.yml` 里带有示例站（老刘博客）的分类菜单、`/articles/...` 轮播与导读链接、`zhaogushi.cn` 等友链、个人 QQ 号、`logo.png` / `avatar.jpg` 图片路径等。
**影响**：如果你以前依赖主题默认值而从未在自己的 `_config.yml` 里写过菜单/Logo/头像/友链，升级后这些会变成通用默认（文字站名、首页+归档菜单、通用头像与默认封面、无首页手写友链），这是**有意的安全改进**。
**应对**：在 `_config.bookshelf.yml` 中把你需要的菜单、Logo、头像、轮播、友链显式写出来（参考 `docs/examples/` 和 `_config.bookshelf.example.yml`）。

### 2. WordPress 后端死代码已彻底删除

以下模块、文件与配置在 1.8.3 中**已不存在**（写在 `_config.bookshelf.yml` 里的旧键会被忽略，建议顺手删掉）：

- 会员系统：`layout/_partial/login.ejs`、登录/注册/找回密码弹窗、`login.enable`、`users_can_register`、`privacy_policy`、`terms_of_service`、`thread_comments_depth`。
- 收藏按钮与接口：文章收藏 `star` 按钮、`star_counter`、`is_star`、`post_star_enable` 及 `/wp-json/vtheme/v1/...` 请求。
- 前端依赖与全局变量：`Notyf` 弹窗库与 `source/lib/notyf/`、`source/js/` 内的 `login.js`/`comments.js`/`home.js`/`i18n.js`、内联 `var i18n = {...}` 字典、`window.__`、`ajax_object` 判空补丁、页脚 `Query Count / Execution Time` 占位输出。
- 自定义通知：如果你在子主题覆盖或外部 JS 里调用了 `Notyf` 或 `window.__`，请改用浏览器原生 `alert()` 或你自己的提示组件。

### 3. 评论区只支持 Twikoo

`layout/_partial/comments.ejs` 已重写：只有 `comment_provider: twikoo` 且 `twikoo.enable: true` 且 `twikoo.env_id` 非空时输出评论区；不再渲染 WordPress `#commentform` 静态假表单。新增支持单页 front-matter `comments: false` 关闭评论区。

### 4. `inject` 不再承载主题自身的脚本和样式

- 主题默认 `inject.head` / `inject.bottom` 已改为 `[]`。
- `custom.css` 改由 `header.ejs` 固定在所有主题 CSS 之后加载。
- `flink.js` 与 `sider-follow.js` 改由 `widget-loader.js` 按 DOM 自动按需加载。

**影响**：如果你在 1.x 曾把自定义内容塞进 `inject.head` 或 `inject.bottom`（和主题默认的 `custom.css` / `flink.js` 混在一起），搬到 `_config.bookshelf.yml` 时**只需写你自己的自定义标签**，不要照抄旧默认的 `custom.css` / `flink.js` / `sider-follow.js` 三行，否则 `custom.css` 会重复加载。而且覆盖 `inject` 数组不会再挤掉主题功能了。

### 5. 子主题覆盖模板中的 `__()` 需要改为 `vt_t()`

1.x 覆盖了 Hexo 全局 `__` helper 做 WordPress 风格精确匹配；1.8.3 恢复 Hexo 原生 `__()` 以兼容第三方插件，主题词条改用 `vt_t()` 读取 `languages/zh-CN.yml`。
- 只使用官方模板的用户：**无感知，无需任何修改**。
- 自己 fork 改过模板（子模板/EJS 自定义覆盖）的开发者：如果模板里有 `__('Search')` 这类英文词条翻译调用，请改成 `vt_t('Search')`（具体词条列表见 `languages/zh-CN.yml`）。

### 6. 其他默认值变化

| 键 | 1.x 默认 | 1.8.3 默认 | 说明 |
|---|---|---|---|
| `posts_per_page` | `"15"` | `0` | `0` = 跟随站点 `_config.yml` 的 `per_page` |
| `flink.apply` | `true` | `false` | 申请表单依赖 Beacon，现在强制要求 Beacon 开启且填 `server` 才渲染 |
| `zan.server` / `zan.js` / `beacon.server` | 指向预设第三方地址 | `""` | 开启 `zan` / `beacon` 时必须填写你自己的服务地址 |
| `flink_remote.url` | 指向预设地址 | `""` | 开启 `flink_remote.enable` 时必须填写 URL |
| `seo.tag_noindex_max` | `4` | `0` | `0` 默认不屏蔽小标签页，避免新站意外 noindex |

## 三、升级后自检清单

- [ ] `hexo clean && hexo generate` 无报错完成，`public/index.html` 非 0 字节。
- [ ] 顶部菜单链接都能正常打开（没有 `/categories/xxx/` 之类未建分类导致的 404）。
- [ ] Logo / 头像 / 页脚版权已换成你自己的（未配置的项现在用通用兜底）。
- [ ] 如果需要评论：Twikoo 评论区正常出现且能留言。
- [ ] 如果需要分享海报：点击「分享」能生成海报（海报库在点击时才加载）。
- [ ] 页面源代码中没有残留的旧配置项报错（浏览器 F12 Console 无红色报错）。
