/* ==========================================================================
 * Isometric Computing Architecture Atlas (v2) — Flat-Shaded 3D Cutaway Engine
 * Classic IIFE (file:// & http:// compatible, zero dependencies, HiDPI Canvas 2D)
 * Exposes window.ISO_ENGINE (see CONTRACTS.md §4)
 * ========================================================================== */
(function (global) {
  'use strict';

  var COS30 = Math.cos(Math.PI / 6); // 0.8660254037844387
  var SIN30 = 0.5;
  var SQRT2 = Math.SQRT2;

  var BG_COLOR = '#F4F6F9';
  var GRID_COLOR = 'rgba(15, 23, 42, 0.042)';
  var GRID_CROSS_COLOR = 'rgba(15, 23, 42, 0.08)';
  var INK_COLOR = '#1E293B';
  var INK_DEEP = '#0F172A';
  var INK_MUTED = '#475569';
  var FOCUS_BLUE = '#2563EB';
  var MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  var SANS_FONT = '"IBM Plex Sans", "Space Grotesk", -apple-system, BlinkMacSystemFont, system-ui, sans-serif';

  var STEP_DURATION_SEC = 6.0; // 6s per step at speed 1 (CONTRACTS §4)

  // Live 3D hardware entities (CONTRACTS §1 & §4)
  var LIVE_IDS = [
    'ocp-rack',
    'server-motherboard',
    'bmc-ocp-dcscm',
    'nic-dpu-fabric',
    'cpu-internals',
    'gpu-internals',
    'hbm-stack',
    'dram-dimm',
    'hbf-stack',
    'nvme-essd-onfi'
  ];
  var LIVE_SET = {};
  for (var li = 0; li < LIVE_IDS.length; li++) LIVE_SET[LIVE_IDS[li]] = true;

  /* ------------------------------------------------------------------------
   * Architectural Flat-Shaded Color Swatches (Top = Lightest, Left = Mid, Right = Deep)
   * ------------------------------------------------------------------------ */
  var PALETTES = {
    cobalt:      { top: '#60A5FA', left: '#3B82F6', right: '#1D4ED8', accent: '#2563EB', cutL: '#93C5FD', cutR: '#2563EB' },
    cobaltSoft:  { top: '#DBEAFE', left: '#93C5FD', right: '#60A5FA', accent: '#2563EB', cutL: '#EFF6FF', cutR: '#93C5FD' },
    navy:        { top: '#475569', left: '#334155', right: '#1E293B', accent: '#3B82F6', cutL: '#64748B', cutR: '#334155' },
    teal:        { top: '#5EEAD4', left: '#14B8A6', right: '#0F766E', accent: '#0D9488', cutL: '#99F6E4', cutR: '#0D9488' },
    tealSoft:    { top: '#CCFBF1', left: '#99F6E4', right: '#5EEAD4', accent: '#0D9488', cutL: '#F0FDFA', cutR: '#5EEAD4' },
    cyan:        { top: '#67E8F9', left: '#06B6D4', right: '#0E7490', accent: '#0891B2', cutL: '#A5F3FC', cutR: '#0891B2' },
    amber:       { top: '#FCD34D', left: '#F59E0B', right: '#B45309', accent: '#D97706', cutL: '#FDE68A', cutR: '#D97706' },
    gold:        { top: '#FEF08A', left: '#EAB308', right: '#A16207', accent: '#CA8A04', cutL: '#FEF9C3', cutR: '#CA8A04' },
    copper:      { top: '#FDBA74', left: '#EA580C', right: '#9A3412', accent: '#EA580C', cutL: '#FED7AA', cutR: '#C2410C' },
    terracotta:  { top: '#FDBA74', left: '#E06D3B', right: '#9A3412', accent: '#C2410C', cutL: '#FFEDD5', cutR: '#B45309' },
    crimson:     { top: '#FDA4AF', left: '#F43F5E', right: '#BE123C', accent: '#E11D48', cutL: '#FECDD3', cutR: '#E11D48' },
    violet:      { top: '#C4B5FD', left: '#8B5CF6', right: '#6D28D9', accent: '#7C3AED', cutL: '#DDD6FE', cutR: '#7C3AED' },
    violetSoft:  { top: '#EDE9FE', left: '#DDD6FE', right: '#C4B5FD', accent: '#7C3AED', cutL: '#F5F3FF', cutR: '#A78BFA' },
    emerald:     { top: '#6EE7B7', left: '#10B981', right: '#047857', accent: '#059669', cutL: '#A7F3D0', cutR: '#059669' },
    emeraldSoft: { top: '#D1FAE5', left: '#A7F3D0', right: '#6EE7B7', accent: '#059669', cutL: '#ECFDF5', cutR: '#34D399' },
    pcb:         { top: '#1F6B57', left: '#145242', right: '#0C382D', accent: '#10B981', cutL: '#34D399', cutR: '#B45309' },
    pcbDark:     { top: '#254D45', left: '#173731', right: '#0F2420', accent: '#0D9488', cutL: '#2DD4BF', cutR: '#D97706' },
    pcbSlate:    { top: '#3B485B', left: '#283344', right: '#1A2230', accent: '#38BDF8', cutL: '#64748B', cutR: '#D97706' },
    silicon:     { top: '#64748B', left: '#475569', right: '#334155', accent: '#94A3B8', cutL: '#94A3B8', cutR: '#475569' },
    interposer:  { top: '#94A3B8', left: '#64748B', right: '#475569', accent: '#38BDF8', cutL: '#CBD5E1', cutR: '#64748B' },
    metal:       { top: '#E2E8F0', left: '#CBD5E1', right: '#94A3B8', accent: '#64748B', cutL: '#F1F5F9', cutR: '#94A3B8' },
    chassis:     { top: '#F8FAFC', left: '#E2E8F0', right: '#CBD5E1', accent: '#475569', cutL: '#FFFFFF', cutR: '#94A3B8' },
    darkMetal:   { top: '#526074', left: '#384556', right: '#222C3A', accent: '#94A3B8', cutL: '#64748B', cutR: '#334155' },
    amberSoft:   { top: '#FEF3C7', left: '#FDE68A', right: '#FCD34D', accent: '#D97706', cutL: '#FFFBEB', cutR: '#F59E0B' }
  };

  /* ------------------------------------------------------------------------
   * Utilities
   * ------------------------------------------------------------------------ */
  function clamp01(v) {
    if (typeof v !== 'number' || isNaN(v)) return 0;
    if (v > 1) v = v / 100;
    return v < 0 ? 0 : (v > 1 ? 1 : v);
  }

  function clampSpeed(x) {
    var n = Number(x);
    if (!isFinite(n) || n <= 0) return 1;
    return Math.max(0.15, Math.min(4.0, n));
  }

  function easeOutCubic(t) {
    var inv = 1 - t;
    return 1 - inv * inv * inv;
  }

  function pointInPoly(px, py, poly) {
    if (!poly || poly.length < 3) return false;
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function polylinePointAt(pts, u) {
    if (!pts || pts.length === 0) return [0, 0, 0];
    if (pts.length === 1) return pts[0];
    var total = 0;
    var segs = [];
    for (var i = 0; i < pts.length - 1; i++) {
      var dx = pts[i + 1][0] - pts[i][0];
      var dy = pts[i + 1][1] - pts[i][1];
      var dz = pts[i + 1][2] - pts[i][2];
      var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      segs.push(len);
      total += len;
    }
    if (total <= 1e-6) return pts[0];
    var target = (((u % 1) + 1) % 1) * total;
    var acc = 0;
    for (var k = 0; k < segs.length; k++) {
      if (acc + segs[k] >= target || k === segs.length - 1) {
        var frac = segs[k] > 1e-6 ? (target - acc) / segs[k] : 0;
        return [
          pts[k][0] + (pts[k + 1][0] - pts[k][0]) * frac,
          pts[k][1] + (pts[k + 1][1] - pts[k][1]) * frac,
          pts[k][2] + (pts[k + 1][2] - pts[k][2]) * frac
        ];
      }
      acc += segs[k];
    }
    return pts[pts.length - 1];
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    if (!text) return [];
    if (ctx.measureText(text).width <= maxW) return [text];
    var words = text.split(/\s+/);
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? (cur + ' ' + words[i]) : words[i];
      if (ctx.measureText(test).width <= maxW || !cur) {
        cur = test;
      } else {
        lines.push(cur);
        cur = words[i];
        if (maxLines && lines.length >= maxLines - 1) {
          var rest = words.slice(i).join(' ');
          while (rest.length > 3 && ctx.measureText(rest + '\u2026').width > maxW) {
            rest = rest.slice(0, -1);
          }
          lines.push(ctx.measureText(words.slice(i).join(' ')).width <= maxW ? words.slice(i).join(' ') : (rest.trim() + '\u2026'));
          return lines;
        }
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /* ------------------------------------------------------------------------
   * Step Focus Context Helper
   * ------------------------------------------------------------------------ */
  function makeStepCtx(stepObj) {
    var hasFocus = !!(stepObj && stepObj.focus && stepObj.focus.length);
    var focusMap = {};
    var flowMap = {};
    var i;
    if (hasFocus) {
      for (i = 0; i < stepObj.focus.length; i++) focusMap[stepObj.focus[i]] = true;
    }
    if (stepObj && stepObj.flows) {
      for (i = 0; i < stepObj.flows.length; i++) flowMap[stepObj.flows[i]] = true;
    }
    return {
      hasFocus: hasFocus,
      isFocused: function (key) { return !hasFocus || !!focusMap[key]; },
      isEmphasized: function (key) { return hasFocus && !!focusMap[key]; },
      isDimmed: function (key) { return hasFocus && !focusMap[key]; },
      showFlow: function (flowKey) {
        if (!hasFocus) return true;
        return !!flowMap[flowKey];
      },
      opts: function (key, extra) {
        var o = {};
        if (extra) {
          for (var k in extra) {
            if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
          }
        }
        if (hasFocus) {
          if (focusMap[key]) {
            if (o.highlight === undefined) o.highlight = FOCUS_BLUE;
          } else {
            o.dim = true;
          }
        }
        return o;
      }
    };
  }

  /* ------------------------------------------------------------------------
   * Core Isometric 2D Canvas Renderer
   * True 30-degree orthographic projection:
   *   sx = originX + (x - y) * cos30 * scale
   *   sy = originY + (x + y) * sin30 * scale - z * scale
   * ------------------------------------------------------------------------ */
  function IsoRenderer(ctx, width, height, originX, originY, scale, layout) {
    this.ctx = ctx;
    this.w = width;
    this.h = height;
    this.ox = originX;
    this.oy = originY;
    this.scale = scale;
    this.layout = layout || { colW: 0, showLabels: false };
    this.compact = width < 520 || height < 280;
    this.hitList = [];
  }

  IsoRenderer.prototype.project = function (x, y, z) {
    return [
      this.ox + (x - y) * COS30 * this.scale,
      this.oy + (x + y) * SIN30 * this.scale - z * this.scale
    ];
  };

  IsoRenderer.prototype.drawBackground = function () {
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;

    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, w, h);

    // Subtle 30-degree isometric drafting grid
    var step = Math.max(26, Math.min(46, this.scale * 1.05));
    var dy = step * SIN30;
    var tan30 = SIN30 / COS30;
    var spanY = h + w * tan30;
    var spacingY = dy * 2;

    ctx.save();
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth = 1;
    ctx.beginPath();

    var startOffset = ((this.oy - this.ox * tan30) % spacingY + spacingY) % spacingY;
    for (var y0 = startOffset - w * tan30 - spacingY; y0 < spanY + spacingY; y0 += spacingY) {
      ctx.moveTo(0, y0);
      ctx.lineTo(w, y0 + w * tan30);
    }

    var startOffset2 = ((this.oy + this.ox * tan30) % spacingY + spacingY) % spacingY;
    for (var y1 = startOffset2 - spacingY; y1 < spanY + spacingY; y1 += spacingY) {
      ctx.moveTo(0, y1);
      ctx.lineTo(w, y1 - w * tan30);
    }
    ctx.stroke();

    // Subtle registration crosshairs
    var major = step * 4;
    var mdx = major * COS30;
    var mdy = major * SIN30;
    ctx.strokeStyle = GRID_CROSS_COLOR;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    var cStartX = ((this.ox % (mdx * 2)) + mdx * 2) % (mdx * 2);
    var cStartY = ((this.oy % (mdy * 2)) + mdy * 2) % (mdy * 2);
    for (var gx = cStartX - mdx; gx < w + mdx; gx += mdx * 2) {
      for (var gy = cStartY - mdy; gy < h + mdy; gy += mdy * 2) {
        ctx.moveTo(gx - 3, gy);
        ctx.lineTo(gx + 3, gy);
        ctx.moveTo(gx, gy - 3);
        ctx.lineTo(gx, gy + 3);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  IsoRenderer.prototype.drawPoly = function (pts, fill, stroke, lineWidth, dashed) {
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth || 1.25;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (dashed) ctx.setLineDash(Array.isArray(dashed) ? dashed : [4, 3]);
      ctx.stroke();
      if (dashed) ctx.setLineDash([]);
    }
  };

  IsoRenderer.prototype.drawPolyline = function (pts2d, stroke, lineWidth, dashed) {
    if (!pts2d || pts2d.length < 2) return;
    var ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(pts2d[0][0], pts2d[0][1]);
    for (var i = 1; i < pts2d.length; i++) {
      ctx.lineTo(pts2d[i][0], pts2d[i][1]);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1.3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (dashed) ctx.setLineDash(Array.isArray(dashed) ? dashed : [4, 3]);
    ctx.stroke();
    if (dashed) ctx.setLineDash([]);
  };

  IsoRenderer.prototype.box = function (x, y, z, dx, dy, dz, pal, opts) {
    opts = opts || {};
    pal = typeof pal === 'string' ? (PALETTES[pal] || PALETTES.metal) : pal;

    var T0 = this.project(x, y, z + dz);
    var T1 = this.project(x + dx, y, z + dz);
    var T2 = this.project(x + dx, y + dy, z + dz);
    var T3 = this.project(x, y + dy, z + dz);
    var B1 = this.project(x + dx, y, z);
    var B2 = this.project(x + dx, y + dy, z);
    var B3 = this.project(x, y + dy, z);

    var ctx = this.ctx;
    var alpha = opts.alpha !== undefined ? opts.alpha : 1;
    var dim = opts.dim ? 0.28 : 1;
    var finalAlpha = alpha * dim;
    var stroke = opts.stroke === false ? null : (opts.stroke || INK_COLOR);
    var lw = opts.lineWidth !== undefined ? opts.lineWidth : 1.25;
    var dashed = opts.dashed || false;

    ctx.save();
    if (finalAlpha < 0.999) ctx.globalAlpha = finalAlpha;

    if (dz > 0.001) {
      this.drawPoly([T3, T2, B2, B3], opts.wireframeOnly ? null : pal.left, stroke, lw, dashed);
      this.drawPoly([T2, T1, B1, B2], opts.wireframeOnly ? null : pal.right, stroke, lw, dashed);
    }
    this.drawPoly([T0, T1, T2, T3], opts.wireframeOnly ? null : pal.top, stroke, lw, dashed);

    if (opts.bevel && !opts.wireframeOnly && dx > 0.3 && dy > 0.3) {
      var inset = Math.min(dx, dy) * 0.08;
      var I0 = this.project(x + inset, y + inset, z + dz);
      var I1 = this.project(x + dx - inset, y + inset, z + dz);
      var I2 = this.project(x + dx - inset, y + dy - inset, z + dz);
      var I3 = this.project(x + inset, y + dy - inset, z + dz);
      this.drawPoly([I0, I1, I2, I3], null, 'rgba(255,255,255,0.42)', 0.9, false);
    }

    var silhouette = dz > 0.001 ? [T0, T1, B1, B2, B3, T3] : [T0, T1, T2, T3];
    if (opts.highlight || opts.hovered) {
      var glowColor = opts.hovered ? '#0EA5E9' : (opts.highlight === true ? FOCUS_BLUE : opts.highlight);
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = opts.hovered ? 16 : 12;
      this.drawPoly(silhouette, null, glowColor, opts.hovered ? 2.6 : 2.2, false);
      ctx.shadowBlur = 0;
      if (opts.hovered) {
        this.drawPoly([T0, T1, T2, T3], 'rgba(255, 255, 255, 0.2)', null);
      }
      ctx.restore();
    }

    ctx.restore();

    var topCenter = this.project(x + dx * 0.5, y + dy * 0.5, z + dz);

    if (opts.hit) {
      this.hitList.push({
        id: opts.hit.id,
        entityId: opts.hit.entityId,
        label: opts.hit.label,
        acronym: opts.hit.acronym || '',
        stratum: opts.hit.stratum,
        summary: opts.hit.summary,
        poly: silhouette,
        cx: topCenter[0],
        cy: topCenter[1],
        anchor3d: [x + dx * 0.5, y + dy * 0.5, z + dz * 0.65]
      });
    }

    return { poly: silhouette, topCenter: topCenter, T0: T0, T1: T1, T2: T2, T3: T3, B1: B1, B2: B2, B3: B3 };
  };

  IsoRenderer.prototype.cutBox = function (x, y, z, dx, dy, dz, cutX, cutY, pal, opts) {
    opts = opts || {};
    pal = typeof pal === 'string' ? (PALETTES[pal] || PALETTES.metal) : pal;

    var cx = Math.max(0, Math.min(dx * 0.85, cutX));
    var cy = Math.max(0, Math.min(dy * 0.85, cutY));
    if (cx < 0.02 || cy < 0.02) {
      return this.box(x, y, z, dx, dy, dz, pal, opts);
    }

    var x1 = x + dx - cx;
    var x2 = x + dx;
    var y1 = y + dy - cy;
    var y2 = y + dy;
    var z1 = z + dz;

    var T0 = this.project(x, y, z1);
    var T1 = this.project(x2, y, z1);
    var T2a = this.project(x2, y1, z1);
    var T2c = this.project(x1, y1, z1);
    var T2b = this.project(x1, y2, z1);
    var T3 = this.project(x, y2, z1);

    var B1 = this.project(x2, y, z);
    var B2a = this.project(x2, y1, z);
    var B2c = this.project(x1, y1, z);
    var B2b = this.project(x1, y2, z);
    var B3 = this.project(x, y2, z);

    var ctx = this.ctx;
    var alpha = opts.alpha !== undefined ? opts.alpha : 1;
    var dim = opts.dim ? 0.28 : 1;
    var finalAlpha = alpha * dim;
    var stroke = opts.stroke === false ? null : (opts.stroke || INK_COLOR);
    var lw = opts.lineWidth !== undefined ? opts.lineWidth : 1.25;

    ctx.save();
    if (finalAlpha < 0.999) ctx.globalAlpha = finalAlpha;

    var cutLeftColor = opts.cutLeft || pal.cutL || pal.left;
    var cutRightColor = opts.cutRight || pal.cutR || pal.right;

    this.drawPoly([T2c, T2a, B2a, B2c], cutLeftColor, stroke, lw);
    this.drawPoly([T2b, T2c, B2c, B2b], cutRightColor, stroke, lw);
    this.drawPoly([T3, T2b, B2b, B3], pal.left, stroke, lw);
    this.drawPoly([T2a, T1, B1, B2a], pal.right, stroke, lw);
    this.drawPoly([T0, T1, T2a, T2c, T2b, T3], pal.top, stroke, lw);

    if (opts.cutRim) {
      this.drawPolyline([T2a, T2c, T2b], opts.cutRim, 1.8);
    }

    if (opts.highlight) {
      var glowColor = opts.highlight === true ? FOCUS_BLUE : opts.highlight;
      ctx.globalAlpha = 1;
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 11;
      this.drawPoly([T0, T1, B1, B2a, B2c, B2b, B3, T3], null, glowColor, 2.1, false);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
    return { T0: T0, T1: T1, T2c: T2c, T3: T3 };
  };

  IsoRenderer.prototype.slab = function (x, y, z, dx, dy, dz, pal, opts) {
    opts = opts || {};
    pal = typeof pal === 'string' ? (PALETTES[pal] || PALETTES.metal) : pal;
    var alpha = opts.alpha !== undefined ? opts.alpha : 0.82;
    var res = this.box(x, y, z, dx, dy, dz, pal, {
      alpha: alpha,
      stroke: opts.stroke || INK_COLOR,
      lineWidth: opts.lineWidth || 1.2,
      dim: opts.dim
    });
    if (opts.gridStep && opts.gridStep > 0 && !opts.dim) {
      this.isoGrid(x, y, dx, dy, z + dz, opts.gridStep, opts.gridColor || 'rgba(15, 23, 42, 0.07)');
    }
    return res;
  };

  IsoRenderer.prototype.isoGrid = function (x, y, dx, dy, z, step, color) {
    var ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = color || 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    var ix, iy, p0, p1;
    for (ix = step; ix < dx - 0.001; ix += step) {
      p0 = this.project(x + ix, y, z);
      p1 = this.project(x + ix, y + dy, z);
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
    }
    for (iy = step; iy < dy - 0.001; iy += step) {
      p0 = this.project(x, y + iy, z);
      p1 = this.project(x + dx, y + iy, z);
      ctx.moveTo(p0[0], p0[1]);
      ctx.lineTo(p1[0], p1[1]);
    }
    ctx.stroke();
    ctx.restore();
  };

  IsoRenderer.prototype.cutawayLid = function (x, y, z, dx, dy, dz, pal, cutaway, opts) {
    opts = opts || {};
    var c = clamp01(cutaway);
    if (c >= 0.995 && opts.hideAtFull) return;

    var liftZ = (opts.liftZ !== undefined ? opts.liftZ : 1.35) * easeOutCubic(c);
    var shiftX = (opts.shiftX || 0) * easeOutCubic(c);
    var shiftY = (opts.shiftY || 0) * easeOutCubic(c);

    var lx = x + shiftX;
    var ly = y + shiftY;
    var lz = z + liftZ;

    var dimMul = opts.dim ? 0.35 : 1;

    if (c > 0.08 && opts.guides !== false) {
      var corners = [
        [x, y],
        [x + dx, y],
        [x + dx, y + dy],
        [x, y + dy]
      ];
      var ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = Math.min(0.55, c * 0.65) * dimMul;
      for (var i = 0; i < corners.length; i++) {
        var pBot = this.project(corners[i][0], corners[i][1], z);
        var pTop = this.project(corners[i][0] + shiftX, corners[i][1] + shiftY, lz);
        this.drawPolyline([pBot, pTop], opts.guideColor || '#64748B', 0.9, [3, 3]);
      }
      ctx.restore();
    }

    var solidAlpha = opts.highlight ? Math.max(0.58, 0.95 - c * 0.35) : Math.max(0.14, 0.96 - c * 0.8);
    var isDashed = c > 0.36 && !opts.highlight;
    this.box(lx, ly, lz, dx, dy, dz, pal, {
      alpha: solidAlpha,
      dim: opts.dim,
      highlight: opts.highlight,
      stroke: opts.stroke || INK_COLOR,
      lineWidth: isDashed ? 1.0 : 1.25,
      dashed: isDashed ? [4, 3] : false,
      bevel: c < 0.45
    });

    if (opts.grooves && c < 0.88 && !opts.dim) {
      var count = opts.grooves;
      var ctx2 = this.ctx;
      ctx2.save();
      ctx2.globalAlpha = solidAlpha * 0.55;
      for (var g = 1; g <= count; g++) {
        var frac = g / (count + 1);
        var g0 = this.project(lx + dx * 0.1, ly + dy * frac, lz + dz);
        var g1 = this.project(lx + dx * 0.9, ly + dy * frac, lz + dz);
        this.drawPolyline([g0, g1], INK_MUTED, 0.9);
      }
      ctx2.restore();
    }
    return { x: lx, y: ly, z: lz };
  };

  IsoRenderer.prototype.cylinder = function (cx, cy, z, r, h, pal, opts) {
    opts = opts || {};
    pal = typeof pal === 'string' ? (PALETTES[pal] || PALETTES.gold) : pal;

    var rx = r * SQRT2 * COS30 * this.scale;
    var ry = r * SQRT2 * SIN30 * this.scale;
    var topC = this.project(cx, cy, z + h);
    var botC = this.project(cx, cy, z);
    var ctx = this.ctx;
    var stroke = opts.stroke === false ? null : (opts.stroke || INK_COLOR);
    var lw = opts.lineWidth !== undefined ? opts.lineWidth : 1.1;
    var alpha = (opts.alpha !== undefined ? opts.alpha : 1) * (opts.dim ? 0.28 : 1);

    ctx.save();
    if (alpha < 0.999) ctx.globalAlpha = alpha;

    // Left body half
    ctx.beginPath();
    ctx.moveTo(topC[0] - rx, topC[1]);
    ctx.lineTo(botC[0] - rx, botC[1]);
    ctx.ellipse(botC[0], botC[1], rx, ry, 0, Math.PI, Math.PI * 0.5, true);
    ctx.lineTo(topC[0], topC[1] + ry);
    ctx.ellipse(topC[0], topC[1], rx, ry, 0, Math.PI * 0.5, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = pal.left;
    ctx.fill();

    // Right body half
    ctx.beginPath();
    ctx.moveTo(topC[0], topC[1] + ry);
    ctx.lineTo(botC[0], botC[1] + ry);
    ctx.ellipse(botC[0], botC[1], rx, ry, 0, Math.PI * 0.5, 0, true);
    ctx.lineTo(topC[0] + rx, topC[1]);
    ctx.ellipse(topC[0], topC[1], rx, ry, 0, 0, Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fillStyle = pal.right;
    ctx.fill();

    if (stroke) {
      ctx.beginPath();
      ctx.moveTo(topC[0] - rx, topC[1]);
      ctx.lineTo(botC[0] - rx, botC[1]);
      ctx.ellipse(botC[0], botC[1], rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(topC[0] + rx, topC[1]);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(topC[0], topC[1], rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.top;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    if (opts.highlight) {
      var glow = opts.highlight === true ? FOCUS_BLUE : opts.highlight;
      ctx.globalAlpha = 1;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(topC[0] - rx, topC[1]);
      ctx.lineTo(botC[0] - rx, botC[1]);
      ctx.ellipse(botC[0], botC[1], rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(topC[0] + rx, topC[1]);
      ctx.ellipse(topC[0], topC[1], rx, ry, 0, 0, Math.PI, true);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  };

  IsoRenderer.prototype.trace3D = function (pts3d, color, width, opts) {
    opts = opts || {};
    var pts2d = [];
    for (var i = 0; i < pts3d.length; i++) {
      pts2d.push(this.project(pts3d[i][0], pts3d[i][1], pts3d[i][2]));
    }
    var ctx = this.ctx;
    var alpha = (opts.alpha !== undefined ? opts.alpha : 1) * (opts.dim ? 0.18 : 1);
    ctx.save();
    if (alpha < 0.999) ctx.globalAlpha = alpha;
    if (opts.outline) {
      this.drawPolyline(pts2d, opts.outline === true ? INK_COLOR : opts.outline, (width || 2.2) + 2, opts.dashed);
    }
    this.drawPolyline(pts2d, color, width || 2.2, opts.dashed);
    if (opts.highlightCore && !opts.dim) {
      this.drawPolyline(pts2d, 'rgba(255,255,255,0.52)', Math.max(0.8, (width || 2.2) * 0.3), opts.dashed);
    }
    ctx.restore();
  };

  /**
   * Calm, readable glowing isometric signal packets (~0.4x of v1 baseline speed).
   */
  IsoRenderer.prototype.packets3D = function (pts3d, t, opts) {
    opts = opts || {};
    var count = opts.count || 2;
    // Baseline 0.4x calmer than v1!
    var speed = (opts.speed !== undefined ? opts.speed : 0.34) * 0.40;
    var color = opts.color || '#38BDF8';
    var size = (opts.size || 4.0) * Math.max(0.85, Math.min(1.25, this.w / 1000));
    var offset = opts.offset || 0;
    var reverse = opts.reverse ? -1 : 1;
    var alpha = opts.alpha !== undefined ? opts.alpha : 1;
    var ctx = this.ctx;

    ctx.save();
    for (var i = 0; i < count; i++) {
      var u = (((t * speed * reverse) + offset + i / count) % 1 + 1) % 1;
      var p3 = polylinePointAt(pts3d, u);
      var p2 = this.project(p3[0], p3[1], p3[2]);

      var uPrev = (((u - 0.04 * reverse) % 1) + 1) % 1;
      var p3Prev = polylinePointAt(pts3d, uPrev);
      var p2Prev = this.project(p3Prev[0], p3Prev[1], p3Prev[2]);
      ctx.beginPath();
      ctx.moveTo(p2Prev[0], p2Prev[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.strokeStyle = color;
      ctx.lineWidth = size * 0.95;
      ctx.lineCap = 'round';
      ctx.globalAlpha = alpha * 0.42;
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.28;
      ctx.beginPath();
      ctx.arc(p2[0], p2[1], size * 1.95, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(p2[0], p2[1] - size);
      ctx.lineTo(p2[0] + size * 1.18, p2[1]);
      ctx.lineTo(p2[0], p2[1] + size);
      ctx.lineTo(p2[0] - size * 1.18, p2[1]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.15;
      ctx.stroke();
    }
    ctx.restore();
  };

  /**
   * Compact top-left architectural figure stamp (replaces duplicate bottom legend chips).
   */
  IsoRenderer.prototype.drawFigureTag = function (code, cutaway) {
    var ctx = this.ctx;
    var fs = Math.max(9.5, Math.min(11.5, this.w * 0.0105));
    var text = code + (cutaway !== undefined ? (' \u00B7 PEEL ' + Math.round(clamp01(cutaway) * 100) + '%') : '');
    ctx.save();
    ctx.font = '600 ' + fs + 'px ' + MONO_FONT;
    var tw = ctx.measureText(text).width;
    var pw = tw + 16;
    var ph = fs + 10;
    roundedRectPath(ctx, 10, 8, pw, ph, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = INK_DEEP;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 18, 8 + ph / 2 + 0.5);
    ctx.restore();
  };

  /**
   * Numbered Pins + Non-Overlapping Left/Right Callout Columns
   * Visual language matches js/annotations.js (dark circular numbered pins, white bordered label boxes,
   * crisp elbow leader lines, active-step focus emphasis and dimming).
   *
   * parts: [{ key, label, sub, anchor:[x,y,z], side:'left'|'right', n? }]
   * stepCtx: makeStepCtx(...) or null
   */
  IsoRenderer.prototype.drawPartCallouts = function (parts, stepCtx, opts) {
    opts = opts || {};
    if (!parts || !parts.length) return;
    var ctx = this.ctx;
    var w = this.w;
    var h = this.h;
    var colW = this.layout.colW || Math.round(Math.max(134, Math.min(242, w * 0.20)));
    var marginX = Math.max(8, Math.round(w * 0.01));

    // Typography scaled with width: >= 13px at 1000px width, min 11px
    var titleFs = Math.max(11, Math.min(15.5, w * 0.0135));
    var subFs = Math.max(9.5, Math.min(12.2, titleFs * 0.80));
    var showSub = (opts.showSub !== false) && (w >= 760);
    var numChipW = Math.round(titleFs * 1.48);
    var numChipH = Math.round(titleFs * 1.38);
    var padX = w >= 900 ? 9 : 6;
    var padY = w >= 900 ? 7 : 5;
    var textMaxW = Math.max(64, colW - padX * 2 - numChipW - 7);
    var lineH = Math.round(titleFs * 1.24);
    var subLineH = Math.round(subFs * 1.22);

    var leftItems = [];
    var rightItems = [];

    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var n = p.n != null ? p.n : (i + 1);
      var pt = this.project(p.anchor[0], p.anchor[1], p.anchor[2]);
      var side = p.side || (pt[0] < w * 0.5 ? 'left' : 'right');

      ctx.font = '600 ' + titleFs + 'px ' + SANS_FONT;
      var tLines = wrapLines(ctx, p.label, textMaxW, 2);
      var sLines = [];
      if (showSub && p.sub) {
        ctx.font = '400 ' + subFs + 'px ' + SANS_FONT;
        sLines = wrapLines(ctx, p.sub, colW - padX * 2, 1);
      }

      var contentH = Math.max(numChipH, tLines.length * lineH) + (sLines.length ? (3 + sLines.length * subLineH) : 0);
      var boxH = contentH + padY * 2;

      // Measure tight box width (never wider than colW)
      ctx.font = '600 ' + titleFs + 'px ' + SANS_FONT;
      var maxLineW = 0;
      for (var tl = 0; tl < tLines.length; tl++) {
        maxLineW = Math.max(maxLineW, ctx.measureText(tLines[tl]).width);
      }
      var titleRowW = maxLineW + numChipW + 7;
      var subRowW = 0;
      if (sLines.length) {
        ctx.font = '400 ' + subFs + 'px ' + SANS_FONT;
        subRowW = ctx.measureText(sLines[0]).width;
      }
      var boxW = Math.min(colW, Math.max(titleRowW, subRowW) + padX * 2 + 2);

      var focused = stepCtx ? stepCtx.isEmphasized(p.key) : false;
      var dimmed = stepCtx ? stepCtx.isDimmed(p.key) : false;

      var rec = {
        n: n,
        key: p.key,
        label: p.label,
        sub: p.sub || '',
        ax: pt[0],
        ay: pt[1],
        side: side,
        tLines: tLines,
        sLines: sLines,
        boxW: boxW,
        boxH: boxH,
        cy: pt[1],
        focused: focused,
        dimmed: dimmed,
        accent: p.color || FOCUS_BLUE
      };
      if (side === 'left') leftItems.push(rec);
      else rightItems.push(rec);
    }

    // Resolve vertical overlaps in each column while keeping anchor order (zero crossings!)
    function layoutColumn(items, topBound, botBound) {
      if (!items.length) return;
      items.sort(function (a, b) { return a.ay - b.ay; });
      var minGap = w >= 900 ? 9 : 6;
      var totalH = 0;
      var k;
      for (k = 0; k < items.length; k++) totalH += items[k].boxH;
      var availH = Math.max(40, botBound - topBound);
      if (totalH + minGap * (items.length - 1) > availH) {
        minGap = Math.max(3, (availH - totalH) / Math.max(1, items.length - 1));
      }

      // Initialize clamped to bounds
      for (k = 0; k < items.length; k++) {
        var half = items[k].boxH * 0.5;
        items[k].cy = Math.max(topBound + half, Math.min(botBound - half, items[k].ay));
      }
      // Forward push-down
      for (k = 1; k < items.length; k++) {
        var minCY = items[k - 1].cy + items[k - 1].boxH * 0.5 + minGap + items[k].boxH * 0.5;
        if (items[k].cy < minCY) items[k].cy = minCY;
      }
      // Backward push-up if bottom overflows
      var last = items[items.length - 1];
      if (last.cy + last.boxH * 0.5 > botBound) {
        last.cy = botBound - last.boxH * 0.5;
        for (k = items.length - 2; k >= 0; k--) {
          var maxCY = items[k + 1].cy - items[k + 1].boxH * 0.5 - minGap - items[k].boxH * 0.5;
          if (items[k].cy > maxCY) items[k].cy = maxCY;
        }
      }
      // Final top clamp
      if (items[0].cy - items[0].boxH * 0.5 < topBound) {
        items[0].cy = topBound + items[0].boxH * 0.5;
        for (k = 1; k < items.length; k++) {
          var minCY2 = items[k - 1].cy + items[k - 1].boxH * 0.5 + minGap + items[k].boxH * 0.5;
          if (items[k].cy < minCY2) items[k].cy = minCY2;
        }
      }
    }

    var figTagReserve = opts.hasFigureTag !== false ? Math.max(34, titleFs * 2.4 + 10) : 14;
    layoutColumn(leftItems, figTagReserve, h - 12);
    layoutColumn(rightItems, 14, h - 12);

    var all = leftItems.concat(rightItems);
    // Draw dimmed items first, focused items last so focused lines & boxes are always crisp on top
    all.sort(function (a, b) {
      return (a.focused ? 1 : (a.dimmed ? -1 : 0)) - (b.focused ? 1 : (b.dimmed ? -1 : 0));
    });

    var stubLen = Math.max(10, Math.round(w * 0.013));

    // Pass 1: Elbow Leader Lines
    for (var j = 0; j < all.length; j++) {
      var it = all[j];
      var isLeft = it.side === 'left';
      var edgeX = isLeft ? (marginX + colW) : (w - marginX - colW);
      var kneeX = isLeft ? (edgeX + stubLen) : (edgeX - stubLen);
      // Avoid knee crossing past anchor
      if (isLeft && kneeX > it.ax - 4) kneeX = Math.max(edgeX + 2, it.ax - 4);
      if (!isLeft && kneeX < it.ax + 4) kneeX = Math.min(edgeX - 2, it.ax + 4);

      ctx.save();
      ctx.globalAlpha = it.dimmed ? 0.16 : (it.focused ? 1 : 0.82);
      ctx.beginPath();
      ctx.moveTo(edgeX, it.cy);
      ctx.lineTo(kneeX, it.cy);
      ctx.lineTo(it.ax, it.ay);
      ctx.strokeStyle = it.focused ? FOCUS_BLUE : INK_DEEP;
      ctx.lineWidth = it.focused ? 2.0 : 1.25;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Pass 2: White Label Boxes (matching js/annotations.js)
    for (var m = 0; m < all.length; m++) {
      var b = all[m];
      var isL = b.side === 'left';
      // Align boxes cleanly against the inner column boundary so leader lines are short and crisp
      var boxX = isL ? (marginX + colW - b.boxW) : (w - marginX - colW);
      var boxY = b.cy - b.boxH * 0.5;

      ctx.save();
      ctx.globalAlpha = b.dimmed ? 0.28 : 1;

      // Subtle card shadow
      ctx.shadowColor = b.focused ? 'rgba(37, 99, 235, 0.24)' : 'rgba(15, 23, 42, 0.10)';
      ctx.shadowBlur = b.focused ? 12 : 6;
      ctx.shadowOffsetY = 2;

      roundedRectPath(ctx, boxX, boxY, b.boxW, b.boxH, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = b.focused ? FOCUS_BLUE : '#CBD5E1';
      ctx.lineWidth = b.focused ? 2.0 : 1.0;
      ctx.stroke();

      // Number chip (right edge for left-column boxes, left edge for right-column boxes — matches annotations.js!)
      var chipX = isL ? (boxX + b.boxW - padX - numChipW) : (boxX + padX);
      var chipY = boxY + padY + (Math.max(numChipH, lineH) - numChipH) * 0.5;
      roundedRectPath(ctx, chipX, chipY, numChipW, numChipH, 3);
      ctx.fillStyle = b.focused ? FOCUS_BLUE : INK_DEEP;
      ctx.fill();

      ctx.font = '600 ' + Math.round(titleFs * 0.84) + 'px ' + MONO_FONT;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.n), chipX + numChipW * 0.5, chipY + numChipH * 0.5 + 0.5);

      // Title lines
      ctx.font = '600 ' + titleFs + 'px ' + SANS_FONT;
      ctx.fillStyle = INK_DEEP;
      ctx.textAlign = isL ? 'right' : 'left';
      ctx.textBaseline = 'top';
      var textX = isL ? (chipX - 6) : (chipX + numChipW + 6);
      var ty = boxY + padY;
      for (var tli = 0; tli < b.tLines.length; tli++) {
        ctx.fillText(b.tLines[tli], textX, ty + tli * lineH);
      }

      // Optional subtitle line
      if (b.sLines.length) {
        ctx.font = '400 ' + subFs + 'px ' + SANS_FONT;
        ctx.fillStyle = INK_MUTED;
        ctx.textAlign = isL ? 'right' : 'left';
        ctx.textBaseline = 'top';
        var subX = isL ? (boxX + b.boxW - padX) : (boxX + padX);
        var subY = boxY + padY + Math.max(numChipH, b.tLines.length * lineH) + 3;
        ctx.fillText(b.sLines[0], subX, subY);
      }

      ctx.restore();
    }

    // Pass 3: Numbered Circular Pins right on the 3D parts (always on top!)
    var basePinR = Math.max(8.5, Math.min(11.5, titleFs * 0.78));
    for (var q = 0; q < all.length; q++) {
      var pin = all[q];
      var pr = pin.focused ? basePinR * 1.16 : basePinR;
      ctx.save();
      ctx.globalAlpha = pin.dimmed ? 0.30 : 1;

      // Outer subtle ring (matches .anno-pin::after)
      ctx.beginPath();
      ctx.arc(pin.ax, pin.ay, pr + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = pin.focused ? 'rgba(37, 99, 235, 0.40)' : 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Solid circle with crisp 2px white ring & shadow
      ctx.shadowColor = pin.focused ? 'rgba(37, 99, 235, 0.45)' : 'rgba(15, 23, 42, 0.32)';
      ctx.shadowBlur = pin.focused ? 10 : 5;
      ctx.beginPath();
      ctx.arc(pin.ax, pin.ay, pr, 0, Math.PI * 2);
      ctx.fillStyle = pin.focused ? FOCUS_BLUE : INK_DEEP;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Crisp number
      ctx.font = '700 ' + Math.round(pr * 1.05) + 'px ' + MONO_FONT;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(pin.n), pin.ax, pin.ay + 0.5);

      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
   * Exact Auto-Fit Isometric Projection Factory
   * Computes exact 2D projected bounds of a 3D model box [x0..x1, y0..y1, z0..z1]
   * and scales/centers the model to fill ~60-65% width (with side callout columns)
   * and ~85% height cleanly from 600px up to 1400px+ canvases.
   * ------------------------------------------------------------------------ */
  function createAutoFitIso(ctx, w, h, bounds, showLabels) {
    var xs = [bounds.x0, bounds.x1];
    var ys = [bounds.y0, bounds.y1];
    var zs = [bounds.z0, bounds.z1];
    var uMinX = Infinity, uMaxX = -Infinity;
    var uMinY = Infinity, uMaxY = -Infinity;

    for (var ix = 0; ix < 2; ix++) {
      for (var iy = 0; iy < 2; iy++) {
        for (var iz = 0; iz < 2; iz++) {
          var ux = (xs[ix] - ys[iy]) * COS30;
          var uy = (xs[ix] + ys[iy]) * SIN30 - zs[iz];
          if (ux < uMinX) uMinX = ux;
          if (ux > uMaxX) uMaxX = ux;
          if (uy < uMinY) uMinY = uy;
          if (uy > uMaxY) uMaxY = uy;
        }
      }
    }

    var uW = Math.max(0.1, uMaxX - uMinX);
    var uH = Math.max(0.1, uMaxY - uMinY);

    var labelsOn = showLabels !== false;
    // Side callout column width leaves ~58-63% central width for the 3D model
    var colW = labelsOn ? Math.round(Math.max(126, Math.min(238, w * 0.19))) : 0;
    var marginX = Math.max(8, Math.round(w * 0.01));
    var innerGap = labelsOn ? Math.max(12, Math.round(w * 0.016)) : 24;

    var targetW = labelsOn ? Math.max(180, w - (marginX + colW + innerGap) * 2) : (w - 48);
    var padTop = Math.max(22, Math.round(h * 0.055));
    var padBot = Math.max(16, Math.round(h * 0.05));
    var targetH = Math.max(140, h - padTop - padBot);

    var scale = Math.min(targetW / uW, targetH / uH);
    scale = Math.max(10, Math.min(96, scale));

    var ox = w * 0.5 - ((uMinX + uMaxX) * 0.5) * scale;
    var oy = padTop + targetH * 0.5 - ((uMinY + uMaxY) * 0.5) * scale;

    var iso = new IsoRenderer(ctx, w, h, ox, oy, scale, {
      colW: colW,
      showLabels: labelsOn
    });
    iso.drawBackground();
    return iso;
  }

  /* ------------------------------------------------------------------------
   * Canvas HiDPI + Visibility + Speed + Step-Walkthrough Lifecycle Helper
   * ------------------------------------------------------------------------ */
  function attachLifecycle(canvas, onRender, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var animate = opts.animate !== false;
    var speed = clampSpeed(opts.speed !== undefined ? opts.speed : 1);
    var isVisible = true;
    var rafId = null;
    var lastTs = 0;
    var elapsed = 0;
    var cssW = 900;
    var cssH = 520;
    var destroyed = false;
    var forceTick = false;

    function syncSize() {
      var rect = canvas.getBoundingClientRect();
      var w = rect.width || canvas.clientWidth || (canvas.parentElement ? canvas.parentElement.clientWidth : 0);
      var h = rect.height || canvas.clientHeight || (canvas.parentElement ? canvas.parentElement.clientHeight : 0);
      if (w < 10) w = 800;
      if (h < 10) h = Math.round(w * 9 / 16);
      cssW = Math.round(w);
      cssH = Math.round(h);

      var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var targetW = Math.round(cssW * dpr);
      var targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH, dpr: dpr };
    }

    function renderNow() {
      if (destroyed) return;
      var dims = syncSize();
      onRender(ctx, dims.w, dims.h, elapsed);
    }

    function canTick() {
      if (destroyed || (!animate && !forceTick) || !isVisible) return false;
      if (typeof document !== 'undefined' && document.hidden) return false;
      if (canvas.offsetParent === null) return false;
      return true;
    }

    function loop(ts) {
      rafId = null;
      if (!canTick()) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      if (animate) elapsed += dt * speed;
      if (typeof opts.onTick === 'function') opts.onTick(dt, speed);
      renderNow();
      rafId = window.requestAnimationFrame(loop);
    }

    function ensureLoop() {
      if (destroyed) return;
      if (canTick()) {
        if (rafId === null) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(loop);
        }
      } else if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    var io = null;
    if (typeof window.IntersectionObserver === 'function') {
      io = new window.IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].target === canvas) {
            isVisible = entries[i].isIntersecting;
            if (isVisible) {
              renderNow();
              ensureLoop();
            } else if (rafId !== null) {
              window.cancelAnimationFrame(rafId);
              rafId = null;
            }
          }
        }
      }, { threshold: 0.01, rootMargin: '80px' });
      io.observe(canvas);
    }

    var ro = null;
    if (typeof window.ResizeObserver === 'function') {
      ro = new window.ResizeObserver(function () {
        if (!destroyed) {
          renderNow();
          ensureLoop();
        }
      });
      ro.observe(canvas);
    }

    function onWinResize() {
      if (!destroyed) {
        renderNow();
        ensureLoop();
      }
    }

    function onVisChange() {
      if (!destroyed) {
        if (!document.hidden) {
          lastTs = 0;
          renderNow();
        }
        ensureLoop();
      }
    }

    window.addEventListener('resize', onWinResize);
    document.addEventListener('visibilitychange', onVisChange);

    renderNow();
    ensureLoop();

    return {
      setAnimate: function (val) {
        animate = !!val;
        lastTs = 0;
        renderNow();
        ensureLoop();
      },
      setSpeed: function (x) {
        speed = clampSpeed(x);
        renderNow();
      },
      setForceTick: function (b) {
        forceTick = !!b;
        lastTs = 0;
        ensureLoop();
      },
      requestDraw: function () {
        renderNow();
      },
      resize: function () {
        renderNow();
        ensureLoop();
      },
      destroy: function () {
        destroyed = true;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        window.removeEventListener('resize', onWinResize);
        document.removeEventListener('visibilitychange', onVisChange);
      }
    };
  }

  /* ========================================================================
   * 1. HERO 5-LAYER FULL-STACK EXPLODED ISOMETRIC EXPLORER (v2 — ZERO OVERLAPS)
   * ======================================================================== */
  var HERO_PATH_PARTICIPANTS = {
    'all': null,
    'ai-inference': {
      'llm-0': 1, 'vfio-0': 1, 'nic-0': 1, 'pcie-0': 1, 'gpu-0': 1, 'hbm-0': 1, 'hbf-0': 1
    },
    'virtual-memory': {
      'db-0': 1, 'vmm-0': 1, 'sched-0': 1, 'blkmq-0': 1, 'cpu-0': 1, 'dram-0': 1, 'nvme-0': 1
    },
    'cxl-pool': {
      'db-0': 1, 'vmm-0': 1, 'cxl-0': 1, 'cpu-1': 1, 'cpu-0': 1, 'dram-0': 1
    },
    'oob-security': {
      'spdm-0': 1, 'openbmc-0': 1, 'uefi-0': 1, 'bmc-0': 1, 'tcg-0': 1, 'cpu-0': 1
    }
  };

  function createHeroExplorer(canvas, options) {
    options = options || {};
    var explode = options.explode !== undefined ? clamp01(options.explode) : 0.62;
    var cutaway = options.cutaway !== undefined ? clamp01(options.cutaway) : 0.72;
    var activePath = options.path || 'all';
    var hoveredId = null;
    var lastHitList = [];
    var lastHoveredPayload = null;

    function isDim(blockId) {
      var map = HERO_PATH_PARTICIPANTS[activePath];
      if (!map) return false;
      return !map[blockId];
    }

    function isHighlighted(blockId) {
      var map = HERO_PATH_PARTICIPANTS[activePath];
      return !!(map && map[blockId]);
    }

    function drawHero(ctx, w, h, t) {
      var W = 10.6;
      var D = 8.4;

      var z1 = 0;
      var z2 = 1.75 + explode * 2.0;
      var z3 = z2 + 1.2 + explode * 1.65;
      var z4 = z3 + 1.2 + explode * 1.65;
      var z5 = z4 + 1.22 + explode * 1.65;
      var topZ = z5 + 1.1;

      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0, x1: W,
        y0: 0, y1: D,
        z0: 0, z1: topZ
      }, w >= 540);

      var cut = cutaway;
      var blockAnchors = {};

      function recordAnchor(id, ax, ay, az, label, sub, side, color) {
        blockAnchors[id] = { key: id, label: label, sub: sub, anchor: [ax, ay, az], side: side, color: color };
      }

      function drawCornerSpines(zFrom, zTo, i1, i2) {
        var pairs = [
          [[i1, i1], [i2, i2]],
          [[W - i1, i1], [W - i2, i2]],
          [[i1, D - i1], [i2, D - i2]]
        ];
        ctx.save();
        ctx.globalAlpha = 0.22 + explode * 0.25;
        for (var i = 0; i < pairs.length; i++) {
          iso.trace3D(
            [[pairs[i][0][0], pairs[i][0][1], zFrom], [pairs[i][1][0], pairs[i][1][1], zTo]],
            '#64748B', 0.9, { dashed: [3, 3] }
          );
        }
        ctx.restore();
      }

      /* ==================================================================
       * STRATUM 1 (L1 SILICON): Server HPM PCB Baseboard & Silicon Cutaways
       * ================================================================== */
      var pcbH = 0.42;
      var pcbCut = cut * 0.65;
      if (pcbCut > 0.14) {
        iso.box(W - pcbCut - 0.04, D - pcbCut - 0.04, z1 + 0.06, pcbCut, pcbCut, 0.1, PALETTES.copper, { lineWidth: 0.7 });
        iso.box(W - pcbCut - 0.04, D - pcbCut - 0.04, z1 + 0.2, pcbCut, pcbCut, 0.1, PALETTES.gold, { lineWidth: 0.7 });
      }
      iso.cutBox(0, 0, z1, W, D, pcbH, pcbCut, pcbCut, PALETTES.pcb, {
        cutRim: '#F59E0B', cutLeft: '#145242', cutRight: '#0C382D'
      });

      var pcbPoly = [
        iso.project(0, 0, z1 + pcbH),
        iso.project(W, 0, z1 + pcbH),
        iso.project(W, 0, z1),
        iso.project(W, D, z1),
        iso.project(0, D, z1),
        iso.project(0, D, z1 + pcbH)
      ];
      iso.hitList.push({
        id: 'hpm-pcb',
        entityId: 'server-motherboard',
        label: 'Enterprise HPM Server Motherboard',
        acronym: 'HPM PCB',
        stratum: 'L1 \u00B7 SILICON & BASEBOARD',
        summary: 'Multi-layer Host Processor Module PCB routing high-speed PCIe 6.0, CXL 3.1, DDR5, and 48V VRMs.',
        poly: pcbPoly
      });

      var pz = z1 + pcbH;

      // Subtle copper routing traces
      iso.trace3D([[2.8, 3.8, pz + 0.01], [5.8, 2.0, pz + 0.01]], '#F59E0B', 1.5, { alpha: 0.55 });
      iso.trace3D([[2.0, 5.1, pz + 0.01], [2.0, 5.7, pz + 0.01]], '#2DD4BF', 1.6, { alpha: 0.65 });
      iso.trace3D([[2.9, 4.2, pz + 0.01], [5.5, 5.6, pz + 0.01]], '#38BDF8', 1.5, { alpha: 0.55 });

      function drawHeroCPU(cx, cy, id, label, side) {
        var dx = 2.35, dy = 2.2;
        var dim = isDim(id);
        var hl = isHighlighted(id) ? '#2563EB' : false;
        var hov = hoveredId === id;

        iso.box(cx, cy, pz, dx, dy, 0.2, PALETTES.pcbDark, {
          dim: dim, highlight: hl, hovered: hov,
          hit: {
            id: id, entityId: 'cpu-internals', label: label, acronym: 'CPU',
            stratum: 'L1 \u00B7 COMPUTE SILICON',
            summary: 'Multi-chiplet server processor with out-of-order cores, L1/L2/L3 caches, MMU/TLB, and I/O die.'
          }
        });
        iso.box(cx + 0.2, cy + 0.2, pz + 0.2, 0.72, 0.76, 0.22, PALETTES.cobalt, { dim: dim, lineWidth: 0.9 });
        iso.box(cx + 0.2, cy + 1.2, pz + 0.2, 0.72, 0.76, 0.22, PALETTES.cobalt, { dim: dim, lineWidth: 0.9 });
        iso.box(cx + 1.0, cy + 0.24, pz + 0.2, 0.42, 1.7, 0.22, PALETTES.teal, { dim: dim, lineWidth: 0.9 });
        iso.box(cx + 1.5, cy + 0.2, pz + 0.2, 0.68, 0.76, 0.22, PALETTES.cobalt, { dim: dim, lineWidth: 0.9 });
        iso.box(cx + 1.5, cy + 1.2, pz + 0.2, 0.68, 0.76, 0.22, PALETTES.cyan, { dim: dim, lineWidth: 0.9 });
        iso.cutawayLid(cx + 0.08, cy + 0.08, pz + 0.44, dx - 0.16, dy - 0.16, 0.14, PALETTES.metal, cut, {
          liftZ: 0.44, dim: dim, guides: cut > 0.18 && cut < 0.9
        });
        recordAnchor(id, cx + dx * 0.5, cy + dy * 0.5, pz + 0.42, label, 'Chiplets & MMU/TLB', side, '#2563EB');
      }

      drawHeroCPU(5.6, 0.65, 'cpu-1', 'CPU Socket 1', 'right');

      // BMC DC-SCM
      (function () {
        var bx = 8.35, by = 0.55, bdx = 1.85, bdy = 1.65;
        var dim = isDim('bmc-0');
        iso.box(bx, by, pz, bdx, bdy, 0.24, PALETTES.violetSoft, {
          dim: dim, highlight: isHighlighted('bmc-0') ? '#7C3AED' : false, hovered: hoveredId === 'bmc-0',
          hit: {
            id: 'bmc-0', entityId: 'bmc-ocp-dcscm', label: 'OCP DC-SCM / BMC', acronym: 'BMC',
            stratum: 'L1 \u00B7 OUT-OF-BAND HW',
            summary: 'Modular Datacenter Secure Control Module with AST2600 BMC SoC and LTPI tunnel.'
          }
        });
        iso.box(bx + 0.3, by + 0.35, pz + 0.24, 0.9, 0.9, 0.26, PALETTES.violet, { dim: dim, lineWidth: 0.9 });
        recordAnchor('bmc-0', bx + bdx * 0.5, by + bdy * 0.5, pz + 0.48, 'OCP DC-SCM BMC', 'AST2600 & LTPI', 'right', '#7C3AED');
      })();

      drawHeroCPU(0.55, 3.1, 'cpu-0', 'CPU Socket 0', 'left');

      // TCG TPM / RoT
      (function () {
        var sx = 8.35, sy = 2.6, sdx = 1.75, sdy = 1.45;
        var dim = isDim('tcg-0');
        iso.box(sx, sy, pz, sdx, sdy, 0.28, PALETTES.violet, {
          dim: dim, highlight: isHighlighted('tcg-0') ? '#7C3AED' : false, hovered: hoveredId === 'tcg-0', bevel: true,
          hit: {
            id: 'tcg-0', entityId: 'tcg-security', label: 'TCG TPM 2.0 / RoT', acronym: 'TPM / RoT',
            stratum: 'L1 \u00B7 HARDWARE SECURITY',
            summary: 'Cryptographic Root of Trust storing PCR measurements and enforcing Secure Boot.'
          }
        });
        if (cut > 0.2) {
          iso.box(sx + 0.35, sy + 0.3, pz + 0.28, 1.0, 0.85, 0.14, PALETTES.gold, { dim: dim, lineWidth: 0.8 });
        }
        recordAnchor('tcg-0', sx + sdx * 0.5, sy + sdy * 0.5, pz + 0.42, 'TCG TPM 2.0 / RoT', 'Hardware Root of Trust', 'right', '#7C3AED');
      })();

      // DDR5 DIMM Bank
      (function () {
        var dx0 = 0.6, dy0 = 5.65;
        var dim = isDim('dram-0');
        iso.box(dx0 - 0.08, dy0 - 0.08, pz, 2.75, 2.05, 0.08, PALETTES.navy, {
          dim: dim, highlight: isHighlighted('dram-0') ? '#0D9488' : false, hovered: hoveredId === 'dram-0',
          hit: {
            id: 'dram-0', entityId: 'dram-dimm', label: 'DDR5 RDIMM Banks', acronym: 'DDR5',
            stratum: 'L1 \u00B7 VOLATILE MEMORY',
            summary: 'Multi-channel DDR5 ECC RDIMM banks with on-DIMM PMIC, RCD, and 1T1C capacitor arrays.'
          }
        });
        for (var i = 0; i < 4; i++) {
          iso.box(dx0, dy0 + i * 0.49, pz + 0.08, 2.55, 0.28, 0.72, i % 2 === 0 ? PALETTES.teal : PALETTES.pcbDark, { dim: dim, lineWidth: 0.9 });
        }
        recordAnchor('dram-0', dx0 + 1.25, dy0 + 1.0, pz + 0.78, 'DDR5 DRAM Banks', 'Main host memory', 'left', '#0D9488');
      })();

      // GPU + HBM + HBF
      (function () {
        var gx = 3.85, gy = 4.65, gdx = 3.55, gdy = 2.95;
        var gpuDim = isDim('gpu-0');
        var hbmDim = isDim('hbm-0');
        var hbfDim = isDim('hbf-0');

        iso.box(gx, gy, pz, gdx, gdy, 0.16, PALETTES.interposer, { dim: gpuDim && hbmDim && hbfDim, lineWidth: 1.0 });

        var hbmX = gx + 0.15, hbmY = gy + 0.2;
        for (var s = 0; s < 5; s++) {
          iso.cutBox(hbmX, hbmY, pz + 0.16 + s * 0.13, 0.72, 1.12, 0.11, cut * 0.22, cut * 0.28, s % 2 === 0 ? PALETTES.teal : PALETTES.cyan, { dim: hbmDim, lineWidth: 0.75 });
        }
        iso.box(hbmX, hbmY, pz + 0.16, 0.72, 1.12, 0.68, PALETTES.teal, {
          alpha: 0.01, stroke: false, highlight: isHighlighted('hbm-0') ? '#0D9488' : false, hovered: hoveredId === 'hbm-0',
          hit: {
            id: 'hbm-0', entityId: 'hbm-stack', label: '12-Hi HBM3E Stack', acronym: 'HBM3E',
            stratum: 'L1 \u00B7 3D STACKED MEMORY',
            summary: '3D vertical DRAM dies joined by copper TSVs delivering >1.2 TB/s per stack to the GPU.'
          }
        });
        recordAnchor('hbm-0', hbmX + 0.36, hbmY + 0.38, pz + 0.84, 'HBM3E 3D Stack', 'Multi-TB/s local DRAM', 'left', '#0D9488');

        var hbfX = gx + 0.15, hbfY = gy + 1.56;
        for (var f = 0; f < 5; f++) {
          iso.cutBox(hbfX, hbfY, pz + 0.16 + f * 0.13, 0.72, 1.14, 0.11, cut * 0.22, cut * 0.28, f % 2 === 0 ? PALETTES.terracotta : PALETTES.amber, { dim: hbfDim, lineWidth: 0.75 });
        }
        iso.box(hbfX, hbfY, pz + 0.16, 0.72, 1.14, 0.7, PALETTES.terracotta, {
          alpha: 0.01, stroke: false, highlight: isHighlighted('hbf-0') ? '#EA580C' : false, hovered: hoveredId === 'hbf-0',
          hit: {
            id: 'hbf-0', entityId: 'hbf-stack', label: '16-Hi HBF Flash Stack', acronym: 'HBF',
            stratum: 'L1 \u00B7 3D STACKED FLASH',
            summary: '16-Hi 3D NAND CBA stack with copper TSVs delivering HBM-class read bandwidth for LLM weights.'
          }
        });
        recordAnchor('hbf-0', hbfX + 0.36, hbfY + 0.92, pz + 0.42, 'HBF Flash Stack', 'High-bandwidth 3D NAND', 'left', '#EA580C');

        var dieX = gx + 1.05, dieY = gy + 0.28, dieW = 1.65, dieD = 2.38;
        iso.box(dieX, dieY, pz + 0.16, dieW, dieD, 0.32, PALETTES.cobalt, {
          dim: gpuDim, highlight: isHighlighted('gpu-0') ? '#2563EB' : false, hovered: hoveredId === 'gpu-0',
          hit: {
            id: 'gpu-0', entityId: 'gpu-internals', label: 'AI GPU Accelerator', acronym: 'GPU',
            stratum: 'L1 \u00B7 ACCELERATOR SILICON',
            summary: 'Streaming Multiprocessor & Tensor Core matrix engine on CoWoS interposer.'
          }
        });
        for (var r = 0; r < 2; r++) {
          for (var c = 0; c < 3; c++) {
            iso.box(dieX + 0.16 + r * 0.72, dieY + 0.18 + c * 0.72, pz + 0.48, 0.56, 0.56, 0.08, (r + c) % 2 === 0 ? PALETTES.cyan : PALETTES.cobaltSoft, { dim: gpuDim, lineWidth: 0.65 });
          }
        }
        iso.box(gx + 2.86, gy + 0.28, pz + 0.16, 0.52, 1.02, 0.62, PALETTES.teal, { dim: hbmDim, lineWidth: 0.85 });
        iso.box(gx + 2.86, gy + 1.56, pz + 0.16, 0.52, 1.02, 0.62, PALETTES.teal, { dim: hbmDim, lineWidth: 0.85 });
        iso.cutawayLid(dieX - 0.06, dieY - 0.06, pz + 0.58, dieW + 0.12, dieD + 0.12, 0.14, PALETTES.metal, cut, {
          liftZ: 0.44, dim: gpuDim, grooves: 3, guides: cut > 0.18 && cut < 0.9
        });
        recordAnchor('gpu-0', dieX + dieW * 0.5, dieY + dieD * 0.5, pz + 0.54, 'AI GPU Accelerator', 'SMs & Tensor Cores', 'right', '#2563EB');
      })();

      // NVMe eSSD Bay
      (function () {
        var nx = 7.9, ny = 4.6, ndx = 2.15, ndy = 3.1;
        var dim = isDim('nvme-0');
        iso.box(nx, ny, pz, ndx, ndy, 0.18, PALETTES.pcb, {
          dim: dim, highlight: isHighlighted('nvme-0') ? '#E11D48' : false, hovered: hoveredId === 'nvme-0',
          hit: {
            id: 'nvme-0', entityId: 'nvme-essd-onfi', label: 'NVMe Enterprise SSD Bay', acronym: 'NVMe eSSD',
            stratum: 'L1 \u00B7 PERSISTENT STORAGE',
            summary: 'E3.S Enterprise NVMe SSDs with FTL controller, PLP capacitors, ONFI bus, and 3D NAND.'
          }
        });
        iso.box(nx + 0.2, ny + 0.24, pz + 0.18, 0.78, 0.78, 0.24, PALETTES.cobalt, { dim: dim, lineWidth: 0.85 });
        iso.cylinder(nx + 1.48, ny + 0.45, pz + 0.18, 0.2, 0.34, PALETTES.gold, { dim: dim, lineWidth: 0.8 });
        iso.box(nx + 0.2, ny + 1.25, pz + 0.18, 1.72, 0.74, 0.3, PALETTES.crimson, { dim: dim, lineWidth: 0.85 });
        iso.box(nx + 0.2, ny + 2.14, pz + 0.18, 1.72, 0.74, 0.3, PALETTES.terracotta, { dim: dim, lineWidth: 0.85 });
        iso.cutawayLid(nx + 0.05, ny + 0.05, pz + 0.5, ndx - 0.1, ndy - 0.1, 0.12, PALETTES.darkMetal, cut, {
          liftZ: 0.4, dim: dim, guides: cut > 0.18 && cut < 0.9
        });
        recordAnchor('nvme-0', nx + ndx * 0.5, ny + ndy * 0.55, pz + 0.48, 'NVMe Enterprise SSD', 'ONFI & 3D NAND bay', 'right', '#E11D48');
      })();

      drawCornerSpines(z1 + pcbH, z2, 0.2, 0.65);

      /* ==================================================================
       * STRATUM 2 (L2 INTERCONNECTS): PCIe 6.0, CXL 3.1, RDMA/NVLink, ONFI
       * ================================================================== */
      var s2h = 0.2;
      iso.slab(0.65, 0.55, z2, W - 1.3, D - 1.1, s2h, PALETTES.amberSoft, { alpha: 0.62 });
      var z2t = z2 + s2h;

      iso.trace3D([[2.4, 4.4, z2t + 0.04], [5.2, 5.9, z2t + 0.04]], '#F59E0B', 2.4, { dim: isDim('pcie-0'), highlightCore: true });
      iso.trace3D([[2.4, 3.6, z2t + 0.04], [7.6, 2.8, z2t + 0.04]], '#14B8A6', 2.4, { dim: isDim('cxl-0'), highlightCore: true });
      iso.trace3D([[5.2, 5.8, z2t + 0.04], [8.2, 5.8, z2t + 0.04]], '#E11D48', 2.2, { dim: isDim('onfi-bus') });

      iso.box(6.6, 1.6, z2t, 2.8, 2.1, 0.44, PALETTES.teal, {
        dim: isDim('cxl-0'), highlight: isHighlighted('cxl-0') ? '#0D9488' : false, hovered: hoveredId === 'cxl-0', bevel: true,
        hit: { id: 'cxl-0', entityId: 'cxl-pooling', label: 'CXL 3.1 Memory Pool', acronym: 'CXL 3.1', stratum: 'L2 \u00B7 COHERENT FABRIC', summary: 'Cache-coherent interconnect pooling disaggregated DDR5 memory across hosts.' }
      });
      recordAnchor('cxl-0', 8.0, 2.65, z2t + 0.44, 'CXL 3.1 Coherent Pool', 'Pooled memory fabric', 'right', '#0D9488');

      iso.box(1.0, 3.7, z2t, 2.7, 2.35, 0.44, PALETTES.amber, {
        dim: isDim('pcie-0'), highlight: isHighlighted('pcie-0') ? '#D97706' : false, hovered: hoveredId === 'pcie-0', bevel: true,
        hit: { id: 'pcie-0', entityId: 'pcie-fabric', label: 'PCIe 6.0 Switch', acronym: 'PCIe 6.0', stratum: 'L2 \u00B7 INTERCONNECT FABRIC', summary: '64 GT/s PAM4 FLIT fabric linking CPUs to GPUs, NVMe SSDs, and SmartNICs.' }
      });
      recordAnchor('pcie-0', 2.35, 4.85, z2t + 0.44, 'PCIe 6.0 Switch', '64 GT/s PAM4 lanes', 'left', '#D97706');

      iso.box(4.0, 5.1, z2t, 2.85, 2.1, 0.46, PALETTES.cobalt, {
        dim: isDim('nic-0'), highlight: isHighlighted('nic-0') ? '#2563EB' : false, hovered: hoveredId === 'nic-0', bevel: true,
        hit: { id: 'nic-0', entityId: 'nic-dpu-fabric', label: '800G RDMA & NVLink', acronym: 'DPU / NVL', stratum: 'L2 \u00B7 SCALE-UP & OUT', summary: 'Scale-up NVLink/UALink GPU meshes plus 800G RoCEv2 GPUDirect RDMA.' }
      });
      recordAnchor('nic-0', 5.4, 6.15, z2t + 0.46, '800G RDMA & NVLink', 'GPU & cluster fabric', 'right', '#2563EB');

      iso.box(7.15, 4.85, z2t, 2.35, 2.15, 0.4, PALETTES.crimson, {
        dim: isDim('onfi-bus'), highlight: isHighlighted('onfi-bus') ? '#E11D48' : false, hovered: hoveredId === 'onfi-bus', bevel: true,
        hit: { id: 'onfi-bus', entityId: 'nvme-essd-onfi', label: 'ONFI 5.2 Flash Bus', acronym: 'ONFI', stratum: 'L2 \u00B7 FLASH BUS', summary: 'Parallel Open NAND Flash Interface streaming transfers to 3D NAND dies.' }
      });
      recordAnchor('onfi-bus', 8.3, 5.9, z2t + 0.4, 'ONFI Flash Channels', 'Parallel NAND bus', 'right', '#E11D48');

      drawCornerSpines(z2 + s2h, z3, 0.65, 1.15);

      /* ==================================================================
       * STRATUM 3 (L3 FIRMWARE / SECURITY): UEFI, OpenBMC/Redfish, SPDM
       * ================================================================== */
      var s3h = 0.2;
      iso.slab(1.15, 0.95, z3, W - 2.3, D - 1.9, s3h, PALETTES.violetSoft, { alpha: 0.66 });
      var z3t = z3 + s3h;

      iso.box(6.1, 1.55, z3t, 2.9, 2.35, 0.45, PALETTES.violet, {
        dim: isDim('openbmc-0'), highlight: isHighlighted('openbmc-0') ? '#7C3AED' : false, hovered: hoveredId === 'openbmc-0', bevel: true,
        hit: { id: 'openbmc-0', entityId: 'bmc-ocp-dcscm', label: 'OpenBMC / Redfish', acronym: 'REDFISH', stratum: 'L3 \u00B7 OOB CONTROL', summary: 'Independent Linux management plane serving Redfish telemetry & remote KVM.' }
      });
      recordAnchor('openbmc-0', 7.55, 2.7, z3t + 0.45, 'OpenBMC / Redfish', 'Out-of-band REST API', 'right', '#7C3AED');

      iso.box(1.55, 3.7, z3t, 2.85, 2.75, 0.44, PALETTES.violet, {
        dim: isDim('uefi-0'), highlight: isHighlighted('uefi-0') ? '#7C3AED' : false, hovered: hoveredId === 'uefi-0', bevel: true,
        hit: { id: 'uefi-0', entityId: 'fullstack-os-hw', label: 'UEFI / Secure Boot', acronym: 'UEFI', stratum: 'L3 \u00B7 PLATFORM FIRMWARE', summary: 'Platform init, ACPI tables, PCIe enumeration, and Secure Boot handoff.' }
      });
      recordAnchor('uefi-0', 2.95, 5.05, z3t + 0.44, 'UEFI / Secure Boot', 'ACPI & verified boot', 'left', '#7C3AED');

      iso.box(4.95, 4.35, z3t, 3.8, 2.35, 0.45, PALETTES.amber, {
        dim: isDim('spdm-0'), highlight: isHighlighted('spdm-0') ? '#D97706' : false, hovered: hoveredId === 'spdm-0', bevel: true,
        hit: { id: 'spdm-0', entityId: 'tcg-security', label: 'TCG / SPDM Attestation', acronym: 'SPDM', stratum: 'L3 \u00B7 ATTESTATION', summary: 'Continuous cryptographic device attestation against Hardware Root of Trust.' }
      });
      recordAnchor('spdm-0', 6.85, 5.5, z3t + 0.45, 'TCG / SPDM Shield', 'Device attestation', 'right', '#D97706');

      drawCornerSpines(z3 + s3h, z4, 1.15, 1.3);

      /* ==================================================================
       * STRATUM 4 (L4 OS KERNEL): Scheduler, VMM/TLB, blk-mq, VFIO/IOMMU
       * ================================================================== */
      var s4h = 0.22;
      iso.slab(1.3, 1.1, z4, W - 2.6, D - 2.2, s4h, PALETTES.emeraldSoft, { alpha: 0.70 });
      var z4t = z4 + s4h;

      iso.box(6.2, 1.6, z4t, 2.75, 2.35, 0.48, PALETTES.teal, {
        dim: isDim('vmm-0'), highlight: isHighlighted('vmm-0') ? '#0D9488' : false, hovered: hoveredId === 'vmm-0', bevel: true,
        hit: { id: 'vmm-0', entityId: 'mmu-tlb', label: 'VMM & Page Tables', acronym: 'VMM / TLB', stratum: 'L4 \u00B7 VIRTUAL MEMORY', summary: '4/5-level radix page tables, TLB shootdowns, and tiered DDR5/CXL paging.' }
      });
      recordAnchor('vmm-0', 7.55, 2.75, z4t + 0.48, 'VMM / Page Tables', 'MMU & TLB bridge', 'right', '#0D9488');

      iso.box(1.55, 4.35, z4t, 2.35, 2.35, 0.48, PALETTES.emerald, {
        dim: isDim('sched-0'), highlight: isHighlighted('sched-0') ? '#059669' : false, hovered: hoveredId === 'sched-0', bevel: true,
        hit: { id: 'sched-0', entityId: 'os-kernel', label: 'OS Kernel Scheduler', acronym: 'KERNEL', stratum: 'L4 \u00B7 OS KERNEL RING 0', summary: 'EEVDF thread scheduling, Ring 3→Ring 0 syscalls, and NUMA placement.' }
      });
      recordAnchor('sched-0', 2.7, 5.5, z4t + 0.48, 'EEVDF Scheduler', 'Syscall ABI & threads', 'left', '#059669');

      iso.box(4.15, 4.7, z4t, 2.25, 2.05, 0.48, PALETTES.cobalt, {
        dim: isDim('vfio-0'), highlight: isHighlighted('vfio-0') ? '#2563EB' : false, hovered: hoveredId === 'vfio-0', bevel: true,
        hit: { id: 'vfio-0', entityId: 'nic-dpu-fabric', label: 'VFIO / IOMMU Bridge', acronym: 'VFIO', stratum: 'L4 \u00B7 ACCELERATOR IO', summary: 'Zero-copy GPU/NIC userspace passthrough with IOMMU DMA isolation.' }
      });
      recordAnchor('vfio-0', 5.25, 5.7, z4t + 0.48, 'VFIO / IOMMU', 'Zero-copy GPU/NIC IO', 'left', '#2563EB');

      iso.box(6.65, 4.45, z4t, 2.35, 2.25, 0.48, PALETTES.crimson, {
        dim: isDim('blkmq-0'), highlight: isHighlighted('blkmq-0') ? '#E11D48' : false, hovered: hoveredId === 'blkmq-0', bevel: true,
        hit: { id: 'blkmq-0', entityId: 'os-kernel', label: 'blk-mq / NVMe Driver', acronym: 'blk-mq', stratum: 'L4 \u00B7 STORAGE IO', summary: 'Lockless per-core submission queues dispatching DMA to NVMe drives.' }
      });
      recordAnchor('blkmq-0', 7.8, 5.55, z4t + 0.48, 'blk-mq / NVMe', 'io_uring block queues', 'right', '#E11D48');

      drawCornerSpines(z4 + s4h, z5, 1.3, 1.75);

      /* ==================================================================
       * STRATUM 5 (L5 APPS & AI): LLM Inference, Containers, Vector DB
       * ================================================================== */
      var s5h = 0.2;
      iso.slab(1.75, 1.45, z5, W - 3.5, D - 2.9, s5h, PALETTES.cobaltSoft, { alpha: 0.76 });
      var z5t = z5 + s5h;

      iso.box(2.1, 1.85, z5t, 2.85, 2.05, 0.56, PALETTES.cobalt, {
        dim: isDim('k8s-0'), highlight: isHighlighted('k8s-0') ? '#2563EB' : false, hovered: hoveredId === 'k8s-0', bevel: true,
        hit: { id: 'k8s-0', entityId: 'ocp-rack', label: 'Containers & Cluster', acronym: 'K8S', stratum: 'L5 \u00B7 CLOUD WORKLOADS', summary: 'Containerized workloads orchestrated across rack-scale nodes.' }
      });
      recordAnchor('k8s-0', 3.5, 2.85, z5t + 0.56, 'Containers & K8s', 'Rack-scale workloads', 'left', '#2563EB');

      iso.box(5.3, 1.85, z5t, 3.1, 2.05, 0.56, PALETTES.teal, {
        dim: isDim('db-0'), highlight: isHighlighted('db-0') ? '#0D9488' : false, hovered: hoveredId === 'db-0', bevel: true,
        hit: { id: 'db-0', entityId: 'memory-hierarchy', label: 'In-Memory & Vector DB', acronym: 'VECTOR DB', stratum: 'L5 \u00B7 DATA SYSTEMS', summary: 'Memory-intensive databases spanning SRAM, DDR5, CXL, and NVMe.' }
      });
      recordAnchor('db-0', 6.85, 2.85, z5t + 0.56, 'In-Memory / Vector DB', 'Tiered memory workload', 'right', '#0D9488');

      iso.box(2.15, 4.35, z5t, 6.2, 2.15, 0.62, PALETTES.cobalt, {
        dim: isDim('llm-0'), highlight: isHighlighted('llm-0') ? '#0EA5E9' : false, hovered: hoveredId === 'llm-0', bevel: true,
        hit: { id: 'llm-0', entityId: 'fullstack-os-hw', label: 'LLM Inference & AI Runtime', acronym: 'AI / LLM', stratum: 'L5 \u00B7 APPLICATIONS & AI', summary: 'Transformer runtime streaming weights & KV caches across GPUs, HBM, HBF, and RDMA.' }
      });
      recordAnchor('llm-0', 5.25, 5.4, z5t + 0.62, 'LLM AI Runtime', 'CUDA / ROCm inference', 'left', '#2563EB');

      /* ==================================================================
       * CALM ANIMATED 3D CROSS-STRATUM SIGNAL PATH PACKETS
       * ================================================================== */
      var pathAI = [
        [5.2, 5.4, z5t + 0.3],
        [5.2, 5.7, z4t + 0.3],
        [5.4, 6.1, z2t + 0.25],
        [5.7, 5.9, pz + 0.45],
        [4.35, 5.4, pz + 0.45],
        [4.35, 6.4, pz + 0.45]
      ];
      var pathVM = [
        [6.8, 2.8, z5t + 0.3],
        [7.4, 2.8, z4t + 0.3],
        [2.7, 5.4, z4t + 0.3],
        [1.8, 4.1, pz + 0.4],
        [1.9, 6.6, pz + 0.4],
        [8.9, 6.0, pz + 0.4]
      ];
      var pathCXL = [
        [6.8, 2.9, z5t + 0.3],
        [7.4, 2.8, z4t + 0.3],
        [8.0, 2.7, z2t + 0.25],
        [6.7, 1.8, pz + 0.4],
        [1.8, 4.1, pz + 0.4],
        [1.9, 6.6, pz + 0.4]
      ];
      var pathOOB = [
        [9.2, 3.3, pz + 0.35],
        [9.2, 1.3, pz + 0.35],
        [7.5, 2.7, z3t + 0.3],
        [6.8, 5.4, z3t + 0.3],
        [2.9, 5.0, z3t + 0.3],
        [1.8, 4.1, pz + 0.4]
      ];

      function drawSignalRoute(pts, color, pathKey, speed, count) {
        var focused = activePath === pathKey;
        var show = activePath === 'all' || focused;
        if (!show) return;
        iso.trace3D(pts, color, focused ? 2.6 : 1.4, {
          alpha: focused ? 0.92 : 0.36,
          dashed: focused ? false : [4, 3]
        });
        iso.packets3D(pts, t, {
          count: focused ? count + 1 : Math.max(1, count - 1),
          speed: focused ? speed * 1.1 : speed,
          color: color,
          size: focused ? 4.4 : 3.2,
          alpha: focused ? 1 : 0.78
        });
      }

      drawSignalRoute(pathAI, '#0EA5E9', 'ai-inference', 0.28, 2);
      drawSignalRoute(pathVM, '#10B981', 'virtual-memory', 0.24, 2);
      drawSignalRoute(pathCXL, '#F59E0B', 'cxl-pool', 0.26, 2);
      drawSignalRoute(pathOOB, '#8B5CF6', 'oob-security', 0.22, 2);

      /* ==================================================================
       * COLLISION-FREE SIDE CALLOUT COLUMNS (NO OVERLAPPING IN-STACK LABELS!)
       * ================================================================== */
      if (w >= 540) {
        var callouts = [];
        var pathMap = HERO_PATH_PARTICIPANTS[activePath];
        if (!pathMap) {
          // Overview: clean 5-stratum architectural labels in left/right columns
          callouts = [
            { n: 'L5', key: 'l5', label: 'L5 \u00B7 Apps & AI', sub: 'LLM Inference, DB, Containers', anchor: [2.1, 5.2, z5t + 0.3], side: 'left', color: '#2563EB' },
            { n: 'L3', key: 'l3', label: 'L3 \u00B7 Firmware & BMC', sub: 'UEFI, OpenBMC Redfish, SPDM', anchor: [1.55, 5.2, z3t + 0.22], side: 'left', color: '#7C3AED' },
            { n: 'L1', key: 'l1', label: 'L1 \u00B7 Silicon Baseboard', sub: 'CPUs, GPU, HBM3E, HBF, DDR5', anchor: [0.6, 6.2, pz + 0.4], side: 'left', color: '#0D9488' },
            { n: 'L4', key: 'l4', label: 'L4 \u00B7 OS Kernel Ring 0', sub: 'Scheduler, VMM/TLB, blk-mq, VFIO', anchor: [8.8, 2.8, z4t + 0.25], side: 'right', color: '#059669' },
            { n: 'L2', key: 'l2', label: 'L2 \u00B7 Fabrics & Buses', sub: 'PCIe 6.0, CXL 3.1, 800G RDMA, ONFI', anchor: [9.4, 2.6, z2t + 0.22], side: 'right', color: '#D97706' }
          ];
          // If hovering a specific block, also highlight it cleanly in the opposite column!
          if (hoveredId && blockAnchors[hoveredId]) {
            var ha = blockAnchors[hoveredId];
            callouts.push({
              n: '\u25CF', key: ha.key, label: ha.label, sub: ha.sub,
              anchor: ha.anchor, side: ha.side, color: ha.color
            });
          }
          iso.drawPartCallouts(callouts, hoveredId ? makeStepCtx({ focus: [hoveredId] }) : null, { hasFigureTag: false });
        } else {
          // Specific signal path active: numbered callouts ONLY for the active path blocks!
          var pathOrder = Object.keys(pathMap);
          for (var pi = 0; pi < pathOrder.length; pi++) {
            var bid = pathOrder[pi];
            if (blockAnchors[bid]) {
              var ba = blockAnchors[bid];
              callouts.push({
                n: pi + 1, key: ba.key, label: ba.label, sub: ba.sub,
                anchor: ba.anchor, side: ba.side, color: ba.color
              });
            }
          }
          iso.drawPartCallouts(callouts, makeStepCtx({ focus: pathOrder }), { hasFigureTag: false });
        }
      }

      lastHitList = iso.hitList;
    }

    var life = attachLifecycle(canvas, drawHero, {
      animate: options.animate !== false,
      speed: options.speed !== undefined ? options.speed : 1
    });

    function getPointerPos(evt) {
      var rect = canvas.getBoundingClientRect();
      return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
    }

    function hitTest(mx, my) {
      for (var i = lastHitList.length - 1; i >= 0; i--) {
        if (pointInPoly(mx, my, lastHitList[i].poly)) return lastHitList[i];
      }
      return null;
    }

    function onMouseMove(evt) {
      var pos = getPointerPos(evt);
      var hit = hitTest(pos.x, pos.y);
      var nextId = hit ? hit.id : null;
      canvas.style.cursor = hit ? 'pointer' : 'default';

      if (nextId !== hoveredId) {
        hoveredId = nextId;
        life.requestDraw();
      }
      if (hit) {
        lastHoveredPayload = {
          id: hit.id, entityId: hit.entityId, label: hit.label,
          acronym: hit.acronym, stratum: hit.stratum, summary: hit.summary,
          x: pos.x, y: pos.y
        };
        if (typeof options.onHover === 'function') options.onHover(lastHoveredPayload);
      } else if (lastHoveredPayload !== null) {
        lastHoveredPayload = null;
        if (typeof options.onHover === 'function') options.onHover(null);
      }
    }

    function onMouseLeave() {
      canvas.style.cursor = 'default';
      if (hoveredId !== null) { hoveredId = null; life.requestDraw(); }
      if (lastHoveredPayload !== null) {
        lastHoveredPayload = null;
        if (typeof options.onHover === 'function') options.onHover(null);
      }
    }

    function onClick(evt) {
      var pos = getPointerPos(evt);
      var hit = hitTest(pos.x, pos.y);
      if (hit && typeof options.onSelect === 'function') options.onSelect(hit.entityId);
    }

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', onMouseLeave);
    canvas.addEventListener('click', onClick);

    return {
      setExplode: function (val01) { explode = clamp01(val01); life.requestDraw(); },
      setCutaway: function (val01) { cutaway = clamp01(val01); life.requestDraw(); },
      setPath: function (pathId) { activePath = pathId || 'all'; life.requestDraw(); },
      setAnimate: function (bool) { life.setAnimate(bool); },
      setSpeed: function (x) { life.setSpeed(x); },
      resize: function () { life.resize(); },
      destroy: function () {
        canvas.removeEventListener('mousemove', onMouseMove);
        canvas.removeEventListener('mouseleave', onMouseLeave);
        canvas.removeEventListener('click', onClick);
        life.destroy();
      }
    };
  }

  /* ========================================================================
   * 2. GUIDED WALKTHROUGH STEPS FOR ALL 10 LIVE 3D HARDWARE MODULES
   * ======================================================================== */
  var MODULE_STEPS = {
    'ocp-rack': [
      { title: '48V DC Power Shelf', text: 'Rectifier modules convert facility AC into 48V DC with integrated battery backup (BBU) modules for ride-through.', focus: ['power-shelf'], flows: ['power-shelf'] },
      { title: 'Blind-Mate Copper Busbar', text: 'Rear vertical copper bars distribute 48V DC power directly to every rack tray with zero rear power cables.', focus: ['power-shelf', 'busbar', 'gpu-sleds'], flows: ['busbar'] },
      { title: 'Chilled Coolant Supply', text: 'Chilled liquid descends the blue rear manifold and taps into each GPU compute sled through drip-free quick-disconnects.', focus: ['cool-in', 'gpu-sleds'], flows: ['cool-in'] },
      { title: 'Liquid-Cooled GPU Sleds', text: 'High-TDP AI compute trays transfer kilowatts of silicon heat into cold plates while running distributed training and inference.', focus: ['gpu-sleds'], flows: ['cool-in', 'cool-out'] },
      { title: 'Warm Coolant Exhaust', text: 'Heated coolant leaves the GPU cold plates and rises up the red return manifold toward facility heat exchangers.', focus: ['gpu-sleds', 'cool-out'], flows: ['cool-out'] },
      { title: 'ToR Switch & Storage Bays', text: 'The Top-of-Rack 800G optical switch connects compute sleds and bottom NVMe storage bays to the cluster fabric.', focus: ['tor', 'gpu-sleds', 'storage'], flows: ['net'] }
    ],

    'server-motherboard': [
      { title: 'Dual-Socket Coherent CPUs', text: 'CPU 0 and CPU 1 coordinate over high-speed cache-coherent UPI/xGMI traces to form a unified dual-socket host.', focus: ['cpu0', 'cpu1'], flows: ['upi'] },
      { title: 'Multi-Channel DDR5 Banks', text: 'Sixteen DDR5 RDIMM slots flank both CPU sockets, supplying low-latency main memory across parallel channels.', focus: ['cpu0', 'cpu1', 'dimms'], flows: ['ddr'] },
      { title: 'PCIe 6.0 / CXL Switch Hub', text: 'High-speed differential board traces route CPU lanes into the central switch for I/O fan-out and coherent CXL expansion.', focus: ['cpu0', 'switch'], flows: ['pcie-in'] },
      { title: 'GPU Accelerator Mezzanine', text: 'Dedicated x16 lanes stream tensors and commands from the switch to the on-board GPU accelerator mezzanine.', focus: ['switch', 'gpu'], flows: ['pcie-gpu'] },
      { title: 'NVMe Flash & OCP NIC 3.0', text: 'Front E3.S NVMe drives and the rear OCP NIC 3.0 transfer high-throughput DMA bursts for storage and cluster networking.', focus: ['switch', 'nvme', 'nic'], flows: ['pcie-nvme', 'pcie-nic'] },
      { title: 'DC-SCM Out-of-Band Control', text: 'The corner DC-SCM BMC monitors board thermals, voltage rails, and firmware health independently of the host OS.', focus: ['bmc', 'cpu1'], flows: ['bmc'] }
    ],

    'bmc-ocp-dcscm': [
      { title: 'Hardware Root of Trust Boot', text: 'Before host power-up, the Hardware RoT cryptographically verifies BIOS and BMC images stored in the Dual SPI Flash.', focus: ['rot', 'spi'], flows: ['rot-spi'] },
      { title: 'BMC SoC & CPLD Power-Up', text: 'Verified OpenBMC boots on the AST2600 SoC while the CPLD sequences host voltage rails in strict dependency order.', focus: ['bmc', 'cpld', 'rot'], flows: ['bmc-cpld'] },
      { title: 'LTPI Tunnel via DC-SCI', text: 'Sideband I2C, GPIO, and UART buses are serialized across a single high-speed LTPI tunnel through the OCP 4C+ connector.', focus: ['bmc', 'dcsci', 'host'], flows: ['ltpi'] },
      { title: 'Host Telemetry Collection', text: 'Sensors on the host motherboard continuously report temperatures, VRM currents, and error events back to the BMC.', focus: ['host', 'dcsci', 'bmc'], flows: ['ltpi-rev'] },
      { title: 'Redfish Out-of-Band API', text: 'Datacenter fleet managers query telemetry and apply firmware updates over HTTPS Redfish REST via the dedicated RJ45 port.', focus: ['bmc', 'rj45'], flows: ['redfish'] }
    ],

    'nic-dpu-fabric': [
      { title: 'Scale-Up NVLink Mesh', text: 'Adjacent GPUs exchange ultra-low-latency tensor collectives directly over the dedicated gold NVLink / UALink bridge.', focus: ['gpus', 'nvlink'], flows: ['nvlink'] },
      { title: 'Scale-Out Optical Fabric', text: 'Cross-rack 800G optical fibers arrive from the RoCEv2 leaf switch into the card\'s dual QSFP-DD transceiver cages.', focus: ['leaf', 'qsfp'], flows: ['scale-out'] },
      { title: 'RDMA & Crypto Offload', text: 'Hardware RDMA and inline encryption engines process packets at 800 Gbps line rate without interrupting host CPUs.', focus: ['qsfp', 'rdma'], flows: ['dpu-rx'] },
      { title: 'GPUDirect RDMA Bypass', text: 'Incoming network tensors DMA over PCIe directly from the RDMA engine straight into GPU memory, bypassing host RAM.', focus: ['rdma', 'pcie', 'gpus'], flows: ['gpudirect'] },
      { title: 'ARM Infrastructure Control', text: 'On-card ARM cores run virtual switches, security policies, and telemetry completely isolated from tenant workloads.', focus: ['arm', 'rdma', 'pcie'], flows: ['arm-ctrl'] }
    ],

    'cpu-internals': [
      { title: 'Package Substrate & IHS', text: 'The organic BGA substrate routes power and thousands of LGA pins while the lifted metallic IHS spreads die heat.', focus: ['ihs', 'substrate'], flows: [] },
      { title: 'Out-of-Order Execution Cores', text: 'Each Core Chiplet (CCD) executes scalar and AVX-512 vector instructions out of order across wide execution pipelines.', focus: ['ccd', 'alu'], flows: ['core-exec'] },
      { title: 'L1 & L2 Private Caches', text: 'Active instructions and hot operands hit in private per-core L1 and L2 SRAM caches within just a few clock cycles.', focus: ['alu', 'l1l2'], flows: ['l1l2'] },
      { title: 'Shared L3 / 3D V-Cache', text: 'Private L2 misses probe the larger shared L3 cache slice on the chiplet before traversing the inter-die fabric.', focus: ['l1l2', 'l3'], flows: ['l3'] },
      { title: 'Coherent Mesh NoC Fabric', text: 'High-bandwidth ring/mesh links carry cache-coherence snoops and data lines between all four chiplets and the I/O Die.', focus: ['ccd', 'noc', 'iod'], flows: ['noc'] },
      { title: 'Central I/O Die Off-Package', text: 'Last-level misses enter the central I/O Die to reach external DDR5 memory channels and PCIe/CXL lanes.', focus: ['noc', 'iod'], flows: ['iod-out'] }
    ],

    'gpu-internals': [
      { title: 'CoWoS 2.5D Integration', text: 'The massive compute die and six HBM3E towers sit side-by-side on one silicon interposer linked by microscopic traces.', focus: ['interposer', 'hbm'], flows: [] },
      { title: 'Multi-TB/s HBM to L2 Spine', text: 'All six HBM3E stacks stream weights and activations simultaneously across the interposer into the central L2 cache spine.', focus: ['hbm', 'interposer', 'l2'], flows: ['hbm-l2'] },
      { title: 'L2 Broadcast to SM Grid', text: 'The shared L2 cache dispatches tiled matrices outward to dense rows of Streaming Multiprocessors (SMs).', focus: ['l2', 'sms'], flows: ['l2-sm'] },
      { title: 'Tensor Core Matrix Math', text: 'Bright cyan Tensor Cores execute fused FP8 and BF16 matrix multiply-accumulate instructions across thousands of threads.', focus: ['sms', 'tensor'], flows: ['tensor-wave'] },
      { title: 'NVLink Scale-Up Sync', text: 'Partial reductions exit through the front NVLink PHYs to synchronize tensors and gradients with peer GPUs.', focus: ['l2', 'nvlink'], flows: ['nvlink'] },
      { title: 'Liquid Cooling Cold Plate', text: 'A copper micro-fin cold plate mounts directly over the die to remove 700–1200 W of concentrated thermal load.', focus: ['coldplate', 'sms'], flows: [] }
    ],

    'hbm-stack': [
      { title: '12-Hi Vertical DRAM Stack', text: 'Twelve ultra-thin DRAM silicon dies are stacked directly atop one another into a compact tower adjacent to the GPU.', focus: ['dies'], flows: [] },
      { title: 'Copper TSV Vertical Buses', text: 'Thousands of microscopic copper Through-Silicon Vias pierce vertically through all 12 dies to carry parallel channels.', focus: ['dies', 'tsv'], flows: ['tsv'] },
      { title: 'Micro-Bumps & Logic Base Die', text: 'Micro-bumps join the DRAM stack to the bottom Logic Base Die, which handles channel control, refresh, and ECC.', focus: ['tsv', 'bumps', 'base'], flows: ['tsv-base'] },
      { title: '1024-Bit Interposer Bus', text: 'Rather than a narrow 64-bit DIMM bus, HBM drives 1024 parallel low-voltage traces across the 2.5D silicon interposer.', focus: ['base', 'interposer', 'bus'], flows: ['bus'] },
      { title: 'Direct GPU PHY Delivery', text: 'Millimeter-short silicon traces feed >1.2 TB/s per stack straight into the GPU PHY at minimal energy per bit.', focus: ['bus', 'gpu'], flows: ['tsv', 'bus'] }
    ],

    'dram-dimm': [
      { title: 'Edge Slot & RCD Buffer', text: 'Host memory commands enter through the 288-pin gold edge and are cleanly re-driven by the central RCD clock chip.', focus: ['pins', 'rcd'], flows: ['rcd-in'] },
      { title: 'On-DIMM PMIC Regulation', text: 'DDR5 moves voltage regulation onto the DIMM via a dedicated PMIC that generates clean 1.1V power right beside the chips.', focus: ['pmic', 'chips'], flows: ['pmic'] },
      { title: 'Clock Fan-Out to DRAM ICs', text: 'The RCD distributes matched command and clock signals across eight DRAM packages organized as dual 32-bit sub-channels.', focus: ['rcd', 'chips'], flows: ['clk'] },
      { title: 'Row Activate (Wordline)', text: 'Inside the magnified DRAM bank, the Row Decoder energizes one target wordline across the 1T1C capacitor array.', focus: ['rowdec', 'cells'], flows: ['act'] },
      { title: '1T1C Charge & Sense Amps', text: 'Microscopic capacitors discharge onto bitlines where Sense Amplifiers detect, amplify, and restore every stored bit.', focus: ['cells', 'sense'], flows: ['sense'] },
      { title: 'Column Burst Data Return', text: 'Selected column bits stream out of the Sense Amplifiers back across the DIMM pins to the host CPU.', focus: ['sense', 'chips', 'pins'], flows: ['read-out'] }
    ],

    'hbf-stack': [
      { title: '16-Hi 3D NAND CBA Stack', text: 'Sixteen dense 3D NAND flash dies stack vertically to deliver 8–16× the capacity of HBM inside a similar package footprint.', focus: ['nand'], flows: [] },
      { title: 'Parallel Copper TSV Reads', text: 'Multiple NAND planes read AI model weights concurrently, streaming pages downward through vertical copper TSV pillars.', focus: ['nand', 'tsv'], flows: ['tsv'] },
      { title: 'Logic Base Die & ECC', text: 'The Logic Base Die merges sub-channel reads, runs flash error correction (ECC), and aligns wide parallel bursts.', focus: ['tsv', 'base'], flows: ['tsv-base'] },
      { title: 'Wide UCIe Chiplet Bridge', text: 'High-bandwidth read streams cross the package interposer over a wide UCIe chiplet interconnect.', focus: ['base', 'interposer', 'ucie'], flows: ['ucie'] },
      { title: 'LLM Weight Streaming to NPU', text: 'The adjacent AI accelerator streams terabyte-scale model weights directly from HBF, bridging HBM speed and SSD capacity.', focus: ['ucie', 'npu'], flows: ['tsv', 'ucie'] }
    ],

    'nvme-essd-onfi': [
      { title: 'NVMe Command via PCIe', text: 'The host posts a Read/Write command into an NVMe submission queue, entering through the PCIe Gen5/6 gold edge.', focus: ['pcie', 'ctrl'], flows: ['pcie-in'] },
      { title: 'FTL Lookup in DRAM Cache', text: 'The Controller SoC queries its LPDDR5 DRAM table to translate the logical block address (LBA) into a physical NAND page.', focus: ['ctrl', 'dram'], flows: ['dram-l2p'] },
      { title: 'Parallel ONFI Flash Channels', text: 'The controller stripes flash commands across parallel ONFI 5.2/6.0 channels (often transposed as OFNI) for multi-GB/s speed.', focus: ['ctrl', 'onfi'], flows: ['onfi'] },
      { title: '3D NAND Die Read & Write', text: 'Stacked 3D TLC/QLC NAND dies execute interleaved page reads and writes while TCG Opal hardware encrypts data inline.', focus: ['onfi', 'nand'], flows: ['onfi'] },
      { title: 'DMA Transfer Back to Host', text: 'Data returns through the controller and DMAs directly over PCIe into host RAM before posting a completion entry.', focus: ['nand', 'onfi', 'ctrl', 'pcie'], flows: ['dma-back'] },
      { title: 'Power-Loss Protection (PLP)', text: 'If power drops unexpectedly, the yellow tantalum PLP capacitors power the SSD long enough to flush DRAM write buffers safely to NAND.', focus: ['plp', 'dram', 'ctrl', 'nand'], flows: ['plp'] }
    ]
  };

  /* ========================================================================
   * 3. BESPOKE FLAT-SHADED ISOMETRIC CUTAWAY RENDERERS
   *    - 10 Hardware Modules: Large auto-fit, simplified bold geometry,
   *      6–8 numbered callout pins, calm step-driven animations.
   *    - 7 Concept/Protocol Modules: Preserved cleanly for backwards compat.
   * ======================================================================== */
  var MODULE_RENDERERS = {

    /* ----------------------------------------------------------------------
     * 01. OCP OPEN RACK v3 (ORv3) CABINET CUTAWAY [HARDWARE]
     * ---------------------------------------------------------------------- */
    'ocp-rack': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.4, x1: 4.5,
        y0: 0.35, y1: 4.1 + cut * 0.4,
        z0: 0, z1: 9.4
      }, showLabels);

      // Floor plinth & rear frame
      iso.slab(0.4, 0.35, 0, 3.9, 3.7, 0.25, PALETTES.chassis, { dim: stepCtx.hasFocus });
      iso.box(0.55, 0.45, 0.25, 3.65, 0.22, 8.8, PALETTES.darkMetal, { dim: stepCtx.hasFocus });
      iso.box(0.55, 0.45, 0.25, 0.22, 3.45, 8.8, PALETTES.darkMetal, { dim: stepCtx.hasFocus });

      // Rear Vertical 48V Copper Busbar
      iso.box(2.05, 0.68, 0.4, 0.42, 0.2, 8.2, PALETTES.copper, stepCtx.opts('busbar'));

      // Rear Liquid Cooling Manifolds (Blue Supply + Red Return)
      iso.cylinder(3.4, 0.85, 0.4, 0.18, 8.3, PALETTES.cobalt, stepCtx.opts('cool-in'));
      iso.cylinder(3.92, 0.85, 0.4, 0.18, 8.3, PALETTES.crimson, stepCtx.opts('cool-out'));

      // Bottom: NVMe Storage Trays
      for (var st = 0; st < 2; st++) {
        var sz = 0.45 + st * 1.05;
        iso.box(0.88, 0.98, sz, 2.95, 2.7, 0.84, PALETTES.navy, stepCtx.opts('storage'));
        iso.box(1.0, 3.55, sz + 0.14, 2.7, 0.2, 0.56, PALETTES.crimson, stepCtx.opts('storage', { lineWidth: 0.9 }));
      }

      // Middle: 48V Power Shelf
      var pz = 2.75;
      iso.box(0.88, 0.98, pz, 2.95, 2.72, 1.15, PALETTES.amber, stepCtx.opts('power-shelf', { bevel: true }));
      for (var p = 0; p < 3; p++) {
        iso.box(1.02 + p * 0.92, 3.58, pz + 0.15, 0.78, 0.2, 0.84, PALETTES.gold, stepCtx.opts('power-shelf', { lineWidth: 0.85 }));
      }

      // Upper-Mid: 3 Liquid-Cooled GPU Compute Sleds
      for (var g = 0; g < 3; g++) {
        var gz = 4.2 + g * 1.28;
        var slide = cut * (g === 1 ? 0.42 : 0.08);
        iso.box(0.88, 0.98 + slide, gz, 2.95, 2.72, 0.96, PALETTES.cobalt, stepCtx.opts('gpu-sleds', { bevel: true }));
        if (cut > 0.25) {
          iso.box(1.18, 1.38 + slide, gz + 0.78, 1.0, 1.0, 0.24, PALETTES.cyan, stepCtx.opts('gpu-sleds', { lineWidth: 0.8 }));
          iso.box(2.42, 1.38 + slide, gz + 0.78, 1.0, 1.0, 0.24, PALETTES.teal, stepCtx.opts('gpu-sleds', { lineWidth: 0.8 }));
        }
        iso.trace3D([[3.4, 0.85, gz + 0.55], [3.4, 1.35 + slide, gz + 0.55]], '#38BDF8', 2.2, { dim: !stepCtx.showFlow('cool-in') });
        iso.trace3D([[3.92, 0.85, gz + 0.3], [3.6, 1.35 + slide, gz + 0.3]], '#F43F5E', 2.2, { dim: !stepCtx.showFlow('cool-out') });
      }

      // Top-of-Rack 800G Ethernet Switch
      var tz = 8.12;
      iso.box(0.88, 0.98, tz, 2.95, 2.72, 0.88, PALETTES.pcbSlate, stepCtx.opts('tor', { bevel: true }));
      iso.box(1.02, 3.6, tz + 0.24, 2.66, 0.18, 0.42, PALETTES.cyan, stepCtx.opts('tor', { lineWidth: 0.85 }));

      // Rack Roof Cap
      iso.box(0.55, 0.45, 9.05, 3.65, 3.45, 0.24, PALETTES.darkMetal, { dim: stepCtx.hasFocus });

      // Cutaway Side Door Ghost
      if (cut < 0.94) {
        iso.box(4.18 + cut * 0.25, 0.45, 0.25, 0.16, 3.45, 8.8, PALETTES.metal, {
          alpha: Math.max(0.1, 0.88 - cut * 0.78),
          dashed: cut > 0.32 ? [5, 4] : false,
          dim: stepCtx.hasFocus
        });
      }

      // Step-filtered calm flows
      if (stepCtx.showFlow('busbar') || stepCtx.showFlow('power-shelf')) {
        iso.packets3D([[2.25, 0.78, 3.3], [2.25, 0.78, 8.5]], t, { count: 2, speed: 0.32, color: '#FBBF24', size: 3.8 });
      }
      if (stepCtx.showFlow('cool-in')) {
        iso.packets3D([[3.4, 0.85, 8.6], [3.4, 0.85, 0.6]], t, { count: 2, speed: 0.32, color: '#38BDF8', size: 3.8 });
      }
      if (stepCtx.showFlow('cool-out')) {
        iso.packets3D([[3.92, 0.85, 0.6], [3.92, 0.85, 8.6]], t, { count: 2, speed: 0.32, color: '#FB7185', size: 3.8 });
      }
      if (stepCtx.showFlow('net')) {
        iso.trace3D([[1.3, 3.7, 1.3], [1.3, 3.7, 8.5]], '#06B6D4', 2.2);
        iso.packets3D([[1.3, 3.7, 1.3], [1.3, 3.7, 8.5]], t, { count: 2, speed: 0.34, color: '#22D3EE', size: 3.8 });
      }

      iso.drawFigureTag('FIG. 01 \u00B7 OCP ORv3 RACK', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'tor',         label: 'ToR 800G Switch',      sub: 'Optical leaf uplink',     anchor: [1.5, 3.6, 8.55],  side: 'left',  color: '#0891B2' },
          { key: 'gpu-sleds',   label: 'Liquid GPU Sleds',     sub: '3\u00D7 AI compute trays', anchor: [1.4, 3.5, 5.9],  side: 'left',  color: '#2563EB' },
          { key: 'power-shelf', label: '48V Power Shelf',      sub: 'Rectifiers & BBU pack',   anchor: [1.3, 3.5, 3.3],   side: 'left',  color: '#D97706' },
          { key: 'storage',     label: 'NVMe Storage Trays',   sub: 'High-density E3.S bays',  anchor: [1.3, 3.5, 1.4],   side: 'left',  color: '#E11D48' },
          { key: 'busbar',      label: '48V Copper Busbar',    sub: 'Rear blind-mate DC rail', anchor: [2.25, 0.78, 7.1], side: 'right', color: '#EA580C' },
          { key: 'cool-in',     label: 'Cold Supply Manifold', sub: 'Chilled liquid inlet',    anchor: [3.4, 0.85, 4.9],  side: 'right', color: '#2563EB' },
          { key: 'cool-out',    label: 'Warm Return Manifold', sub: 'Heated coolant exhaust',  anchor: [3.92, 0.85, 2.8], side: 'right', color: '#E11D48' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 02. DUAL-SOCKET SERVER MOTHERBOARD (HPM) CUTAWAY [HARDWARE]
     * ---------------------------------------------------------------------- */
    'server-motherboard': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0, x1: 9.6,
        y0: 0, y1: 7.6,
        z0: 0, z1: 1.85 + cut * 0.7
      }, showLabels);

      var cSlice = cut * 0.75;
      if (cSlice > 0.12) {
        iso.box(9.6 - cSlice, 7.6 - cSlice, 0.06, cSlice, cSlice, 0.11, PALETTES.copper, { dim: stepCtx.hasFocus, lineWidth: 0.75 });
        iso.box(9.6 - cSlice, 7.6 - cSlice, 0.22, cSlice, cSlice, 0.11, PALETTES.gold, { dim: stepCtx.hasFocus, lineWidth: 0.75 });
      }
      iso.cutBox(0, 0, 0, 9.6, 7.6, 0.45, cSlice, cSlice, PALETTES.pcb, { cutRim: '#F59E0B', dim: stepCtx.hasFocus });
      var pz = 0.45;

      // Clean primary board buses
      var trUPI  = [[3.3, 2.1, pz + 0.03], [4.6, 2.1, pz + 0.03]];
      var trDDR  = [[1.5, 2.1, pz + 0.03], [0.85, 2.1, pz + 0.03]];
      var trSwIn = [[2.45, 3.0, pz + 0.03], [4.75, 4.35, pz + 0.03]];
      var trGPU  = [[4.55, 4.7, pz + 0.03], [2.4, 5.5, pz + 0.03]];
      var trNVMe = [[5.5, 4.65, pz + 0.03], [7.3, 5.55, pz + 0.03]];
      var trNIC  = [[5.5, 4.15, pz + 0.03], [8.2, 3.0, pz + 0.03]];
      var trBMC  = [[6.4, 1.4, pz + 0.03], [7.8, 1.15, pz + 0.03]];

      iso.trace3D(trUPI,  '#38BDF8', 2.8, { dim: !stepCtx.showFlow('upi'), highlightCore: true });
      iso.trace3D(trDDR,  '#14B8A6', 2.4, { dim: !stepCtx.showFlow('ddr') });
      iso.trace3D(trSwIn, '#F59E0B', 2.6, { dim: !stepCtx.showFlow('pcie-in'), highlightCore: true });
      iso.trace3D(trGPU,  '#2563EB', 2.6, { dim: !stepCtx.showFlow('pcie-gpu'), highlightCore: true });
      iso.trace3D(trNVMe, '#E11D48', 2.4, { dim: !stepCtx.showFlow('pcie-nvme') });
      iso.trace3D(trNIC,  '#8B5CF6', 2.4, { dim: !stepCtx.showFlow('pcie-nic') });
      iso.trace3D(trBMC,  '#7C3AED', 2.0, { dim: !stepCtx.showFlow('bmc'), dashed: [4, 3] });

      // OCP DC-SCM BMC (back-right)
      iso.box(7.5, 0.45, pz, 1.75, 1.45, 0.36, PALETTES.violet, stepCtx.opts('bmc', { bevel: true }));
      iso.box(7.85, 0.78, pz + 0.36, 0.8, 0.75, 0.2, PALETTES.violetSoft, stepCtx.opts('bmc', { lineWidth: 0.8 }));

      // OCP NIC 3.0 (right mid)
      iso.box(7.55, 2.25, pz, 1.75, 1.55, 0.42, PALETTES.cobalt, stepCtx.opts('nic', { bevel: true }));
      iso.box(9.05, 2.55, pz + 0.08, 0.35, 0.95, 0.28, PALETTES.metal, stepCtx.opts('nic', { lineWidth: 0.8 }));

      // 16 DDR5 DIMMs (3 bold banks)
      function drawDimmBank(bx, by) {
        for (var i = 0; i < 3; i++) {
          iso.box(bx + i * 0.3, by, pz, 0.2, 2.0, 0.7, i % 2 === 0 ? PALETTES.teal : PALETTES.pcbDark, stepCtx.opts('dimms', { lineWidth: 0.85 }));
        }
      }
      drawDimmBank(0.42, 1.1);
      drawDimmBank(3.52, 1.1);
      drawDimmBank(6.48, 1.1);

      // Dual CPU Sockets (CPU0 & CPU1)
      function drawSocket(sx, sy, key) {
        iso.box(sx, sy, pz, 1.85, 1.9, 0.24, PALETTES.pcbDark, stepCtx.opts(key));
        iso.box(sx + 0.22, sy + 0.24, pz + 0.24, 0.65, 1.4, 0.2, PALETTES.cobalt, stepCtx.opts(key, { lineWidth: 0.85 }));
        iso.box(sx + 1.0, sy + 0.24, pz + 0.24, 0.65, 1.4, 0.2, PALETTES.cyan, stepCtx.opts(key, { lineWidth: 0.85 }));
        iso.cutawayLid(sx + 0.08, sy + 0.08, pz + 0.46, 1.69, 1.74, 0.14, PALETTES.metal, cut, stepCtx.opts(key, { liftZ: 0.58 }));
      }
      drawSocket(1.48, 1.15, 'cpu0');
      drawSocket(4.52, 1.15, 'cpu1');

      // PCIe 6.0 / CXL Switch IC
      iso.box(4.1, 3.75, pz, 1.55, 1.45, 0.42, PALETTES.amber, stepCtx.opts('switch', { bevel: true }));
      iso.box(4.42, 4.05, pz + 0.42, 0.9, 0.85, 0.14, PALETTES.gold, stepCtx.opts('switch', { lineWidth: 0.8 }));

      // GPU Accelerator Mezzanine (front-left)
      iso.box(0.8, 4.35, pz, 2.8, 2.45, 0.24, PALETTES.interposer, stepCtx.opts('gpu'));
      iso.box(1.45, 4.68, pz + 0.24, 1.5, 1.78, 0.34, PALETTES.cobalt, stepCtx.opts('gpu', { bevel: true }));
      iso.box(0.95, 4.78, pz + 0.24, 0.38, 1.55, 0.44, PALETTES.teal, stepCtx.opts('gpu', { lineWidth: 0.8 }));
      iso.box(3.08, 4.78, pz + 0.24, 0.38, 1.55, 0.44, PALETTES.teal, stepCtx.opts('gpu', { lineWidth: 0.8 }));

      // Front NVMe E3.S Bay (front-right)
      iso.box(6.15, 4.45, pz, 2.95, 2.4, 0.18, PALETTES.darkMetal, stepCtx.opts('nvme'));
      for (var n = 0; n < 3; n++) {
        iso.box(6.35 + n * 0.88, 4.65, pz + 0.18, 0.72, 2.0, 0.58, n % 2 === 0 ? PALETTES.crimson : PALETTES.terracotta, stepCtx.opts('nvme', { lineWidth: 0.9 }));
      }

      // Calm Step-Filtered Packets
      if (stepCtx.showFlow('upi'))       iso.packets3D(trUPI,  t, { count: 2, speed: 0.36, color: '#38BDF8', size: 3.8 });
      if (stepCtx.showFlow('ddr'))       iso.packets3D(trDDR,  t, { count: 1, speed: 0.40, color: '#2DD4BF', size: 3.6 });
      if (stepCtx.showFlow('pcie-in'))   iso.packets3D(trSwIn, t, { count: 2, speed: 0.34, color: '#FBBF24', size: 3.8 });
      if (stepCtx.showFlow('pcie-gpu'))  iso.packets3D(trGPU,  t, { count: 2, speed: 0.34, color: '#38BDF8', size: 3.8 });
      if (stepCtx.showFlow('pcie-nvme')) iso.packets3D(trNVMe, t, { count: 2, speed: 0.32, color: '#FB7185', size: 3.8 });
      if (stepCtx.showFlow('pcie-nic'))  iso.packets3D(trNIC,  t, { count: 2, speed: 0.32, color: '#C084FC', size: 3.8 });
      if (stepCtx.showFlow('bmc'))       iso.packets3D(trBMC,  t, { count: 1, speed: 0.30, color: '#A78BFA', size: 3.6 });

      iso.drawFigureTag('FIG. 02 \u00B7 HPM MOTHERBOARD', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'dimms',  label: 'DDR5 RDIMM Banks',    sub: '16-slot main memory',     anchor: [0.85, 2.3, 1.15], side: 'left',  color: '#0D9488' },
          { key: 'cpu0',   label: 'CPU Socket 0',        sub: 'Primary multi-core host', anchor: [2.4, 2.05, 1.05], side: 'left',  color: '#2563EB' },
          { key: 'gpu',    label: 'GPU Mezzanine',       sub: 'On-board AI accelerator', anchor: [2.2, 5.6, 1.05],  side: 'left',  color: '#2563EB' },
          { key: 'switch', label: 'PCIe 6 / CXL Switch', sub: 'Fabric fan-out hub',      anchor: [4.65, 4.55, 1.02],side: 'left',  color: '#D97706' },
          { key: 'cpu1',   label: 'CPU Socket 1',        sub: 'Coherent peer socket',    anchor: [5.45, 2.05, 1.05],side: 'right', color: '#2563EB' },
          { key: 'bmc',    label: 'OCP DC-SCM BMC',      sub: 'Out-of-band control',     anchor: [8.35, 1.15, 1.0], side: 'right', color: '#7C3AED' },
          { key: 'nic',    label: 'OCP NIC 3.0',         sub: '400G/800G rear network',  anchor: [8.45, 3.0, 0.95], side: 'right', color: '#0891B2' },
          { key: 'nvme',   label: 'NVMe E3.S Bay',       sub: 'Front hot-swap flash',    anchor: [7.6, 5.7, 1.2],   side: 'right', color: '#E11D48' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 07. OCP DC-SCM 2.0 & AST2600 BMC MODULAR CONTROL CARD [HARDWARE]
     * ---------------------------------------------------------------------- */
    'bmc-ocp-dcscm': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var slide = cut * 0.52;
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.2, x1: 8.5 + slide,
        y0: 0.6, y1: 5.4,
        z0: 0, z1: 2.35
      }, showLabels);

      // Host Motherboard Edge Slab (left)
      iso.box(0.2, 0.6, 0, 2.85, 4.8, 0.4, PALETTES.pcb, stepCtx.opts('host'));
      iso.box(0.65, 1.35, 0.4, 1.55, 1.55, 0.3, PALETTES.cobalt, stepCtx.opts('host', { bevel: true }));
      iso.box(0.65, 3.35, 0.4, 1.4, 1.25, 0.24, PALETTES.navy, stepCtx.opts('host'));

      // Gold OCP 4C+ DC-SCI Connector
      iso.box(2.92, 1.35, 0.4, 0.44, 3.3, 0.52, PALETTES.darkMetal, stepCtx.opts('dcsci'));
      for (var pin = 0; pin < 7; pin++) {
        iso.box(3.32, 1.55 + pin * 0.43, 0.5, 0.18, 0.18, 0.26, PALETTES.gold, stepCtx.opts('dcsci', { lineWidth: 0.65 }));
      }

      // Modular OCP DC-SCM 2.0 Plug-In Card
      var cx = 3.55 + slide;
      var cy = 0.95;
      var cz = 0.22;
      iso.box(cx, cy, cz, 4.85, 4.1, 0.32, PALETTES.pcbDark, { dim: stepCtx.hasFocus });
      var dz = cz + 0.32;

      // AST2600 BMC SoC
      iso.box(cx + 1.15, cy + 0.75, dz, 1.8, 1.8, 0.34, PALETTES.violet, stepCtx.opts('bmc', { bevel: true }));
      if (cut > 0.25) {
        iso.box(cx + 1.4, cy + 1.0, dz + 0.34, 0.6, 0.6, 0.14, PALETTES.violetSoft, stepCtx.opts('bmc', { lineWidth: 0.75 }));
        iso.box(cx + 2.15, cy + 1.0, dz + 0.34, 0.6, 0.6, 0.14, PALETTES.cyan, stepCtx.opts('bmc', { lineWidth: 0.75 }));
      }

      // Hardware Root of Trust IC
      iso.box(cx + 0.28, cy + 2.75, dz, 1.22, 1.0, 0.3, PALETTES.violet, stepCtx.opts('rot', { bevel: true }));
      iso.box(cx + 0.55, cy + 2.98, dz + 0.3, 0.68, 0.54, 0.12, PALETTES.gold, stepCtx.opts('rot', { lineWidth: 0.75 }));

      // Platform CPLD
      iso.box(cx + 1.78, cy + 2.8, dz, 1.15, 0.95, 0.28, PALETTES.silicon, stepCtx.opts('cpld', { bevel: true }));

      // Dual SPI Flash Chips
      iso.box(cx + 3.25, cy + 0.55, dz, 0.82, 0.7, 0.26, PALETTES.amber, stepCtx.opts('spi', { bevel: true }));
      iso.box(cx + 3.25, cy + 1.48, dz, 0.82, 0.7, 0.26, PALETTES.copper, stepCtx.opts('spi', { bevel: true }));

      // Dedicated Mgmt RJ45 Ethernet Port
      iso.box(cx + 3.72, cy + 2.5, dz, 1.05, 1.25, 0.74, PALETTES.metal, stepCtx.opts('rj45', { bevel: true }));
      iso.box(cx + 4.55, cy + 2.78, dz + 0.16, 0.28, 0.68, 0.42, PALETTES.cobalt, stepCtx.opts('rj45', { lineWidth: 0.75 }));

      // EMI Shield Lid Ghost
      iso.cutawayLid(cx + 0.14, cy + 0.14, dz + 0.58, 3.65, 3.75, 0.14, PALETTES.metal, cut, { liftZ: 0.9, dim: stepCtx.hasFocus });

      // Step-filtered buses & flows
      var rotSpi  = [[cx + 0.9, cy + 3.2, dz + 0.35], [cx + 3.6, cy + 1.2, dz + 0.32]];
      var bmcCpld = [[cx + 2.05, cy + 1.65, dz + 0.38], [cx + 2.35, cy + 3.25, dz + 0.32]];
      var ltpi    = [[cx + 1.6, cy + 1.7, dz + 0.25], [3.2, 2.55, 0.68], [1.45, 2.1, 0.72]];
      var redfish = [[cx + 2.1, cy + 1.65, dz + 0.4], [cx + 4.2, cy + 3.1, dz + 0.72], [cx + 4.2, cy + 3.1, dz + 1.75]];

      iso.trace3D(rotSpi,  '#F59E0B', 2.2, { dim: !stepCtx.showFlow('rot-spi') });
      iso.trace3D(bmcCpld, '#10B981', 2.2, { dim: !stepCtx.showFlow('bmc-cpld') });
      iso.trace3D(ltpi,    '#F59E0B', 2.6, { dim: !(stepCtx.showFlow('ltpi') || stepCtx.showFlow('ltpi-rev')), highlightCore: true });
      iso.trace3D(redfish, '#8B5CF6', 2.4, { dim: !stepCtx.showFlow('redfish'), dashed: [4, 3] });

      if (stepCtx.showFlow('rot-spi'))  iso.packets3D(rotSpi,  t, { count: 2, speed: 0.34, color: '#FBBF24', size: 3.8 });
      if (stepCtx.showFlow('bmc-cpld')) iso.packets3D(bmcCpld, t, { count: 2, speed: 0.34, color: '#34D399', size: 3.8 });
      if (stepCtx.showFlow('ltpi'))     iso.packets3D(ltpi,    t, { count: 2, speed: 0.34, color: '#FBBF24', size: 4.0 });
      if (stepCtx.showFlow('ltpi-rev')) iso.packets3D(ltpi,    t, { count: 2, speed: 0.34, color: '#38BDF8', size: 4.0, reverse: true });
      if (stepCtx.showFlow('redfish'))  iso.packets3D(redfish, t, { count: 2, speed: 0.34, color: '#A78BFA', size: 4.0 });

      iso.drawFigureTag('FIG. 07 \u00B7 OCP DC-SCM 2.0', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'host',  label: 'Host Motherboard',       sub: 'Main server PCB edge',   anchor: [1.4, 2.1, 0.72],                  side: 'left',  color: '#2563EB' },
          { key: 'dcsci', label: 'DC-SCI 4C+ Slot',        sub: 'Standardized OCP plug',  anchor: [3.14, 3.0, 0.9],                  side: 'left',  color: '#CA8A04' },
          { key: 'rot',   label: 'Hardware Root of Trust', sub: 'Silicon boot verifier',  anchor: [cx + 0.88, cy + 3.25, dz + 0.42], side: 'left',  color: '#7C3AED' },
          { key: 'cpld',  label: 'Platform CPLD',          sub: 'Power sequencing logic', anchor: [cx + 2.25, cy + 3.45, dz + 0.3],  side: 'left',  color: '#475569' },
          { key: 'bmc',   label: 'AST2600 BMC SoC',        sub: 'Independent ARM Linux',  anchor: [cx + 2.15, cy + 1.45, dz + 0.46], side: 'right', color: '#7C3AED' },
          { key: 'spi',   label: 'Dual SPI Flash',         sub: 'Redundant BIOS & BMC',   anchor: [cx + 3.68, cy + 1.35, dz + 0.28], side: 'right', color: '#D97706' },
          { key: 'rj45',  label: 'Mgmt RJ45 & Redfish',    sub: 'Out-of-band REST API',   anchor: [cx + 4.3, cy + 3.15, dz + 0.74],  side: 'right', color: '#0891B2' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 09. SmartNIC / DPU & DUAL SCALE-UP / SCALE-OUT FABRICS [HARDWARE]
     * ---------------------------------------------------------------------- */
    'nic-dpu-fabric': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.4, x1: 8.85,
        y0: 0.45, y1: 6.5,
        z0: 0, z1: 1.9 + cut * 0.6
      }, showLabels);

      iso.slab(0.35, 0.4, 0, 8.55, 6.2, 0.22, PALETTES.chassis, { dim: stepCtx.hasFocus });
      var pz = 0.22;

      // Scale-Out 800G RoCEv2 Leaf Switch (back-right)
      iso.box(5.5, 0.55, pz, 3.2, 1.85, 0.82, PALETTES.cobalt, stepCtx.opts('leaf', { bevel: true }));
      iso.box(5.72, 2.32, pz + 0.2, 2.75, 0.16, 0.38, PALETTES.cyan, stepCtx.opts('leaf', { lineWidth: 0.85 }));

      // Scale-Up Local GPU Pair + Gold NVLink Bridge (back-left)
      iso.box(0.55, 0.6, pz, 3.4, 2.15, 0.44, PALETTES.interposer, stepCtx.opts('gpus'));
      iso.box(0.8, 0.85, pz + 0.44, 1.28, 1.6, 0.38, PALETTES.cobalt, stepCtx.opts('gpus', { bevel: true }));
      iso.box(2.38, 0.85, pz + 0.44, 1.28, 1.6, 0.38, PALETTES.cyan, stepCtx.opts('gpus', { bevel: true }));
      iso.box(1.9, 1.22, pz + 0.82, 0.68, 0.88, 0.18, PALETTES.gold, stepCtx.opts('nvlink', { bevel: true }));

      // Foreground Hero: 800G SmartNIC / DPU Card Cutaway
      var nx = 1.9, ny = 3.6, ndx = 5.0, ndy = 2.65;
      iso.box(nx, ny, pz, ndx, ndy, 0.28, PALETTES.pcb, { dim: stepCtx.hasFocus });
      // PCIe Gen5/6 Gold Edge Finger
      iso.box(nx + 0.5, ny + ndy, pz + 0.04, 3.1, 0.22, 0.16, PALETTES.gold, stepCtx.opts('pcie', { lineWidth: 0.9 }));

      var dz = pz + 0.28;
      // ARM Compute Complex
      iso.box(nx + 0.38, ny + 0.42, dz, 1.3, 1.75, 0.34, PALETTES.emerald, stepCtx.opts('arm', { bevel: true }));
      // Hardware RDMA & Crypto Engine
      iso.box(nx + 1.92, ny + 0.42, dz, 1.5, 1.75, 0.4, PALETTES.cobalt, stepCtx.opts('rdma', { bevel: true }));
      iso.box(nx + 2.18, ny + 0.72, dz + 0.4, 0.98, 1.15, 0.16, PALETTES.violet, stepCtx.opts('rdma', { lineWidth: 0.8 }));
      // Dual 800G QSFP-DD Optical Cages
      iso.box(nx + 3.68, ny + 0.32, dz, 1.18, 0.88, 0.6, PALETTES.metal, stepCtx.opts('qsfp', { bevel: true }));
      iso.box(nx + 3.68, ny + 1.4, dz, 1.18, 0.88, 0.6, PALETTES.metal, stepCtx.opts('qsfp', { bevel: true }));
      iso.box(nx + 4.7, ny + 0.48, dz + 0.14, 0.24, 0.54, 0.34, PALETTES.cyan, stepCtx.opts('qsfp', { lineWidth: 0.75 }));
      iso.box(nx + 4.7, ny + 1.56, dz + 0.14, 0.24, 0.54, 0.34, PALETTES.cyan, stepCtx.opts('qsfp', { lineWidth: 0.75 }));

      // Finned Heatsink Cover
      iso.cutawayLid(nx + 0.24, ny + 0.24, dz + 0.62, 3.3, 2.15, 0.2, PALETTES.darkMetal, cut, { liftZ: 0.8, grooves: 4, dim: stepCtx.hasFocus });

      // Step-filtered fabric conduits
      var pNVL   = [[1.45, 1.65, pz + 0.92], [3.0, 1.65, pz + 0.92]];
      var pOut   = [[7.3, 2.45, pz + 0.38], [7.3, ny + 0.76, dz + 0.3], [nx + 4.9, ny + 0.76, dz + 0.3]];
      var pRx    = [[nx + 4.7, ny + 1.8, dz + 0.3], [nx + 2.68, ny + 1.3, dz + 0.5]];
      var pGPUD  = [[nx + 2.68, ny + 1.3, dz + 0.5], [nx + 2.2, ny + ndy + 0.1, pz + 0.2], [2.2, 2.75, pz + 0.72]];
      var pArm   = [[nx + 1.05, ny + 1.3, dz + 0.36], [nx + 2.65, ny + 1.3, dz + 0.42]];

      iso.trace3D(pNVL,  '#EAB308', 3.0, { dim: !stepCtx.showFlow('nvlink'), highlightCore: true });
      iso.trace3D(pOut,  '#0EA5E9', 2.6, { dim: !stepCtx.showFlow('scale-out'), highlightCore: true });
      iso.trace3D(pRx,   '#8B5CF6', 2.4, { dim: !stepCtx.showFlow('dpu-rx') });
      iso.trace3D(pGPUD, '#F59E0B', 2.6, { dim: !stepCtx.showFlow('gpudirect'), highlightCore: true });
      iso.trace3D(pArm,  '#10B981', 2.2, { dim: !stepCtx.showFlow('arm-ctrl') });

      if (stepCtx.showFlow('nvlink'))    iso.packets3D(pNVL,  t, { count: 2, speed: 0.42, color: '#FEF08A', size: 3.8 });
      if (stepCtx.showFlow('scale-out')) iso.packets3D(pOut,  t, { count: 2, speed: 0.34, color: '#38BDF8', size: 4.0 });
      if (stepCtx.showFlow('dpu-rx'))    iso.packets3D(pRx,   t, { count: 2, speed: 0.38, color: '#C084FC', size: 3.8 });
      if (stepCtx.showFlow('gpudirect')) iso.packets3D(pGPUD, t, { count: 2, speed: 0.32, color: '#FBBF24', size: 4.0 });
      if (stepCtx.showFlow('arm-ctrl'))  iso.packets3D(pArm,  t, { count: 1, speed: 0.38, color: '#34D399', size: 3.6 });

      iso.drawFigureTag('FIG. 09 \u00B7 NIC / DPU FABRIC', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'gpus',   label: 'Local GPU Pair',      sub: 'Accelerator compute nodes', anchor: [1.3, 1.65, pz + 0.82],              side: 'left',  color: '#2563EB' },
          { key: 'arm',    label: 'DPU ARM Complex',     sub: 'Control & SDN offload',     anchor: [nx + 1.0, ny + 1.3, dz + 0.36],     side: 'left',  color: '#059669' },
          { key: 'rdma',   label: 'RDMA & Crypto Engine',sub: 'Line-rate packet offload',  anchor: [nx + 2.65, ny + 1.3, dz + 0.56],    side: 'left',  color: '#7C3AED' },
          { key: 'pcie',   label: 'PCIe Gen5/6 Edge',    sub: 'Host & GPU DMA bus',        anchor: [nx + 1.85, ny + ndy + 0.1, pz + 0.2], side: 'left', color: '#D97706' },
          { key: 'nvlink', label: 'NVLink / UALink',     sub: 'Scale-up coherent mesh',    anchor: [2.32, 1.65, pz + 0.98],             side: 'right', color: '#CA8A04' },
          { key: 'leaf',   label: '800G RoCEv2 Leaf',    sub: 'Scale-out optical fabric',  anchor: [7.1, 1.45, pz + 0.84],              side: 'right', color: '#2563EB' },
          { key: 'qsfp',   label: '800G QSFP-DD Ports',  sub: 'Optical transceivers',      anchor: [nx + 4.35, ny + 1.85, dz + 0.6],    side: 'right', color: '#0891B2' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 10. MULTI-CHIPLET SERVER CPU PACKAGE CUTAWAY [HARDWARE]
     * ---------------------------------------------------------------------- */
    'cpu-internals': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var S = 7.4;
      var liftZ = 1.65 * easeOutCubic(cut);
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.3, x1: 0.3 + S,
        y0: 0.3, y1: 0.3 + S,
        z0: 0, z1: 1.45 + liftZ
      }, showLabels);

      // Organic BGA/LGA Package Substrate
      iso.cutBox(0.3, 0.3, 0, S, S, 0.44, cut * 0.55, cut * 0.55, PALETTES.pcb, stepCtx.opts('substrate', { cutRim: '#F59E0B' }));
      var pz = 0.44;

      // Perimeter decoupling capacitor strips (simplified bold bars instead of noisy micro-dots)
      iso.box(0.85, 0.52, pz, 6.1, 0.22, 0.14, PALETTES.gold, stepCtx.opts('substrate', { lineWidth: 0.75 }));
      iso.box(0.52, 0.85, pz, 0.22, 6.1, 0.14, PALETTES.gold, stepCtx.opts('substrate', { lineWidth: 0.75 }));

      // Central I/O Die (IOD)
      iso.box(3.05, 1.25, pz, 1.9, 5.5, 0.4, PALETTES.teal, stepCtx.opts('iod', { bevel: true }));
      iso.box(3.32, 1.55, pz + 0.4, 1.36, 1.4, 0.14, PALETTES.tealSoft, stepCtx.opts('iod', { lineWidth: 0.8 }));
      iso.box(3.32, 3.25, pz + 0.4, 1.36, 1.45, 0.14, PALETTES.amber, stepCtx.opts('iod', { lineWidth: 0.8 }));
      iso.box(3.32, 5.0, pz + 0.4, 1.36, 1.4, 0.14, PALETTES.tealSoft, stepCtx.opts('iod', { lineWidth: 0.8 }));

      // 3 Standard Core Complex Chiplets (CCDs)
      function drawStandardCCD(x0, y0) {
        iso.box(x0, y0, pz, 1.78, 2.32, 0.36, PALETTES.cobalt, stepCtx.opts('ccd', { bevel: true }));
        iso.box(x0 + 0.18, y0 + 0.2, pz + 0.36, 0.65, 1.92, 0.12, PALETTES.cobaltSoft, stepCtx.opts('ccd', { lineWidth: 0.75 }));
        iso.box(x0 + 0.96, y0 + 0.2, pz + 0.36, 0.65, 1.92, 0.12, PALETTES.cyan, stepCtx.opts('ccd', { lineWidth: 0.75 }));
      }
      drawStandardCCD(0.92, 1.25);
      drawStandardCCD(5.3, 1.25);
      drawStandardCCD(5.3, 4.42);

      // Front-Left Micro-Cutaway CCD (OoO ALU/AVX, L1/L2, Shared L3 V-Cache)
      var mx = 0.92, my = 4.42;
      iso.box(mx, my, pz, 1.78, 2.34, 0.34, PALETTES.navy, stepCtx.opts('ccd'));
      // OoO Execution ALU / AVX-512
      iso.box(mx + 0.12, my + 0.14, pz + 0.34, 1.54, 0.92, 0.24, PALETTES.cobalt, stepCtx.opts('alu', { bevel: true }));
      // Private L1/L2 Cache
      iso.box(mx + 0.12, my + 1.18, pz + 0.34, 0.72, 1.02, 0.22, PALETTES.teal, stepCtx.opts('l1l2', { bevel: true }));
      // Shared L3 / 3D V-Cache
      iso.box(mx + 0.94, my + 1.18, pz + 0.34, 0.72, 1.02, 0.3, PALETTES.cyan, stepCtx.opts('l3', { bevel: true }));

      // Coherent Mesh NoC Ring interconnecting all 4 CCDs & IOD
      var nocRing = [
        [1.82, 2.4, pz + 0.52],
        [4.0,  2.4, pz + 0.52],
        [6.18, 2.4, pz + 0.52],
        [6.18, 5.6, pz + 0.52],
        [4.0,  5.6, pz + 0.52],
        [1.82, 5.6, pz + 0.52],
        [1.82, 2.4, pz + 0.52]
      ];
      iso.trace3D(nocRing, '#F59E0B', 2.6, { dim: !stepCtx.showFlow('noc'), highlightCore: true });

      // Step-specific intra-chiplet & IOD flows
      var fCore = [[mx + 0.85, my + 0.6, pz + 0.6], [mx + 0.48, my + 1.65, pz + 0.6]];
      var fL3   = [[mx + 0.48, my + 1.65, pz + 0.6], [mx + 1.3, my + 1.65, pz + 0.66]];
      var fIOD  = [[4.0, 2.4, pz + 0.55], [4.0, 6.7, pz + 0.55]];

      if (stepCtx.showFlow('noc'))       iso.packets3D(nocRing, t, { count: 3, speed: 0.22, color: '#FBBF24', size: 4.0 });
      if (stepCtx.showFlow('core-exec') || stepCtx.showFlow('l1l2')) {
        iso.trace3D(fCore, '#38BDF8', 2.4);
        iso.packets3D(fCore, t, { count: 1, speed: 0.38, color: '#38BDF8', size: 3.8 });
      }
      if (stepCtx.showFlow('l3')) {
        iso.trace3D(fL3, '#06B6D4', 2.4);
        iso.packets3D(fL3, t, { count: 1, speed: 0.38, color: '#67E8F9', size: 3.8 });
      }
      if (stepCtx.showFlow('iod-out')) {
        iso.trace3D(fIOD, '#14B8A6', 2.6, { highlightCore: true });
        iso.packets3D(fIOD, t, { count: 2, speed: 0.34, color: '#5EEAD4', size: 4.0 });
      }

      // Lifted Metallic IHS Lid
      var lidPos = iso.cutawayLid(0.55, 0.55, pz + 0.72, S - 0.5, S - 0.5, 0.32, PALETTES.metal, cut, stepCtx.opts('ihs', {
        liftZ: 1.65, guides: true
      }));

      iso.drawFigureTag('FIG. 10 \u00B7 CPU CHIPLETS', cut);
      if (showLabels) {
        var ihsZ = (lidPos ? lidPos.z : (pz + 0.72)) + 0.32;
        iso.drawPartCallouts([
          { key: 'ihs',       label: 'Heatspreader (IHS)',  sub: 'Nickel-copper thermal lid', anchor: [1.6, 2.2, ihsZ],                 side: 'left',  color: '#64748B' },
          { key: 'alu',       label: 'OoO Core & AVX-512',  sub: 'Execution & vector units',  anchor: [mx + 0.85, my + 0.55, pz + 0.58],side: 'left',  color: '#2563EB' },
          { key: 'l1l2',      label: 'L1 / L2 Private Cache',sub: 'Ultra-fast per-core SRAM', anchor: [mx + 0.45, my + 1.68, pz + 0.56],side: 'left',  color: '#0D9488' },
          { key: 'l3',        label: 'Shared L3 / V-Cache', sub: 'Last-level chiplet SRAM',   anchor: [mx + 1.32, my + 1.82, pz + 0.64],side: 'left',  color: '#0891B2' },
          { key: 'iod',       label: 'Central I/O Die',     sub: 'DDR5 & PCIe/CXL PHYs',      anchor: [4.0, 2.1, pz + 0.54],            side: 'right', color: '#0D9488' },
          { key: 'ccd',       label: 'Core Chiplets (CCDs)',sub: 'Multi-core compute dies',   anchor: [6.18, 2.4, pz + 0.48],           side: 'right', color: '#2563EB' },
          { key: 'noc',       label: 'Coherent Mesh NoC',   sub: 'Die-to-die ring fabric',    anchor: [6.18, 4.4, pz + 0.54],           side: 'right', color: '#D97706' },
          { key: 'substrate', label: 'Organic Substrate',   sub: 'BGA package & power caps',  anchor: [6.9, 6.9, pz + 0.05],            side: 'right', color: '#059669' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 12. GPU ACCELERATOR ON CoWoS INTERPOSER & 6x HBM3E [HARDWARE]
     * ---------------------------------------------------------------------- */
    'gpu-internals': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var liftZ = 1.65 * easeOutCubic(cut);
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.2, x1: 8.6,
        y0: 0.2, y1: 8.0,
        z0: 0, z1: 1.55 + liftZ
      }, showLabels);

      // Organic Substrate & 2.5D CoWoS Interposer
      iso.box(0.2, 0.2, 0, 8.4, 7.8, 0.32, PALETTES.pcb, { dim: stepCtx.hasFocus });
      iso.box(0.65, 0.65, 0.32, 7.5, 6.9, 0.26, PALETTES.interposer, stepCtx.opts('interposer', { bevel: true }));
      var iz = 0.58;

      // 6 Vertical HBM3E Stacks (simplified 4 clean layers per tower for bold clarity)
      function drawHbmMini(hx, hy) {
        for (var l = 0; l < 4; l++) {
          iso.box(hx, hy, iz + l * 0.2, 1.08, 1.62, 0.17, l % 2 === 0 ? PALETTES.teal : PALETTES.cyan, stepCtx.opts('hbm', { lineWidth: 0.8 }));
        }
      }
      drawHbmMini(0.92, 0.95);
      drawHbmMini(0.92, 3.02);
      drawHbmMini(0.92, 5.1);
      drawHbmMini(6.8, 0.95);
      drawHbmMini(6.8, 3.02);
      drawHbmMini(6.8, 5.1);

      // Massive Center GPU Compute Die
      var gx = 2.35, gy = 1.0, gdx = 4.1, gdy = 5.6;
      iso.box(gx, gy, iz, gdx, gdy, 0.36, PALETTES.navy, { dim: stepCtx.isDimmed('sms') && stepCtx.isDimmed('tensor') && stepCtx.isDimmed('l2') });

      // Central L2 Cache Spine
      iso.box(gx + 1.62, gy + 0.16, iz + 0.36, 0.86, gdy - 0.32, 0.22, PALETTES.emerald, stepCtx.opts('l2', { bevel: true }));

      // Bolder 4×2 SM & Tensor Core Grid (fewer, larger, unmistakably crisp blocks!)
      var wave = (t * 0.9) % 4;
      for (var side = 0; side < 2; side++) {
        var bx = side === 0 ? gx + 0.18 : gx + 2.66;
        for (var row = 0; row < 4; row++) {
          var sy = gy + 0.22 + row * 1.32;
          var activeGlow = stepCtx.showFlow('tensor-wave') && Math.abs(row - wave) < 0.75;
          iso.box(bx, sy, iz + 0.36, 1.26, 1.08, 0.18, PALETTES.cobalt, stepCtx.opts('sms', { lineWidth: 0.9 }));
          // Prominent Cyan Tensor Core sub-block
          iso.box(bx + 0.18, sy + 0.18, iz + 0.54, 0.9, 0.72, 0.1, activeGlow ? PALETTES.cobaltSoft : PALETTES.cyan, stepCtx.opts('tensor', { lineWidth: 0.8 }));
        }
      }

      // Front NVLink High-Speed Bridge PHYs
      for (var nv = 0; nv < 4; nv++) {
        iso.box(gx + 0.2 + nv * 0.98, gy + gdy + 0.2, iz, 0.78, 0.52, 0.28, PALETTES.amber, stepCtx.opts('nvlink', { bevel: true }));
      }

      // Step-Filtered Data Flows
      for (var hRow = 0; hRow < 3; hRow++) {
        var hy = 1.75 + hRow * 2.08;
        var pL = [[2.0, hy, iz + 0.35], [gx + 1.8, hy, iz + 0.58]];
        var pR = [[6.8, hy, iz + 0.35], [gx + 2.3, hy, iz + 0.58]];
        iso.trace3D(pL, '#14B8A6', 2.2, { dim: !stepCtx.showFlow('hbm-l2') });
        iso.trace3D(pR, '#14B8A6', 2.2, { dim: !stepCtx.showFlow('hbm-l2') });
        if (stepCtx.showFlow('hbm-l2')) {
          iso.packets3D(pL, t, { count: 1, speed: 0.36, color: '#5EEAD4', size: 3.6, offset: hRow * 0.33 });
          iso.packets3D(pR, t, { count: 1, speed: 0.36, color: '#5EEAD4', size: 3.6, offset: hRow * 0.33 + 0.5 });
        }
      }
      if (stepCtx.showFlow('l2-sm')) {
        var toSmL = [[gx + 1.9, gy + 2.8, iz + 0.62], [gx + 0.8, gy + 2.8, iz + 0.62]];
        var toSmR = [[gx + 2.2, gy + 2.8, iz + 0.62], [gx + 3.3, gy + 2.8, iz + 0.62]];
        iso.trace3D(toSmL, '#34D399', 2.4);
        iso.trace3D(toSmR, '#34D399', 2.4);
        iso.packets3D(toSmL, t, { count: 1, speed: 0.4, color: '#6EE7B7', size: 3.8 });
        iso.packets3D(toSmR, t, { count: 1, speed: 0.4, color: '#6EE7B7', size: 3.8 });
      }
      if (stepCtx.showFlow('nvlink')) {
        var pNV = [[gx + 2.05, gy + 3.8, iz + 0.6], [gx + 2.05, gy + gdy + 0.5, iz + 0.35]];
        iso.trace3D(pNV, '#F59E0B', 2.8, { highlightCore: true });
        iso.packets3D(pNV, t, { count: 2, speed: 0.34, color: '#FBBF24', size: 4.0 });
      }

      // Sliced Copper Liquid Cooling Cold-Plate
      var lidPos = iso.cutawayLid(gx - 0.14, gy - 0.14, iz + 0.72, gdx + 0.28, gdy + 0.28, 0.28, PALETTES.copper, cut, stepCtx.opts('coldplate', {
        liftZ: 1.65, grooves: 5, guides: true
      }));

      iso.drawFigureTag('FIG. 12 \u00B7 GPU CoWoS DIE', cut);
      if (showLabels) {
        var cpZ = (lidPos ? lidPos.z : (iz + 0.72)) + 0.28;
        iso.drawPartCallouts([
          { key: 'coldplate',  label: 'Liquid Cold Plate',     sub: 'Micro-fin thermal cover', anchor: [gx + 1.0, gy + 1.6, cpZ],              side: 'left',  color: '#EA580C' },
          { key: 'sms',        label: 'SM Compute Grid',       sub: 'Parallel shader blocks',  anchor: [gx + 0.65, gy + 2.1, iz + 0.54],       side: 'left',  color: '#2563EB' },
          { key: 'tensor',     label: 'Tensor Core Arrays',    sub: 'FP8/BF16 matrix engines', anchor: [gx + 0.85, gy + 4.8, iz + 0.64],       side: 'left',  color: '#0891B2' },
          { key: 'nvlink',     label: 'NVLink Bridge PHYs',    sub: 'Multi-GPU scale-up I/O',  anchor: [gx + 1.55, gy + gdy + 0.45, iz + 0.28],side: 'left',  color: '#D97706' },
          { key: 'l2',         label: 'Central L2 Spine',      sub: 'Shared die-wide cache',   anchor: [gx + 2.05, gy + 2.4, iz + 0.58],       side: 'right', color: '#059669' },
          { key: 'hbm',        label: '6\u00D7 HBM3E Stacks',  sub: 'Multi-TB/s local memory', anchor: [7.35, 3.85, iz + 0.82],                side: 'right', color: '#0D9488' },
          { key: 'interposer', label: '2.5D CoWoS Interposer', sub: 'Ultra-dense Si routing',  anchor: [7.5, 6.2, 0.56],                       side: 'right', color: '#64748B' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 13. ICONIC 12-Hi HBM3E 3D STACKED SILICON & COPPER TSVs [HARDWARE]
     * ---------------------------------------------------------------------- */
    'hbm-stack': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var layers = 12;
      var layerH = 0.24;
      var layerGap = 0.04 + cut * 0.1;
      var dramStartZ = 1.06;
      var topStackZ = dramStartZ + (layers - 1) * (layerH + layerGap) + layerH;

      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.2, x1: 8.6,
        y0: 0.4, y1: 5.8,
        z0: 0, z1: topStackZ + 0.2
      }, showLabels);

      // 1. 2.5D Silicon Interposer
      iso.box(0.2, 0.4, 0, 8.4, 5.4, 0.42, PALETTES.interposer, stepCtx.opts('interposer', { bevel: true }));
      var iz = 0.42;

      // Adjacent GPU Die Edge on right
      iso.box(6.4, 0.75, iz, 1.95, 4.65, 1.25, PALETTES.cobalt, stepCtx.opts('gpu', { bevel: true }));

      // 1024-Bit Parallel Interposer Traces (6 crisp bold traces)
      for (var tr = 0; tr < 6; tr++) {
        var ty = 1.35 + tr * 0.68;
        var pTrace = [[4.35, ty, iz + 0.04], [6.4, ty, iz + 0.04]];
        iso.trace3D(pTrace, tr % 2 === 0 ? '#06B6D4' : '#F59E0B', 2.0, { dim: !stepCtx.showFlow('bus') && !stepCtx.isFocused('bus') });
        if (stepCtx.showFlow('bus') && tr % 2 === 0) {
          iso.packets3D(pTrace, t, { count: 1, speed: 0.42, color: '#67E8F9', size: 3.4, offset: tr * 0.2 });
        }
      }

      // 2. Micro-Bump Ball Array beneath Logic Base Die
      var bx = 0.85, by = 0.95, bw = 3.6, bd = 4.15;
      for (var mx = 0; mx < 4; mx++) {
        for (var my = 0; my < 4; my++) {
          iso.cylinder(bx + 0.45 + mx * 0.9, by + 0.48 + my * 1.05, iz, 0.15, 0.18, PALETTES.gold, stepCtx.opts('bumps', { lineWidth: 0.75 }));
        }
      }

      // 3. Logic Base Die
      var baseZ = iz + 0.2;
      iso.box(bx, by, baseZ, bw, bd, 0.44, PALETTES.navy, stepCtx.opts('base', { bevel: true }));

      // 4. 12-Hi Stacked DRAM Dies with Front-Right Cutaway Quadrant exposing Copper TSVs
      var cutW = cut * 1.8;
      var cutD = cut * 2.05;

      for (var i = 0; i < layers; i++) {
        var lz = dramStartZ + i * (layerH + layerGap);
        var pal = i % 2 === 0 ? PALETTES.teal : PALETTES.cyan;
        var dieCutX = i >= 1 ? cutW : cutW * 0.35;
        var dieCutY = i >= 1 ? cutD : cutD * 0.35;

        iso.cutBox(bx + 0.08, by + 0.08, lz, bw - 0.16, bd - 0.16, layerH, dieCutX, dieCutY, pal, stepCtx.opts('dies', {
          lineWidth: 0.9,
          cutRim: cut > 0.25 ? '#F59E0B' : null
        }));

        // 2×2 Bold Copper Through-Silicon Via (TSV) Pillars inside cutaway quadrant
        if (cut > 0.2 && i >= 1) {
          for (var tx = 0; tx < 2; tx++) {
            for (var ty2 = 0; ty2 < 2; ty2++) {
              var vx = bx + bw - cutW + 0.42 + tx * 0.72;
              var vy = by + bd - cutD + 0.48 + ty2 * 0.85;
              if (vx < bx + bw - 0.18 && vy < by + bd - 0.18) {
                iso.cylinder(vx, vy, lz - layerGap, 0.12, layerH + layerGap, PALETTES.copper, stepCtx.opts('tsv', { lineWidth: 0.75 }));
              }
            }
          }
        }
      }

      // Vertical TSV Data Pulses
      if (cut > 0.2 && (stepCtx.showFlow('tsv') || stepCtx.showFlow('tsv-base'))) {
        for (var col = 0; col < 2; col++) {
          var tsvX = bx + bw - cutW + 0.42 + col * 0.72;
          var tsvY = by + bd - cutD + 1.33;
          iso.packets3D([[tsvX, tsvY, topStackZ], [tsvX, tsvY, baseZ + 0.22]], t, { count: 2, speed: 0.34, color: '#FBBF24', size: 3.6, offset: col * 0.45 });
        }
      }

      iso.drawFigureTag('FIG. 13 \u00B7 12-Hi HBM3E', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'dies',       label: '12-Hi DRAM Dies',      sub: 'Stacked thinned silicon',     anchor: [bx + 0.9, by + 1.1, topStackZ - 0.2], side: 'left',  color: '#0D9488' },
          { key: 'base',       label: 'Logic Base Die',       sub: 'Buffer, ECC & PHY ctrl',      anchor: [bx + 0.45, by + bd - 0.1, baseZ + 0.26], side: 'left', color: '#334155' },
          { key: 'interposer', label: 'Silicon Interposer',   sub: '2.5D fine-pitch substrate',   anchor: [1.15, 5.55, 0.25],                    side: 'left',  color: '#64748B' },
          { key: 'bumps',      label: 'Micro-Bump Array',     sub: 'Die-to-die solder joints',    anchor: [bx + 2.15, by + bd - 0.12, iz + 0.12],side: 'left',  color: '#CA8A04' },
          { key: 'tsv',        label: 'Copper TSV Pillars',   sub: 'Vertical through-Si vias',    anchor: [bx + bw - 0.55, by + bd - 0.65, dramStartZ + 6 * (layerH + layerGap)], side: 'right', color: '#EA580C' },
          { key: 'gpu',        label: 'GPU HBM PHY Edge',     sub: 'Memory controller interface', anchor: [7.4, 2.7, iz + 1.22],                 side: 'right', color: '#2563EB' },
          { key: 'bus',        label: '1024-Bit Parallel Bus',sub: 'Wide ultra-short traces',     anchor: [5.4, 5.0, iz + 0.08],                 side: 'right', color: '#0891B2' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 14. DDR5 RDIMM MODULE & MAGNIFIED 1T1C CAPACITOR BANK [HARDWARE]
     * ---------------------------------------------------------------------- */
    'dram-dimm': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var liftZ = 1.1 * easeOutCubic(cut);
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.4, x1: 8.8,
        y0: 0.8, y1: 6.0,
        z0: 0, z1: 3.35 + liftZ
      }, showLabels);

      iso.slab(0.3, 0.5, 0, 8.6, 5.5, 0.2, PALETTES.chassis, { dim: stepCtx.hasFocus });
      var pz = 0.2;

      var dx = 0.6, dy = 1.0, dw = 8.0, dh = 2.65;

      // 288-Pin Gold Edge Connector (simplified bold dual segments split by DDR5 key notch)
      iso.box(dx + 0.15, dy + 0.06, pz, 3.7, 0.28, 0.3, PALETTES.gold, stepCtx.opts('pins', { lineWidth: 0.9 }));
      iso.box(dx + 4.15, dy + 0.06, pz, 3.7, 0.28, 0.3, PALETTES.gold, stepCtx.opts('pins', { lineWidth: 0.9 }));

      // 10-Layer Green RDIMM PCB
      iso.box(dx, dy, pz + 0.28, dw, 0.32, dh, PALETTES.pcb, { dim: stepCtx.hasFocus });

      // Central RCD Clock Driver + On-DIMM PMIC
      iso.box(dx + 3.52, dy + 0.32, pz + 0.98, 0.96, 0.2, 1.18, PALETTES.cobalt, stepCtx.opts('rcd', { bevel: true }));
      iso.box(dx + 3.64, dy + 0.32, pz + 2.28, 0.72, 0.2, 0.46, PALETTES.amber, stepCtx.opts('pmic', { bevel: true }));

      // 8 DDR5 DRAM IC Packages (4 left, 4 right)
      var chipXs = [0.85, 1.65, 2.45, 3.25, 5.2, 6.0, 6.8, 7.6];
      for (var c = 0; c < chipXs.length; c++) {
        var isFocusChip = c === 4;
        iso.box(chipXs[c], dy + 0.32, pz + 0.72, 0.62, 0.18, 1.68, isFocusChip ? PALETTES.teal : PALETTES.navy, stepCtx.opts('chips', { lineWidth: 0.85 }));
      }

      // Heatspreader Shell
      var lidPos = iso.cutawayLid(dx - 0.06, dy + 0.5, pz + 0.44, dw + 0.12, 0.16, dh - 0.08, PALETTES.metal, cut, stepCtx.opts('spreader', {
        liftZ: 1.1, shiftY: 0.22, guides: true
      }));

      // Magnified 3D Architectural Breakout Cube in Foreground: 1T1C DRAM Bank Matrix
      var bx = 2.4, by = 2.75, bw = 4.4, bd = 3.05;
      iso.trace3D([[5.5, dy + 0.5, pz + 2.3], [bx + bw, by, pz + 1.25]], '#0D9488', 1.1, { dashed: [3, 3], dim: stepCtx.hasFocus });
      iso.trace3D([[5.2, dy + 0.5, pz + 0.8], [bx, by, pz + 0.25]], '#0D9488', 1.1, { dashed: [3, 3], dim: stepCtx.hasFocus });

      iso.box(bx, by, pz, bw, bd, 0.22, PALETTES.pcbDark, { dim: stepCtx.hasFocus });
      // Row Decoder Strip (left edge)
      iso.box(bx + 0.14, by + 0.18, pz + 0.22, 0.58, bd - 0.36, 0.48, PALETTES.violet, stepCtx.opts('rowdec', { bevel: true }));
      // Sense Amplifiers Strip (front edge)
      iso.box(bx + 0.88, by + bd - 0.66, pz + 0.22, bw - 1.05, 0.52, 0.42, PALETTES.amber, stepCtx.opts('sense', { bevel: true }));

      // Bolder 3×4 Matrix of 1T1C Vertical Trench Capacitor Pillars
      var activeRow = Math.floor((t * 0.8) % 3);
      for (var r = 0; r < 3; r++) {
        for (var col = 0; col < 4; col++) {
          var cx = bx + 1.2 + col * 0.82;
          var cy = by + 0.52 + r * 0.68;
          var hot = (stepCtx.showFlow('act') || stepCtx.showFlow('sense')) && r === activeRow;
          iso.cylinder(cx, cy, pz + 0.22, 0.21, hot ? 0.98 : 0.8, hot ? PALETTES.cyan : PALETTES.teal, stepCtx.opts('cells', { lineWidth: 0.85 }));
        }
      }

      // Step-filtered calm flows
      var pRcdIn  = [[dx + 3.9, dy + 0.52, pz + 0.15], [dx + 4.0, dy + 0.52, pz + 1.55]];
      var pPmic   = [[dx + 4.0, dy + 0.52, pz + 2.5], [dx + 6.4, dy + 0.52, pz + 2.1]];
      var pClkL   = [[dx + 3.55, dy + 0.52, pz + 1.6], [dx + 0.7, dy + 0.52, pz + 1.6]];
      var pClkR   = [[dx + 4.48, dy + 0.52, pz + 1.6], [dx + 7.6, dy + 0.52, pz + 1.6]];
      var pAct    = [[bx + 0.45, by + 1.2, pz + 0.72], [bx + 3.9, by + 1.2, pz + 0.72]];
      var pSense  = [[bx + 2.4, by + 1.2, pz + 0.9], [bx + 2.4, by + bd - 0.4, pz + 0.66]];
      var pRdOut  = [[bx + 2.8, by + bd - 0.4, pz + 0.66], [5.5, dy + 0.52, pz + 1.4], [5.5, dy + 0.52, pz + 0.15]];

      iso.trace3D(pClkL, '#38BDF8', 2.0, { dim: !stepCtx.showFlow('clk') });
      iso.trace3D(pClkR, '#38BDF8', 2.0, { dim: !stepCtx.showFlow('clk') });

      if (stepCtx.showFlow('rcd-in'))   { iso.trace3D(pRcdIn, '#F59E0B', 2.6); iso.packets3D(pRcdIn, t, { count: 1, speed: 0.42, color: '#FBBF24', size: 3.8 }); }
      if (stepCtx.showFlow('pmic'))     { iso.trace3D(pPmic,  '#F59E0B', 2.4); iso.packets3D(pPmic,  t, { count: 1, speed: 0.38, color: '#FDE047', size: 3.8 }); }
      if (stepCtx.showFlow('clk'))      { iso.packets3D(pClkL, t, { count: 2, speed: 0.36, color: '#38BDF8', size: 3.6 }); iso.packets3D(pClkR, t, { count: 2, speed: 0.36, color: '#38BDF8', size: 3.6 }); }
      if (stepCtx.showFlow('act'))      { iso.trace3D(pAct,   '#A78BFA', 2.6); iso.packets3D(pAct,   t, { count: 2, speed: 0.38, color: '#C4B5FD', size: 3.8 }); }
      if (stepCtx.showFlow('sense'))    { iso.trace3D(pSense, '#06B6D4', 2.6); iso.packets3D(pSense, t, { count: 2, speed: 0.38, color: '#67E8F9', size: 3.8 }); }
      if (stepCtx.showFlow('read-out')) { iso.trace3D(pRdOut, '#10B981', 2.6, { highlightCore: true }); iso.packets3D(pRdOut, t, { count: 2, speed: 0.34, color: '#34D399', size: 4.0 }); }

      iso.drawFigureTag('FIG. 14 \u00B7 DDR5 RDIMM', cut);
      if (showLabels) {
        var spZ = (lidPos ? lidPos.z : (pz + 0.44)) + dh * 0.72;
        iso.drawPartCallouts([
          { key: 'spreader', label: 'Aluminum Heatspreader', sub: 'Removable thermal shell',   anchor: [dx + 1.5, dy + 0.65, spZ],           side: 'left',  color: '#64748B' },
          { key: 'rcd',      label: 'RCD Clock Driver',      sub: 'Buffers cmd & clock',       anchor: [dx + 4.0, dy + 0.5, pz + 1.88],      side: 'left',  color: '#2563EB' },
          { key: 'pins',     label: '288-Pin Gold Edge',     sub: 'Motherboard channel slot',  anchor: [dx + 2.2, dy + 0.2, pz + 0.16],      side: 'left',  color: '#CA8A04' },
          { key: 'rowdec',   label: 'Row Decoder',           sub: 'Activates target wordline', anchor: [bx + 0.42, by + 1.6, pz + 0.7],      side: 'left',  color: '#7C3AED' },
          { key: 'pmic',     label: 'On-DIMM PMIC',          sub: 'Local 1.1V power reg',      anchor: [dx + 4.0, dy + 0.5, pz + 2.58],      side: 'right', color: '#D97706' },
          { key: 'chips',    label: '8\u00D7 DDR5 DRAM ICs', sub: 'Dual 32-bit sub-channels',  anchor: [6.8, dy + 0.5, pz + 1.6],            side: 'right', color: '#0D9488' },
          { key: 'cells',    label: '1T1C Capacitor Array',  sub: 'Charge-storing memory bits',anchor: [bx + 3.55, by + 1.15, pz + 1.05],    side: 'right', color: '#0891B2' },
          { key: 'sense',    label: 'Sense Amplifiers',      sub: 'Latches & amplifies bits',  anchor: [bx + 3.65, by + bd - 0.35, pz + 0.65],side: 'right', color: '#D97706' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 15. ICONIC 16-Hi HBF (HIGH-BANDWIDTH FLASH) CUTAWAY [HARDWARE]
     * ---------------------------------------------------------------------- */
    'hbf-stack': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var layers = 16;
      var layerH = 0.18;
      var layerGap = 0.03 + cut * 0.08;
      var startZ = 0.96;
      var topZ = startZ + (layers - 1) * (layerH + layerGap) + layerH;

      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.2, x1: 8.6,
        y0: 0.4, y1: 5.8,
        z0: 0, z1: topZ + 0.2
      }, showLabels);

      // 1. Package Interposer
      iso.box(0.2, 0.4, 0, 8.4, 5.4, 0.4, PALETTES.pcbSlate, stepCtx.opts('interposer', { bevel: true }));
      var iz = 0.4;

      // Adjacent AI Accelerator Edge (right)
      iso.box(6.45, 0.75, iz, 1.9, 4.65, 1.25, PALETTES.cobalt, stepCtx.opts('npu', { bevel: true }));

      // Wide UCIe Chiplet Interconnect Parallel Read Channels
      for (var u = 0; u < 6; u++) {
        var uy = 1.35 + u * 0.68;
        var uTrace = [[4.35, uy, iz + 0.04], [6.45, uy, iz + 0.04]];
        iso.trace3D(uTrace, u % 2 === 0 ? '#F59E0B' : '#EA580C', 2.2, { dim: !stepCtx.showFlow('ucie') && !stepCtx.isFocused('ucie') });
        if (stepCtx.showFlow('ucie') && u % 2 === 0) {
          iso.packets3D(uTrace, t, { count: 1, speed: 0.42, color: '#FDE047', size: 3.4, offset: u * 0.2 });
        }
      }

      // 2. Logic Base Die with Flash Sub-Channel Buffers
      var bx = 0.85, by = 0.95, bw = 3.6, bd = 4.15;
      iso.box(bx, by, iz, bw, bd, 0.52, PALETTES.darkMetal, stepCtx.opts('base', { bevel: true }));
      iso.box(bx + 0.3, by + bd - 0.14, iz + 0.14, 1.15, 0.18, 0.26, PALETTES.amber, stepCtx.opts('base', { lineWidth: 0.7 }));
      iso.box(bx + 1.65, by + bd - 0.14, iz + 0.14, 1.15, 0.18, 0.26, PALETTES.gold, stepCtx.opts('base', { lineWidth: 0.7 }));

      // 3. 16-Hi 3D NAND CBA Stacked Silicon Dies (Terracotta / Copper / Amber)
      var cutW = cut * 1.8;
      var cutD = cut * 2.05;

      for (var i = 0; i < layers; i++) {
        var lz = startZ + i * (layerH + layerGap);
        var pal = i % 3 === 0 ? PALETTES.terracotta : (i % 3 === 1 ? PALETTES.copper : PALETTES.amber);
        var dieCutX = i >= 1 ? cutW : cutW * 0.35;
        var dieCutY = i >= 1 ? cutD : cutD * 0.35;

        iso.cutBox(bx + 0.08, by + 0.08, lz, bw - 0.16, bd - 0.16, layerH, dieCutX, dieCutY, pal, stepCtx.opts('nand', {
          lineWidth: 0.8,
          cutRim: cut > 0.25 ? '#FEF08A' : null
        }));

        // 2×2 Bold Vertical Copper TSV Pillars
        if (cut > 0.2 && i >= 1) {
          for (var tx = 0; tx < 2; tx++) {
            for (var ty2 = 0; ty2 < 2; ty2++) {
              var vx = bx + bw - cutW + 0.42 + tx * 0.72;
              var vy = by + bd - cutD + 0.48 + ty2 * 0.85;
              if (vx < bx + bw - 0.18 && vy < by + bd - 0.18) {
                iso.cylinder(vx, vy, lz - layerGap, 0.11, layerH + layerGap, PALETTES.gold, stepCtx.opts('tsv', { lineWidth: 0.7 }));
              }
            }
          }
        }
      }

      if (cut > 0.2 && (stepCtx.showFlow('tsv') || stepCtx.showFlow('tsv-base'))) {
        for (var k = 0; k < 2; k++) {
          var sx = bx + bw - cutW + 0.42 + k * 0.72;
          var sy = by + bd - cutD + 1.33;
          iso.packets3D([[sx, sy, topZ], [sx, sy, iz + 0.28]], t, { count: 2, speed: 0.34, color: '#FEF08A', size: 3.6, offset: k * 0.45 });
        }
      }

      iso.drawFigureTag('FIG. 15 \u00B7 16-Hi HBF STACK', cut);
      if (showLabels) {
        iso.drawPartCallouts([
          { key: 'nand',       label: '16-Hi 3D NAND Dies',  sub: 'High-density CBA flash',   anchor: [bx + 0.9, by + 1.1, topZ - 0.2], side: 'left',  color: '#EA580C' },
          { key: 'base',       label: 'Logic Base Die',      sub: 'Flash buffers & ECC ctrl', anchor: [bx + 0.9, by + bd, iz + 0.28],   side: 'left',  color: '#334155' },
          { key: 'interposer', label: 'Package Interposer',  sub: 'High-speed chiplet base',  anchor: [1.4, 5.55, 0.28],                side: 'left',  color: '#475569' },
          { key: 'tsv',        label: 'Copper TSV Pillars',  sub: 'Parallel vertical reads',  anchor: [bx + bw - 0.55, by + bd - 0.65, startZ + 8 * (layerH + layerGap)], side: 'right', color: '#CA8A04' },
          { key: 'npu',        label: 'AI Accelerator Edge', sub: 'LLM weight consumer',      anchor: [7.4, 2.7, iz + 1.22],            side: 'right', color: '#2563EB' },
          { key: 'ucie',       label: 'UCIe Chiplet Link',   sub: 'Wide parallel die bridge', anchor: [5.4, 5.0, iz + 0.08],            side: 'right', color: '#D97706' }
        ], stepCtx);
      }
    },

    /* ----------------------------------------------------------------------
     * 16. E3.S ENTERPRISE NVMe SSD & PARALLEL ONFI CHANNELS [HARDWARE]
     * ---------------------------------------------------------------------- */
    'nvme-essd-onfi': function (ctx, w, h, t, cut, showLabels, stepCtx) {
      var liftZ = 1.45 * easeOutCubic(cut);
      var iso = createAutoFitIso(ctx, w, h, {
        x0: 0.1, x1: 9.0,
        y0: 0.3, y1: 5.4,
        z0: 0, z1: 1.5 + liftZ
      }, showLabels);

      // Machined Aluminum Lower Chassis Tray + Green SSD PCB
      iso.box(0.35, 0.35, 0, 8.6, 5.0, 0.32, PALETTES.darkMetal, { dim: stepCtx.hasFocus });
      iso.box(0.55, 0.55, 0.32, 8.2, 4.6, 0.24, PALETTES.pcb, { dim: stepCtx.hasFocus });
      var pz = 0.56;

      // 1. PCIe Gen5/6 Gold Edge Connector (back-left)
      iso.box(0.12, 1.35, 0.28, 0.45, 3.0, 0.24, PALETTES.pcbDark, stepCtx.opts('pcie'));
      iso.box(0.14, 1.48, 0.52, 0.36, 2.74, 0.08, PALETTES.gold, stepCtx.opts('pcie', { lineWidth: 0.85 }));

      // 2. Multi-Core NVMe Controller SoC (FTL + TCG Opal Crypto)
      iso.box(1.15, 1.65, pz, 1.95, 1.95, 0.36, PALETTES.cobalt, stepCtx.opts('ctrl', { bevel: true }));
      if (cut > 0.2) {
        iso.box(1.34, 1.84, pz + 0.36, 0.74, 0.74, 0.12, PALETTES.cobaltSoft, stepCtx.opts('ctrl', { lineWidth: 0.75 }));
        iso.box(2.18, 1.84, pz + 0.36, 0.74, 0.74, 0.12, PALETTES.violet, stepCtx.opts('ctrl', { lineWidth: 0.75 }));
        iso.box(1.34, 2.7,  pz + 0.36, 1.58, 0.72, 0.12, PALETTES.amber, stepCtx.opts('ctrl', { lineWidth: 0.75 }));
      }

      // 3. LPDDR5 DRAM FTL Mapping Cache IC
      iso.box(1.3, 3.88, pz, 1.65, 0.96, 0.3, PALETTES.teal, stepCtx.opts('dram', { bevel: true }));

      // 4. Row of 5 Bold Cylindrical Yellow/Gold Power-Loss Protection (PLP) Capacitors
      for (var cap = 0; cap < 5; cap++) {
        iso.cylinder(1.35 + cap * 0.7, 0.98, pz, 0.26, 0.54, PALETTES.gold, stepCtx.opts('plp', { lineWidth: 0.9 }));
      }

      // 5. Parallel ONFI 5.2 / 6.0 Bus Channels (Controller -> 4 Stacked 3D NAND Packages)
      var onfiY = [1.85, 2.45, 3.05, 3.65];
      for (var ch = 0; ch < 4; ch++) {
        var oPts = [[3.1, onfiY[ch], pz + 0.05], [4.78, onfiY[ch], pz + 0.05]];
        var onfiActive = stepCtx.showFlow('onfi') || stepCtx.showFlow('dma-back') || stepCtx.showFlow('plp');
        iso.trace3D(oPts, ch % 2 === 0 ? '#F43F5E' : '#F59E0B', 2.4, { dim: !onfiActive && !stepCtx.isFocused('onfi'), highlightCore: true });
        if (stepCtx.showFlow('onfi') && ch % 2 === 0) {
          iso.packets3D(oPts, t, { count: 1, speed: 0.42, color: '#FDE047', size: 3.4, offset: ch * 0.25 });
        }
      }

      // 6. 4 Stacked 3D TLC/QLC NAND Flash Packages (front-most cut open!)
      var nandCoords = [
        [4.8, 1.45, false],
        [6.75, 1.45, false],
        [4.8, 3.22, false],
        [6.75, 3.22, true]
      ];
      for (var n = 0; n < nandCoords.length; n++) {
        var nx = nandCoords[n][0], ny = nandCoords[n][1], isCut = nandCoords[n][2];
        if (isCut && cut > 0.25) {
          iso.box(nx, ny, pz, 1.65, 1.55, 0.12, PALETTES.navy, stepCtx.opts('nand', { lineWidth: 0.8 }));
          for (var sd = 0; sd < 4; sd++) {
            iso.box(nx + 0.1 + sd * 0.03, ny + 0.1 + sd * 0.03, pz + 0.12 + sd * 0.13, 1.42 - sd * 0.06, 1.32 - sd * 0.06, 0.11, sd % 2 === 0 ? PALETTES.crimson : PALETTES.terracotta, stepCtx.opts('nand', { lineWidth: 0.75 }));
          }
        } else {
          iso.box(nx, ny, pz, 1.65, 1.55, 0.54, PALETTES.crimson, stepCtx.opts('nand', { bevel: true }));
          iso.box(nx + 0.22, ny + 0.22, pz + 0.54, 1.2, 1.1, 0.08, PALETTES.terracotta, stepCtx.opts('nand', { lineWidth: 0.75 }));
        }
      }

      // Step-specific calm packet flows
      var pPcieIn  = [[0.2, 2.65, pz + 0.14], [1.4, 2.65, pz + 0.22]];
      var pDramL2P = [[2.1, 3.4, pz + 0.34], [2.1, 4.35, pz + 0.32]];
      var pDmaBack = [[5.6, 2.45, pz + 0.25], [2.1, 2.65, pz + 0.32], [0.2, 2.65, pz + 0.14]];
      var pPlp     = [[2.75, 0.98, pz + 0.56], [2.1, 2.6, pz + 0.38], [2.1, 4.3, pz + 0.32], [5.5, 3.8, pz + 0.35]];

      iso.trace3D(pPcieIn, '#38BDF8', 2.4, { dim: !(stepCtx.showFlow('pcie-in') || stepCtx.showFlow('dma-back')) });
      if (stepCtx.showFlow('pcie-in'))  iso.packets3D(pPcieIn, t, { count: 2, speed: 0.42, color: '#38BDF8', size: 3.8 });
      if (stepCtx.showFlow('dram-l2p')) {
        iso.trace3D(pDramL2P, '#14B8A6', 2.6);
        iso.packets3D(pDramL2P, t, { count: 2, speed: 0.42, color: '#5EEAD4', size: 3.8 });
      }
      if (stepCtx.showFlow('dma-back')) {
        iso.trace3D(pDmaBack, '#10B981', 2.6, { highlightCore: true });
        iso.packets3D(pDmaBack, t, { count: 2, speed: 0.34, color: '#34D399', size: 4.0 });
      }
      if (stepCtx.showFlow('plp')) {
        iso.trace3D(pPlp, '#EAB308', 2.6, { highlightCore: true });
        iso.packets3D(pPlp, t, { count: 2, speed: 0.32, color: '#FEF08A', size: 4.0 });
      }

      // Sliced Aluminum Enclosure Lid
      var lidPos = iso.cutawayLid(0.35, 0.35, pz + 0.72, 8.6, 5.0, 0.24, PALETTES.metal, cut, stepCtx.opts('lid', {
        liftZ: 1.45, grooves: 4, guides: true
      }));

      iso.drawFigureTag('FIG. 16 \u00B7 NVMe eSSD + ONFI', cut);
      if (showLabels) {
        var lidZ = (lidPos ? lidPos.z : (pz + 0.72)) + 0.24;
        iso.drawPartCallouts([
          { key: 'lid',  label: 'Aluminum Enclosure',  sub: 'Thermal chassis lid',      anchor: [2.2, 2.0, lidZ],         side: 'left',  color: '#64748B' },
          { key: 'pcie', label: 'PCIe Gen5/6 Edge',    sub: 'Host NVMe queues & DMA',   anchor: [0.32, 2.7, 0.56],        side: 'left',  color: '#CA8A04' },
          { key: 'ctrl', label: 'NVMe Controller SoC', sub: 'FTL & TCG Opal crypto',    anchor: [2.1, 2.65, pz + 0.46],   side: 'left',  color: '#2563EB' },
          { key: 'dram', label: 'LPDDR5 FTL Cache',    sub: 'Logical-to-physical map',  anchor: [2.1, 4.35, pz + 0.32],   side: 'left',  color: '#0D9488' },
          { key: 'plp',  label: 'PLP Capacitor Bank',  sub: 'Power-loss write hold-up', anchor: [3.45, 0.98, pz + 0.54],  side: 'right', color: '#CA8A04' },
          { key: 'onfi', label: 'ONFI 5.2/6.0 Bus',    sub: 'Parallel 3.6\u20134.8 GT/s', anchor: [4.2, 2.5, pz + 0.12],  side: 'right', color: '#D97706' },
          { key: 'nand', label: 'Stacked 3D NAND',     sub: 'Persistent TLC/QLC dies',  anchor: [7.55, 3.95, pz + 0.6],   side: 'right', color: '#E11D48' }
        ], stepCtx);
      }
    },

    /* ======================================================================
     * PRESERVED CONCEPT / PROTOCOL RENDERERS (7 modules — kept working!)
     * ====================================================================== */

    'fullstack-os-hw': function (ctx, w, h, t, cut, showLabels) {
      var gap = 0.65 + cut * 1.1;
      var S = 5.6;
      var iso = createAutoFitIso(ctx, w, h, { x0: 0, x1: S, y0: 0, y1: S, z0: 0, z1: gap * 4 + 1.0 }, showLabels);
      var tiers = [
        { z: 0,       pal: PALETTES.pcb,         key: 't1', label: 'Silicon Hardware',   sub: 'CPU, GPU, HBM, NAND' },
        { z: gap,     pal: PALETTES.amberSoft,   key: 't2', label: 'Buses & Fabrics',    sub: 'PCIe, CXL, RDMA' },
        { z: gap * 2, pal: PALETTES.violetSoft,  key: 't3', label: 'Firmware & BMC',     sub: 'UEFI, OpenBMC, RoT' },
        { z: gap * 3, pal: PALETTES.emeraldSoft, key: 't4', label: 'OS Kernel & ABI',    sub: 'Scheduler, VMM, drivers' },
        { z: gap * 4, pal: PALETTES.cobaltSoft,  key: 't5', label: 'Apps & AI Runtimes', sub: 'LLMs, containers, DBs' }
      ];
      for (var i = 0; i < tiers.length; i++) {
        iso.slab(0.15, 0.15, tiers[i].z, S - 0.3, S - 0.3, 0.28, tiers[i].pal, { alpha: 0.85 });
        iso.box(0.8, 0.9, tiers[i].z + 0.28, 1.8, 3.6, 0.36, i === 4 ? PALETTES.cobalt : (i === 3 ? PALETTES.emerald : (i === 2 ? PALETTES.violet : (i === 1 ? PALETTES.amber : PALETTES.teal))), { bevel: true });
        iso.box(3.0, 0.9, tiers[i].z + 0.28, 1.8, 3.6, 0.36, i === 0 ? PALETTES.crimson : PALETTES.cobaltSoft, { bevel: true });
      }
      var req = [[2.0, 3.6, tiers[4].z + 0.5], [2.0, 3.6, tiers[0].z + 0.5]];
      var rsp = [[3.7, 2.2, tiers[0].z + 0.5], [3.7, 2.2, tiers[4].z + 0.5]];
      iso.trace3D(req, '#2563EB', 2.4, { highlightCore: true });
      iso.trace3D(rsp, '#10B981', 2.4, { highlightCore: true });
      iso.packets3D(req, t, { count: 2, speed: 0.32, color: '#38BDF8', size: 3.8 });
      iso.packets3D(rsp, t, { count: 2, speed: 0.32, color: '#10B981', size: 3.8, offset: 0.5 });
      iso.drawFigureTag('FIG. 03 \u00B7 FULL-STACK SLICE', cut);
      if (showLabels) {
        iso.drawPartCallouts(tiers.map(function (tr, idx) {
          return { key: tr.key, label: tr.label, sub: tr.sub, anchor: [idx % 2 ? S - 0.5 : 0.5, idx % 2 ? 0.8 : S - 0.8, tr.z + 0.3], side: idx % 2 ? 'right' : 'left' };
        }), null);
      }
    },

    'pcie-fabric': function (ctx, w, h, t, cut, showLabels) {
      var iso = createAutoFitIso(ctx, w, h, { x0: 0, x1: 9.2, y0: 0, y1: 7.0, z0: 0, z1: 2.0 }, showLabels);
      iso.cutBox(0, 0, 0, 9.2, 7.0, 0.42, cut * 0.6, cut * 0.6, PALETTES.pcbSlate, { cutRim: '#F59E0B' });
      var pz = 0.42;
      iso.box(0.65, 0.75, pz, 2.1, 1.9, 0.48, PALETTES.cobalt, { bevel: true });
      iso.box(3.15, 2.25, pz, 1.05, 1.05, 0.36, PALETTES.gold, { bevel: true });
      iso.box(4.65, 2.8, pz, 1.85, 1.75, 0.46, PALETTES.amber, { bevel: true });
      iso.box(7.1, 1.0, pz, 1.65, 1.85, 0.46, PALETTES.violet, { bevel: true });
      iso.box(0.8, 4.5, pz, 2.35, 1.85, 0.46, PALETTES.cobalt, { bevel: true });
      iso.box(4.75, 5.15, pz, 2.55, 1.35, 0.42, PALETTES.crimson, { bevel: true });
      var p1 = [[2.2, 1.8, pz + 0.04], [3.6, 2.8, pz + 0.04], [5.5, 3.7, pz + 0.04], [2.1, 5.4, pz + 0.04]];
      var p2 = [[5.5, 3.7, pz + 0.04], [5.8, 5.7, pz + 0.04]];
      var p3 = [[5.5, 3.7, pz + 0.04], [7.8, 2.0, pz + 0.04]];
      iso.trace3D(p1, '#F59E0B', 2.4, { highlightCore: true });
      iso.trace3D(p2, '#FB7185', 2.2);
      iso.trace3D(p3, '#A78BFA', 2.2);
      iso.packets3D(p1, t, { count: 2, speed: 0.32, color: '#38BDF8', size: 3.6 });
      iso.packets3D(p2, t, { count: 1, speed: 0.32, color: '#FBBF24', size: 3.4 });
      iso.packets3D(p3, t, { count: 1, speed: 0.34, color: '#C084FC', size: 3.4 });
      iso.drawFigureTag('FIG. 04 \u00B7 PCIe 6.0 FABRIC', cut);
    },

    'cxl-pooling': function (ctx, w, h, t, cut, showLabels) {
      var iso = createAutoFitIso(ctx, w, h, { x0: 0, x1: 9.4, y0: 0, y1: 7.4, z0: 0, z1: 2.5 }, showLabels);
      iso.slab(0, 0, 0, 9.4, 7.4, 0.24, PALETTES.chassis);
      var pz = 0.24;
      iso.box(0.55, 0.7, pz, 2.35, 1.85, 0.65, PALETTES.cobalt, { bevel: true });
      iso.box(0.55, 3.25, pz, 2.35, 1.85, 0.65, PALETTES.emerald, { bevel: true });
      iso.box(3.8, 2.0, pz, 2.15, 2.25, 0.68, PALETTES.amber, { bevel: true });
      iso.cutBox(6.65, 1.45, pz, 2.35, 3.85, 1.5, cut * 1.3, cut * 2.2, PALETTES.darkMetal, { cutRim: '#14B8A6' });
      for (var b = 0; b < 6; b++) {
        iso.box(6.9, 1.7 + b * 0.56, pz + 0.15, 1.85, 0.34, 1.15, b < 3 ? PALETTES.teal : PALETTES.emerald, { lineWidth: 0.8 });
      }
      iso.box(3.55, 5.25, pz, 2.55, 1.65, 0.55, PALETTES.cyan, { bevel: true });
      var pMem = [[2.85, 1.6, pz + 0.35], [4.8, 3.0, pz + 0.35], [6.7, 2.6, pz + 0.6]];
      var pCac = [[2.85, 4.1, pz + 0.35], [4.8, 3.4, pz + 0.35], [4.8, 5.25, pz + 0.35]];
      iso.trace3D(pMem, '#14B8A6', 2.4, { highlightCore: true });
      iso.trace3D(pCac, '#0EA5E9', 2.4, { highlightCore: true });
      iso.packets3D(pMem, t, { count: 2, speed: 0.32, color: '#14B8A6', size: 3.6 });
      iso.packets3D(pCac, t, { count: 2, speed: 0.34, color: '#38BDF8', size: 3.6 });
      iso.drawFigureTag('FIG. 05 \u00B7 CXL 3.1 POOLING', cut);
    },

    'memory-hierarchy': function (ctx, w, h, t, cut, showLabels) {
      var expandZ = cut * 0.25;
      var iso = createAutoFitIso(ctx, w, h, { x0: 0.5, x1: 8.0, y0: 0.3, y1: 7.7, z0: 0, z1: 5.2 + expandZ * 5 }, showLabels);
      var tiers = [
        { w: 7.4, pal: PALETTES.crimson },
        { w: 6.2, pal: PALETTES.terracotta },
        { w: 5.1, pal: PALETTES.amber },
        { w: 4.0, pal: PALETTES.teal },
        { w: 2.9, pal: PALETTES.cyan },
        { w: 1.8, pal: PALETTES.cobalt }
      ];
      var curZ = 0;
      for (var i = 0; i < tiers.length; i++) {
        var tw = tiers[i].w;
        iso.cutBox(4.2 - tw * 0.5, 4.0 - tw * 0.5, curZ, tw, tw, 0.8, cut * tw * 0.32, cut * tw * 0.32, tiers[i].pal, { cutRim: '#FFFFFF' });
        curZ += 0.8 + expandZ;
      }
      iso.packets3D([[4.4, 4.2, 0.4], [4.4, 4.2, curZ - 0.2]], t, { count: 2, speed: 0.32, color: '#38BDF8', size: 3.6 });
      iso.drawFigureTag('FIG. 06 \u00B7 MEMORY HIERARCHY', cut);
    },

    'tcg-security': function (ctx, w, h, t, cut, showLabels) {
      var iso = createAutoFitIso(ctx, w, h, { x0: 0.2, x1: 8.6, y0: 0.2, y1: 7.0, z0: 0, z1: 5.2 }, showLabels);
      iso.slab(0.2, 0.2, 0, 8.4, 6.8, 0.3, PALETTES.violetSoft);
      var pz = 0.3;
      iso.box(0.85, 3.2, pz, 2.8, 2.6, 0.65, PALETTES.violet, { bevel: true });
      iso.cutawayLid(0.75, 3.1, pz + 0.72, 3.0, 2.8, 0.38, PALETTES.violet, cut, { liftZ: 0.9 });
      var steps = [
        { x: 1.2, y: 0.85, z: 0.65, pal: PALETTES.amber },
        { x: 3.1, y: 1.1,  z: 1.65, pal: PALETTES.violet },
        { x: 5.0, y: 1.6,  z: 2.75, pal: PALETTES.emerald },
        { x: 6.2, y: 3.7,  z: 3.9,  pal: PALETTES.crimson }
      ];
      var chain = [[2.25, 4.4, pz + 0.7]];
      for (var i = 0; i < steps.length; i++) {
        iso.box(steps[i].x, steps[i].y, steps[i].z, 1.8, 1.6, 0.5, steps[i].pal, { bevel: true });
        chain.push([steps[i].x + 0.9, steps[i].y + 0.8, steps[i].z + 0.5]);
      }
      iso.trace3D(chain, '#F59E0B', 2.4, { highlightCore: true });
      iso.packets3D(chain, t, { count: 2, speed: 0.28, color: '#FBBF24', size: 3.8 });
      iso.drawFigureTag('FIG. 08 \u00B7 TCG SECURITY', cut);
    },

    'mmu-tlb': function (ctx, w, h, t, cut, showLabels) {
      var iso = createAutoFitIso(ctx, w, h, { x0: 0, x1: 9.4, y0: 0, y1: 7.4, z0: 0, z1: 3.4 }, showLabels);
      iso.slab(0, 0, 0, 9.4, 7.4, 0.24, PALETTES.chassis);
      var pz = 0.24;
      iso.box(0.55, 0.75, pz + 0.4, 3.1, 1.05, 0.44, PALETTES.cobalt, { bevel: true });
      iso.box(1.0, 2.65, pz, 2.75, 2.25, 0.56, PALETTES.emerald, { bevel: true });
      iso.box(4.25, 2.95, pz, 1.3, 1.45, 0.58, PALETTES.amber, { bevel: true });
      for (var lv = 0; lv < 4; lv++) {
        iso.box(6.5, 1.1 + lv * 0.68, pz + 0.35 + (3 - lv) * (0.45 + cut * 0.22), 1.9, 1.25, 0.28, lv === 3 ? PALETTES.teal : PALETTES.amber, { bevel: true });
      }
      iso.box(2.6, 5.65, pz + 0.15, 3.3, 1.1, 0.46, PALETTES.teal, { bevel: true });
      var hitP = [[2.1, 1.8, pz + 0.65], [2.4, 3.8, pz + 0.55], [3.6, 6.2, pz + 0.4]];
      iso.trace3D(hitP, '#10B981', 2.6, { highlightCore: true });
      iso.packets3D(hitP, t, { count: 2, speed: 0.38, color: '#10B981', size: 3.6 });
      iso.drawFigureTag('FIG. 11 \u00B7 MMU & TLB', cut);
    },

    'os-kernel': function (ctx, w, h, t, cut, showLabels) {
      var zGap = 0.8 + cut * 0.85;
      var iso = createAutoFitIso(ctx, w, h, { x0: 0.3, x1: 8.3, y0: 0.3, y1: 7.3, z0: 0, z1: 3.2 + zGap * 2 }, showLabels);
      var zHW = 0, zKern = 0.95 + zGap, zUser = zKern + 1.45 + zGap;
      iso.slab(0.3, 0.3, zHW, 8.0, 7.0, 0.28, PALETTES.pcbSlate);
      iso.slab(0.3, 0.3, zKern, 8.0, 7.0, 0.28, PALETTES.emeraldSoft);
      iso.box(0.8, 0.9, zKern + 0.28, 2.2, 2.3, 0.56, PALETTES.emerald, { bevel: true });
      iso.box(3.3, 0.9, zKern + 0.28, 2.1, 2.3, 0.56, PALETTES.teal, { bevel: true });
      iso.box(5.7, 0.9, zKern + 0.28, 2.1, 2.3, 0.56, PALETTES.cyan, { bevel: true });
      iso.box(0.8, 3.85, zKern + 0.28, 3.2, 2.2, 0.56, PALETTES.violet, { bevel: true });
      iso.box(4.4, 3.85, zKern + 0.28, 3.4, 2.2, 0.56, PALETTES.crimson, { bevel: true });
      iso.slab(0.65, 0.65, zUser, 7.3, 6.3, 0.22, PALETTES.cobaltSoft);
      iso.box(1.15, 1.35, zUser + 0.22, 6.3, 3.8, 0.54, PALETTES.cobalt, { bevel: true });
      var st = [[4.3, 3.2, zUser + 0.5], [4.3, 3.2, zKern + 0.5], [4.3, 3.2, zHW + 0.4]];
      iso.trace3D(st, '#10B981', 2.4, { highlightCore: true });
      iso.packets3D(st, t, { count: 2, speed: 0.32, color: '#34D399', size: 3.8 });
      iso.drawFigureTag('FIG. 17 \u00B7 OS KERNEL RING 0', cut);
    }
  };

  /* ------------------------------------------------------------------------
   * Module Canvas Factory (CONTRACTS §4)
   * createModuleCanvas(canvas, id, { cutaway, animate, speed, labels, onStep })
   * ------------------------------------------------------------------------ */
  function createModuleCanvas(canvas, entityId, options) {
    options = options || {};
    var cutaway = options.cutaway !== undefined ? clamp01(options.cutaway) : 0.72;
    var showLabels = options.labels !== false;
    var steps = MODULE_STEPS[entityId] || [];
    var currentStep = null; // null = overview
    var playing = false;
    var stepTimer = 0;
    var renderer = MODULE_RENDERERS[entityId] || MODULE_RENDERERS['cpu-internals'];

    function cloneSteps() {
      var out = [];
      for (var i = 0; i < steps.length; i++) {
        out.push({
          title: steps[i].title,
          text: steps[i].text,
          focus: steps[i].focus ? steps[i].focus.slice() : []
        });
      }
      return out;
    }

    function notifyStep() {
      if (typeof options.onStep === 'function') {
        var stepObj = currentStep !== null && steps[currentStep] ? {
          title: steps[currentStep].title,
          text: steps[currentStep].text,
          focus: steps[currentStep].focus ? steps[currentStep].focus.slice() : []
        } : null;
        options.onStep(currentStep, stepObj);
      }
    }

    function applyStep(idx, emit) {
      if (idx === null || idx === undefined || idx === '' || idx < 0 || !steps.length) {
        currentStep = null;
      } else {
        var n = parseInt(idx, 10);
        if (isNaN(n) || n < 0) currentStep = null;
        else currentStep = Math.max(0, Math.min(steps.length - 1, n));
      }
      stepTimer = 0;
      life.requestDraw();
      if (emit) notifyStep();
    }

    function onTick(dt, spd) {
      if (!playing || !steps.length) return;
      stepTimer += dt * spd;
      if (stepTimer >= STEP_DURATION_SEC) {
        stepTimer = 0;
        var next = currentStep === null ? 0 : (currentStep + 1) % steps.length;
        currentStep = next;
        notifyStep();
      }
    }

    function drawModule(ctx, w, h, t) {
      var stepObj = currentStep !== null ? steps[currentStep] : null;
      var stepCtx = makeStepCtx(stepObj);
      renderer(ctx, w, h, t, cutaway, showLabels, stepCtx);
    }

    var life = attachLifecycle(canvas, drawModule, {
      animate: options.animate !== false,
      speed: options.speed !== undefined ? options.speed : 1,
      onTick: onTick
    });

    return {
      setCutaway: function (val01) {
        cutaway = clamp01(val01);
        life.requestDraw();
      },
      setAnimate: function (bool) {
        life.setAnimate(bool);
      },
      setSpeed: function (x) {
        life.setSpeed(x);
      },
      setLabels: function (bool) {
        showLabels = !!bool;
        life.requestDraw();
      },
      setStep: function (idxOrNull) {
        applyStep(idxOrNull, true);
      },
      getSteps: function () {
        return cloneSteps();
      },
      play: function () {
        if (!steps.length) return;
        playing = true;
        stepTimer = 0;
        life.setForceTick(true);
        if (currentStep === null) {
          currentStep = 0;
          life.requestDraw();
          notifyStep();
        }
      },
      pause: function () {
        playing = false;
        life.setForceTick(false);
      },
      isPlaying: function () {
        return playing;
      },
      resize: function () {
        life.resize();
      },
      destroy: function () {
        playing = false;
        life.destroy();
      }
    };
  }

  function hasLive(id) {
    return !!LIVE_SET[id];
  }

  /* ------------------------------------------------------------------------
   * Expose Public Global Engine API (CONTRACTS §4)
   * ------------------------------------------------------------------------ */
  global.ISO_ENGINE = {
    createHeroExplorer: createHeroExplorer,
    createModuleCanvas: createModuleCanvas,
    hasLive: hasLive,
    LIVE_IDS: LIVE_IDS.slice(),
    MODULE_IDS: Object.keys(MODULE_RENDERERS),
    PALETTES: PALETTES
  };

})(window);
