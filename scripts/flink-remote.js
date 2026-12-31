/* ============================================================
 * flink-remote.js —— 友链数据源（本地优先 / 可选远程 + TTL 缓存）
 *
 * 配置（主题 _config.yml 的 flink_remote，可在站点 _config.bookshelf.yml 覆盖）：
 *   enable: false          默认关闭远程拉取；true 时从 url 拉取数据（JSON 或 YAML 均可）
 *   url: ""                远程友链接口地址（返回 Butterfly link.yml 结构 JSON）
 *   cache_hours: 6         本地 TTL 缓存小时数，过期才重新请求（不再每次构建强拉）
 *   bypass_cache: false    请求时是否加时间戳绕过服务端 CDN 缓存（默认 false，尊重 HTTP 缓存）
 *   local_file: "source/_data/link.yml"
 *                          本地 link.yml（相对站点根目录）；远程关闭或拉取失败且本地有文件时使用
 *
 * 缓存位置：node_modules/.cache/bookshelf/flink-links.json（构建缓存标准位置，
 *   不再写入站点根目录 _tools，也不进版本库）。兼容只读迁移旧 _tools/.flink-cache.json。
 *
 * 数据结构（与 Butterfly link.yml 完全一致）：
 *   [{ class_name, class_desc, link_list: [{ name, link, avatar, descr }] }]
 * ============================================================ */
'use strict';

var fs = require('fs');
var pathFn = require('path');
var https = require('https');
var http = require('http');

var DEFAULT_REMOTE = '';
var TIMEOUT = 8000;
var MAX_BODY = 2 * 1024 * 1024;   // 友链数据上限 2MB，防止异常响应拖垮构建

function cacheFile() {
  return pathFn.join(hexo.base_dir, 'node_modules', '.cache', 'bookshelf', 'flink-links.json');
}
function legacyCacheFile() {
  return pathFn.join(hexo.base_dir, '_tools', '.flink-cache.json');
}

function remoteConfig() {
  return (hexo.theme && hexo.theme.config && hexo.theme.config.flink_remote) || {};
}

/* 远程内容解析：原站接口多为 JSON，也支持直接指向网络上的 link.yml。
   先按 JSON 解析，失败再交给 js-yaml（安全 schema）；两者都失败才报错。 */
function parseRemoteBody(text) {
  var body = String(text == null ? '' : text).replace(/^\uFEFF/, '').trim();
  if (!body) throw new Error('响应内容为空');
  try {
    return JSON.parse(body);
  } catch (e) { /* 继续尝试 YAML */ }
  try {
    var yaml = require('js-yaml');
    return yaml.load(body);
  } catch (e2) {
    throw new Error('响应既不是合法 JSON 也不是合法 YAML');
  }
}

/* 兼容 Node 14/16（无全局 fetch）的 GET 数据；不依赖第三方包 */
function fetchJson(url, timeout) {
  return new Promise(function (resolve, reject) {
    var lib = /^http:\/\//i.test(url) ? http : https;
    var settled = false;
    function fail(err) {
      if (settled) return;
      settled = true;
      reject(err);
    }
    function settle(v) {
      if (settled) return;
      settled = true;
      resolve(v);
    }
    var req = lib.get(url, { headers: { 'User-Agent': 'BookShelf-Hexo-Build' } }, function (res) {
      if (res.statusCode !== 200) {
        res.resume();
        fail(new Error('HTTP ' + res.statusCode));
        return;
      }
      var chunks = [];
      var size = 0;
      res.on('data', function (chunk) {
        size += chunk.length;
        if (size > MAX_BODY) {
          req.destroy();
          fail(new Error('响应超过 ' + MAX_BODY + ' 字节'));
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', function () {
        if (settled) return;
        try {
          settle(parseRemoteBody(Buffer.concat(chunks).toString('utf8')));
        } catch (e) {
          fail(e);
        }
      });
      res.on('error', fail);
    });
    req.setTimeout(timeout, function () {
      req.destroy();
      fail(new Error('请求超时'));
    });
    req.on('error', fail);
  });
}

/* 远程数据属于不可信输入：字段全部转成限长字符串，链接只放行 http/https
   与站内绝对路径，丢弃 javascript: / data: 等可执行协议，防止存储型 XSS。
   缓存与本地 YAML 同样要过一遍。 */
function safeUrl(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  s = s.replace(/[\u0000-\u0020\u007f]+/g, '');
  if (/^\/\//.test(s)) return 'https:' + s;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/(?!\/)/.test(s) || /^\.{1,2}\//.test(s)) return s;
  return '';
}

function cleanGroup(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g)) return null;
  var list = Array.isArray(g.link_list) ? g.link_list : [];
  var out = [];
  list.forEach(function (it) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) return;
    var name = String(it.name == null ? '' : it.name).trim().slice(0, 120);
    var link = safeUrl(it.link);
    if (!name || !link) return;
    out.push({
      name: name,
      link: link,
      avatar: safeUrl(it.avatar),
      descr: String(it.descr == null ? (it.description == null ? '' : it.description) : it.descr).slice(0, 300)
    });
  });
  if (!out.length) return null;
  return {
    class_name: String(g.class_name == null ? '' : g.class_name).slice(0, 120),
    class_desc: String(g.class_desc == null ? '' : g.class_desc).slice(0, 500),
    link_list: out
  };
}

function sanitizeList(list) {
  if (!Array.isArray(list)) return [];
  var out = [];
  list.forEach(function (g) {
    var clean = cleanGroup(g);
    if (clean) out.push(clean);
  });
  return out;
}

function readCacheEntry() {
  var candidates = [cacheFile(), legacyCacheFile()];
  for (var i = 0; i < candidates.length; i++) {
    try {
      var raw = fs.readFileSync(candidates[i], 'utf8');
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        /* 旧格式兼容：以文件 mtime 作为写入时间 */
        var mtime = fs.statSync(candidates[i]).mtimeMs || Date.now();
        return { savedAt: mtime, list: sanitizeList(parsed) };
      }
      if (parsed && Array.isArray(parsed.list)) {
        return { savedAt: Number(parsed.savedAt) || 0, list: sanitizeList(parsed.list) };
      }
    } catch (e) { /* 尝试下一个候选 */ }
  }
  return { savedAt: 0, list: [] };
}

function writeCache(list) {
  try {
    var file = cacheFile();
    fs.mkdirSync(pathFn.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ savedAt: Date.now(), list: list }), 'utf8');
  } catch (e) {
    hexo.log.warn('[flink] 缓存写入失败：' + e.message);
  }
}

function localFilePath() {
  var rel = String(remoteConfig().local_file || 'source/_data/link.yml').trim();
  if (!rel) return '';
  return /^[a-zA-Z]:[\\/]|^\//.test(rel) ? rel : pathFn.join(hexo.base_dir, rel);
}

function readLocalLinks() {
  var file = localFilePath();
  if (!file || !fs.existsSync(file)) return null;
  try {
    var yaml = require('js-yaml');
    var parsed = yaml.load(fs.readFileSync(file, 'utf8'));
    var clean = sanitizeList(parsed);
    if (clean.length) return clean;
  } catch (e) {
    hexo.log.warn('[flink] 本地友链文件读取失败：' + e.message);
  }
  return null;
}

function countLinks(list) {
  var n = 0;
  list.forEach(function (g) {
    n += ((g && g.link_list) || []).length;
  });
  return n;
}

function buildRemoteUrl() {
  var cfg = remoteConfig();
  var base = String(cfg.url || DEFAULT_REMOTE || '').trim();
  if (!base) return '';
  if (cfg.bypass_cache) {
    var sep = base.indexOf('?') === -1 ? '?' : '&';
    return base + sep + '_t=' + Date.now();
  }
  return base;
}

/* 模块加载时先吃本地文件或缓存，保证不跑 before_generate 的场景也有数据 */
var data = readLocalLinks() || readCacheEntry().list;

hexo.extend.filter.register('before_generate', function () {
  var cfg = remoteConfig();
  var local = readLocalLinks();

  if (cfg.enable !== true && cfg.enable !== 'true') {
    data = local || readCacheEntry().list;
    hexo.log.info('[flink] 远程友链未启用，使用%s：%d 条', local ? '本地 link.yml' : '本地缓存',
      countLinks(data));
    return Promise.resolve();
  }

  if (!buildRemoteUrl()) {
    data = local || readCacheEntry().list;
    hexo.log.warn('[flink] flink_remote.enable 已开启但未填写 flink_remote.url，改用本地友链/缓存（%d 条）', countLinks(data));
    return Promise.resolve();
  }

  var entry = readCacheEntry();
  var ttlMs = (parseFloat(cfg.cache_hours) || 0) * 3600 * 1000;
  if (entry.list.length && ttlMs > 0 && (Date.now() - entry.savedAt) < ttlMs) {
    data = entry.list;
    hexo.log.info('[flink] 命中 TTL 缓存（未发起网络请求）：%d 条', countLinks(data));
    return Promise.resolve();
  }

  return fetchJson(buildRemoteUrl(), TIMEOUT)
    .then(function (list) {
      var clean = sanitizeList(list);
      if (!clean.length) throw new Error('返回数据为空或全部字段不合法');
      data = clean;
      writeCache(clean);
      hexo.log.info('[flink] 远程友链已更新：%d 条', countLinks(clean));
    })
    .catch(function (err) {
      var fallback = readCacheEntry().list;
      if (fallback.length) {
        data = fallback;
        hexo.log.warn('[flink] 远程拉取失败（%s），改用本地缓存：%d 条', err.message, countLinks(data));
      } else if (local) {
        data = local;
        hexo.log.warn('[flink] 远程拉取失败（%s），改用本地 link.yml：%d 条', err.message, countLinks(data));
      } else {
        data = [];
        hexo.log.warn('[flink] 远程拉取失败（%s）且无本地数据可用', err.message);
      }
    });
});

/**
 * vt_flink_data() —— 模板取友链数据
 * 返回与 link.yml 完全一致的结构，缺数据时返回空数组。
 */
hexo.extend.helper.register('vt_flink_data', function () {
  return data;
});
