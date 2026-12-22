/* no-limit.js — 破限模式（解除应用层数值上限）
 * 目标：把散落在各模块里的「功能上限」集中起来管理，一键解除 / 恢复。
 * 设计：
 *   - 默认【开启】（用户要求"增加破限"）；可随时关闭，关闭后所有上限回到原默认值。
 *   - window.NoLimit.get(key, original) —— 各读取点统一入口：开启时返回破限值，关闭时返回 original。
 *   - 同源 localStorage 持久化，父页面与 fanqie iframe 共享同一状态。
 *   - 只解除"应用层上限"，不碰安全/格式铁律，也不强改 API 服务商侧的硬限制。
 */
(function () {
  'use strict';
  if (window.__noLimitLoaded) return;
  window.__noLimitLoaded = true;

  var KEY = 'ephone-no-limit-cfg';
  // 破限后的目标值。键名在各读取点保持一致。
  var LIMITS = {
    // — 主链路（父页面）—
    memoryWindow: 40,        // 会话记忆窗口轮数（原 4）
    memoryMaxChars: 12000,   // 会话记忆注入字符上限（原 700）
    memoryRecallChance: 1,   // 回忆更早对话概率（原 0.55）
    ragMaxChunks: 12,        // RAG 最多注入片段数（原 2）
    ragMaxChars: 8000,       // RAG 注入字符上限（原 420）
    ragSkipChance: 0,        // RAG 跳过注入概率（原 0.35）
    gatewayMaxConcurrent: 16,// AI 网关并发上限（原 3）
    gatewayRetries: 4,       // 网关重试次数（原 1）
    // — fanqie 链路（iframe）—
    chatHistory: 500,        // 聊天时 AI 读取的消息条数（原 20）
    summaryTokenLimit: 200000,// 历史总结 token 预算（原 10000）
    gameMemory: 500,         // 群游戏/通话记忆条数（原 20）
    letterMaxTokens: 4096,   // 情书评论字数上限（原 100）
    momentsSlice: 30,        // 朋友圈动态注入条数（原 3~5）
    slice40: 400             // 单条记忆片段截断字符（原 40）
  };

  var state = { enabled: true };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object' && typeof saved.enabled === 'boolean') {
      state.enabled = saved.enabled;
    }
  } catch (e) {}

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function enabled() { return state.enabled; }

  function get(key, original) {
    if (!state.enabled) return original;
    return Object.prototype.hasOwnProperty.call(LIMITS, key) ? LIMITS[key] : original;
  }

  function all() {
    return state.enabled ? Object.assign({}, LIMITS) : {};
  }

  function set(on) {
    state.enabled = !!on;
    persist();
    try { window.dispatchEvent(new CustomEvent('nolimit:change', { detail: { enabled: state.enabled } })); } catch (e) {}
    return state.enabled;
  }

  function toggle() { return set(!state.enabled); }

  window.NoLimit = {
    enabled: enabled,
    get: get,
    all: all,
    set: set,
    toggle: toggle,
    LIMITS: LIMITS,
    KEY: KEY
  };
})();
