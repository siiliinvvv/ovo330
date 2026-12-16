/* ephone-graph.js — v2.9.40 · P3 世界推演状态图（纯前端）
 * 借鉴 LangGraph：把"角色自发生活/世界推进"编排成一张状态图。
 *   - state 分两类字段：覆盖型（current/step）与合并型（log/messages，追加而非覆盖）
 *   - node：单一职责的异步函数 (state, ctx) -> partialState
 *   - 条件边：节点可返回 { __goto: 'nodeName' } 打回重做（借鉴 LangGraph 条件边）
 *   - 子图：一个 node 内部可嵌套另一张图（把"发一条小红书"封装成子流程）
 *   - 并行：runParallel 用 Promise.all 并发执行多个节点后合并 state
 *
 * 本模块是"引擎 + 一个演示用的世界推演图"，不自动运行、不打扰正常聊天；
 * 由 ephone-taskq 或手动调用 ephoneGraph.run() 驱动。全程浏览器内，无后端。
 */
(function () {
  'use strict';
  if (window.__ephoneGraphLoaded) return;
  window.__ephoneGraphLoaded = true;

  var MERGE_KEYS = { log: 1, messages: 1, events: 1 };

  function createState(init) {
    var s = Object.assign({}, init || {});
    MERGE_KEYS && Object.keys(MERGE_KEYS).forEach(function (k) { if (!Array.isArray(s[k])) s[k] = []; });
    return s;
  }
  function applyPartial(state, partial) {
    if (!partial) return state;
    Object.keys(partial).forEach(function (k) {
      if (MERGE_KEYS[k] && Array.isArray(partial[k])) {
        state[k] = (state[k] || []).concat(partial[k]);
      } else {
        state[k] = partial[k];
      }
    });
    return state;
  }

  /* 运行一张图：nodes = { name: async(state,ctx)->partial 或 {__goto} }，
   * edges = { name: nextName | (state)=>nextName }，entry 起始，maxSteps 防死循环。 */
  async function run(graph, initState, ctx, opts) {
    opts = opts || {};
    var state = createState(initState);
    var cur = opts.entry || graph.entry;
    var steps = 0, maxSteps = opts.maxSteps || 30;
    var trace = [];

    while (cur && steps++ < maxSteps) {
      var node = graph.nodes && graph.nodes[cur];
      if (!node) break;
      var partial = await node(state, ctx || {});
      trace.push(cur);

      if (partial && partial.__goto) {
        var back = partial.__goto;
        delete partial.__goto;
        applyPartial(state, partial);
        cur = back; // 条件边：打回重做
        continue;
      }
      applyPartial(state, partial);

      var edge = graph.edges && graph.edges[cur];
      if (typeof edge === 'function') cur = edge(state, ctx || {});
      else cur = edge || null;
    }
    state.__trace = trace;
    state.__steps = steps;
    return state;
  }

  /* 并行执行多个节点，合并各自返回的 partial（借鉴 LangGraph 并行子图） */
  async function runParallel(nodes, state, ctx) {
    var parts = await Promise.all(nodes.map(function (node) {
      return Promise.resolve().then(function () { return node(state, ctx || {}); });
    }));
    parts.forEach(function (p) { applyPartial(state, p); });
    return state;
  }

  /* ---------------- 演示图：角色的一段"日常"世界推演（默认不被调用） ---------------- */
  function demoWorldGraph() {
    return {
      entry: 'perceive',
      nodes: {
        perceive: async function (s) {
          var hour = new Date().getHours();
          var mood = hour < 9 ? '刚醒' : hour < 12 ? '上午精神不错' : hour < 18 ? '有点闲' : '晚上放松';
          return { current: 'perceive', mood: mood, log: ['感知到此刻：' + mood] };
        },
        decide: async function (s, ctx) {
          var ideas = ['刷会儿手机', '找用户聊两句', '去小红书看看', '发条动态'];
          var idea = ideas[Math.floor(Math.random() * ideas.length)];
          return { current: 'decide', plan: idea, log: ['打算：' + idea] };
        },
        act: async function (s, ctx) {
          var used = ((ctx && ctx.tools) || (window.ephoneTools && window.ephoneTools.names && window.ephoneTools.names()) || []);
          var result = '（示意）完成：' + s.plan;
          if (used.length && Math.random() < 0.25 && window.ephoneTools) {
            var pick = used[Math.floor(Math.random() * used.length)];
            var r = await window.ephoneTools.invoke(pick, {}, { role: 'char' });
            result = '调用了工具 ' + pick + '：' + (r.ok ? '成功' : '跳过');
          }
          return { current: 'act', lastAction: result, log: [result] };
        },
        reflect: async function (s) {
          var satisfied = Math.random() < 0.8;
          if (!satisfied) {
            return { __goto: 'decide', log: ['这一步不太满意，重新想一个'] };
          }
          return { current: 'done', done: true, log: ['这一步结束'] };
        }
      },
      edges: {
        perceive: 'decide',
        decide: 'act',
        act: 'reflect',
        reflect: function (s) { return s.done ? null : 'reflect'; }
      }
    };
  }

  window.ephoneGraph = {
    createState: createState,
    applyPartial: applyPartial,
    run: run,
    runParallel: runParallel,
    demo: demoWorldGraph
  };
})();
