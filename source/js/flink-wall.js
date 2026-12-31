/* ============================================================
 * flink-wall.js —— 友链页顶部头像墙的交互
 *
 * 只在 /links/ 加载（links.ejs 里按 wall_on 输出，带 ?v= 版本号）。
 * 负责两件事：
 *   1) 「随机访问」按钮：从墙上已有的链接里随便抽一个，新窗口打开；
 *   2) 循环滚动的保底：两份内容拼起来还不够一屏时（友链特别少），
 *      加 .is-static 停掉动画、只留一份居中，避免滚动时露出空白。
 *
 * 循环本身是纯 CSS 动画（translate3d 0 → -50%），JS 不参与逐帧计算，
 * 所以滚动时不会掉帧；鼠标悬停暂停也写在 CSS 里。
 * ============================================================ */
(function () {
    'use strict';

    /* ---------- 随机访问 ---------- */
    var btn = document.querySelector('[data-flink-random]');
    if (btn) {
        btn.addEventListener('click', function () {
            var nodes = document.querySelectorAll('.flink-wall-icon[href]');
            var seen = {};
            var urls = [];
            for (var i = 0; i < nodes.length; i++) {
                var href = nodes[i].getAttribute('href');
                /* 同一位朋友在墙上出现两次（无缝循环复制了一份），去重 */
                if (!href || seen[href]) continue;
                seen[href] = 1;
                urls.push(href);
            }
            if (!urls.length) return;
            var pick = urls[Math.floor(Math.random() * urls.length)];
            window.open(pick, '_blank', 'noopener');
        });
    }

    /* ---------- 循环保底 ---------- */
    var viewport = document.querySelector('.flink-wall-viewport');
    var track = document.querySelector('.flink-wall-track');
    if (!viewport || !track) return;

    function sync() {
        /* 两份内容等宽，一半就是一份的宽度 */
        var half = track.scrollWidth / 2;
        var enough = half > viewport.clientWidth + 4;
        track.classList.toggle('is-static', !enough);
    }

    sync();
    window.addEventListener('resize', sync);
    /* 头像是外链，图片加载完宽度可能变，load 后再校一次 */
    window.addEventListener('load', sync);
})();
