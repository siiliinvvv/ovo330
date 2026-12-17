/* ephone-taskq.js — v2.9.40 · P3 浏览器内异步任务队列（纯前端）
 * 借鉴 MQ / Worker 的工程思想，但完全用 IndexedDB + setTimeout 实现，无后端：
 *   - 任务持久化到 IndexedDB（store: ephoneTasks），刷新页面不丢
 *   - 消费：requestIdleCallback / setTimeout 空闲时逐条处理（借鉴 Worker 异步消费）
 *   - ACK：任务成功后标记 done；失败重试，超限进"死信"(status='dead')（借鉴 ACK/死信）
 *   - 幂等：task.id 主键去重，重复投递同一 id 不会产生两条（借鉴幂等）
 *   - 无网络、无服务端，只是浏览器里的可靠任务管道
 *
 * 用途：角色自动生活推进、定时发帖、延后提醒等。默认不自动启动，
 * 由 ephoneTaskQ.start() 驱动；不与现有聊天流程耦合。
 */
(function () {
  'use strict';
  if (window.__ephoneTaskQLoaded) return;
  window.__ephoneTaskQLoaded = true;

  var DB_NAME = 'EPhoneTaskDB';
  var STORE = 'tasks';
  var VERSION = 1;
  var dbp = null;
  var running = false;
  var handler = null;
  var MAX_RETRY = 3;

  function openDB() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          var os = db.createObjectStore(STORE, { keyPath: 'id' }); // 主键 = 幂等键
          os.createIndex('status', 'status', { unique: false });
          os.createIndex('runAt', 'runAt', { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbp;
  }

  function tx(mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode);
        var os = t.objectStore(STORE);
        var res;
        try { res = fn(os); } catch (e) { reject(e); return; }
        t.oncomplete = function () { resolve(res && res.result !== undefined ? res.result : res); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }

  /* 投递任务：同 id 覆盖（幂等） */
  function push(task) {
    if (!task || !task.id) return Promise.resolve(false);
    var t = Object.assign({
      status: 'pending', retries: 0, runAt: Date.now(), createdAt: Date.now(),
      payload: {}, type: 'generic'
    }, task);
    return tx('readwrite', function (os) { return os.put(t); }).then(function () { return true; })
      .catch(function () { return false; });
  }

  function get(id) {
    return tx('readonly', function (os) { return os.get(id); });
  }

  function all(status) {
    return tx('readonly', function (os) {
      var req = status ? os.index('status').getAll(status) : os.getAll();
      return req;
    }).then(function (r) { return r || []; });
  }

  function update(task) {
    return tx('readwrite', function (os) { return os.put(task); });
  }

  function remove(id) {
    return tx('readwrite', function (os) { return os.delete(id); });
  }

  function clearDone() {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var t = db.transaction(STORE, 'readwrite');
        var os = t.objectStore(STORE);
        var idx = os.index('status');
        var req = idx.getAll('done');
        req.onsuccess = function () {
          (req.result || []).forEach(function (x) { os.delete(x.id); });
        };
        t.oncomplete = function () { resolve(true); };
        t.onerror = function () { resolve(false); };
      });
    });
  }

  function idle(cb) {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(cb, { timeout: 1000 });
    else setTimeout(cb, 40);
  }

  async function tick() {
    if (!running || !handler) return;
    var list = await all('pending');
    var now = Date.now();
    var due = (list || []).filter(function (t) { return (t.runAt || 0) <= now; })
      .sort(function (a, b) { return (a.runAt || 0) - (b.runAt || 0); });
    for (var i = 0; i < due.length && running; i++) {
      var t = due[i];
      t.status = 'running';
      try { await update(t); } catch (e) {}
      try {
        var result = await handler(t); // ACK 语义：handler 成功才算完成
        t.status = 'done';
        t.result = result === undefined ? null : result;
        t.doneAt = Date.now();
      } catch (e) {
        t.retries = (t.retries || 0) + 1;
        if (t.retries > MAX_RETRY) {
          t.status = 'dead'; // 死信队列
          t.error = String((e && e.message) || e);
        } else {
          t.status = 'pending';
          t.runAt = Date.now() + Math.min(30000, 1000 * Math.pow(2, t.retries)); // 退避
          t.error = String((e && e.message) || e);
        }
      }
      try { await update(t); } catch (e2) {}
    }
  }

  function schedule() {
    if (!running) return;
    idle(function () {
      tick().then(function () {
        if (running) setTimeout(schedule, 800);
      });
    });
  }

  function start(fn) {
    if (typeof fn === 'function') handler = fn;
    if (running) return;
    running = true;
    schedule();
  }
  function stop() { running = false; }

  function status() {
    return Promise.all([all('pending'), all('running'), all('dead'), all('done')])
      .then(function (a) { return { pending: a[0].length, running: a[1].length, dead: a[2].length, done: a[3].length, active: running }; });
  }

  window.ephoneTaskQ = {
    push: push, get: get, all: all, update: update, remove: remove,
    clearDone: clearDone, start: start, stop: stop, status: status,
    MAX_RETRY: MAX_RETRY
  };
})();
