/*!
 * hot-comments.js —— 「热评文章」按评论数实时排行（支持页面上多个实例）
 *
 * 模板：layout/_partial/widgets/hot-comments.ejs（侧栏）、layout/_partial/mobile-menu.ejs（手机抽屉）
 *   两者共用同一份 data-* 契约：data-hot-comments / data-count / data-pool / data-default-thumb。
 *   抽屉与侧栏可能同时存在（各带一个 <script>，同 URL 会执行两次）——用 data-vt-hot-bound
 *   标记已接管实例，重复执行直接跳过，不重复请求。
 * 数据：
 *   1. /random-posts.json —— 全站文章池 { title, url, thumb, date }
 *   2. Twikoo 服务（页脚 script[data-twikoo]）—— GET_COMMENTS_COUNT 批量查评论数
 * 过程：一次 POST 问完全部文章 → 按评论数倒序（同数按发布日期新→旧）→ 缓存全量结果 →
 *       每个实例按自己的 data-count 取前 N 篇重绘。
 *       重绘时避开页面上其它板块（列表 / 轮播 / 导读 / 图文墙 / 随机文章等）已经展示的
 *       文章链接，多个热评实例之间也互不取重（桌面侧栏优先，手机抽屉取后续名次），
 *       避免同一篇文章在首页多处重复曝光。
 * 缓存：sessionStorage 10 分钟，避免每次翻页都批量查询；失败则保留服务端兜底列表。
 */
(function () {
    'use strict';

    var boxes = document.querySelectorAll('[data-hot-comments]');
    if (!boxes.length) return;

    var CACHE_KEY = 'vt-hot-comments:v1';
    var CACHE_MAX = 80; /* 缓存最多留前 80 名：重排时要跳过页面已展示的文章，多留一些名次才够取 */
    var TTL = 10 * 60 * 1000;

    function normUrl(u) {
        try {
            return new URL(u, window.location.href).href;
        } catch (e) {
            return String(u || '');
        }
    }

    /* 页面上其它板块已展示的文章链接（排除所有热评框自身） */
    function collectPageUrls() {
        var set = {};
        var links = document.querySelectorAll('a[href]');
        for (var i = 0; i < links.length; i++) {
            var a = links[i];
            if (a.closest && a.closest('[data-hot-comments]')) continue;
            var href = a.getAttribute('href') || '';
            if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) continue;
            set[normUrl(a.href)] = true;
        }
        return set;
    }

    function getEnv() {
        var s = document.querySelector('script[data-twikoo]') || document.querySelector('script[data-env]');
        if (!s) return '';
        var v = s.getAttribute('data-twikoo') || s.getAttribute('data-env') || '';
        return /^https?:\/\//i.test(v) ? v : '';
    }

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function cacheGet() {
        try {
            var raw = sessionStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            var box2 = JSON.parse(raw);
            if (!box2 || box2.exp < Date.now() || !Array.isArray(box2.data)) return null;
            return box2.data;
        } catch (e) { return null; }
    }

    function cacheSet(data) {
        try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({ exp: Date.now() + TTL, data: data }));
        } catch (e) { /* 隐私模式忽略 */ }
    }

    function getPool(POOL_URL) {
        if (window.__vtHotPool) return Promise.resolve(window.__vtHotPool);
        if (window.__vtHotPoolLoading) return window.__vtHotPoolLoading;
        window.__vtHotPoolLoading = window.fetch(POOL_URL, { credentials: 'same-origin' })
            .then(function (r) {
                if (!r.ok) throw new Error('pool HTTP ' + r.status);
                return r.json();
            })
            .then(function (data) {
                window.__vtHotPool = Array.isArray(data) ? data : [];
                window.__vtHotPoolLoading = null;
                return window.__vtHotPool;
            })
            .catch(function (err) {
                window.__vtHotPoolLoading = null;
                throw err;
            });
        return window.__vtHotPoolLoading;
    }

    function getCounts(env, urls) {
        if (window.__vtHotCountsPromise) return window.__vtHotCountsPromise;
        var p = window.fetch(env, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'GET_COMMENTS_COUNT', urls: urls })
        }).then(function (r) {
            if (!r.ok) throw new Error('twikoo HTTP ' + r.status);
            return r.json();
        }).then(function (res) {
            var map = {};
            var rows = (res && res.data) || [];
            for (var i = 0; i < rows.length; i++) {
                var row = rows[i];
                if (row && row.url) map[row.url] = parseInt(row.count, 10) || 0;
            }
            return map;
        });
        window.__vtHotCountsPromise = p;
        p.catch(function () { window.__vtHotCountsPromise = null; });
        return p;
    }

    function render(inst, items) {
        if (!items || !items.length) return;
        var COUNT = inst.count;
        /* 移动端抽屉里的列表不用标题标签，避免隐藏菜单在正文 H1 之前冒出 H3 */
        var tag = inst.list.closest && inst.list.closest('.mobile-menu') ? 'div' : 'h3';
        var DEFAULT_THUMB = inst.defaultThumb;
        inst.list.innerHTML = items.slice(0, COUNT).map(function (item, idx) {
            var num = idx + 1;
            var cls = num <= 3 ? 'num' + num : '';
            var thumb = item.thumb || DEFAULT_THUMB;
            var title = esc(item.title);
            return '<li><a href="' + esc(item.url) + '" title="' + title + '（评论：' + item.count + '次）">'
                + '<div class="hotcom-img"><img src="' + esc(thumb) + '" alt="' + title + '" width="160" height="90" loading="lazy"></div>'
                + '<div class="hotcom-left">'
                + '<' + tag + ' class="hot-com-title"><span class="' + cls + '" aria-hidden="true">' + num + '</span>' + title + '</' + tag + '>'
                + '<div class="hot-com-clock">评论：' + item.count + '</div>'
                + '</div></a></li>';
        }).join('');

        var imgs = inst.list.querySelectorAll('.hotcom-img img');
        for (var i = 0; i < imgs.length; i++) {
            imgs[i].addEventListener('error', function () {
                this.onerror = null;
                if (DEFAULT_THUMB) this.src = DEFAULT_THUMB;
            });
        }
    }

    function build(env, POOL_URL) {
        return getPool(POOL_URL).then(function (pool) {
            var urls = [];
            for (var i = 0; i < pool.length; i++) {
                if (pool[i] && pool[i].url) urls.push(pool[i].url);
            }
            if (!urls.length) return [];
            return getCounts(env, urls).then(function (map) {
                var items = [];
                for (var j = 0; j < pool.length; j++) {
                    var p = pool[j];
                    if (!p || !p.url) continue;
                    items.push({
                        title: p.title || '',
                        url: p.url,
                        thumb: p.thumb || '',
                        date: p.date || 0,
                        count: map[p.url] || 0
                    });
                }
                items.sort(function (a, b) {
                    return (b.count - a.count) || (b.date - a.date);
                });
                return items;
            });
        });
    }

    /* 收集本页尚未接管的实例（已接管的跳过，防止脚本重复执行时二次渲染） */
    var instances = [];
    for (var b = 0; b < boxes.length; b++) {
        var box = boxes[b];
        if (box.getAttribute('data-vt-hot-bound') === '1') continue;
        box.setAttribute('data-vt-hot-bound', '1');
        var list = box.querySelector('.side_con');
        if (!list) continue;
        var COUNT = parseInt(box.getAttribute('data-count'), 10);
        if (isNaN(COUNT) || COUNT <= 0) COUNT = 4;
        instances.push({
            list: list,
            count: COUNT,
            defaultThumb: box.getAttribute('data-default-thumb') || '',
            poolUrl: box.getAttribute('data-pool') || '',
            mobile: !!(box.closest && box.closest('.mobile-menu'))
        });
    }
    if (!instances.length) return;

    /* 按页面已展示内容去重后重绘所有实例：
       1) 跳过其它板块已展示的文章链接；
       2) 实例之间互不取重，桌面侧栏优先拿前面的名次，手机抽屉拿后面的。 */
    function applyAll(items) {
        if (!items || !items.length) return;
        var pageUrls = collectPageUrls();
        var assigned = {};
        var ordered = instances.slice().sort(function (a, b) {
            return (a.mobile ? 1 : 0) - (b.mobile ? 1 : 0);
        });
        for (var i = 0; i < ordered.length; i++) {
            var inst = ordered[i];
            var picked = [];
            for (var j = 0; j < items.length && picked.length < inst.count; j++) {
                var it = items[j];
                if (!it || !it.url) continue;
                var nu = normUrl(it.url);
                if (pageUrls[nu] || assigned[nu]) continue;
                assigned[nu] = true;
                picked.push(it);
            }
            if (picked.length) render(inst, picked);
        }
    }

    var cached = cacheGet();
    if (cached) applyAll(cached);

    var env = getEnv();
    if (!env) return;
    var POOL_URL = '';
    for (var u = 0; u < instances.length; u++) {
        if (instances[u].poolUrl) { POOL_URL = instances[u].poolUrl; break; }
    }
    if (!POOL_URL) return;

    build(env, POOL_URL).then(function (items) {
        if (!items.length) return;
        cacheSet(items.slice(0, CACHE_MAX));
        applyAll(items);
    }).catch(function () {
        /* 评论服务不可用：保留服务端输出（最新 N 篇） */
    });
})();
