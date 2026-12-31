/* ============================================================
 * post-html.js —— 正文 HTML 构建期统一增强（合并原 4 个过滤器）
 *
 * 原 h2-txt.js / lede.js / post-enhance.js / suyu-note.js 各自注册一次
 * after_post_render，对每篇文章重复扫描多遍 HTML。
 * 现在合并为一个入口（priority 9），内部顺序严格保持原执行顺序：
 *   原 post-enhance（priority 9 最先跑）→ 原 h2-txt → 原 lede → 原 suyu-note（均为 10 按注册序）
 * ============================================================ */
'use strict';

function escAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function plainText(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasCategory(data, name) {
  if (!data.categories) return false;
  var cats = data.categories;
  var arr = [];
  if (typeof cats.forEach === 'function') {
    cats.forEach(function (c) { arr.push(typeof c === 'string' ? c : (c && c.name)); });
  } else if (cats.data) {
    cats.data.forEach(function (c) { arr.push(c.name); });
  } else if (cats.length !== undefined) {
    for (var i = 0; i < cats.length; i++) {
      var c = cats[i];
      arr.push(typeof c === 'string' ? c : (c && c.name));
    }
  }
  return arr.indexOf(name) !== -1;
}

var SU_YU_BADGE = '释义';

hexo.extend.filter.register('after_post_render', function (data) {
  if (!data || !data.content) return data;
  var html = data.content;

  /* 1. 图片 alt / loading 补全（原 post-enhance.js） */
  if (/<img\b/i.test(html)) {
    var title = escAttr(String(data.title || '').replace(/\s+/g, ' ').trim());
    html = html.replace(/<img\b[^>]*>/gi, function (tag) {
      var out = tag;
      if (/\salt\s*=\s*(["'])\s*\1/i.test(out)) {
        out = out.replace(/\salt\s*=\s*(["'])\s*\1/i, ' alt="' + title + '"');
      } else if (!/\salt\s*=/i.test(out)) {
        if (title) out = out.replace(/<img\b/i, '<img alt="' + title + '"');
      }
      if (!/\sloading\s*=/i.test(out)) {
        out = out.replace(/<img\b/i, '<img loading="lazy" decoding="async"');
      }
      return out;
    });
  }

  /* 2. h2 编号拆分，让标题横线只挂在文字上（原 h2-txt.js） */
  if (html.indexOf('<h2') !== -1 && html.indexOf('vt-h2-txt') === -1) {
    html = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, function (m, attrs, inner) {
      var anchor = '';
      var am = inner.match(/^(\s*<a[^>]*class="headerlink"[^>]*>\s*<\/a>)([\s\S]*)$/);
      if (am) {
        anchor = am[1];
        inner = am[2];
      }
      var nm = inner.match(/^(\s*)(\d+[.、．]\s*)([\s\S]*)$/);
      if (!nm) return m;
      return '<h2' + attrs + '>' + anchor + nm[1] +
        '<span class="vt-h2-num">' + nm[2] + '</span>' +
        '<span class="vt-h2-txt">' + nm[3] + '</span></h2>';
    });
  }

  /* 3. 导语块：首段与 description 纯文本一致时加 .vt-post-lede（原 lede.js） */
  if (data.description && html.indexOf('vt-post-lede') === -1) {
    var lm = /^<p>([\s\S]*?)<\/p>\s*/.exec(html);
    if (lm && plainText(lm[1]) === plainText(data.description) && !/^<p class="vt-post-lede">/.test(html)) {
      html = html.replace(lm[0], '<p class="vt-post-lede">' + lm[1] + '</p>\n');
    }
  }

  /* 4. 俗语俚语分类的释义徽标（原 suyu-note.js） */
  if (hasCategory(data, '俗语俚语') && html.indexOf('vt-suyu-label') === -1) {
    html = html.replace(/(<h2[^>]*>[\s\S]*?<\/h2>)(\s*)(<p>)([\s\S]*?)(<\/p>)/g,
      function (m, h2, gap, pOpen, inner, pClose) {
        var text = h2.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        if (!/^\d+[.、．]/.test(text)) return m;
        return h2 + gap +
          '<p><span class="vt-suyu-label">' + SU_YU_BADGE + '：</span>' + inner + '</p>';
      });
  }

  data.content = html;
  return data;
}, 9);
