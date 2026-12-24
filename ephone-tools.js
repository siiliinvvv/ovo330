/* ephone-tools.js — v2.9.40 · P1 统一工具注册中心 + Skill 打包（纯前端）
 * 借鉴 MCP 的核心思想：把每个 App 的能力收敛成「统一 schema 的工具」，
 * M 个 Agent 调 N 个 App 从 N×M 变成 N+M（App 只接一次协议）。
 * 全程在浏览器里，无后端、无网络协议，只是 JS 层的注册表。
 *
 * 工具 schema:
 *   { name, desc, app, params:[{name,desc}], permission, run(ctx)->Promise/any }
 * 权限 permission: 'public' | 'char' | 'user'，默认 public；
 * Agent 调用时按 ctx.role 过滤。
 *
 * 只暴露 window.ephoneTools，不改动任何现有 bridge。
 */
(function () {
  'use strict';
  if (window.__ephoneToolsLoaded) return;
  window.__ephoneToolsLoaded = true;

  var registry = Object.create(null);
  var ORDER = [];

  function fn(name) { try { return typeof window[name] === 'function' ? window[name] : null; } catch (e) { return null; } }

  function register(tool) {
    if (!tool || !tool.name) return false;
    if (!registry[tool.name]) ORDER.push(tool.name);
    registry[tool.name] = Object.assign({
      app: 'core', desc: '', params: [], permission: 'public',
      run: function () { return null; }
    }, tool);
    return true;
  }

  function list(role) {
    return ORDER.map(function (n) { return registry[n]; })
      .filter(function (t) {
        if (!role || t.permission === 'public') return true;
        return t.permission === role;
      })
      .map(function (t) {
        return { name: t.name, desc: t.desc, app: t.app, params: t.params, permission: t.permission };
      });
  }

  function get(name) { return registry[name] || null; }

  async function invoke(name, args, ctx) {
    var t = registry[name];
    if (!t) return { ok: false, error: '未知工具: ' + name };
    if (ctx && ctx.role && t.permission !== 'public' && t.permission !== ctx.role) {
      return { ok: false, error: '无权限使用工具: ' + name };
    }
    try {
      var r = await t.run(args || {}, ctx || {});
      return { ok: true, result: r };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  /* 给模型看的工具清单（拟人化、简洁），供 function-call 选择 */
  function manifest(role) {
    var arr = list(role);
    if (!arr.length) return '';
    var lines = ['可用工具（需要时调用，调用格式：工具名 + 参数；不需要就正常聊天，不要生硬使用）：'];
    arr.forEach(function (t) {
      var ps = (t.params || []).map(function (p) { return p.name + (p.desc ? '(' + p.desc + ')' : ''); }).join('、');
      lines.push('- ' + t.name + '：' + t.desc + (ps ? '；参数：' + ps : ''));
    });
    return lines.join('\n');
  }

  /* 把若干工具 + 提示词 + 流程打包成一个「技能包」（借鉴 Skill = Tool + Prompt + Flow） */
  function makeSkill(def) {
    return {
      name: def.name || 'skill',
      desc: def.desc || '',
      tools: (def.tools || []).slice(),
      prompt: def.prompt || '',
      flow: def.flow || function (ctx) { return invoke(def.tools[0], {}, ctx); },
      run: function (args, ctx) {
        var self = this;
        if (typeof def.flow === 'function') return def.flow(args, ctx || {}, self);
        return self.flow(args, ctx);
      }
    };
  }
  var skills = Object.create(null);
  function registerSkill(s) { if (s && s.name) { skills[s.name] = s; return true; } return false; }
  function getSkill(n) { return skills[n] || null; }

  /* v2.9.67：小红书/番茄/晋江已改为应用商店按需加载。
     工具被调用时若对应应用尚未加载，先走 appStoreLaunch 触发按需加载与打开。 */
  function openStoreApp(id, fallback) {
    if (typeof window.appStoreLaunch === 'function') {
      try { window.appStoreLaunch(id); return '已触发按需加载并打开「' + id + '」，加载完成后再调用即可'; } catch (e) {}
    }
    if (typeof fallback === 'function') { try { return fallback(); } catch (e2) {} }
    return null;
  }

  /* ---------------- 登记 330 现有能力（都是已存在的全局函数，仅登记，不改写） ---------------- */
  function bootRegister() {
    // 小红书
    if (fn('toggleFollowAuthor') || fn('showScreen')) register({
      name: 'xhs_follow_author', desc: '关注/取关某位发帖人', app: '小红书',
      params: [{ name: 'name', desc: '发帖人昵称' }],
      run: function (a) {
        if (fn('toggleFollowAuthor')) return fn('toggleFollowAuthor')(null, a && a.name);
        return openStoreApp('xhs', null);
      }
    });
    if (fn('deleteAllDms') || fn('showScreen')) register({
      name: 'xhs_clear_dm', desc: '清空小红书私信', app: '小红书',
      run: function () {
        if (fn('deleteAllDms')) return fn('deleteAllDms')();
        return openStoreApp('xhs', null);
      }
    });
    if (fn('showToast')) register({
      name: 'xhs_toast', desc: '在小红书内弹一条轻提示', app: '小红书',
      params: [{ name: 'message', desc: '提示文字' }],
      run: function (a) { return fn('showToast')(a.message, 2000); }
    });
    // QQ 邮箱
    if (fn('qqmailOpenPanel')) register({
      name: 'mail_open', desc: '打开 QQ 邮箱面板', app: 'QQ邮箱',
      run: function () { return fn('qqmailOpenPanel')(); }
    });
    // 番茄小说（原生板块）/ 晋江 / QQ频道
    if (fn('showScreen')) register({
      name: 'fanqie_open', desc: '打开番茄小说板块', app: '番茄小说',
      run: function () { return openStoreApp('fanqie', function () { return fn('showScreen')('fanqie-screen'); }); }
    });
    if (fn('openJinjiangBoard') || fn('showScreen')) register({
      name: 'jinjiang_open', desc: '打开晋江书架', app: '晋江',
      run: function () { return openStoreApp('jinjiang', function () { return fn('openJinjiangBoard')(); }); }
    });
    if (fn('openQQChannel')) register({
      name: 'qq_channel_open', desc: '打开 QQ 频道', app: 'QQ频道',
      run: function () { return fn('openQQChannel')(); }
    });
    // 屏幕导航（公共能力）
    if (fn('showScreen')) register({
      name: 'nav_screen', desc: '切换到手机里的某个界面', app: '系统',
      params: [{ name: 'screen', desc: '界面 id，如 chat-list-screen' }],
      run: function (a) { return fn('showScreen')(a.screen); }
    });
    // 记录 App 使用（用户画像数据源）
    if (fn('recordAppUsage')) register({
      name: 'usage_record', desc: '记录用户打开某 App', app: '系统', permission: 'user',
      params: [{ name: 'name', desc: 'App 名称' }],
      run: function (a) { return fn('recordAppUsage')(a.name); }
    });
  }

  // 延迟登记：bridge 文件可能在本模块之后才执行完，等 DOM 空闲再补登记一次
  function deferredBoot() {
    bootRegister();
    if (document.readyState === 'complete') setTimeout(bootRegister, 0);
    else document.addEventListener('DOMContentLoaded', function () { setTimeout(bootRegister, 0); });
  }
  deferredBoot();

  window.ephoneTools = {
    register: register, list: list, get: get, invoke: invoke,
    manifest: manifest,
    makeSkill: makeSkill, registerSkill: registerSkill, getSkill: getSkill,
    refresh: bootRegister,
    names: function () { return ORDER.slice(); }
  };
})();
