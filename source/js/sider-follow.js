/* ============================================================
 * sider-follow.js —— 列表页侧栏整列「跟随滚动」（负 top 粘顶）
 *
 * 背景：
 *   .main-container 是 flex，默认 align-items:stretch，会把侧栏拉成
 *   和主栏一样高（首页主栏 2546px，侧栏 5 块内容其实只有约 1750px）。
 *   旧版用「整列 sticky + max-height:calc(100vh - 40px) + overflow-y:auto」，
 *   侧栏被裁成一屏，下半截只能在列内滚动 → 「被吞掉」+ 那条细滚动条。
 *
 * 现在的做法（bookshelf-extra.css 里 .sider-follow 那一段配合）：
 *   1) 先把侧栏改成 align-self:flex-start，量到内容自然高 h；
 *   2) top = min(20, 视口高 - h - 20)：
 *        h < 视口  → top:20px，常规粘顶；
 *        h > 视口  → top 为负，整列先随页面一起滚，直到「侧栏底部」
 *                    对齐视口底部才钉住跟随。滚动过程中所有模块都
 *                    由页面滚动自然露出，不裁剪、不产生内部滚动条。
 *   3) 只有脚本成功执行才加 .sider-follow；JS 未加载 / 窄屏时
 *      保持 CSS 里的普通流静态侧栏（不会把内容重新吞掉）。
 *
 * 文章页 .sider-post 不走这里：那边由 .vt-toc-aside 自己的目录粘顶负责。
 * ============================================================ */
(function () {
    'use strict';

    var GAP = 20;                       // 与主题目录 .vt-toc-aside 的 top:20px 一致
    var mq = window.matchMedia('(min-width: 768px)');
    var sider = document.querySelector('.main-container > .sider:not(.sider-post)');
    if (!sider) return;

    var lastH = -1, lastVh = -1, lastOn = null, pending = 0;

    function sync() {
        pending = 0;
        var on = mq.matches;
        if (!on) {
            sider.classList.remove('sider-follow');
            sider.style.removeProperty('--sider-follow-top');
            lastH = -1; lastVh = -1; lastOn = on;
            return;
        }

        /* 必须先加类（align-self:flex-start），否则量到的是被拉伸后的主栏高度 */
        sider.classList.add('sider-follow');

        var h = sider.offsetHeight;
        var vh = window.innerHeight;
        if (!h || (h === lastH && vh === lastVh && on === lastOn)) return;

        var top = Math.min(GAP, vh - h - GAP);
        sider.style.setProperty('--sider-follow-top', top.toFixed(1) + 'px');
        lastH = h; lastVh = vh; lastOn = on;
    }

    function schedule() {
        if (pending) return;
        pending = window.requestAnimationFrame(sync);
    }

    /* 脚本挂在 </body> 前，DOM 已就绪，先同步算一次避免首屏跳动 */
    sync();

    window.addEventListener('load', schedule);
    window.addEventListener('resize', schedule, { passive: true });
    if (mq.addEventListener) mq.addEventListener('change', schedule);
    else if (mq.addListener) mq.addListener(schedule);

    /* 字体 / 缩略图 / 异步模块改变侧栏高度时重算 */
    if (window.ResizeObserver) {
        new ResizeObserver(schedule).observe(sider);
    }
})();
