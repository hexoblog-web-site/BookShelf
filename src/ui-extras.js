/**
 * 阅读进度线与桌面导航高亮（从原 index.js 尾部补丁收回源码管理）
 *
 * 1. #percentageCounter 导航条底边阅读进度线（rAF 节流）
 * 2. .header.pc .nav-pills 按当前地址给菜单项点亮 .active（首页仅在根路径点亮）
 */
export default function uiExtrasInit() {
  var bar = document.getElementById('percentageCounter');
  if (bar) {
    var ticking = false;
    var updateProgress = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var y = window.scrollY || doc.scrollTop || 0;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      bar.style.width = (p * 100).toFixed(2) + '%';
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(updateProgress);
        ticking = true;
      }
    }, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  var list = document.querySelectorAll('.header.pc .nav-pills > li > a');
  if (!list.length) return;

  function norm(p) {
    try { p = decodeURIComponent(p); } catch (e) { /* 保留原值 */ }
    if (p.length > 1) p = p.replace(/\/+$/, '');
    return p || '/';
  }

  var here = norm(location.pathname);
  Array.prototype.forEach.call(list, function (a) {
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || href.indexOf('javascript:') === 0) return;
    var path = norm(new URL(a.href, location.href).pathname);
    if (path === '/' ? here === '/' : (here === path || here.indexOf(path + '/') === 0)) {
      a.parentNode.classList.add('active');
    }
  });
}
