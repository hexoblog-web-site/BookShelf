/*!
 * random-posts.js —— 侧栏「图文资讯」换一换
 *
 * 模板：layout/_partial/widgets/random-posts.ejs
 * 数据：/random-posts.json（scripts/random-posts.js 构建期生成）
 *
 * 首屏 6 篇已在生成期随机挑好并直出（无 JS 也能看）；
 * 点击「换一换」时才懒加载整站文章索引，本地洗牌重排当前 6 张卡片，
 * 不刷新页面、不请求后端接口。索引只拉一次并缓存在节点上。
 */
(function () {
    'use strict';

    function shuffle(arr) {
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = arr[i];
            arr[i] = arr[j];
            arr[j] = t;
        }
        return arr;
    }

    function getBox(node) {
        return node && node.closest ? node.closest('.vt-random-posts') : null;
    }

    function loadPool(box) {
        if (box._vtRandomPool) return Promise.resolve(box._vtRandomPool);
        if (box._vtRandomLoading) return box._vtRandomLoading;

        var url = box.getAttribute('data-json');
        if (!url || !window.fetch) return Promise.reject(new Error('fetch unavailable'));

        box._vtRandomLoading = window.fetch(url, { credentials: 'same-origin' })
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (list) {
                box._vtRandomPool = Array.isArray(list) ? list : [];
                box._vtRandomLoading = null;
                return box._vtRandomPool;
            })
            .catch(function (err) {
                box._vtRandomLoading = null;
                throw err;
            });

        return box._vtRandomLoading;
    }

    function createItem(item, defaultThumb) {
        var li = document.createElement('li');
        li.className = 'r-item';

        var wrap = document.createElement('div');
        wrap.className = 'r-item-wrap';

        var thumb = document.createElement('a');
        thumb.className = 'r-thumb';
        thumb.setAttribute('href', item.url);
        thumb.setAttribute('title', item.title);

        var img = document.createElement('img');
        img.onerror = function () {
            this.onerror = null;
            if (defaultThumb) this.src = defaultThumb;
        };
        img.src = item.thumb || defaultThumb;
        img.alt = item.title;
        img.setAttribute('width', '480');
        img.setAttribute('height', '270');
        img.setAttribute('loading', 'lazy');
        thumb.appendChild(img);

        var h4 = document.createElement('h3');
        h4.className = 'r-title';

        var link = document.createElement('a');
        link.setAttribute('href', item.url);
        link.setAttribute('title', item.title);
        link.textContent = item.title;
        h4.appendChild(link);

        wrap.appendChild(thumb);
        wrap.appendChild(h4);
        li.appendChild(wrap);
        return li;
    }

    function normUrl(u) {
        try {
            return new URL(u, window.location.href).href;
        } catch (e) {
            return String(u || '');
        }
    }

    /* 页面上其它板块（当前卡片之外）已经展示的文章链接：换一换时尽量避开，
       别把正文里刚看过的文章又抽回来 */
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

    function pick(pool, count, current, avoid) {
        avoid = avoid || {};
        var fresh = [];
        var used = [];
        for (var i = 0; i < pool.length; i++) {
            var it = pool[i];
            if (!it || !it.url) continue;
            if (current.indexOf(it.url) !== -1 || avoid[normUrl(it.url)]) used.push(it);
            else fresh.push(it);
        }
        shuffle(fresh);
        var picked = fresh.slice(0, Math.min(count, fresh.length));

        /* 未展示过的文章不够一整批时，再从已出现过的里补（极端情况） */
        if (picked.length < count) {
            shuffle(used);
            picked = picked.concat(used.slice(0, count - picked.length));
        }
        return picked;
    }

    document.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('.vt-random-posts .r-item-btn') : null;
        if (!btn) return;
        e.preventDefault();

        var box = getBox(btn);
        var list = box ? box.querySelector('.side_random') : null;
        if (!box || !list || box._vtRandomBusy) return;

        /* 图标转一圈 */
        btn.classList.remove('is-spinning');
        void btn.offsetWidth;
        btn.classList.add('is-spinning');
        window.setTimeout(function () {
            btn.classList.remove('is-spinning');
        }, 550);

        var count = parseInt(box.getAttribute('data-count') || '6', 10);
        if (isNaN(count) || count <= 0) count = 6;
        var defaultThumb = box.getAttribute('data-default-thumb') || '';

        var current = Array.prototype.map.call(
            list.querySelectorAll('a.r-thumb'),
            function (a) { return a.getAttribute('href'); }
        );

        box._vtRandomBusy = true;
        loadPool(box).then(function (pool) {
            if (!pool.length) return;
            var picked = pick(pool, count, current, collectAvoid(box));

            list.classList.add('is-switching');
            window.setTimeout(function () {
                var frag = document.createDocumentFragment();
                picked.forEach(function (item) {
                    frag.appendChild(createItem(item, defaultThumb));
                });
                list.innerHTML = '';
                list.appendChild(frag);
                list.classList.remove('is-switching');
                box._vtRandomBusy = false;
            }, 150);
        }).catch(function () {
            box._vtRandomBusy = false;
        });
    });
})();
