/* 绿江（Green River）功能已下线 —— 一次性清理其遗留数据。
 * 只清理绿江专用的 IndexedDB store（grAuthors / grStories）与相关 localStorage 键；
 * readingLibrary（一起读书架）等与别的功能共享的数据不触碰。
 * script.js 为混淆产物、不可手改，故用独立脚本在页面加载后清理。 */
(function () {
  'use strict';
  var FLAG = 'ephone_gr_cleanup_v1';
  try { if (localStorage.getItem(FLAG)) return; } catch (e) { return; }

  // 1) localStorage 中绿江相关的键
  try {
    var doomed = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^(green[-_ ]?river|gr[-_]|gr(Authors|Stories|Library))/i.test(k)) doomed.push(k);
    }
    for (var j = 0; j < doomed.length; j++) localStorage.removeItem(doomed[j]);
  } catch (e) { /* 存储不可用时静默跳过 */ }

  // 2) IndexedDB：只清空绿江专用 store 的记录（不删 store，避免与 script.js 的 DB 版本冲突）
  try {
    var req = indexedDB.open('GeminiChatDB');
    req.onsuccess = function () {
      var db = req.result;
      var names = ['grAuthors', 'grStories'].filter(function (n) { return db.objectStoreNames.contains(n); });
      if (!names.length) { db.close(); return; }
      try {
        var tx = db.transaction(names, 'readwrite');
        names.forEach(function (n) { tx.objectStore(n).clear(); });
        tx.oncomplete = tx.onerror = tx.onabort = function () { db.close(); };
      } catch (e) { db.close(); }
    };
  } catch (e) { /* 索引库不可用时静默跳过 */ }

  try { localStorage.setItem(FLAG, '1'); } catch (e) {}
})();
