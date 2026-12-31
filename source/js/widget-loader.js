/* ============================================================
 * widget-loader.js —— 侧栏/抽屉互动小部件的统一脚本装载器
 *
 * 背景：hot-comments.ejs、mobile-menu.ejs、footer.ejs 各自输出
 * hot-comments.js / newest-comments.js 的 <script src>，导致 2172 个页面
 * 重复加载并执行两次。现在组件模板只输出 data-* DOM，由本文件按 DOM 出现
 * 与否决定是否加载对应脚本，每页每个脚本最多注入一次。
 *
 * 参数由本 <script> 标签上的 data-* 提供（见 footer.ejs）：
 *   data-hot-src   hot-comments.js 完整地址（带版本号）
 *   data-rc-src    newest-comments.js 完整地址
 *   data-rc-env    Twikoo 服务地址（透传给 newest-comments.js 的 data-env）
 *   data-rc-js     Twikoo SDK 地址（透传给 newest-comments.js 的 data-js）
 *   data-flink-src        flink.js 完整地址（仅存在友链容器时加载）
 *   data-sider-follow-src sider-follow.js 完整地址（仅存在列表页侧栏时加载）
 * ============================================================ */
(function () {
  'use strict';

  var current = document.currentScript;
  if (!current || !current.getAttribute) {
    var all = document.querySelectorAll('script[data-widget-loader]');
    current = all[all.length - 1];
  }
  if (!current) return;

  function loadOnce(key, src, attrs) {
    if (!src) return;
    var flag = 'data-vt-widget-loaded';
    if (window[flag]) {
      var loaded = window[flag];
      if (loaded.indexOf(key) !== -1) return;
      loaded.push(key);
    } else {
      window[flag] = [key];
    }
    var s = document.createElement('script');
    s.src = src;
    s.defer = true;
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k]) s.setAttribute(k, attrs[k]);
      });
    }
    (document.body || document.documentElement).appendChild(s);
  }

  if (document.querySelector('[data-hot-comments]')) {
    loadOnce('hot-comments', current.getAttribute('data-hot-src'));
  }

  var env = current.getAttribute('data-rc-env') || '';
  if (env && document.querySelector('[data-recent-comments]')) {
    loadOnce('newest-comments', current.getAttribute('data-rc-src'), {
      'data-env': env,
      'data-js': current.getAttribute('data-rc-js') || ''
    });
  }

  if (document.querySelector('.main-container > .sider:not(.sider-post)')) {
    loadOnce('sider-follow', current.getAttribute('data-sider-follow-src'));
  }

  if (document.querySelector('.main-container .flink .flink-list, .main-container .link-items, .main-container .links-widget')) {
    loadOnce('flink-shuffle', current.getAttribute('data-flink-src'));
  }
})();
