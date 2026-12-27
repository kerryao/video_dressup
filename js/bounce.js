/**
 * 小人的弹跳计算（纯计算，不碰 DOM）
 * ------------------------------------------------------------------
 * 抽出来是为了方便单独测：改完速度/边距想验证行为，可以
 *   node tools/test-bounce.js
 * 页面里由 js/home.js 调用。
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  root.BounceCore = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /** 元素坐标的允许范围（内部已扣掉画布的透明留白） */
  function limits(size, viewW, viewH, edge, inset) {
    var m = size * inset;
    return {
      m: m,
      minX: edge - m,
      maxX: viewW - size - edge + m,
      minY: edge - m,
      maxY: viewH - size - edge + m,
    };
  }

  /**
   * 推进一帧：先按速度移动，再和屏幕四边、障碍物（按钮）分别反弹。
   * state: { size, x, y, vx, vy }，原地修改并返回。
   */
  function step(state, dt, viewW, viewH, obstacles, opts) {
    var edge = opts.edge;
    var inset = opts.inset;
    var size = state.size;
    var b = limits(size, viewW, viewH, edge, inset);
    var m = b.m;

    state.x += state.vx * dt;
    state.y += state.vy * dt;

    // 屏幕四边
    if (state.x < b.minX) { state.x = b.minX; state.vx = Math.abs(state.vx); }
    else if (state.x > b.maxX) { state.x = b.maxX; state.vx = -Math.abs(state.vx); }

    if (state.y < b.minY) { state.y = b.minY; state.vy = Math.abs(state.vy); }
    else if (state.y > b.maxY) { state.y = b.maxY; state.vy = -Math.abs(state.vy); }

    // 按钮：沿穿透最浅的那一侧弹开
    for (var round = 0; round < 2; round++) {
      var hit = false;

      for (var i = 0; i < obstacles.length; i++) {
        var o = obstacles[i];
        var cl = state.x + m;
        var ct = state.y + m;
        var cr = state.x + size - m;
        var cb = state.y + size - m;

        if (!(cr > o.l && cl < o.r && cb > o.t && ct < o.b)) continue;

        hit = true;
        var penLeft = cr - o.l;
        var penRight = o.r - cl;
        var penTop = cb - o.t;
        var penBottom = o.b - ct;
        var min = Math.min(penLeft, penRight, penTop, penBottom);

        if (min === penLeft) {
          state.x -= penLeft;
          state.vx = -Math.abs(state.vx);
        } else if (min === penRight) {
          state.x += penRight;
          state.vx = Math.abs(state.vx);
        } else if (min === penTop) {
          state.y -= penTop;
          state.vy = -Math.abs(state.vy);
        } else {
          state.y += penBottom;
          state.vy = Math.abs(state.vy);
        }
      }

      if (!hit) break;
    }

    // 被按钮推出来之后可能贴到屏幕边，再夹一次
    if (state.x < b.minX) state.x = b.minX;
    else if (state.x > b.maxX) state.x = b.maxX;

    if (state.y < b.minY) state.y = b.minY;
    else if (state.y > b.maxY) state.y = b.maxY;

    return state;
  }

  /**
   * 两个小人互相顶开（对称处理，各退一半）。
   * 只处理已经重叠的情况；返回是否真的重叠过。
   */
  function separate(a, b, inset) {
    var ma = a.size * inset;
    var mb = b.size * inset;

    var ax0 = a.x + ma, ay0 = a.y + ma, ax1 = a.x + a.size - ma, ay1 = a.y + a.size - ma;
    var bx0 = b.x + mb, by0 = b.y + mb, bx1 = b.x + b.size - mb, by1 = b.y + b.size - mb;

    var ox = Math.min(ax1, bx1) - Math.max(ax0, bx0);
    var oy = Math.min(ay1, by1) - Math.max(ay0, by0);
    if (ox <= 0 || oy <= 0) return false;

    if (ox < oy) {
      var pushX = ox / 2 + 0.15;
      var aLeft = (ax0 + ax1) <= (bx0 + bx1);
      a.x += aLeft ? -pushX : pushX;
      b.x += aLeft ? pushX : -pushX;
      a.vx = (aLeft ? -1 : 1) * Math.abs(a.vx);
      b.vx = (aLeft ? 1 : -1) * Math.abs(b.vx);
    } else {
      var pushY = oy / 2 + 0.15;
      var aTop = (ay0 + ay1) <= (by0 + by1);
      a.y += aTop ? -pushY : pushY;
      b.y += aTop ? pushY : -pushY;
      a.vy = (aTop ? -1 : 1) * Math.abs(a.vy);
      b.vy = (aTop ? 1 : -1) * Math.abs(b.vy);
    }

    return true;
  }

  return { limits: limits, step: step, separate: separate };
});
