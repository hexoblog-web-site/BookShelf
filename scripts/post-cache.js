/* ============================================================
 * post-cache.js —— 构建级文章列表缓存（减少每页重复遍历/排序全站文章）
 *
 * 背景：mobile-menu、hot-comments、hot-list、image-article-list 等模板在
 * 每个页面渲染时都会对 site.posts.toArray() 做一次 filter + sort。
 * 侧栏会出现在上千个页面上，1600 篇文章被重复排序上千次。
 * 这里在每次 before_generate 清空一次缓存，同一轮生成内复用排序结果。
 *
 * 注意：返回的是副本 slice()，模板可以安全洗牌 / slice，不会污染缓存。
 * ============================================================ */
'use strict';

var cache = {};

function build(key, posts) {
  if (key === 'all') return posts.slice();
  if (key === 'pub') return posts.filter(function (p) { return p && p.published !== false; });
  if (key === 'pub_date_desc') {
    return posts.filter(function (p) { return p && p.published !== false; })
      .sort(function (a, b) { return b.date - a.date; });
  }
  if (key === 'all_date_desc') {
    return posts.slice().sort(function (a, b) { return b.date - a.date; });
  }
  if (key === 'all_views_desc') {
    return posts.slice().sort(function (a, b) { return (b.views || 0) - (a.views || 0); });
  }
  return posts.slice();
}

hexo.extend.filter.register('before_generate', function () {
  cache = {};
}, 1);

hexo.extend.helper.register('vt_posts_cached', function (key) {
  var site = (this && this.site) || {};
  if (!site.posts || typeof site.posts.toArray !== 'function') return [];
  if (!Object.prototype.hasOwnProperty.call(cache, key)) {
    cache[key] = build(key, site.posts.toArray());
  }
  return cache[key].slice();
});
