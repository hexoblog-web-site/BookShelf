/**
 * home-plan.js —— 首页「各板块文章互斥分配」统一计划
 *
 * 背景（2026-12-23）：
 *   首页有 6~8 个文章板块（轮播、精选导读、最新列表、博客模板、侧栏图文资讯、
 *   侧栏热评、手机抽屉热评 / 随机文章）。各模板原本各自取数：
 *     - 轮播与精选导读都从主题配置里读，手工维护难免撞车；
 *     - 最新列表取「最新 15 篇」，侧栏热评兜底也取「最新 4 篇」；
 *     - 侧栏图文资讯、手机抽屉随机文章在全站随机抽，也会抽到列表里的文章。
 *   结果就是同一篇文章在首页好几个板块同时出现，挤掉了别的文章的曝光位。
 *
 * 做法：
 *   vt_home_plan() 在首页第一次被调用时，按「曝光优先级」一次性算好各板块的
 *   文章分配，后面的板块从候选池里剔掉前面已经占用的文章（按 post.path 去重）：
 *
 *     1. 主列表（page.posts，当前页 15 篇）—— 主位，优先保留，不参与剔除
 *     2. 轮播 slider_items / top_items（配置里的文章链接）
 *     3. 精选导读 guide_box（配置 items / source/_data/guide.yml / 自动兜底；
 *        撞车或重复的条目会被跳过，不足 count 时按日期补位）
 *     4. 博客模板 home_gallery（分类 / 全站最新，剔除已占用后取 count 篇）
 *     5. 手机抽屉「热评文章」兜底（最新篇，剔除已占用）
 *     6. 手机抽屉「随机文章」（剔除已占用后随机，最多 3 篇）
 *     7. 侧栏「图文资讯」（剔除已占用后随机 random_num 篇）
 *     8. 侧栏「热评文章」兜底（最新篇，剔除已占用；有 Twikoo 时前端
 *        hot-comments.js 会按评论数重排，并同样剔除页面上已展示的文章）
 *
 * 只在首页（page.__index === true）生效；其它页面返回 null，模板走原有逻辑。
 * 计算结果缓存在 page.__vt_home_plan 上，同一页的各 partial 共用同一份分配。
 * 注意：Hexo 的 partial 是浅拷贝 locals，page 对象在各 partial 间是同一个引用。
 */
'use strict';

/* 与 helpers.js 的 vtParseBool 保持同一套布尔语义 */
function boolVal(val, dft) {
  var d = dft !== false;
  if (val === undefined || val === null || val === '') return d;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  var s = String(val).trim().toLowerCase();
  if (s === '0' || s === 'false' || s === 'no' || s === 'off') return false;
  if (s === '1' || s === 'true' || s === 'yes' || s === 'on') return true;
  return !!val;
}

/* 路径归一化：去掉协议域名、查询串、root 前缀，用于比对 link 与 post.path */
function basePathKey(u, root) {
  var k = String(u == null ? '' : u).trim()
    .replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, '')
    .replace(/^\/\/[^/?#]*/, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  var r = String(root || '/').replace(/^\/+|\/+$/g, '');
  if (r && k) {
    if (k === r) return '';
    if (k.indexOf(r + '/') === 0) k = k.slice(r.length + 1);
  }
  return k;
}

/* 固定种子伪随机：同一天多次构建结果一致，避免每次 hexo g 首页板块随机换稿
   （前端「换一换」仍由 random-posts.js 实时打乱，不受影响） */
function fnv1a(str) {
  var h = 2166136261;
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rand) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(rand() * (i + 1));
    var t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

hexo.extend.helper.register('vt_home_plan', function () {
  var self = this;
  var page = self.page || {};
  if (!page || page.__index !== true) return null;
  if (page.__vt_home_plan) return page.__vt_home_plan;

  var theme = self.theme || {};
  var config = self.config || {};
  var site = self.site || {};
  var root = config.root || '/';
  function pathKey(u) { return basePathKey(u, root); }
  /* 用本地日期做种子（不用 toISOString 的 UTC 日期，避免北京时间早 8 点才换稿） */
  var seedNow = new Date();
  var seedDay = seedNow.getFullYear() + '-' + ('0' + (seedNow.getMonth() + 1)).slice(-2) + '-' + ('0' + seedNow.getDate()).slice(-2);
  var rand = seededRandom(fnv1a(seedDay + '|' + (config.root || '/')));

  function withRoot(p) {
    var s = String(p == null ? '' : p);
    if (!s) return '';
    if (/^(https?:)?\/\//i.test(s) || /^(data|mailto):/i.test(s) || s.charAt(0) === '#') return s;
    var clean = s.replace(/^\/+/, '');
    return root.charAt(root.length - 1) === '/' ? root + clean : root + '/' + clean;
  }

  function sectionShown(name) {
    var s = theme.sections && typeof theme.sections === 'object' ? theme.sections[name] : null;
    if (!s || typeof s !== 'object') return true;
    if (!boolVal(s.show, true)) return false;
    var cur = parseInt(page.current || page.page || 1, 10);
    if (isNaN(cur) || cur < 1) cur = 1;
    if (cur > 1 && boolVal(s.paged_hide, false)) return false;
    return true;
  }

  function sectionOn(name) {
    var s = theme.sections && typeof theme.sections === 'object' ? theme.sections[name] : null;
    if (!s || typeof s !== 'object') return true;
    return boolVal(s.show, true);
  }

  /* 读条数：扁平键优先，其次 sections.<板块>.<字段>，再默认值（同 vt_get_config） */
  function cfgNum(flatKey, section, field, dft) {
    var val;
    if (Object.prototype.hasOwnProperty.call(theme, flatKey)) val = theme[flatKey];
    else {
      var s = theme.sections && typeof theme.sections === 'object' ? theme.sections[section] : null;
      if (s && typeof s === 'object' && Object.prototype.hasOwnProperty.call(s, field)) val = s[field];
    }
    var n = parseInt(val, 10);
    return isNaN(n) || n <= 0 ? dft : n;
  }

  var allPosts = [];
  try {
    allPosts = site.posts && typeof site.posts.toArray === 'function' ? site.posts.toArray() : [];
  } catch (e) { allPosts = []; }
  allPosts = allPosts.filter(function (p) { return p && p.published !== false; });

  var postByKey = {};
  allPosts.forEach(function (p) {
    if (p && p.path) postByKey[pathKey(p.path)] = p;
  });

  /* 已占用集合：以归一化路径为键（link 与 post.path 共用同一套键） */
  var used = {};
  function mark(p) {
    if (!p || !p.path) return;
    var k = pathKey(p.path);
    if (k) used[k] = true;
  }
  function markLink(link) {
    var k = pathKey(link);
    if (k) used[k] = true;
  }
  function isUsed(key) {
    return !!used[key];
  }

  function catNames(p) {
    try {
      return p && p.categories && typeof p.categories.toArray === 'function'
        ? p.categories.toArray().map(function (c) { return c.name; })
        : [];
    } catch (e) { return []; }
  }

  function byDateDesc(a, b) {
    return (b.date ? b.date.valueOf() : 0) - (a.date ? a.date.valueOf() : 0);
  }

  /* ---- 1. 主列表（page.posts，沿用 last.ejs 的 posts_ids 过滤规则） ---- */
  var listPosts = [];
  if (page.posts) {
    try {
      listPosts = typeof page.posts.toArray === 'function'
        ? page.posts.toArray()
        : Array.prototype.slice.call(page.posts);
    } catch (e) { listPosts = []; }
  }
  (function () {
    function toList(v) {
      if (v === undefined || v === null || v === '') return [];
      var arr = Array.isArray(v) ? v : String(v).split(',');
      return arr.map(function (s) { return String(s == null ? '' : s).trim(); }).filter(Boolean);
    }
    var ids = toList(theme.posts_ids);
    var notIds = toList(theme.posts_not_in_ids);
    if (ids.length || notIds.length) {
      listPosts = listPosts.filter(function (p) {
        var names = catNames(p);
        var inNames = function (arr) {
          var lower = arr.map(function (s) { return String(s).toLowerCase(); });
          return names.some(function (n) { return lower.indexOf(String(n).toLowerCase()) !== -1; });
        };
        if (ids.length && !inNames(ids)) return false;
        if (notIds.length && inNames(notIds)) return false;
        return true;
      });
    }
    listPosts.forEach(mark);
  })();

  /* ---- 2. 轮播（配置） ---- */
  var sliderLinks = [];
  if (sectionShown('slider')) {
    var sItems = Array.isArray(theme.slider_items) ? theme.slider_items : [];
    var tItems = Array.isArray(theme.top_items) ? theme.top_items.slice(0, 2) : [];
    sItems.concat(tItems).forEach(function (it) {
      if (!it || !it.link) return;
      var k = pathKey(it.link);
      if (!k) return;
      sliderLinks.push(k);
      markLink(it.link);
    });
  }

  /* ---- 3. 精选导读 ---- */
  var guideItems = [];
  var guideCfg = theme.guide_box && typeof theme.guide_box === 'object' ? theme.guide_box : {};
  if (sectionShown('guide') && boolVal(guideCfg.enable, true)) {
    var gCount = cfgNum('guide_count', 'guide', 'count', 0) || parseInt(guideCfg.count, 10);
    if (isNaN(gCount) || gCount < 1) gCount = 6;

    var catFilter = guideCfg.category;
    if (typeof catFilter === 'string') catFilter = catFilter.trim() ? [catFilter.trim()] : [];
    else if (!Array.isArray(catFilter)) catFilter = [];

    var excerptOf = function (p) {
      try {
        if (typeof self.vt_get_the_excerpt === 'function') return self.vt_get_the_excerpt(p);
      } catch (e) {}
      var raw = String((p && (p.excerpt || p.description || p.content || '')) || '');
      return raw.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);
    };

    function findPostByRef(ref) {
      ref = String(ref == null ? '' : ref).trim();
      if (!ref) return null;
      var k = pathKey(ref);
      if (postByKey[k]) return postByKey[k];
      for (var i = 0; i < allPosts.length; i++) {
        if (allPosts[i].slug === ref) return allPosts[i];
      }
      for (var j = 0; j < allPosts.length; j++) {
        if (allPosts[j].title === ref) return allPosts[j];
      }
      return null;
    }

    function catLink(name) {
      if (!name) return '';
      var seg = String(name).split('/').map(encodeURIComponent).join('/');
      return withRoot((config.category_dir || 'categories') + '/' + seg + '/');
    }

    function addGuideRow(row) {
      if (!row || typeof row !== 'object') return false;
      var post = row.post ? findPostByRef(row.post) : null;
      if (row.post && !post) {
        console.warn('[guide] 找不到文章「' + row.post + '」，该条已跳过（检查 guide_box.items 或 source/_data/guide.yml）');
        return false;
      }
      var cats = post ? catNames(post) : [];
      var catName = row.category || (cats.length ? cats[0] : '');
      var title = row.title || (post ? post.title : '');
      if (!title) return false;

      var linkPost = null;
      var link = '';
      if (row.link) {
        linkPost = postByKey[pathKey(row.link)] || null;
        link = withRoot(row.link);
      } else if (post) {
        linkPost = post;
        link = withRoot(post.path);
      } else {
        var byTitle = findPostByRef(title);
        if (byTitle) {
          linkPost = byTitle;
          link = withRoot(byTitle.path);
        }
      }
      if (!link) {
        console.warn('[guide]「' + title + '」找不到对应文章、也没写 link，该条已跳过');
        return false;
      }
      /* 已出现在主列表 / 轮播里，或导读条目自身重复 → 跳过 */
      if (isUsed(pathKey(link))) return false;

      /* 只标记条目真正跳转到的文章；row.post 仅作元数据来源时不能占用 */
      if (linkPost) mark(linkPost);
      markLink(link);

      var d = row.date;
      if (!d) {
        var dp = post || linkPost || findPostByRef(title);
        d = dp ? dp.date : null;
      }
      var desc = row.desc;
      if (desc === undefined || desc === null || desc === '') {
        var ep = post || linkPost || findPostByRef(title);
        desc = ep ? excerptOf(ep) : '';
      } else {
        desc = String(desc).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      }

      guideItems.push({
        category: catName,
        categoryLink: row.category_link ? withRoot(row.category_link) : catLink(catName),
        date: d,
        title: title,
        desc: desc,
        link: link,
        target: row.target || ''
      });
      return true;
    }

    var guideRows = [];
    if (Array.isArray(guideCfg.items)) guideRows = guideCfg.items.slice();
    if (!guideRows.length) {
      var data = site.data && site.data.guide ? site.data.guide : null;
      if (data && !Array.isArray(data) && Array.isArray(data.items)) data = data.items;
      if (Array.isArray(data)) guideRows = data.slice();
    }
    for (var gr = 0; gr < guideRows.length && guideItems.length < gCount; gr++) {
      addGuideRow(guideRows[gr]);
    }

    /* 不足 count：按日期倒序自动补位（与 guide.ejs 原来的自动模式同规则） */
    if (guideItems.length < gCount) {
      var sortedGuide = allPosts.slice().sort(byDateDesc);
      for (var gi = 0; gi < sortedGuide.length && guideItems.length < gCount; gi++) {
        var gp = sortedGuide[gi];
        if (!gp || !gp.path) continue;
        var gk = pathKey(gp.path);
        if (isUsed(gk)) continue;
        if (catFilter.length) {
          var gnames = catNames(gp);
          if (!gnames.some(function (n) { return catFilter.indexOf(n) !== -1; })) continue;
        }
        mark(gp);
        var gcs = catNames(gp);
        var gcn = gcs.length ? gcs[0] : '';
        guideItems.push({
          category: gcn,
          categoryLink: catLink(gcn),
          date: gp.date,
          title: gp.title,
          desc: excerptOf(gp),
          link: withRoot(gp.path),
          target: ''
        });
      }
    }
  }

  /* ---- 4. 博客模板（图文墙） ---- */
  var galleryPosts = [];
  var galleryCfg = theme.home_gallery && typeof theme.home_gallery === 'object' ? theme.home_gallery : {};
  if (sectionShown('gallery') && boolVal(galleryCfg.enable, true)) {
    var galCount = parseInt(galleryCfg.count, 10);
    if (isNaN(galCount) || galCount < 1) galCount = 6;
    var galCat = String(galleryCfg.list_category || '').trim();
    var galPool = null;
    if (galCat) {
      try {
        var catNode = site.categories ? site.categories.findOne({ name: galCat }) : null;
        if (catNode) galPool = catNode.posts.sort('-date').toArray();
        else console.warn('[home_gallery] 分类「' + galCat + '」不存在，已回落到全站最新文章');
      } catch (e) { galPool = null; }
    }
    if (!galPool) galPool = allPosts.slice().sort(byDateDesc);
    galPool = galPool.filter(function (p) { return p && p.published !== false; });
    for (var gp2 = 0; gp2 < galPool.length && galleryPosts.length < galCount; gp2++) {
      var gpost = galPool[gp2];
      if (!gpost || !gpost.path) continue;
      if (isUsed(pathKey(gpost.path))) continue;
      galleryPosts.push(gpost);
      mark(gpost);
    }
  }

  /* ---- 5. 手机抽屉热评兜底（最新篇，剔除已占用） ---- */
  var mobileHotPosts = [];
  if (sectionOn('popular')) {
    var mhNum = cfgNum('popular_num', 'popular', 'num', 4);
    if (mhNum > 3) mhNum = 3;
    var descPosts = allPosts.slice().sort(byDateDesc);
    for (var mh = 0; mh < descPosts.length && mobileHotPosts.length < mhNum; mh++) {
      var mhp = descPosts[mh];
      if (!mhp || !mhp.path) continue;
      if (isUsed(pathKey(mhp.path))) continue;
      mobileHotPosts.push(mhp);
      mark(mhp);
    }
  }

  /* ---- 6. 手机抽屉随机文章（最多 3 篇） ---- */
  var mobileRandomPosts = [];
  if (sectionOn('random')) {
    var mrNum = cfgNum('random_num', 'random', 'num', 6);
    if (mrNum > 3) mrNum = 3;
    var mrPool = shuffle(allPosts.filter(function (p) {
      return p && p.path && !isUsed(pathKey(p.path));
    }), rand);
    mobileRandomPosts = mrPool.slice(0, Math.min(mrNum, mrPool.length));
    mobileRandomPosts.forEach(mark);
  }

  /* ---- 侧栏开关：以 default-sidebar 配置为准 ---- */
  var sidebars = theme.sidebar && typeof theme.sidebar === 'object' ? theme.sidebar : {};
  var defaultSide = Array.isArray(sidebars['default-sidebar']) ? sidebars['default-sidebar'] : [];

  /* ---- 7. 侧栏图文资讯 ---- */
  var sideRandomPosts = [];
  if (defaultSide.indexOf('random-posts') !== -1 && sectionOn('random')) {
    var srNum = cfgNum('random_num', 'random', 'num', 6);
    var srPool = shuffle(allPosts.filter(function (p) {
      return p && p.path && !isUsed(pathKey(p.path));
    }), rand);
    sideRandomPosts = srPool.slice(0, Math.min(srNum, srPool.length));
    sideRandomPosts.forEach(mark);
  }

  /* ---- 8. 侧栏热评兜底（最新篇，剔除已占用） ---- */
  var sideHotPosts = [];
  if (defaultSide.indexOf('hot-comments') !== -1 && sectionOn('popular')) {
    var shNum = cfgNum('popular_num', 'popular', 'num', 4);
    var shSorted = allPosts.slice().sort(byDateDesc);
    for (var sh = 0; sh < shSorted.length && sideHotPosts.length < shNum; sh++) {
      var shp = shSorted[sh];
      if (!shp || !shp.path) continue;
      if (isUsed(pathKey(shp.path))) continue;
      sideHotPosts.push(shp);
      mark(shp);
    }
  }

  var plan = {
    listPosts: listPosts,
    sliderLinks: sliderLinks,
    guideItems: guideItems,
    galleryPosts: galleryPosts,
    mobileHotPosts: mobileHotPosts,
    mobileRandomPosts: mobileRandomPosts,
    sideRandomPosts: sideRandomPosts,
    sideHotPosts: sideHotPosts
  };
  try { page.__vt_home_plan = plan; } catch (e) {}
  return plan;
});
