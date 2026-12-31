/*!
 * mobile-random-posts.js —— 手机抽屉「随机文章」换一批
 *
 * 模板：layout/_partial/mobile-menu.ejs
 *   .mobile-random-posts[data-mobile-random][data-count][data-pool][data-default-thumb]
 *   列表项版式与热评文章一致：左侧缩略图 72×41 + 右侧两行标题 + 底部日期。
 * 数据：/random-posts.json（scripts/random-posts.js 构建期生成）[{ title, url, thumb, date }]
 *
 * 首屏 3 篇由生成期随机挑好直出（无 JS 也能看）；
 * 点击「换一批」时才懒加载整站文章索引，排除当前已展示的链接后本地洗牌重排，
 * 不刷新页面、不请求后端接口。索引只拉一次并保存在 window 上，多实例共用。
 */
(function () {
    'use strict';

    var boxes = document.querySelectorAll('[data-mobile-random]');
    if (!boxes.length) return;

    function esc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatDate(ts) {
        var n = Number(ts);
        if (!n || isNaN(n)) return '';
        var d = new Date(n);
        if (isNaN(d.getTime())) return '';
        function p(x) { return x < 10 ? '0' + x : '' + x; }
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    function shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = arr[i];
            arr[i] = arr[j];
            arr[j] = t;
        }
        return arr;
    }

    function normUrl(href) {
        try {
            var a = document.createElement('a');
            a.href = href;
            return a.href;
        } catch (e) {
            return String(href || '');
        }
    }

    function loadPool(url) {
        if (window.__vtMobileRandomPool) return Promise.resolve(window.__vtMobileRandomPool);
        if (window.__vtMobileRandomLoading) return window.__vtMobileRandomLoading;
        if (!url || !window.fetch) return Promise.reject(new Error('fetch unavailable'));

        window.__vtMobileRandomLoading = window.fetch(url, { credentials: 'same-origin' })
            .then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then(function (list) {
                window.__vtMobileRandomPool = (Array.isArray(list) ? list : []).filter(function (it) {
                    return it && it.url;
                });
                window.__vtMobileRandomLoading = null;
                return window.__vtMobileRandomPool;
            })
            .catch(function (err) {
                window.__vtMobileRandomLoading = null;
                throw err;
            });
        return window.__vtMobileRandomLoading;
    }

    /* 当前卡片之外的链接（页面正文、抽屉其它列表）：换一批时避开，减少重复曝光 */
    function collectAvoid(box) {
        var set = {};
        var links = document.querySelectorAll('a[href]');
        for (var i = 0; i < links.length; i++) {
            var a = links[i];
            if (box && box.contains(a)) continue;
            var href = a.getAttribute('href') || '';
            if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) continue;
            set[normUrl(a.href)] = true;
        }
        return set;
    }

    /* 先从未展示过的文章里随机取，不够再补已展示的，保证点「换一批」一定有变化 */
    function pick(pool, count, current, avoid) {
        avoid = avoid || {};
        var fresh = [];
        var used = [];
        for (var i = 0; i < pool.length; i++) {
            var nu = normUrl(pool[i].url);
            if (current.indexOf(nu) === -1 && !avoid[nu]) fresh.push(pool[i]);
            else used.push(pool[i]);
        }
        shuffle(fresh);
        shuffle(used);
        return fresh.concat(used).slice(0, count);
    }

    function render(box, items) {
        var list = box.querySelector('.side_con');
        if (!list) return;
        var def = box.getAttribute('data-default-thumb') || '';
        list.innerHTML = items.map(function (item) {
            var title = esc(item.title || '');
            var thumb = esc(item.thumb || def);
            var href = esc(item.url || '#');
            return '<li><a href="' + href + '" title="' + title + '">'
                + '<div class="hotcom-img"><img src="' + thumb + '" alt="' + title + '" width="160" height="90" loading="lazy"></div>'
                + '<div class="hotcom-left">'
                + '<div class="hot-com-title">' + title + '</div>'
                + '<div class="hot-com-clock">' + esc(formatDate(item.date)) + '</div>'
                + '</div></a></li>';
        }).join('');

        var imgs = list.querySelectorAll('.hotcom-img img');
        for (var i = 0; i < imgs.length; i++) {
            imgs[i].addEventListener('error', function () {
                this.onerror = null;
                if (def) this.src = def;
            });
        }
    }

    for (var b = 0; b < boxes.length; b++) {
        (function (box) {
            var btn = box.querySelector('.mobile-random-refresh');
            if (!btn) return;
            var busy = false;

            btn.addEventListener('click', function () {
                if (busy) return;
                var poolUrl = box.getAttribute('data-pool') || '';
                if (!poolUrl) return;

                var count = parseInt(box.getAttribute('data-count'), 10);
                if (isNaN(count) || count <= 0) count = 3;

                var current = [];
                var links = box.querySelectorAll('.side_con > li > a');
                for (var i = 0; i < links.length; i++) {
                    var h = links[i].getAttribute('href');
                    if (h) current.push(normUrl(h));
                }

                busy = true;
                btn.classList.remove('is-spinning');
                void btn.offsetWidth;
                btn.classList.add('is-spinning');
                window.setTimeout(function () {
                    btn.classList.remove('is-spinning');
                }, 550);

                loadPool(poolUrl).then(function (pool) {
                    if (pool.length) render(box, pick(pool, count, current, collectAvoid(box)));
                    busy = false;
                }).catch(function () {
                    busy = false;
                });
            });
        })(boxes[b]);
    }
})();
