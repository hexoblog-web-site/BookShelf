/* ============================================================
 * flink-remote.js —— 友链数据改为「构建时从网络拉取」
 *
 * 本地不再维护 source/_data/link.yml，友链的唯一数据源是
 *   https://zan.liublog.cn/api/e/link.json
 * 该接口输出的结构就是 Butterfly 的 link.yml 结构：
 *   [{ class_name, class_desc, link_list: [{ name, link, avatar, descr }] }]
 * 所以模板一行不用改，仍然是静态渲染、首屏即有、利于 SEO。
 *
 * 流程：
 *   hexo g
 *     → before_generate 拉一次接口
 *        成功：写入内存 + 落盘缓存 _tools/.flink-cache.json
 *        失败：读上一次的缓存，日志给出告警，不让构建失败
 *     → links.ejs 通过 vt_flink_data() 拿到数组，照常渲染
 *
 * 后台加了友链 / 审核通过后，重新跑一次生成并部署即可，不用改任何文件。
 * ============================================================ */
'use strict';

var fs = require('fs');
var pathFn = require('path');

var REMOTE = 'https://zan.liublog.cn/api/e/link.json';
var CACHE_FILE = pathFn.join(hexo.base_dir, '_tools', '.flink-cache.json');
var TIMEOUT = 8000;

/* 构建期数据：模块加载时先吃缓存，保证 hexo s 之类不跑 filter 的场景也有数据 */
var data = readCache();

function readCache() {
  try {
    var raw = fs.readFileSync(CACHE_FILE, 'utf8');
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeCache(list) {
  try {
    fs.mkdirSync(pathFn.dirname(CACHE_FILE), { recursive: true });
    fs.writeFileSync(CACHE_FILE, JSON.stringify(list), 'utf8');
  } catch (e) {
    hexo.log.warn('[flink] 缓存写入失败：' + e.message);
  }
}

function countLinks(list) {
  var n = 0;
  list.forEach(function (g) {
    n += ((g && g.link_list) || []).length;
  });
  return n;
}

/**
 * 接口自己声明了 cache-control: max-age=300，而服务器 nginx 开着 proxy_cache
 * （keys_zone=cache_one），会按 URI 把响应缓存 5 分钟。构建时带一个时间戳参数，
 * 让缓存键唯一，保证每次生成拿到的都是后台最新数据。
 */
function remoteUrl() {
  var sep = REMOTE.indexOf('?') === -1 ? '?' : '&';
  return REMOTE + sep + '_t=' + Date.now();
}

hexo.extend.filter.register('before_generate', function () {
  return fetch(remoteUrl(), { signal: AbortSignal.timeout(TIMEOUT) })
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) throw new Error('返回数据为空');
      data = list;
      writeCache(list);
      hexo.log.info(
        '[flink] 远程友链已更新：%d 个分组 / %d 条',
        list.length,
        countLinks(list)
      );
    })
    .catch(function (err) {
      data = readCache();
      hexo.log.warn(
        '[flink] 远程拉取失败（%s），改用本地缓存：%d 个分组 / %d 条',
        err.message,
        data.length,
        countLinks(data)
      );
    });
});

/**
 * vt_flink_data() —— 模板取友链数据
 * 返回与 link.yml 完全一致的结构，缺数据时返回空数组。
 */
hexo.extend.helper.register('vt_flink_data', function () {
  return data;
});
