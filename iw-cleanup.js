/* 里世界功能已下线 —— 一次性清理其遗留 localStorage 数据。
 * 只删除里世界专用的 ovo330_innerworld_v1；其它应用数据一概不碰。
 * 与 gr-cleanup.js 同一模式（页面加载后执行、带一次性标记）。 */
(function () {
  'use strict';
  var FLAG = 'ephone_iw_cleanup_v1';
  try { if (localStorage.getItem(FLAG)) return; } catch (e) { return; }
  try { localStorage.removeItem('ovo330_innerworld_v1'); } catch (e) { /* 存储不可用时静默跳过 */ }
  try { localStorage.setItem(FLAG, '1'); } catch (e) {}
})();
