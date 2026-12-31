/**
 * random-posts.json —— 侧栏「图文资讯」换一换的数据池
 *
 * 输出：/random-posts.json
 *   [{ title, url, thumb }]
 *
 * 全站已发布文章（约 1600 条，压缩后约 200KB），只在用户点击「换一换」时
 * 由 source/js/random-posts.js 按需 fetch 一次并缓存在内存里，不占首屏流量。
 * 首页首屏的 6 篇由模板在生成期直接挑好渲染，不依赖本文件。
 */
'use strict';

function withRoot(root, path) {
  var p = String(path || '');
  if (!p) return '';
  if (/^(https?:)?\/\//i.test(p) || /^(data|mailto):/i.test(p)) return p;
  p = p.replace(/^\/+/, '');
  var r = (root || '/');
  if (r.charAt(r.length - 1) !== '/') r += '/';
  return r + p;
}

hexo.extend.generator.register('bookshelf_random_posts', function (locals) {
  var root = this.config && this.config.root ? this.config.root : hexo.config.root || '/';
  var thumbHelper = hexo.extend.helper.get('vt_thumb_url');
  var list = [];

  locals.posts.forEach(function (post) {
    if (!post || post.published === false) return;

    var raw = post.cover || post.banner || '';
    var thumb = '';
    if (raw) {
      thumb = thumbHelper ? thumbHelper.call({}, raw) : raw;
    }

    list.push({
      title: post.title || '',
      url: withRoot(root, post.path),
      thumb: thumb ? withRoot(root, thumb) : '',
      date: post.date ? post.date.valueOf() : 0
    });
  });

  return {
    path: 'random-posts.json',
    data: JSON.stringify(list)
  };
});
