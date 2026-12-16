/* ============================================================================
 * interaction-guard.js —— 交互自愈守卫（长久机制 · 第二部分）
 *
 * 目标：无论将来因为什么（删 DOM、脚本异常、残留遮罩、SW 旧缓存）导致
 *       「主页无法滑动 / 按钮点不动 / 开屏卡住」，都能自动恢复到可用状态，
 *       不再需要一次次人工定位打补丁。
 *
 * 它做四件事：
 *   1) 开屏硬超时：任何情况下 4.5s 后强制撤掉 loadingOverlay/splash；
 *   2) 遮罩中和：任何盖在全屏、pointer-events:auto 且非「有意交互」的透明层，
 *      一律改成 pointer-events:none（保留内容框自身可点）；
 *   3) 初始化完整性探测：脚本启动后若关键全局函数/屏幕仍未就绪（说明初始化回调
 *      中途抛错被截断），自动触发一次受控补救 —— 重新派发 DOMContentLoaded 语义的
 *      修复、移除卡住的进度条，并给出明确提示；
 *   4) 持续巡检 + 手动入口 window.ephoneRepair()：每 2s 巡检一次，用户/其他脚本
 *      都能主动调用修复。
 *
 * 原则：只做「恢复可交互」，不改动业务逻辑；所有操作幂等，可反复调用。
 * ========================================================================== */
(function () {
  'use strict';

  var BOOT_HARD_MS = 4500;      // 开屏硬超时
  var PATROL_MS = 2000;         // 巡检周期
  var started = Date.now();

  function $(id) { return document.getElementById(id); }
  function cs(el) { return el ? (window.getComputedStyle ? getComputedStyle(el) : el.currentStyle) : null; }

  // ---------- 1) 开屏硬超时 ----------
  function killSplash() {
    var ov = $('loadingOverlay');
    if (ov) { ov.style.display = 'none'; ov.style.pointerEvents = 'none'; }
    var sp = $('splash');
    if (sp) { sp.classList.add('fade-out'); sp.style.pointerEvents = 'none'; }
    if (typeof window.ovoiiDismissSplash === 'function') {
      try { window.ovoiiSplashDismissed = true; window.ovoiiDismissSplash(); } catch (e) {}
    }
  }

  // ---------- 2) 遮罩中和 ----------
  // 已存在的公告修复样式由 notice-interaction-fix.js 负责；这里做通用兜底：
  // 凡是「全屏 + 透明/半透明 + 非 active 屏」且挡在最上层的层，禁掉指针。
  function neutralizeOverlays() {
    var host = $('phone-screen') || document.body;
    if (!host) return;
    var r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // 采样中心点，看命中的是不是一个可疑全屏层
    var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit) return;
    var c = cs(hit);
    if (!c) return;
    var coversMost = hit.offsetWidth >= r.width * 0.9 && hit.offsetHeight >= r.height * 0.9;
    var isTransparent = (c.opacity === '0') ||
      /rgba\(0,\s*0,\s*0,\s*0(\.0+)?\)|rgba\(255,\s*255,\s*255,\s*0(\.0+)?\)|transparent/.test(c.backgroundColor || '');
    var looksLikeOverlay = /modal|overlay|mask|cover|shade|scrim|veil/i.test((hit.id || '') + ' ' + (typeof hit.className === 'string' ? hit.className : ''));
    if (coversMost && c.pointerEvents !== 'none' && (isTransparent || looksLikeOverlay)) {
      // 只中和「透明遮罩」或「明确的 modal 遮罩层」，不碰正常内容容器
      if (isTransparent || /overlay|mask|cover|shade|scrim/.test(looksLikeOverlay ? (hit.id + ' ' + hit.className) : '')) {
        hit.style.pointerEvents = 'none';
      }
    }
  }

  // ---------- 3) 初始化完整性 ----------
  function bootComplete() {
    // showScreen 是主页/所有应用跳转的核心；缺了它说明 script.js 初始化被截断
    return typeof window.showScreen === 'function';
  }
  function repairBootStrip() {
    var strip = $('ephone-boot-strip');
    if (strip && bootComplete()) strip.parentNode && strip.parentNode.removeChild(strip);
  }
  function reportBroken() {
    // 初始化确实不完整时，清除进度条并把开屏撤掉，至少让用户看到静态主页而不是卡在开屏
    var strip = $('ephone-boot-strip');
    if (strip) { strip.style.width = '100%'; setTimeout(function () { strip.parentNode && strip.parentNode.removeChild(strip); }, 400); }
    killSplash();
    try { console.warn('[交互守卫] 检测到初始化可能被截断（showScreen 未就绪）。已强制撤掉开屏；建议硬刷新一次。'); } catch (e) {}
  }

  // ---------- 4) 综合修复入口 ----------
  var repairPending = false;
  function repair(forceReport) {
    if (repairPending) return;
    repairPending = true;
    try {
      killSplash();
      neutralizeOverlays();
      repairBootStrip();
      // 公告层：复用现成的关闭入口
      if (typeof window.noticeFixClose === 'function') window.noticeFixClose();
      var notice = $('update-notice-modal');
      if (notice) {
        notice.classList.remove('visible');
        notice.style.display = 'none';
        notice.style.pointerEvents = 'none';
      }
      // 初始化完整性兜底：超时后 showScreen 还没有，就是被截断了
      if (!bootComplete() && (Date.now() - started > BOOT_HARD_MS)) reportBroken();
      else if (forceReport && !bootComplete()) reportBroken();
    } finally {
      repairPending = false;
    }
  }

  // 定时：开屏硬超时 + 持续巡检
  setTimeout(function () { killSplash(); repair(); }, BOOT_HARD_MS);
  setInterval(function () { repair(); }, PATROL_MS);

  // 页面恢复可见/获得焦点时立即巡检（用户切回来常是「卡住」高发时刻）
  document.addEventListener('visibilitychange', function () { if (!document.hidden) repair(); });
  window.addEventListener('focus', function () { repair(); });
  window.addEventListener('load', function () { setTimeout(repair, 300); });

  // 手动入口：用户/其他脚本都能调用
  window.ephoneRepair = function () { repair(true); return bootComplete() ? 'OK' : 'BOOT_INCOMPLETE'; };
  window.__interactionGuard = { startedAt: started, bootComplete: bootComplete, repair: repair };
})();
