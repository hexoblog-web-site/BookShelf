/* ============================================================
 * vt_post_modified(post) —— 文章「内容最后修改时间」的可信来源
 *
 * 取值顺序（越可信越靠前）：
 *   1) 源 Markdown front-matter 手写的 updated / lastmod（CI clone 不会改变）；
 *   2) 源 .md 文件的文件系统 mtime（本地写作的真实编辑时间）；
 *   3) Hexo 的 post.updated（兜底）。
 * 任何情况下都不早于 datePublished，也不晚于「当前时间 + 24h」（防御未来日期异常）。
 * ============================================================ */
'use strict';

var fs = require('fs');

var fmCache = {};

function frontMatterUpdated(fullSource) {
  try {
    if (!fullSource || !fs.existsSync(fullSource)) return null;
    var st = fs.statSync(fullSource);
    var key = fullSource + ':' + st.mtimeMs;
    if (Object.prototype.hasOwnProperty.call(fmCache, key)) return fmCache[key];

    var fd = fs.openSync(fullSource, 'r');
    var buf = Buffer.alloc(Math.min(8192, st.size));
    fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    var head = buf.toString('utf8').replace(/^﻿/, '');
    var m = /^---\s*\r?\n([\s\S]*?)\r?\n---/.exec(head);
    var result = null;
    if (m) {
      var um = /^[ \t]*(?:updated|lastmod)\s*:\s*['"]?([^'"\r\n#]+?)['"]?[ \t]*$/m.exec(m[1]);
      if (um) {
        var d = new Date(um[1].trim());
        if (!isNaN(d.getTime())) result = d;
      }
    }
    fmCache[key] = result;
    return result;
  } catch (e) {
    return null;
  }
}

hexo.extend.filter.register('before_generate', function () {
  fmCache = {};
}, 1);

hexo.extend.helper.register('vt_post_modified', function (post) {
  post = post || (this && this.page) || {};

  var pub = null;
  try { pub = post.date ? new Date(post.date) : null; } catch (e) { pub = null; }

  var mod = frontMatterUpdated(post.full_source);

  if (!mod) {
    try {
      if (post.full_source && fs.existsSync(post.full_source)) {
        mod = fs.statSync(post.full_source).mtime;
      }
    } catch (e) { /* 继续回落 */ }
  }

  if (!mod && post.updated) {
    try { mod = new Date(post.updated); } catch (e) { mod = null; }
  }

  if (!mod || isNaN(mod.getTime())) mod = pub;
  if (pub && mod && mod < pub) mod = pub;
  var maxFuture = new Date(Date.now() + 24 * 3600 * 1000);
  if (mod && mod > maxFuture) mod = pub || maxFuture;
  return mod || new Date(0);
});
