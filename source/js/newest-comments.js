/* ============================================================
 * 最新评论列表 —— 侧栏卡片 + 手机抽屉共用（支持多实例）
 *
 * 模板：
 *   - layout/_partial/widgets/recent-comments.ejs（侧栏 #card-newest-comments）
 *   - layout/_partial/mobile-menu.ejs（手机抽屉 .mobile-recent-comments）
 *   两者共用同一份 data-* 契约：data-recent-comments / data-limit / data-avatar /
 *   data-storage / data-loading / data-empty / data-error。
 * 本脚本 <script> 上带 data-env（Twikoo 服务地址）与 data-js（SDK 路径），
 * 由 footer.ejs 或 mobile-menu.ejs 注入；同页可能出现两个 <script>（同 URL），
 * 用 data-vt-rc-bound 标记已接管实例，重复执行直接跳过，不重复请求。
 *
 * 流程：
 *   1. 先用 localStorage 缓存渲染（各实例按自己的 data-limit 截取），避免闪烁；
 *   2. 无缓存则调 twikoo.getRecentComments（一次拉 max(limit) 条）并渲染到所有实例；
 *   3. 失败时回退缓存，再失败才显示错误文案。
 * 依赖：Twikoo 2.x 前端 SDK（/lib/twikoo/twikoo.min.js），含 getRecentComments。
 * ============================================================ */
(function () {
    'use strict';

    var boxes = document.querySelectorAll('[data-recent-comments]');
    if (!boxes.length) return;

    var script = document.currentScript;
    if (!script) {
        var all = document.getElementsByTagName('script');
        for (var i = all.length - 1; i >= 0; i--) {
            if (all[i].getAttribute('data-env')) { script = all[i]; break; }
        }
    }
    if (!script) return;

    var ENV = script.getAttribute('data-env') || '';
    var SDK = script.getAttribute('data-js') || '/lib/twikoo/twikoo.min.js';
    if (!/^https?:\/\//i.test(ENV)) return;

    var CACHE_KEY = 'vt-newest-comments:' + ENV;

    /* ---------- 收集本页尚未接管的实例（已接管的跳过，防重复渲染/请求） ---------- */
    var instances = [];
    for (var b = 0; b < boxes.length; b++) {
        var box = boxes[b];
        if (box.getAttribute('data-vt-rc-bound') === '1') continue;
        box.setAttribute('data-vt-rc-bound', '1');
        var list = box.querySelector('.divComments');
        if (!list) continue;
        var limit = parseInt(box.getAttribute('data-limit'), 10);
        if (isNaN(limit) || limit <= 0) limit = 6;
        var storage = parseInt(box.getAttribute('data-storage'), 10);
        if (isNaN(storage) || storage <= 0) storage = 10;
        instances.push({
            list: list,
            limit: limit,
            showAvatar: box.getAttribute('data-avatar') !== 'false',
            ttl: storage * 60 * 1000,
            loading: box.getAttribute('data-loading') || '加载中...',
            empty: box.getAttribute('data-empty') || '暂无评论',
            error: box.getAttribute('data-error') || '评论加载失败，请稍后再试'
        });
    }
    if (!instances.length) return;

    var MAX_LIMIT = 0;
    for (var m = 0; m < instances.length; m++) {
        if (instances[m].limit > MAX_LIMIT) MAX_LIMIT = instances[m].limit;
    }

    /* ---------- 工具（对齐 butterfly common.pug） ---------- */
    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /* URL 协议白名单：只允许 http/https 与站内相对地址，拒绝 javascript:/data: 等 */
    function safeUrl(raw, fallback) {
        var s = String(raw == null ? '' : raw).trim();
        if (!s) return fallback;
        s = s.replace(/[\u0000-\u0020\u007f]+/g, '');
        if (/^\/\//.test(s)) return escapeHtml('https:' + s);
        if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
            return /^https?:/i.test(s) ? escapeHtml(s) : fallback;
        }
        if (s.charAt(0) === '/' || s.charAt(0) === '#' || s.charAt(0) === '?') return escapeHtml(s);
        return fallback;
    }

    function changeContent(content) {
        if (!content) return '';
        content = String(content)
            .replace(/<img[^>]*>/gi, '[图片]')
            .replace(/<pre><code>[\s\S]*?<\/pre>/gi, '[代码]')
            .replace(/<a[^>]+?>[\s\S]*?<\/a>/gi, '[链接]')
            .replace(/<code[^>]*?>[\s\S]*?<\/code>/gi, '[代码]')
            .replace(/<[^>]+>/g, '')
            .trim();
        var chars = Array.from(content);
        if (chars.length > 150) content = chars.slice(0, 150).join('') + '...';
        return content;
    }

    function cacheGet() {
        try {
            var raw = localStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            var box2 = JSON.parse(raw);
            if (!box2 || box2.exp < Date.now() || !Array.isArray(box2.data)) return null;
            return box2.data;
        } catch (e) { return null; }
    }

    function cacheSet(data) {
        try {
            var ttl = instances[0].ttl;
            localStorage.setItem(CACHE_KEY, JSON.stringify({ exp: Date.now() + ttl, data: data }));
        } catch (e) { /* 隐私模式忽略 */ }
    }

    /* ---------- 渲染（DOM 对齐 itlaoli #divComments 最新留言） ---------- */
    function formatDate(v) {
        if (!v) return '';
        var d = new Date(v);
        if (isNaN(d.getTime())) return '';
        function p(n) { return n < 10 ? '0' + n : '' + n; }
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    function placeholder(inst, text) {
        inst.list.innerHTML = '<li class="vt-rc-placeholder">' + escapeHtml(text) + '</li>';
    }

    function render(inst, array) {
        if (!array || !array.length) {
            placeholder(inst, inst.empty);
            return;
        }
        var html = array.slice(0, inst.limit).map(function (item) {
            var url = safeUrl(item.url || '#', '#');
            var h = '<li class="side-new-comments"><strong></strong><b></b>'
                  + '<div class="newComments-info">';
            if (inst.showAvatar) {
                var avatar = safeUrl(item.avatar || '', '');
                h += '<div class="newComments-deanxz"><a href="' + url + '" title="用户昵称：' + escapeHtml(item.nick) + '">'
                   + (avatar ? '<img src="' + avatar + '" alt="' + escapeHtml(item.nick) + '" loading="lazy">' : '')
                   + '</a></div>';
            }
            h += '<div class="newComments-text"><a href="' + url + '" title="' + escapeHtml(item.content) + '">'
               + escapeHtml(item.content) + '</a></div>'
               + '<div class="newComments-mary"><em>' + escapeHtml(item.nick) + '</em>'
               + '<span class="spot"></span>' + escapeHtml(formatDate(item.date)) + '</div>'
               + '</div></li>';
            return h;
        }).join('');
        inst.list.innerHTML = html;
    }

    /* ---------- 拉数据 ---------- */
    function loadSdk(done) {
        if (typeof window.twikoo !== 'undefined' && typeof window.twikoo.getRecentComments === 'function') {
            return done();
        }
        var s = document.createElement('script');
        s.src = SDK;
        s.onload = function () { done(); };
        s.onerror = function () { done(new Error('twikoo sdk load failed')); };
        document.head.appendChild(s);
    }

    function applyCached() {
        var cached = cacheGet();
        if (!cached) return false;
        for (var i = 0; i < instances.length; i++) render(instances[i], cached);
        return true;
    }

    function fetchAndRender() {
        loadSdk(function (err) {
            if (err || typeof window.twikoo === 'undefined' || typeof window.twikoo.getRecentComments !== 'function') {
                fallback();
                return;
            }
            window.twikoo.getRecentComments({
                envId: ENV,
                pageSize: MAX_LIMIT,
                includeReply: true
            }).then(function (res) {
                var arr = (res || []).map(function (e) {
                    return {
                        content: changeContent(e.comment),
                        avatar: e.avatar,
                        nick: e.nick,
                        url: (e.url || '') + '#' + e.id,
                        date: e.created ? new Date(e.created).toISOString() : ''
                    };
                });
                cacheSet(arr);
                for (var i = 0; i < instances.length; i++) render(instances[i], arr);
            }).catch(function () {
                fallback();
            });
        });
    }

    function fallback() {
        if (applyCached()) return;
        for (var i = 0; i < instances.length; i++) placeholder(instances[i], instances[i].error);
    }

    /* 先用缓存渲染，再决定是否请求 */
    if (!applyCached()) {
        for (var i = 0; i < instances.length; i++) placeholder(instances[i], instances[i].loading);
    }
    fetchAndRender();
})();
