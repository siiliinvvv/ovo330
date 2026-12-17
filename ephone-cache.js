/* ephone-cache.js — v2.9.40 · P0 本地缓存层
 * 纯浏览器内存缓存，借鉴 Redis 的工程思想，全部在前端：
 *   - 空结果也缓存（防穿透）：用 null + SENTINEL 区分「没有」与「没查过」
 *   - Promise 去重（防击穿）：同一 key 并发只放一个真实请求，其余复用同一个 Promise
 *   - TTL + 随机抖动（防雪崩）：过期时间加 ±20% 抖动，避免同一刻集体失效
 *   - 上限 + LRU 淘汰：避免无限增长
 * 只暴露 window.ephoneCache，不改动任何现有模块；默认关闭，由 ephone-gateway 启用。
 */
(function () {
  'use strict';
  if (window.__ephoneCacheLoaded) return;
  window.__ephoneCacheLoaded = true;

  var store = new Map();      // key -> { v, exp }
  var pending = new Map();    // key -> Promise（去重）
  var MAX = 300;              // 最多缓存条数
  var NULL = { __null: true }; // 空值哨兵

  function now() { return Date.now(); }
  function jitter(ttl) {
    var f = 0.8 + Math.random() * 0.4; // 0.8~1.2 倍
    return Math.max(1000, Math.floor(ttl * f));
  }
  function evictIfNeeded() {
    if (store.size <= MAX) return;
    // 简单 LRU：删掉最早插入的一批
    var n = store.size - MAX;
    var it = store.keys();
    while (n-- > 0 && !it.done.value) { var r = it.next(); if (!r.done) store.delete(r.value); }
  }
  function isNull(v) { return v === NULL; }

  function get(key) {
    var e = store.get(key);
    if (!e) return { hit: false, value: undefined };
    if (now() > e.exp) { store.delete(key); return { hit: false, value: undefined }; }
    // 命中后刷新一次访问序（Map 需 delete+set 才移动顺序）
    store.delete(key); store.set(key, e);
    return { hit: true, value: isNull(e.v) ? null : e.v, isNull: isNull(e.v) };
  }

  function set(key, value, ttl) {
    ttl = ttl || 60000;
    store.delete(key);
    store.set(key, { v: value == null ? NULL : value, exp: now() + jitter(ttl) });
    evictIfNeeded();
    return value;
  }

  function del(key) { store.delete(key); pending.delete(key); }
  function clear() { store.clear(); pending.clear(); }

  /* 穿透 + 击穿合一：
   * loader 返回 Promise；期间并发调用共用同一个 Promise；
   * 结果（含空值）按 ttl 缓存。force=true 时忽略缓存但仍去重。 */
  function remember(key, loader, ttl, force) {
    if (!force) {
      var c = get(key);
      if (c.hit) return Promise.resolve(c.value);
    }
    if (pending.has(key)) return pending.get(key);
    var p;
    try { p = Promise.resolve().then(loader); }
    catch (e) { p = Promise.reject(e); }
    var wrapped = p.then(function (v) {
      set(key, v, ttl);
      pending.delete(key);
      return v == null ? null : v;
    }).catch(function (e) {
      pending.delete(key);
      throw e;
    });
    pending.set(key, wrapped);
    return wrapped;
  }

  function stats() {
    return { keys: store.size, pending: pending.size, max: MAX };
  }

  window.ephoneCache = {
    get: get, set: set, del: del, clear: clear,
    remember: remember, stats: stats,
    NULL: NULL
  };
})();
