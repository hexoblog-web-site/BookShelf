/* ============================================================
 * 最新评论卡片 —— 1:1 复刻 butterfly 的 newest-comments 逻辑
 *
 * 模板：layout/_partial/widgets/recent-comments.ejs
 *   #card-newest-comments 上带 data-limit / data-avatar / data-storage /
 *   data-loading / data-empty / data-error
 * 本脚本 <script> 上带 data-env（Twikoo 服务地址）与 data-js（SDK 路径），
 * 由 footer.ejs 注入。
 *
 * 流程：
 *   1. 先用 localStorage 缓存渲染，避免每次都从「加载中…」闪一下；
 *   2. 无缓存则调 twikoo.getRecentComments 拉最近评论并渲染；
 *   3. 失败时回退缓存，再失败才显示错误文案。
 * 依赖：Twikoo 2.x 前端 SDK（/lib/twikoo/twikoo.min.js），含 getRecentComments。
 * ============================================================ */
(function () {
    'use strict';

    var box = document.getElementById('card-newest-comments');
    if (!box) return;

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

    var LIMIT = parseInt(box.getAttribute('data-limit'), 10) || 6;
    var SHOW_AVATAR = box.getAttribute('data-avatar') !== 'false';
    var TTL = (parseInt(box.getAttribute('data-storage'), 10) || 10) * 60 * 1000;
    var LOADING = box.getAttribute('data-loading') || '加载中...';
    var EMPTY = box.getAttribute('data-empty') || '暂无评论';
    var ERROR = box.getAttribute('data-error') || '评论加载失败，请稍后再试';

    var CACHE_KEY = 'vt-newest-comments:' + ENV;
    var list = box.querySelector('.aside-list');
    if (!list) return;

    /* ---------- 工具（对齐 butterfly common.pug） ---------- */
    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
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

    function diffDate(date) {
        if (!date) return '';
        var d = new Date(date);
        if (isNaN(d.getTime())) return '';
        var diff = Math.max(0, (Date.now() - d.getTime()) / 1000);
        if (diff < 60) return '刚刚';
        if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
        if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
        if (diff < 2592000) return Math.floor(diff / 86400) + '天前';
        if (diff < 31536000) return Math.floor(diff / 2592000) + '个月前';
        return Math.floor(diff / 31536000) + '年前';
    }

    function cacheGet() {
        try {
            var raw = localStorage.getItem(CACHE_KEY);
            if (!raw) return null;
            var box2 = JSON.parse(raw);
            if (!box2 || box2.exp < Date.now()) return null;
            return box2.data;
        } catch (e) { return null; }
    }

    function cacheSet(data) {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ exp: Date.now() + TTL, data: data }));
        } catch (e) { /* 隐私模式忽略 */ }
    }

    /* ---------- 渲染（DOM 与 butterfly 完全一致） ---------- */
    function render(array) {
        var html = '';
        if (array && array.length) {
            html = array.map(function (item) {
                var h = '<div class="aside-list-item">';
                if (SHOW_AVATAR && item.avatar) {
                    h += '<a href="' + escapeHtml(item.url) + '" class="thumbnail">'
                       + '<img src="' + escapeHtml(item.avatar) + '" alt="' + escapeHtml(item.nick) + '">'
                       + '</a>';
                }
                h += '<div class="content">'
                   + '<a class="comment" href="' + escapeHtml(item.url) + '" title="' + escapeHtml(item.content) + '">'
                   + escapeHtml(item.content) + '</a>'
                   + '<div class="name"><span>' + escapeHtml(item.nick) + ' / </span>'
                   + '<time datetime="' + escapeHtml(item.date) + '">' + escapeHtml(diffDate(item.date)) + '</time>'
                   + '</div></div></div>';
                return h;
            }).join('');
        } else {
            html = '<span>' + escapeHtml(EMPTY) + '</span>';
        }
        list.innerHTML = html;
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

    function fetchAndRender() {
        loadSdk(function (err) {
            if (err || typeof window.twikoo === 'undefined' || typeof window.twikoo.getRecentComments !== 'function') {
                fallback();
                return;
            }
            window.twikoo.getRecentComments({
                envId: ENV,
                pageSize: LIMIT,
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
                render(arr);
            }).catch(function () {
                fallback();
            });
        });
    }

    function fallback() {
        var cached = cacheGet();
        if (cached) render(cached);
        else list.textContent = ERROR;
    }

    /* 先用缓存渲染，再决定是否请求 */
    var cached = cacheGet();
    if (cached) render(cached);
    else list.innerHTML = '<span>' + escapeHtml(LOADING) + '</span>';
    fetchAndRender();
})();
