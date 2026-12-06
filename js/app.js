/* ==========================================================================
   ISOMETRIC COMPUTING ARCHITECTURE ATLAS (v2) — Application Controller
   Classic Vanilla JS (No build step · HTTP + file:// compatible)
   Integrates:
     - window.ATLAS_DATA
     - window.ATLAS_VISUALS / ATLAS_VIEW_LABELS / ATLAS_KIND_LABELS
     - window.ATLAS_ANNOTATE / window.ATLAS_LABELS
     - window.ATLAS_DIAGRAM_ENGINE / window.ATLAS_DIAGRAMS
     - window.ISO_ENGINE (v1 & v2 defensive compatibility)
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     APPLICATION STATE
     ------------------------------------------------------------------------ */
  const state = {
    activeLayer: 'all',
    activeField: 'all',
    searchQuery: '',
    globalView: 'recommended',    // 'recommended' | '3d' | 'diagram' | 'live3d'
    cardViewOverride: new Map(),  // entityId -> '3d' | 'diagram' | 'live3d'
    cardLabelMode: new Map(),     // entityId -> 'full' | 'pins' | 'off'
    cardCutaway: new Map(),       // entityId -> 0..1
    cardLiveLabels: new Map(),    // entityId -> boolean
    cardSpeed: new Map(),         // entityId -> 0.5 | 1 | 1.5
    failedImages: new Set(),
    auditCollapsed: false,

    heroExplode: 0.62,
    heroCutaway: 0.72,
    heroPath: 'all',
    heroAnimate: true,
    heroSpeed: 1,

    modalEntityId: null,
    modalView: '3d',
    modalLabelMode: 'full',
    modalCutaway: 0.72,
    modalLiveLabels: true,
    modalSpeed: 1
  };

  /* Data Indexes */
  let atlasData = null;
  const entityMap = new Map();
  const layerMap = new Map();
  const reverseConnMap = new Map();
  const searchIndexMap = new Map();
  let canonicalFields = [];

  /* Mounted Visual Controllers */
  let heroController = null;
  let heroResizeObserver = null;
  const cardInstances = new Map();  // entityId -> { view, annoCtl, diagCtl, isoCtl, ro, wtState }
  let modalInstance = null;         // { entityId, view, annoCtl, diagCtl, isoCtl, ro, wtState }

  /* Single-Active Walkthrough Coordinator */
  let activeWalkthrough = null;     // { key, pause }

  /* UI Helpers */
  const heroPointer = { x: 0, y: 0, active: false };
  let toastTimer = null;
  let highlightTimer = null;
  let lastFocusedElement = null;

  /* DOM Cache */
  const dom = {};

  /* ------------------------------------------------------------------------
     UTILITY HELPERS
     ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRichText(value) {
    return escapeHtml(value).replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function sanitizeColor(color, fallback) {
    const safeFallback = fallback || '#2563EB';
    if (typeof color !== 'string') return safeFallback;
    const trimmed = color.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed) || /^rgba?\([0-9.,\s%]+\)$/.test(trimmed)) {
      return trimmed;
    }
    return safeFallback;
  }

  function formatPlateNumber(num) {
    if (num === null || num === undefined) return '00';
    const str = String(num).replace(/^#/, '').trim();
    return /^\d+$/.test(str) ? str.padStart(2, '0') : str;
  }

  function syncSliderVisual(inputEl) {
    if (!inputEl) return;
    const min = Number(inputEl.min || 0);
    const max = Number(inputEl.max || 100);
    const val = Number(inputEl.value || 0);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    inputEl.style.setProperty('--slider-pct', pct.toFixed(1) + '%');
  }

  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      dom.toast.hidden = true;
    }, 2800);
  }

  function getLayerColor(layerId) {
    const layer = layerMap.get(layerId);
    return sanitizeColor(layer && layer.color, '#2563EB');
  }

  function getLayerCode(layerId) {
    const layer = layerMap.get(layerId);
    return (layer && layer.code) ? layer.code : String(layerId || '').toUpperCase();
  }

  function getPauseIconSvg() {
    return '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2.5" width="3.5" height="11" rx="0.8"/><rect x="9.5" y="2.5" width="3.5" height="11" rx="0.8"/></svg>';
  }

  function getPlayIconSvg() {
    return '<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor"><polygon points="4,2.5 13.5,8 4,13.5"/></svg>';
  }

  /* ------------------------------------------------------------------------
     VISUAL AUDIT CONTRACT HELPERS (Defensive against missing scripts)
     ------------------------------------------------------------------------ */
  function getVisualConfig(entityId) {
    const map = window.ATLAS_VISUALS;
    if (map && map[entityId]) {
      const cfg = map[entityId];
      const views = Array.isArray(cfg.views) && cfg.views.length ? cfg.views.slice() : ['diagram'];
      return {
        kind: cfg.kind || 'concept',
        primary: cfg.primary || views[0],
        views: views,
        artRole: cfg.artRole || 'illustrative',
        rationale: cfg.rationale || ''
      };
    }
    const entity = entityMap.get(entityId);
    if (entity && !entity.imagePath) {
      return {
        kind: 'concept',
        primary: 'diagram',
        views: ['diagram'],
        artRole: 'illustrative',
        rationale: 'Protocol, topology, or workload architecture represented as an animated block diagram.'
      };
    }
    return {
      kind: 'hardware',
      primary: '3d',
      views: ['3d', 'live3d', 'diagram'],
      artRole: 'hardware',
      rationale: 'Physical computing subsystem cutaway.'
    };
  }

  function getViewTabLabel(view, config) {
    const labels = window.ATLAS_VIEW_LABELS || {};
    if (view === '3d') {
      const map3d = labels['3d'];
      if (map3d && typeof map3d === 'object') {
        return map3d[config.artRole] || map3d.hardware || '3D Cutaway';
      }
      if (config.artRole === 'physical-view') return 'Physical View';
      if (config.artRole === 'illustrative') return 'Concept Art';
      return '3D Cutaway';
    }
    if (view === 'diagram') return labels.diagram || 'Block Diagram';
    if (view === 'live3d') return labels.live3d || 'Live 3D';
    return String(view).toUpperCase();
  }

  function getKindInfo(kind) {
    const map = window.ATLAS_KIND_LABELS || {};
    if (map[kind]) return map[kind];
    if (kind === 'hybrid') return { label: 'Hardware + Protocol', note: 'Diagram primary · physical view kept' };
    if (kind === 'concept') return { label: 'Concept / Software', note: 'Block diagram primary' };
    return { label: 'Hardware', note: '3D cutaway primary' };
  }

  function getCardActiveView(entityId) {
    const cfg = getVisualConfig(entityId);
    if (state.cardViewOverride.has(entityId)) {
      const override = state.cardViewOverride.get(entityId);
      if (cfg.views.indexOf(override) !== -1) return override;
    }
    if (state.globalView === 'recommended') return cfg.primary;
    if (cfg.views.indexOf(state.globalView) !== -1) return state.globalView;
    return cfg.primary;
  }

  function getCardLabelMode(entityId) {
    return state.cardLabelMode.has(entityId) ? state.cardLabelMode.get(entityId) : 'full';
  }

  function getCardCutaway(entityId) {
    return state.cardCutaway.has(entityId) ? state.cardCutaway.get(entityId) : 0.72;
  }

  function getCardLiveLabels(entityId) {
    return state.cardLiveLabels.has(entityId) ? state.cardLiveLabels.get(entityId) : true;
  }

  function getCardSpeed(entityId) {
    return state.cardSpeed.has(entityId) ? state.cardSpeed.get(entityId) : 1;
  }

  function hasAnnotationsFor(entityId) {
    return !!(window.ATLAS_ANNOTATE && typeof window.ATLAS_ANNOTATE.has === 'function' && window.ATLAS_ANNOTATE.has(entityId));
  }

  function hasDiagramFor(entityId) {
    return !!(window.ATLAS_DIAGRAM_ENGINE && typeof window.ATLAS_DIAGRAM_ENGINE.mount === 'function' &&
      typeof window.ATLAS_DIAGRAM_ENGINE.has === 'function' && window.ATLAS_DIAGRAM_ENGINE.has(entityId));
  }

  function hasLive3DFor(entityId) {
    if (!window.ISO_ENGINE || typeof window.ISO_ENGINE.createModuleCanvas !== 'function') return false;
    if (typeof window.ISO_ENGINE.hasLive === 'function') {
      return window.ISO_ENGINE.hasLive(entityId);
    }
    const cfg = getVisualConfig(entityId);
    return cfg.views.indexOf('live3d') !== -1;
  }

  /* ------------------------------------------------------------------------
     SINGLE-ACTIVE WALKTHROUGH PLAYBACK COORDINATOR
     ------------------------------------------------------------------------ */
  function claimWalkthroughPlayback(key, pauseFn) {
    if (activeWalkthrough && activeWalkthrough.key !== key) {
      try {
        activeWalkthrough.pause();
      } catch (err) {
        console.warn('[Atlas] Error pausing previous walkthrough:', err);
      }
    }
    activeWalkthrough = { key: key, pause: pauseFn };
  }

  function releaseWalkthroughPlayback(key) {
    if (activeWalkthrough && activeWalkthrough.key === key) {
      activeWalkthrough = null;
    }
  }

  function pauseAllWalkthroughs() {
    if (!activeWalkthrough) return;
    const prev = activeWalkthrough;
    activeWalkthrough = null;
    try {
      prev.pause();
    } catch (err) {
      console.warn('[Atlas] Error pausing walkthrough:', err);
    }
  }

  /* ------------------------------------------------------------------------
     DATA INDEXING & SEARCH MATCHING
     ------------------------------------------------------------------------ */
  function buildDataIndexes() {
    entityMap.clear();
    layerMap.clear();
    reverseConnMap.clear();
    searchIndexMap.clear();

    const layers = Array.isArray(atlasData.layers) ? atlasData.layers : [];
    layers.forEach(function (layer) {
      if (layer && layer.id) layerMap.set(layer.id, layer);
    });

    const entities = Array.isArray(atlasData.entities) ? atlasData.entities : [];
    const fieldSet = new Set(Array.isArray(atlasData.fields) ? atlasData.fields : []);

    entities.forEach(function (entity) {
      if (!entity || !entity.id) return;
      entityMap.set(entity.id, entity);
      reverseConnMap.set(entity.id, []);
      if (Array.isArray(entity.fields)) {
        entity.fields.forEach(function (f) { if (f) fieldSet.add(f); });
      }
    });

    canonicalFields = Array.from(fieldSet);

    entities.forEach(function (entity) {
      if (!entity || !entity.id) return;

      if (Array.isArray(entity.connections)) {
        entity.connections.forEach(function (conn) {
          if (!conn || !conn.targetId) return;
          if (!reverseConnMap.has(conn.targetId)) reverseConnMap.set(conn.targetId, []);
          reverseConnMap.get(conn.targetId).push({
            sourceId: entity.id,
            relation: conn.relation || 'interfaces with'
          });
        });
      }

      const layer = layerMap.get(entity.layer);
      const vis = getVisualConfig(entity.id);
      const kindInfo = getKindInfo(vis.kind);
      const chunks = [
        entity.id,
        formatPlateNumber(entity.number),
        '#' + formatPlateNumber(entity.number),
        entity.layer,
        layer ? layer.code : '',
        layer ? layer.name : '',
        entity.category,
        entity.acronym,
        entity.title,
        entity.subtitle,
        vis.kind,
        kindInfo.label,
        vis.rationale,
        Array.isArray(entity.aliases) ? entity.aliases.join(' ') : (entity.aliases || ''),
        entity.whatItDoes,
        entity.example,
        Array.isArray(entity.fields) ? entity.fields.join(' ') : ''
      ];

      if (Array.isArray(entity.specs)) {
        entity.specs.forEach(function (s) { if (s) chunks.push(s.label, s.value); });
      }
      if (Array.isArray(entity.submodules)) {
        entity.submodules.forEach(function (sub) { if (sub) chunks.push(sub.name, sub.role); });
      }
      if (Array.isArray(entity.connections)) {
        entity.connections.forEach(function (conn) {
          if (!conn) return;
          const target = entityMap.get(conn.targetId);
          chunks.push(conn.targetId, conn.relation);
          if (target) chunks.push(target.title, target.acronym);
        });
      }

      let combined = chunks.filter(Boolean).join(' ').toLowerCase();
      if (combined.indexOf('onfi') !== -1 && combined.indexOf('ofni') === -1) combined += ' ofni';
      else if (combined.indexOf('ofni') !== -1 && combined.indexOf('onfi') === -1) combined += ' onfi';
      searchIndexMap.set(entity.id, combined);
    });
  }

  function entityMatchesQuery(entity, query) {
    const trimmed = (query || '').trim().toLowerCase();
    if (!trimmed) return true;
    const haystack = searchIndexMap.get(entity.id) || '';
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    return tokens.every(function (token) {
      if (haystack.indexOf(token) !== -1) return true;
      if (token === 'ofni' && haystack.indexOf('onfi') !== -1) return true;
      if (token === 'onfi' && haystack.indexOf('ofni') !== -1) return true;
      return false;
    });
  }

  function getFilteredEntities(options) {
    const opts = options || {};
    const layerFilter = opts.ignoreLayer ? 'all' : state.activeLayer;
    const fieldFilter = opts.ignoreField ? 'all' : state.activeField;
    const query = opts.ignoreSearch ? '' : state.searchQuery;

    return atlasData.entities.filter(function (entity) {
      if (layerFilter !== 'all' && entity.layer !== layerFilter) return false;
      if (fieldFilter !== 'all') {
        if (!Array.isArray(entity.fields) || entity.fields.indexOf(fieldFilter) === -1) return false;
      }
      return entityMatchesQuery(entity, query);
    });
  }

  /* ------------------------------------------------------------------------
     HEADER, MASTHEAD & LAYER NAVIGATION
     ------------------------------------------------------------------------ */
  function getCompactNavLayerLabel(layer) {
    if (!layer) return '';
    const shortMap = {
      'high-level': 'High-Level',
      'lower-level': 'Lower-Level',
      'per-module': 'Modules',
      'nvme-topologies': 'NVMe',
      'ai-workloads': 'AI'
    };
    const suffix = shortMap[layer.id] || layer.shortName || layer.name || '';
    return (layer.code ? (layer.code + ' ') : '') + suffix;
  }

  function hydrateStaticMeta() {
    const meta = atlasData.meta || {};
    const layers = Array.isArray(atlasData.layers) ? atlasData.layers : [];
    const total = atlasData.entities.length;
    const firstCode = layers[0] ? layers[0].code : 'L1';
    const lastCode = layers.length ? layers[layers.length - 1].code : 'L3';

    if (meta.title && dom.atlasTitle) dom.atlasTitle.textContent = meta.title;
    if (meta.subtitle && dom.atlasSubtitle) dom.atlasSubtitle.textContent = meta.subtitle;
    if (dom.headerEdition) {
      dom.headerEdition.textContent = firstCode + ' \u2192 ' + lastCode + ' \u00B7 ' + total + ' MODULES';
    }
    if (meta.edition && dom.heroEditionMeta) {
      dom.heroEditionMeta.textContent = meta.edition.toUpperCase() + ' \u00B7 ' + firstCode + '\u2013' + lastCode + ' \u00B7 ' + total + ' MODULES';
    }

    /* Rebuild header layer nav dynamically from atlasData.layers (supports L1-L3 and L1-L5 cleanly) */
    if (dom.headerLayerNav) {
      const layerPillsHtml = layers.map(function (layer) {
        const count = atlasData.entities.filter(function (e) { return e.layer === layer.id; }).length;
        const color = sanitizeColor(layer.color, '#2563EB');
        return (
          '<button type="button" class="nav-pill" data-layer-nav="' + escapeHtml(layer.id) + '" title="' + escapeHtml(layer.name || '') + '">' +
            '<span class="layer-dot" style="--dot-color:' + color + '" aria-hidden="true"></span>' +
            escapeHtml(getCompactNavLayerLabel(layer)) + ' ' +
            '<span class="pill-count" id="nav-count-' + escapeHtml(layer.id) + '">' + count + '</span>' +
          '</button>'
        );
      }).join('');

      dom.headerLayerNav.innerHTML =
        '<button type="button" class="nav-pill" data-nav-action="overview">Overview</button>' +
        '<button type="button" class="nav-pill" data-nav-action="audit">Audit</button>' +
        '<button type="button" class="nav-pill is-active" data-layer-nav="all">' +
          'All <span class="pill-count" id="nav-count-all">' + total + '</span>' +
        '</button>' +
        layerPillsHtml;
    }

    if (dom.heroLayerIndex) {
      dom.heroLayerIndex.innerHTML = layers.map(function (layer) {
        const count = atlasData.entities.filter(function (e) { return e.layer === layer.id; }).length;
        const color = sanitizeColor(layer.color, '#2563EB');
        return (
          '<button type="button" class="hero-layer-chip" data-jump-layer="' + escapeHtml(layer.id) + '" style="--chip-color:' + color + '">' +
            '<span class="hero-layer-chip-left">' +
              '<span class="hero-layer-code">' + escapeHtml(layer.code) + '</span>' +
              '<span class="hero-layer-name">' + escapeHtml(layer.shortName || layer.name) + '</span>' +
            '</span>' +
            '<span class="hero-layer-count">' + count + ' plates &rarr;</span>' +
          '</button>'
        );
      }).join('');
    }
  }

  function updateHeaderNavUI() {
    document.querySelectorAll('#header-layer-nav [data-layer-nav]').forEach(function (btn) {
      const active = btn.getAttribute('data-layer-nav') === state.activeLayer;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function updateGlobalViewUI() {
    document.querySelectorAll('[data-global-view]').forEach(function (btn) {
      const active = btn.getAttribute('data-global-view') === state.globalView;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setLayerFilter(layerId, shouldScroll) {
    state.activeLayer = layerId || 'all';
    updateHeaderNavUI();
    renderFieldFilterPills();
    renderGallery();

    if (shouldScroll) {
      const target = layerId === 'all'
        ? document.getElementById('atlas-gallery-section')
        : (document.getElementById('layer-' + layerId) || document.getElementById('atlas-gallery-section'));
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setGlobalView(view, silent) {
    const valid = ['recommended', '3d', 'diagram', 'live3d'];
    if (valid.indexOf(view) === -1) return;
    pauseAllWalkthroughs();
    state.globalView = view;
    state.cardViewOverride.clear();
    updateGlobalViewUI();

    /* Update all currently rendered cards in place cleanly */
    const cards = dom.gallery ? dom.gallery.querySelectorAll('.entity-card') : [];
    cards.forEach(function (cardEl) {
      const entityId = cardEl.getAttribute('data-entity-id');
      if (entityId) switchCardVisual(cardEl, entityId, getCardActiveView(entityId), { scroll: false });
    });
    updateGridRowSpans();

    if (!silent) {
      const total = atlasData.entities.length;
      const hasDiagramOnly = atlasData.entities.some(function (e) {
        return getVisualConfig(e.id).views.indexOf('3d') === -1;
      });
      const msgMap = {
        recommended: 'Showing recommended figures (3D for hardware, Block Diagrams for protocols, topologies & AI workloads)',
        '3d': hasDiagramOnly
          ? 'Switched 3D-capable modules to labeled 3D view (diagram-only modules kept on Block Diagram)'
          : 'Switched all modules to labeled 3D artwork view',
        diagram: 'Switched all ' + total + ' modules to full-width Block Diagram walkthroughs',
        live3d: 'Switched hardware modules to full-width Live 3D walkthroughs'
      };
      showToast(msgMap[view] || 'Updated global figure mode');
    }
  }

  function bindHeaderEvents() {
    if (dom.headerLayerNav) {
      dom.headerLayerNav.addEventListener('click', function (evt) {
        const actionBtn = evt.target.closest('[data-nav-action]');
        if (actionBtn) {
          const action = actionBtn.getAttribute('data-nav-action');
          const el = action === 'audit'
            ? document.getElementById('figure-audit')
            : document.getElementById('hero-explorer');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        const layerBtn = evt.target.closest('[data-layer-nav]');
        if (layerBtn) {
          setLayerFilter(layerBtn.getAttribute('data-layer-nav'), true);
        }
      });
    }

    if (dom.heroLayerIndex) {
      dom.heroLayerIndex.addEventListener('click', function (evt) {
        const chip = evt.target.closest('[data-jump-layer]');
        if (chip) setLayerFilter(chip.getAttribute('data-jump-layer'), true);
      });
    }

    document.querySelectorAll('[data-global-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setGlobalView(btn.getAttribute('data-global-view'), false);
      });
    });
  }

  /* ------------------------------------------------------------------------
     SECTION 1: HERO ISOMETRIC 5-LAYER EXPLORER (With Speed Control)
     ------------------------------------------------------------------------ */
  function updateHeroCoordReadout() {
    if (!dom.heroCoordReadout) return;
    const expPct = Math.round(state.heroExplode * 100);
    const cutPct = Math.round(state.heroCutaway * 100);
    dom.heroCoordReadout.textContent =
      'ISO 30\u00B0 \u00B7 EXP ' + expPct + '% \u00B7 CUT ' + cutPct + '% \u00B7 ' + state.heroSpeed + '\u00D7';
  }

  function updateHeroSpeedUI() {
    if (!dom.heroSpeedPills) return;
    dom.heroSpeedPills.querySelectorAll('[data-hero-speed]').forEach(function (btn) {
      const spd = Number(btn.getAttribute('data-hero-speed'));
      const active = spd === state.heroSpeed;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderSignalPathControls() {
    const paths = Array.isArray(atlasData.signalPaths) ? atlasData.signalPaths : [];
    if (dom.signalPathPills) {
      dom.signalPathPills.innerHTML = paths.map(function (path) {
        const isActive = path.id === state.heroPath;
        return (
          '<button type="button" class="signal-pill' + (isActive ? ' is-active' : '') + '" ' +
            'role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" ' +
            'data-signal-path="' + escapeHtml(path.id) + '">' +
            '<span class="signal-dot" aria-hidden="true"></span>' +
            '<span>' + escapeHtml(path.name) + '</span>' +
          '</button>'
        );
      }).join('');
    }
    renderSignalPathTelemetry();
  }

  function renderSignalPathTelemetry() {
    if (!dom.signalPathTelemetry) return;
    const paths = Array.isArray(atlasData.signalPaths) ? atlasData.signalPaths : [];
    const activePath = paths.find(function (p) { return p.id === state.heroPath; }) || paths[0];
    if (!activePath) {
      dom.signalPathTelemetry.hidden = true;
      return;
    }

    dom.signalPathTelemetry.hidden = false;
    const pathEntities = Array.isArray(activePath.entities) ? activePath.entities : [];
    const nodesHtml = pathEntities
      .map(function (id) { return entityMap.get(id); })
      .filter(Boolean)
      .map(function (ent, idx, arr) {
        const arrow = idx < arr.length - 1 ? '<span class="signal-node-arrow" aria-hidden="true">&rarr;</span>' : '';
        return (
          '<button type="button" class="signal-node-jump" data-jump-entity="' + escapeHtml(ent.id) + '" title="Jump to ' + escapeHtml(ent.title) + '">' +
            escapeHtml(ent.acronym || ent.title) +
          '</button>' + arrow
        );
      })
      .join('');

    dom.signalPathTelemetry.innerHTML =
      '<p class="signal-path-desc"><strong>' + escapeHtml(activePath.name) + ':</strong> ' + escapeHtml(activePath.description || '') + '</p>' +
      (nodesHtml ? '<div class="signal-path-nodes" aria-label="Entities in active signal path">' + nodesHtml + '</div>' : '');
  }

  function positionHeroHud(rawX, rawY) {
    if (!dom.heroHoverHud || !dom.heroCanvasStage) return;
    const stageRect = dom.heroCanvasStage.getBoundingClientRect();
    const hudWidth = dom.heroHoverHud.offsetWidth || 288;
    const hudHeight = dom.heroHoverHud.offsetHeight || 136;

    const anchorX = Number.isFinite(rawX) ? rawX : (heroPointer.active ? heroPointer.x : stageRect.width * 0.5);
    const anchorY = Number.isFinite(rawY) ? rawY : (heroPointer.active ? heroPointer.y : stageRect.height * 0.35);

    const pad = 14;
    const offset = 18;
    let left = anchorX + offset;
    let top = anchorY - hudHeight * 0.45;

    if (left + hudWidth + pad > stageRect.width) left = anchorX - hudWidth - offset;
    if (left < pad) left = pad;
    if (top + hudHeight + pad > stageRect.height) top = stageRect.height - hudHeight - pad;
    if (top < pad) top = pad;

    dom.heroHoverHud.style.transform = 'translate3d(' + Math.round(left) + 'px, ' + Math.round(top) + 'px, 0)';
  }

  function handleHeroHover(info) {
    if (!dom.heroHoverHud || !dom.heroCanvas) return;
    if (!info) {
      dom.heroHoverHud.hidden = true;
      dom.heroCanvas.style.cursor = 'default';
      return;
    }

    const candidateId = typeof info === 'string' ? info : (info.entityId || info.id || null);
    const matchedEntity = candidateId ? entityMap.get(candidateId) : null;
    const layerId = matchedEntity ? matchedEntity.layer : (info.layer || '');
    const layer = layerMap.get(layerId);
    const accent = sanitizeColor(
      (matchedEntity && matchedEntity.accentColor) || info.color || (layer && layer.color),
      '#2563EB'
    );

    const stratumText = info.stratum
      || (layer ? (layer.code + ' \u00B7 ' + (layer.shortName || layer.name)) : (matchedEntity ? matchedEntity.category : 'ARCHITECTURE STRATUM'));
    const acronymText = (matchedEntity && matchedEntity.acronym)
      || info.acronym
      || (matchedEntity ? '#' + formatPlateNumber(matchedEntity.number) : 'ISO');
    const titleText = (matchedEntity && matchedEntity.title) || info.title || info.name || 'Computing Module';
    const summaryText = info.summary
      || info.description
      || (matchedEntity && (matchedEntity.subtitle || matchedEntity.whatItDoes))
      || 'Click to inspect architectural module plate.';

    dom.heroHoverHud.style.setProperty('--hud-accent', accent);
    dom.hudStratum.textContent = stratumText;
    dom.hudAcronym.textContent = acronymText;
    dom.hudTitle.textContent = titleText;
    dom.hudSummary.textContent = summaryText.length > 148 ? summaryText.slice(0, 145).trim() + '\u2026' : summaryText;

    dom.heroHoverHud.hidden = false;
    dom.heroCanvas.style.cursor = 'pointer';

    const px = Number.isFinite(info.screenX) ? info.screenX : (Number.isFinite(info.x) ? info.x : NaN);
    const py = Number.isFinite(info.screenY) ? info.screenY : (Number.isFinite(info.y) ? info.y : NaN);
    positionHeroHud(px, py);
  }

  function handleHeroSelect(selection) {
    const entityId = typeof selection === 'string'
      ? selection
      : (selection && (selection.entityId || selection.id));
    if (entityId) navigateToEntity(entityId);
  }

  function updateHeroAnimateUI() {
    if (dom.heroAnimateBtn) {
      dom.heroAnimateBtn.classList.toggle('is-active', state.heroAnimate);
      dom.heroAnimateBtn.setAttribute('aria-pressed', state.heroAnimate ? 'true' : 'false');
    }
    if (dom.heroAnimateIcon) {
      dom.heroAnimateIcon.innerHTML = state.heroAnimate ? getPauseIconSvg() : getPlayIconSvg();
    }
    if (dom.heroAnimateText) {
      dom.heroAnimateText.textContent = state.heroAnimate ? 'Pause' : 'Play';
    }
    if (dom.heroLiveIndicator) {
      dom.heroLiveIndicator.classList.toggle('is-paused', !state.heroAnimate);
    }
    if (dom.heroLiveLabel) {
      dom.heroLiveLabel.textContent = state.heroAnimate ? 'LIVE SIGNAL FLOW' : 'PAUSED';
    }
  }

  function initHeroExplorer() {
    renderSignalPathControls();
    syncSliderVisual(dom.heroExplodeSlider);
    syncSliderVisual(dom.heroCutawaySlider);
    updateHeroSpeedUI();
    updateHeroCoordReadout();
    updateHeroAnimateUI();

    if (dom.heroCanvas) {
      dom.heroCanvas.addEventListener('pointermove', function (evt) {
        const rect = dom.heroCanvas.getBoundingClientRect();
        heroPointer.x = evt.clientX - rect.left;
        heroPointer.y = evt.clientY - rect.top;
        heroPointer.active = true;
        if (dom.heroHoverHud && !dom.heroHoverHud.hidden) {
          positionHeroHud(heroPointer.x, heroPointer.y);
        }
      });
      dom.heroCanvas.addEventListener('pointerleave', function () {
        heroPointer.active = false;
        handleHeroHover(null);
      });
    }

    if (dom.heroExplodeSlider) {
      dom.heroExplodeSlider.addEventListener('input', function () {
        const pct = Number(dom.heroExplodeSlider.value);
        state.heroExplode = pct / 100;
        dom.heroExplodeValue.textContent = pct + '%';
        syncSliderVisual(dom.heroExplodeSlider);
        updateHeroCoordReadout();
        if (heroController && typeof heroController.setExplode === 'function') {
          heroController.setExplode(state.heroExplode);
        }
      });
    }

    if (dom.heroCutawaySlider) {
      dom.heroCutawaySlider.addEventListener('input', function () {
        const pct = Number(dom.heroCutawaySlider.value);
        state.heroCutaway = pct / 100;
        dom.heroCutawayValue.textContent = pct + '%';
        syncSliderVisual(dom.heroCutawaySlider);
        updateHeroCoordReadout();
        if (heroController && typeof heroController.setCutaway === 'function') {
          heroController.setCutaway(state.heroCutaway);
        }
      });
    }

    if (dom.heroSpeedPills) {
      dom.heroSpeedPills.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-hero-speed]');
        if (!btn) return;
        const speed = Number(btn.getAttribute('data-hero-speed'));
        if (!Number.isFinite(speed)) return;
        state.heroSpeed = speed;
        updateHeroSpeedUI();
        updateHeroCoordReadout();
        if (heroController && typeof heroController.setSpeed === 'function') {
          heroController.setSpeed(speed);
        }
      });
    }

    if (dom.heroAnimateBtn) {
      dom.heroAnimateBtn.addEventListener('click', function () {
        state.heroAnimate = !state.heroAnimate;
        updateHeroAnimateUI();
        if (heroController && typeof heroController.setAnimate === 'function') {
          heroController.setAnimate(state.heroAnimate);
        }
      });
    }

    if (dom.heroResetBtn) {
      dom.heroResetBtn.addEventListener('click', function () {
        state.heroExplode = 0.62;
        state.heroCutaway = 0.72;
        state.heroPath = 'all';
        state.heroAnimate = true;
        state.heroSpeed = 1;

        if (dom.heroExplodeSlider) {
          dom.heroExplodeSlider.value = '62';
          dom.heroExplodeValue.textContent = '62%';
          syncSliderVisual(dom.heroExplodeSlider);
        }
        if (dom.heroCutawaySlider) {
          dom.heroCutawaySlider.value = '72';
          dom.heroCutawayValue.textContent = '72%';
          syncSliderVisual(dom.heroCutawaySlider);
        }

        updateHeroSpeedUI();
        updateHeroCoordReadout();
        updateHeroAnimateUI();
        renderSignalPathControls();

        if (heroController) {
          if (typeof heroController.setExplode === 'function') heroController.setExplode(0.62);
          if (typeof heroController.setCutaway === 'function') heroController.setCutaway(0.72);
          if (typeof heroController.setPath === 'function') heroController.setPath('all');
          if (typeof heroController.setSpeed === 'function') heroController.setSpeed(1);
          if (typeof heroController.setAnimate === 'function') heroController.setAnimate(true);
        }
      });
    }

    if (dom.signalPathPills) {
      dom.signalPathPills.addEventListener('click', function (evt) {
        const pill = evt.target.closest('[data-signal-path]');
        if (!pill) return;
        const pathId = pill.getAttribute('data-signal-path');
        state.heroPath = pathId;
        renderSignalPathControls();
        if (heroController && typeof heroController.setPath === 'function') {
          heroController.setPath(pathId);
        }
      });
    }

    if (dom.signalPathTelemetry) {
      dom.signalPathTelemetry.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-jump-entity]');
        if (btn) navigateToEntity(btn.getAttribute('data-jump-entity'));
      });
    }

    if (dom.heroCanvas && window.ISO_ENGINE && typeof window.ISO_ENGINE.createHeroExplorer === 'function') {
      try {
        heroController = window.ISO_ENGINE.createHeroExplorer(dom.heroCanvas, {
          onHover: handleHeroHover,
          onSelect: handleHeroSelect,
          speed: state.heroSpeed
        });
        if (heroController) {
          if (typeof heroController.setExplode === 'function') heroController.setExplode(state.heroExplode);
          if (typeof heroController.setCutaway === 'function') heroController.setCutaway(state.heroCutaway);
          if (typeof heroController.setPath === 'function') heroController.setPath(state.heroPath);
          if (typeof heroController.setSpeed === 'function') heroController.setSpeed(state.heroSpeed);
          if (typeof heroController.setAnimate === 'function') heroController.setAnimate(state.heroAnimate);
          if (typeof heroController.resize === 'function') heroController.resize();
        }
      } catch (err) {
        console.error('[Atlas] Failed to initialize ISO_ENGINE hero explorer:', err);
      }

      if (typeof ResizeObserver !== 'undefined' && dom.heroCanvasStage) {
        heroResizeObserver = new ResizeObserver(function () {
          if (heroController && typeof heroController.resize === 'function') {
            heroController.resize();
          }
        });
        heroResizeObserver.observe(dom.heroCanvasStage);
      }
    }
  }

  /* ------------------------------------------------------------------------
     SECTION 2: SEARCH & FIELD FILTER BAR
     ------------------------------------------------------------------------ */
  function renderFieldFilterPills() {
    if (!dom.fieldFilterPills) return;
    const baseMatches = getFilteredEntities({ ignoreField: true });
    const countsByField = new Map();
    canonicalFields.forEach(function (f) { countsByField.set(f, 0); });
    baseMatches.forEach(function (entity) {
      if (Array.isArray(entity.fields)) {
        entity.fields.forEach(function (f) {
          countsByField.set(f, (countsByField.get(f) || 0) + 1);
        });
      }
    });

    const allBtnHtml =
      '<button type="button" class="field-pill' + (state.activeField === 'all' ? ' is-active' : '') + '" ' +
        'data-field-filter="all" aria-pressed="' + (state.activeField === 'all' ? 'true' : 'false') + '">' +
        '<span>All Fields</span>' +
        '<span class="field-pill-count">' + baseMatches.length + '</span>' +
      '</button>';

    const fieldBtnsHtml = canonicalFields.map(function (field) {
      const count = countsByField.get(field) || 0;
      const isActive = state.activeField === field;
      const classes = ['field-pill'];
      if (isActive) classes.push('is-active');
      if (count === 0 && !isActive) classes.push('is-empty');
      return (
        '<button type="button" class="' + classes.join(' ') + '" ' +
          'data-field-filter="' + escapeHtml(field) + '" ' +
          'aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
          '<span>' + escapeHtml(field) + '</span>' +
          '<span class="field-pill-count">' + count + '</span>' +
        '</button>'
      );
    }).join('');

    dom.fieldFilterPills.innerHTML = allBtnHtml + fieldBtnsHtml;
  }

  function updateFilterStatusUI(visibleCount) {
    const total = atlasData.entities.length;
    if (dom.resultCounter) {
      dom.resultCounter.textContent = 'Showing ' + visibleCount + ' of ' + total + ' modules';
    }
    const hasActiveFilter =
      state.activeLayer !== 'all' ||
      state.activeField !== 'all' ||
      state.searchQuery.trim().length > 0;

    if (dom.resetFiltersBtn) dom.resetFiltersBtn.hidden = !hasActiveFilter;
    if (dom.searchClearBtn) dom.searchClearBtn.hidden = state.searchQuery.length === 0;
    if (dom.searchKbd) dom.searchKbd.hidden = state.searchQuery.length > 0;
  }

  function resetAllFilters(silent) {
    state.activeLayer = 'all';
    state.activeField = 'all';
    state.searchQuery = '';
    if (dom.searchInput) dom.searchInput.value = '';
    updateHeaderNavUI();
    renderFieldFilterPills();
    renderGallery();
    if (!silent) showToast('Filters cleared \u2014 showing all ' + atlasData.entities.length + ' modules');
  }

  function setFieldFilter(field, scrollToGallery) {
    state.activeField = field || 'all';
    renderFieldFilterPills();
    renderGallery();
    if (scrollToGallery && dom.gallerySection) {
      dom.gallerySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function bindFilterEvents() {
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', function () {
        state.searchQuery = dom.searchInput.value;
        renderFieldFilterPills();
        renderGallery();
      });
      dom.searchInput.addEventListener('keydown', function (evt) {
        if (evt.key === 'Escape') {
          if (state.searchQuery) {
            state.searchQuery = '';
            dom.searchInput.value = '';
            renderFieldFilterPills();
            renderGallery();
          } else {
            dom.searchInput.blur();
          }
        }
      });
    }

    if (dom.searchClearBtn) {
      dom.searchClearBtn.addEventListener('click', function () {
        state.searchQuery = '';
        if (dom.searchInput) {
          dom.searchInput.value = '';
          dom.searchInput.focus();
        }
        renderFieldFilterPills();
        renderGallery();
      });
    }

    if (dom.resetFiltersBtn) {
      dom.resetFiltersBtn.addEventListener('click', function () { resetAllFilters(false); });
    }

    if (dom.fieldFilterPills) {
      dom.fieldFilterPills.addEventListener('click', function (evt) {
        const pill = evt.target.closest('[data-field-filter]');
        if (!pill) return;
        const field = pill.getAttribute('data-field-filter');
        setFieldFilter(field !== 'all' && state.activeField === field ? 'all' : field, false);
      });
    }
  }

  /* ------------------------------------------------------------------------
     SECTION 2.5: FIGURE AUDIT TABLE
     ------------------------------------------------------------------------ */
  function renderFigureAudit() {
    if (!dom.auditTableBody) return;

    const counts = { hardware: 0, hybrid: 0, concept: 0 };
    const rowsHtml = atlasData.entities.map(function (entity) {
      const cfg = getVisualConfig(entity.id);
      if (counts[cfg.kind] !== undefined) counts[cfg.kind] += 1;
      const kindInfo = getKindInfo(cfg.kind);
      const primaryLabel = getViewTabLabel(cfg.primary, cfg);
      const availLabels = cfg.views.map(function (v) { return getViewTabLabel(v, cfg); }).join(' \u00B7 ');

      return (
        '<tr tabindex="0" data-audit-jump="' + escapeHtml(entity.id) + '" title="Click to jump to #' + escapeHtml(formatPlateNumber(entity.number)) + ' ' + escapeHtml(entity.title) + '">' +
          '<td class="audit-num">#' + escapeHtml(formatPlateNumber(entity.number)) + '</td>' +
          '<td>' +
            '<div class="audit-module-cell">' +
              '<span class="audit-module-name">' + escapeHtml(entity.title) + '</span>' +
              '<span class="audit-module-acronym">' + escapeHtml(entity.acronym || '') + '</span>' +
            '</div>' +
          '</td>' +
          '<td><span class="kind-badge kind-' + escapeHtml(cfg.kind) + '">' + escapeHtml(kindInfo.label) + '</span></td>' +
          '<td><span class="audit-primary-chip ' + (cfg.primary === '3d' ? 'is-3d' : 'is-diagram') + '">' + escapeHtml(primaryLabel) + '</span></td>' +
          '<td class="audit-views-list">' + escapeHtml(availLabels) + '</td>' +
          '<td class="audit-rationale">' + escapeHtml(cfg.rationale) + '</td>' +
        '</tr>'
      );
    }).join('');

    dom.auditTableBody.innerHTML = rowsHtml;

    if (dom.auditEyebrow) {
      dom.auditEyebrow.textContent = 'FIGURE AUDIT \u00B7 ' + atlasData.entities.length + ' PLATES';
    }

    if (dom.auditSummaryStats) {
      dom.auditSummaryStats.textContent =
        counts.hardware + ' Hardware (3D Primary) \u00B7 ' +
        counts.hybrid + ' Hybrid (Diagram Primary) \u00B7 ' +
        counts.concept + ' Concept (Diagram Primary)';
    }
  }

  function bindAuditEvents() {
    if (dom.auditToggleBtn && dom.auditTableWrap) {
      dom.auditToggleBtn.addEventListener('click', function () {
        state.auditCollapsed = !state.auditCollapsed;
        dom.auditTableWrap.hidden = state.auditCollapsed;
        dom.auditToggleBtn.setAttribute('aria-expanded', state.auditCollapsed ? 'false' : 'true');
        if (dom.auditToggleLabel) {
          dom.auditToggleLabel.textContent = state.auditCollapsed
            ? ('Expand Table (' + atlasData.entities.length + ')')
            : 'Collapse Table';
        }
      });
    }

    if (dom.auditTableBody) {
      dom.auditTableBody.addEventListener('click', function (evt) {
        const row = evt.target.closest('tr[data-audit-jump]');
        if (row) navigateToEntity(row.getAttribute('data-audit-jump'));
      });
      dom.auditTableBody.addEventListener('keydown', function (evt) {
        if (evt.key === 'Enter' || evt.key === ' ') {
          const row = evt.target.closest('tr[data-audit-jump]');
          if (row) {
            evt.preventDefault();
            navigateToEntity(row.getAttribute('data-audit-jump'));
          }
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     SHARED WALKTHROUGH & LABELED-PARTS UI RENDERERS (Cards + Modal)
     ------------------------------------------------------------------------ */
  function buildPartsChipsHtml(items) {
    return items.map(function (it) {
      const n = it.n != null ? String(it.n) : '';
      const tip = it.sub ? (it.label + ' \u2014 ' + it.sub) : it.label;
      return (
        '<button type="button" class="part-chip" data-part-n="' + escapeHtml(n) + '" title="' + escapeHtml(tip) + '">' +
          '<span class="part-chip-num">' + escapeHtml(n) + '</span>' +
          '<span class="part-chip-label">' + escapeHtml(it.label) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function highlightPartChipIn(containerEl, n) {
    if (!containerEl) return;
    const chips = containerEl.querySelectorAll('.part-chip');
    chips.forEach(function (chip) {
      const match = n !== null && n !== undefined && chip.getAttribute('data-part-n') === String(n);
      chip.classList.toggle('is-active', match);
    });
  }

  function bindPartChipHover(chipsWrap, getAnnoCtl) {
    if (!chipsWrap || chipsWrap.dataset.chipsBound === '1') return;
    chipsWrap.dataset.chipsBound = '1';

    chipsWrap.addEventListener('mouseover', function (evt) {
      const chip = evt.target.closest('.part-chip');
      if (!chip) return;
      const n = chip.getAttribute('data-part-n');
      highlightPartChipIn(chipsWrap, n);
      const ctl = getAnnoCtl();
      if (ctl && typeof ctl.highlight === 'function') ctl.highlight(n);
    });

    chipsWrap.addEventListener('mouseout', function (evt) {
      const chip = evt.target.closest('.part-chip');
      if (!chip) return;
      if (evt.relatedTarget && chip.contains(evt.relatedTarget)) return;
      highlightPartChipIn(chipsWrap, null);
      const ctl = getAnnoCtl();
      if (ctl && typeof ctl.highlight === 'function') ctl.highlight(null);
    });

    chipsWrap.addEventListener('focusin', function (evt) {
      const chip = evt.target.closest('.part-chip');
      if (!chip) return;
      const n = chip.getAttribute('data-part-n');
      highlightPartChipIn(chipsWrap, n);
      const ctl = getAnnoCtl();
      if (ctl && typeof ctl.highlight === 'function') ctl.highlight(n);
    });

    chipsWrap.addEventListener('focusout', function (evt) {
      const chip = evt.target.closest('.part-chip');
      if (!chip) return;
      highlightPartChipIn(chipsWrap, null);
      const ctl = getAnnoCtl();
      if (ctl && typeof ctl.highlight === 'function') ctl.highlight(null);
    });
  }

  function buildDiagramFallbackHtml(entity, cfg, isModal) {
    const has3d = cfg.views.indexOf('3d') !== -1;
    const altLabel = getViewTabLabel('3d', cfg);
    const btnAttr = isModal ? 'data-modal-switch-view="3d"' : 'data-card-view="3d"';
    return (
      '<div class="stage-placeholder">' +
        '<span class="placeholder-code">BLOCK DIAGRAM &middot; #' + escapeHtml(formatPlateNumber(entity.number)) + ' ' + escapeHtml(entity.acronym || '') + '</span>' +
        '<h4 class="placeholder-title">' + escapeHtml(entity.title) + ' &mdash; Interactive Architecture Diagram</h4>' +
        '<p class="placeholder-desc">' + escapeHtml(cfg.rationale || entity.subtitle || '') + '</p>' +
        (has3d
          ? '<button type="button" class="tech-btn" ' + btnAttr + '>View ' + escapeHtml(altLabel) + ' &rarr;</button>'
          : '') +
      '</div>'
    );
  }

  function formatDiagramStepLabel(index, totalSteps, firstStepTitle) {
    if (totalSteps <= 0) return 'Overview';
    const hasOverviewZero = typeof firstStepTitle === 'string' && /^overview/i.test(firstStepTitle.trim());
    if (hasOverviewZero) {
      const nSteps = Math.max(0, totalSteps - 1);
      if (index === 0) return nSteps > 0 ? ('Overview \u00B7 ' + nSteps + ' steps') : 'Overview';
      return 'Step ' + index + ' / ' + nSteps;
    }
    return 'Step ' + (index + 1) + ' / ' + totalSteps;
  }

  function updateWalkthroughBarUI(barEl, info) {
    if (!barEl) return;
    const playBtn = barEl.querySelector('.wt-play');
    const prevBtn = barEl.querySelector('.wt-prev');
    const nextBtn = barEl.querySelector('.wt-next');
    const badgeEl = barEl.querySelector('.wt-step-badge');
    const titleEl = barEl.querySelector('.wt-caption-title');
    const textEl = barEl.querySelector('.wt-caption-text');

    if (playBtn) {
      const playing = !!info.playing;
      playBtn.classList.toggle('is-playing', playing);
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.innerHTML = playing ? '&#10074;&#10074; Pause' : '&#9654; Play walkthrough';
      playBtn.disabled = !!info.disabled;
    }
    if (prevBtn) prevBtn.disabled = !!info.disabled;
    if (nextBtn) nextBtn.disabled = !!info.disabled;
    if (badgeEl) badgeEl.textContent = info.stepLabel || 'Overview';
    if (titleEl) titleEl.textContent = info.title || 'Overview';
    if (textEl) textEl.textContent = info.text || '';

    barEl.querySelectorAll('.speed-btn').forEach(function (btn) {
      const spd = Number(btn.getAttribute('data-card-wt-speed') || btn.getAttribute('data-modal-wt-speed'));
      const active = spd === info.speed;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------------------
     VISUAL MOUNTING ENGINE (Used identically for Cards and Modal!)
     ------------------------------------------------------------------------ */
  function destroyVisualRecord(record, playbackKey) {
    if (!record) return;
    releaseWalkthroughPlayback(playbackKey);
    if (record.fallbackTimer) {
      window.clearInterval(record.fallbackTimer);
      record.fallbackTimer = null;
    }
    if (record.ro) {
      record.ro.disconnect();
      record.ro = null;
    }
    if (record.annoCtl && typeof record.annoCtl.destroy === 'function') {
      try { record.annoCtl.destroy(); } catch (e) { /* noop */ }
      record.annoCtl = null;
    }
    if (record.diagCtl && typeof record.diagCtl.destroy === 'function') {
      try { record.diagCtl.destroy(); } catch (e) { /* noop */ }
      record.diagCtl = null;
    }
    if (record.isoCtl && typeof record.isoCtl.destroy === 'function') {
      try { record.isoCtl.destroy(); } catch (e) { /* noop */ }
      record.isoCtl = null;
    }
  }

  function mountVisualInto(opts) {
    /*
      opts: {
        entityId, view, isModal, playbackKey,
        artHost, artImg, artFallback,
        diagHost, liveHost, liveCanvas,
        partsStrip, partsChips, labelsControl, liveControls,
        walkthroughBar,
        labelMode, cutaway, liveLabels, speed, initialStep
      }
    */
    const entity = entityMap.get(opts.entityId);
    const cfg = getVisualConfig(opts.entityId);
    const record = {
      entityId: opts.entityId,
      view: opts.view,
      annoCtl: null,
      diagCtl: null,
      isoCtl: null,
      ro: null,
      fallbackTimer: null,
      wtState: {
        playing: false,
        stepIndex: null,
        steps: [],
        speed: opts.speed || 1,
        disabled: false
      }
    };

    /* Helper: sync walkthrough UI cleanly */
    function renderWt(title, text, stepLabel, disabled) {
      record.wtState.disabled = !!disabled;
      updateWalkthroughBarUI(opts.walkthroughBar, {
        playing: record.wtState.playing,
        stepLabel: stepLabel,
        title: title,
        text: text,
        speed: record.wtState.speed,
        disabled: !!disabled
      });
    }

    /* Reset auxiliary strips */
    if (opts.partsStrip) opts.partsStrip.hidden = true;
    if (opts.walkthroughBar) opts.walkthroughBar.hidden = true;
    if (opts.labelsControl) opts.labelsControl.hidden = true;
    if (opts.liveControls) opts.liveControls.hidden = true;

    /* ---------------- 3D CUTAWAY / PHYSICAL VIEW / CONCEPT ART ---------------- */
    if (opts.view === '3d') {
      const hasAnno = hasAnnotationsFor(opts.entityId);
      if (opts.labelsControl) {
        opts.labelsControl.hidden = !hasAnno;
      }

      if (hasAnno && opts.artHost) {
        try {
          const ctl = window.ATLAS_ANNOTATE.mount(opts.artHost, opts.entityId, {
            img: opts.artImg || null,
            mode: opts.labelMode || 'full',
            autoCompact: true,
            compactBelow: 520,
            onHover: function (n) {
              highlightPartChipIn(opts.partsChips, n);
            }
          });
          record.annoCtl = ctl;

          const items = typeof ctl.getItems === 'function' ? ctl.getItems() : [];
          if (items.length > 0 && opts.partsStrip && opts.partsChips) {
            opts.partsChips.innerHTML = buildPartsChipsHtml(items);
            opts.partsStrip.hidden = false;
            bindPartChipHover(opts.partsChips, function () { return record.annoCtl; });
          }
          window.requestAnimationFrame(function () {
            if (record.annoCtl && typeof record.annoCtl.refresh === 'function') {
              record.annoCtl.refresh();
            }
          });
        } catch (err) {
          console.error('[Atlas] Failed to mount annotations for ' + opts.entityId + ':', err);
        }
      }
      return record;
    }

    /* ---------------- BLOCK DIAGRAM VIEW (SVG + Walkthrough) ---------------- */
    if (opts.view === 'diagram') {
      if (!opts.diagHost) return record;
      opts.diagHost.innerHTML = '';

      if (!hasDiagramFor(opts.entityId)) {
        opts.diagHost.innerHTML = buildDiagramFallbackHtml(entity, cfg, opts.isModal);
        if (opts.walkthroughBar) {
          opts.walkthroughBar.hidden = false;
          renderWt(
            entity.title + ' \u2014 Block Diagram Pending',
            cfg.rationale || entity.subtitle || 'Interactive diagram data is not loaded yet.',
            'Overview',
            true
          );
        }
        return record;
      }

      if (opts.walkthroughBar) opts.walkthroughBar.hidden = false;

      const startStep = (opts.initialStep !== null && opts.initialStep !== undefined && !isNaN(opts.initialStep))
        ? Math.max(0, Math.floor(opts.initialStep))
        : 0;

      try {
        const ctl = window.ATLAS_DIAGRAM_ENGINE.mount(opts.diagHost, opts.entityId, {
          autoplay: false,
          speed: record.wtState.speed,
          step: startStep,
          showCaption: false,
          controls: false,
          fit: 'width',
          onStep: function (idx, stepObj) {
            record.wtState.stepIndex = idx;
            const total = ctl ? (ctl.stepCount || (typeof ctl.getSteps === 'function' ? ctl.getSteps().length : 0)) : 0;
            const allSteps = (ctl && typeof ctl.getSteps === 'function') ? ctl.getSteps() : [];
            const firstTitle = allSteps[0] ? allSteps[0].title : 'Overview';
            const st = stepObj || allSteps[idx] || {};
            renderWt(
              st.title || (idx === 0 ? (entity.title + ' \u2014 Overview') : ('Step ' + idx)),
              st.text || entity.subtitle || '',
              formatDiagramStepLabel(idx, total, firstTitle),
              total <= 1
            );
          },
          onPlayState: function (isPlaying) {
            record.wtState.playing = !!isPlaying;
            if (isPlaying) {
              claimWalkthroughPlayback(opts.playbackKey, function () {
                if (record.diagCtl && typeof record.diagCtl.pause === 'function') {
                  record.diagCtl.pause();
                }
              });
            } else {
              releaseWalkthroughPlayback(opts.playbackKey);
            }
            const cur = (ctl && typeof ctl.getStep === 'function') ? ctl.getStep() : (record.wtState.stepIndex || 0);
            const allSteps = (ctl && typeof ctl.getSteps === 'function') ? ctl.getSteps() : [];
            const total = ctl ? (ctl.stepCount || allSteps.length) : allSteps.length;
            const st = allSteps[cur] || {};
            renderWt(
              st.title || (cur === 0 ? (entity.title + ' \u2014 Overview') : ('Step ' + cur)),
              st.text || entity.subtitle || '',
              formatDiagramStepLabel(cur, total, allSteps[0] ? allSteps[0].title : 'Overview'),
              total <= 1
            );
          }
        });
        record.diagCtl = ctl;

        /* Ensure initial caption renders synchronously even if onStep fired before ctl assigned */
        const allSteps = typeof ctl.getSteps === 'function' ? ctl.getSteps() : [];
        const curIdx = typeof ctl.getStep === 'function' ? ctl.getStep() : startStep;
        const total = ctl.stepCount || allSteps.length;
        const curStep = allSteps[curIdx] || {};
        record.wtState.stepIndex = curIdx;
        record.wtState.steps = allSteps;
        renderWt(
          curStep.title || (curIdx === 0 ? (entity.title + ' \u2014 Overview') : ('Step ' + curIdx)),
          curStep.text || entity.subtitle || '',
          formatDiagramStepLabel(curIdx, total, allSteps[0] ? allSteps[0].title : 'Overview'),
          total <= 1
        );
      } catch (err) {
        console.error('[Atlas] Failed to mount diagram for ' + opts.entityId + ':', err);
        opts.diagHost.innerHTML = buildDiagramFallbackHtml(entity, cfg, opts.isModal);
      }
      return record;
    }

    /* ---------------- LIVE 3D CANVAS VIEW (Large 16:9 + Walkthrough) ---------------- */
    if (opts.view === 'live3d') {
      if (opts.liveControls) opts.liveControls.hidden = false;
      if (opts.walkthroughBar) opts.walkthroughBar.hidden = false;

      if (!opts.liveCanvas || !window.ISO_ENGINE || typeof window.ISO_ENGINE.createModuleCanvas !== 'function') {
        renderWt(entity.title + ' \u2014 Live 3D Unavailable', entity.subtitle || '', 'Overview', true);
        return record;
      }

      const mountLiveCanvas = function () {
        if (!document.body.contains(opts.liveCanvas)) return;
        if (record.isoCtl) return;

        let ctl = null;
        try {
          ctl = window.ISO_ENGINE.createModuleCanvas(opts.liveCanvas, opts.entityId, {
            cutaway: opts.cutaway,
            animate: true,
            speed: record.wtState.speed,
            labels: opts.liveLabels !== false,
            onStep: function (idx, stepObj) {
              syncLiveStepUI(idx, stepObj);
            }
          });
        } catch (err) {
          console.error('[Atlas] Failed to create Live 3D canvas for ' + opts.entityId + ':', err);
          return;
        }

        record.isoCtl = ctl;
        if (typeof ctl.setCutaway === 'function') ctl.setCutaway(opts.cutaway);
        if (typeof ctl.setSpeed === 'function') ctl.setSpeed(record.wtState.speed);
        if (typeof ctl.setLabels === 'function') ctl.setLabels(opts.liveLabels !== false);
        if (typeof ctl.resize === 'function') ctl.resize();

        const steps = typeof ctl.getSteps === 'function' ? (ctl.getSteps() || []) : [];
        record.wtState.steps = steps;
        record.wtState.stepIndex = null;
        record.wtState.playing = false;

        function syncLiveStepUI(idx, stepObj) {
          const all = record.wtState.steps;
          if (idx === null || idx === undefined || idx < 0 || !all.length) {
            record.wtState.stepIndex = null;
            renderWt(
              entity.title + ' \u2014 Full Hardware Overview',
              entity.subtitle + (all.length ? ' Click Play walkthrough or Next to inspect each internal subsystem step by step.' : ''),
              all.length ? ('Overview \u00B7 ' + all.length + ' steps') : 'Live Model',
              all.length === 0
            );
            return;
          }
          const clamped = Math.max(0, Math.min(all.length - 1, idx));
          record.wtState.stepIndex = clamped;
          const st = stepObj || all[clamped] || {};
          renderWt(
            st.title || ('Step ' + (clamped + 1)),
            st.text || entity.subtitle || '',
            'Step ' + (clamped + 1) + ' / ' + all.length,
            false
          );
        }

        record.syncLiveStepUI = syncLiveStepUI;

        /* Apply QA initial step if specified (1-based human step -> 0-based index, 0 = overview) */
        if (opts.initialStep !== null && opts.initialStep !== undefined && !isNaN(opts.initialStep) && steps.length > 0) {
          const n = Math.floor(opts.initialStep);
          const hasOv0 = steps[0] && typeof steps[0].title === 'string' && /^overview/i.test(steps[0].title.trim());
          const targetIdx = n <= 0
            ? null
            : Math.min(steps.length - 1, Math.max(0, hasOv0 ? n : n - 1));
          if (typeof ctl.setStep === 'function') ctl.setStep(targetIdx);
          syncLiveStepUI(targetIdx, targetIdx !== null ? steps[targetIdx] : null);
        } else {
          if (typeof ctl.setStep === 'function') ctl.setStep(null);
          syncLiveStepUI(null, null);
        }

        if (typeof ResizeObserver !== 'undefined') {
          record.ro = new ResizeObserver(function () {
            if (record.isoCtl && typeof record.isoCtl.resize === 'function') {
              record.isoCtl.resize();
            }
          });
          record.ro.observe(opts.liveHost || opts.liveCanvas);
        }
      };

      /* Render immediate initial overview caption while next animation frame sizes canvas */
      renderWt(
        entity.title + ' \u2014 Full Hardware Overview',
        entity.subtitle || '',
        'Overview',
        false
      );

      window.requestAnimationFrame(mountLiveCanvas);
      return record;
    }

    return record;
  }

  /* Walkthrough Transport Actions (Shared by Card & Modal) */
  function handleWalkthroughAction(record, playbackKey, barEl, action, payload) {
    if (!record) return;

    /* Block Diagram engine path */
    if (record.view === 'diagram' && record.diagCtl) {
      const ctl = record.diagCtl;
      if (action === 'playToggle') {
        if (typeof ctl.isPlaying === 'function' && ctl.isPlaying()) {
          ctl.pause();
        } else {
          claimWalkthroughPlayback(playbackKey, function () {
            if (record.diagCtl && typeof record.diagCtl.pause === 'function') record.diagCtl.pause();
          });
          ctl.play();
        }
      } else if (action === 'next') {
        if (typeof ctl.next === 'function') ctl.next();
      } else if (action === 'prev') {
        if (typeof ctl.prev === 'function') ctl.prev();
      } else if (action === 'speed') {
        const spd = Number(payload) || 1;
        record.wtState.speed = spd;
        if (typeof ctl.setSpeed === 'function') ctl.setSpeed(spd);
        barEl.querySelectorAll('.speed-btn').forEach(function (b) {
          const s = Number(b.getAttribute('data-card-wt-speed') || b.getAttribute('data-modal-wt-speed'));
          b.classList.toggle('is-active', s === spd);
          b.setAttribute('aria-pressed', s === spd ? 'true' : 'false');
        });
      }
      return;
    }

    /* Live 3D engine path */
    if (record.view === 'live3d' && record.isoCtl) {
      const ctl = record.isoCtl;
      const steps = record.wtState.steps || [];

      const pauseLive = function () {
        record.wtState.playing = false;
        if (record.fallbackTimer) {
          window.clearInterval(record.fallbackTimer);
          record.fallbackTimer = null;
        }
        if (typeof ctl.pause === 'function') ctl.pause();
        releaseWalkthroughPlayback(playbackKey);
        if (record.syncLiveStepUI) {
          record.syncLiveStepUI(record.wtState.stepIndex, record.wtState.stepIndex !== null ? steps[record.wtState.stepIndex] : null);
        }
      };

      if (action === 'playToggle') {
        if (!steps.length) return;
        if (record.wtState.playing) {
          pauseLive();
        } else {
          claimWalkthroughPlayback(playbackKey, pauseLive);
          record.wtState.playing = true;
          if (record.wtState.stepIndex === null) {
            record.wtState.stepIndex = 0;
            if (typeof ctl.setStep === 'function') ctl.setStep(0);
          }
          if (typeof ctl.play === 'function') {
            ctl.play();
          } else {
            /* Graceful timer fallback if ISO_ENGINE exposes setStep without play */
            record.fallbackTimer = window.setInterval(function () {
              const next = record.wtState.stepIndex === null ? 0 : (record.wtState.stepIndex + 1) % steps.length;
              if (typeof ctl.setStep === 'function') ctl.setStep(next);
              if (record.syncLiveStepUI) record.syncLiveStepUI(next, steps[next]);
            }, Math.round(6000 / (record.wtState.speed || 1)));
          }
          if (record.syncLiveStepUI) {
            record.syncLiveStepUI(record.wtState.stepIndex, steps[record.wtState.stepIndex]);
          }
        }
      } else if (action === 'next') {
        if (!steps.length) return;
        const nextIdx = record.wtState.stepIndex === null
          ? 0
          : (record.wtState.stepIndex + 1 >= steps.length ? null : record.wtState.stepIndex + 1);
        if (typeof ctl.setStep === 'function') ctl.setStep(nextIdx);
        if (record.syncLiveStepUI) record.syncLiveStepUI(nextIdx, nextIdx !== null ? steps[nextIdx] : null);
      } else if (action === 'prev') {
        if (!steps.length) return;
        const prevIdx = record.wtState.stepIndex === null
          ? steps.length - 1
          : (record.wtState.stepIndex - 1 < 0 ? null : record.wtState.stepIndex - 1);
        if (typeof ctl.setStep === 'function') ctl.setStep(prevIdx);
        if (record.syncLiveStepUI) record.syncLiveStepUI(prevIdx, prevIdx !== null ? steps[prevIdx] : null);
      } else if (action === 'speed') {
        const spd = Number(payload) || 1;
        record.wtState.speed = spd;
        if (typeof ctl.setSpeed === 'function') ctl.setSpeed(spd);
        barEl.querySelectorAll('.speed-btn').forEach(function (b) {
          const s = Number(b.getAttribute('data-card-wt-speed') || b.getAttribute('data-modal-wt-speed'));
          b.classList.toggle('is-active', s === spd);
          b.setAttribute('aria-pressed', s === spd ? 'true' : 'false');
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     SECTION 3: LAYERED GALLERY RENDERER & CARD LIFECYCLE
     ------------------------------------------------------------------------ */
  function destroyCardInstance(entityId) {
    const rec = cardInstances.get(entityId);
    if (!rec) return;
    destroyVisualRecord(rec, 'card:' + entityId);
    cardInstances.delete(entityId);
  }

  function destroyAllCardInstances() {
    Array.from(cardInstances.keys()).forEach(destroyCardInstance);
  }

  function updateGridRowSpans() {
    if (!dom.gallery) return;
    dom.gallery.querySelectorAll('.cards-grid').forEach(function (grid) {
      const cards = Array.from(grid.children).filter(function (el) {
        return el.classList.contains('entity-card');
      });

      /* Clear previous solo class, then balance runs of narrow 3D cards */
      let narrowRun = [];
      function flushRun() {
        if (narrowRun.length % 2 === 1) {
          narrowRun[narrowRun.length - 1].classList.add('is-solo-3d');
        }
        narrowRun = [];
      }

      cards.forEach(function (cardEl) {
        cardEl.classList.remove('is-solo-3d');
        if (cardEl.classList.contains('is-wide-card')) {
          flushRun();
        } else {
          narrowRun.push(cardEl);
        }
      });
      flushRun();
    });
  }

  function switchCardVisual(cardEl, entityId, view, options) {
    const opts = options || {};
    const cfg = getVisualConfig(entityId);
    const activeView = cfg.views.indexOf(view) !== -1 ? view : cfg.primary;
    const wasWide = cardEl.classList.contains('is-wide-card');
    const isWide = activeView === 'diagram' || activeView === 'live3d';

    destroyCardInstance(entityId);

    cardEl.classList.remove('view-3d', 'view-diagram', 'view-live3d');
    cardEl.classList.add('view-' + activeView);
    cardEl.classList.toggle('is-wide-card', isWide);

    /* Update view tab active states */
    cardEl.querySelectorAll('[data-card-view]').forEach(function (tab) {
      const active = tab.getAttribute('data-card-view') === activeView;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    /* Toggle stage panes */
    const pane3d = cardEl.querySelector('.card-pane-3d');
    const paneDiag = cardEl.querySelector('.card-pane-diagram');
    const paneLive = cardEl.querySelector('.card-pane-live3d');
    if (pane3d) pane3d.hidden = (activeView !== '3d');
    if (paneDiag) paneDiag.hidden = (activeView !== 'diagram');
    if (paneLive) paneLive.hidden = (activeView !== 'live3d');

    /* Mount visual controller */
    const record = mountVisualInto({
      entityId: entityId,
      view: activeView,
      isModal: false,
      playbackKey: 'card:' + entityId,
      artHost: cardEl.querySelector('.card-art-host'),
      artImg: cardEl.querySelector('.card-art-img'),
      artFallback: cardEl.querySelector('.card-art-fallback'),
      diagHost: cardEl.querySelector('.card-diagram-host'),
      liveHost: cardEl.querySelector('.card-live3d-host'),
      liveCanvas: cardEl.querySelector('.card-iso-canvas'),
      partsStrip: cardEl.querySelector('.labeled-parts-strip'),
      partsChips: cardEl.querySelector('.parts-chips-list'),
      labelsControl: cardEl.querySelector('.labels-mode-control'),
      liveControls: cardEl.querySelector('.live3d-extra-controls'),
      walkthroughBar: cardEl.querySelector('.walkthrough-bar'),
      labelMode: getCardLabelMode(entityId),
      cutaway: getCardCutaway(entityId),
      liveLabels: getCardLiveLabels(entityId),
      speed: getCardSpeed(entityId),
      initialStep: null
    });

    cardInstances.set(entityId, record);

    if (opts.rebalance !== false) {
      updateGridRowSpans();
    }

    /* Smoothly scroll card into view after expanding from narrow to wide */
    if (opts.scroll && isWide && !wasWide) {
      window.requestAnimationFrame(function () {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  function buildEntityCardHtml(entity) {
    const accent = sanitizeColor(entity.accentColor, getLayerColor(entity.layer));
    const plateNum = formatPlateNumber(entity.number);
    const layerCode = getLayerCode(entity.layer);
    const cfg = getVisualConfig(entity.id);
    const kindInfo = getKindInfo(cfg.kind);
    const activeView = getCardActiveView(entity.id);
    const isWide = activeView === 'diagram' || activeView === 'live3d';
    const labelMode = getCardLabelMode(entity.id);
    const cutawayPct = Math.round(getCardCutaway(entity.id) * 100);
    const liveLabels = getCardLiveLabels(entity.id);
    const speed = getCardSpeed(entity.id);

    const aliases = Array.isArray(entity.aliases)
      ? entity.aliases.filter(Boolean)
      : (entity.aliases ? [entity.aliases] : []);
    const aliasText = aliases.length > 0 ? 'AKA: ' + aliases.slice(0, 4).join(' \u00B7 ') : '';

    /* Per-card Visual Tabs driven by ATLAS_VISUALS[id].views */
    const tabsHtml = cfg.views.map(function (v) {
      const label = getViewTabLabel(v, cfg);
      const isActive = v === activeView;
      const isPrimary = v === cfg.primary;
      return (
        '<button type="button" class="view-tab-btn' + (isActive ? ' is-active' : '') + '" ' +
          'role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" ' +
          'data-card-view="' + escapeHtml(v) + '" ' +
          'title="' + (isPrimary ? 'Recommended primary view' : ('Switch to ' + label)) + '">' +
          escapeHtml(label) +
        '</button>'
      );
    }).join('');

    /* 4-Cell Spec Strip */
    const specs = Array.isArray(entity.specs) ? entity.specs : [];
    const specsHtml = specs.length > 0
      ? '<div class="spec-strip">' +
          specs.map(function (spec) {
            return (
              '<div class="spec-cell">' +
                '<span class="spec-label">' + escapeHtml(spec.label) + '</span>' +
                '<span class="spec-value">' + escapeHtml(spec.value) + '</span>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '';

    /* Related Fields */
    const fields = Array.isArray(entity.fields) ? entity.fields : [];
    const fieldsHtml = fields.length > 0
      ? '<div class="card-meta-section">' +
          '<span class="tech-section-label"><span class="label-square" aria-hidden="true"></span>RELATED FIELDS</span>' +
          '<div class="card-fields-list">' +
            fields.map(function (field) {
              const active = state.activeField === field;
              return (
                '<button type="button" class="field-tag' + (active ? ' is-active' : '') + '" data-card-field="' + escapeHtml(field) + '" title="Filter atlas by ' + escapeHtml(field) + '">' +
                  escapeHtml(field) +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    /* Internal Submodules */
    const submodules = Array.isArray(entity.submodules) ? entity.submodules : [];
    const submodulesHtml = submodules.length > 0
      ? '<div class="card-meta-section">' +
          '<span class="tech-section-label"><span class="label-square" aria-hidden="true"></span>INTERNAL SUBMODULES (' + submodules.length + ')</span>' +
          '<div class="submodules-grid">' +
            submodules.map(function (sub) {
              const subColor = sanitizeColor(sub.color, accent);
              return (
                '<div class="submodule-chip">' +
                  '<span class="submodule-dot" style="--sub-color:' + subColor + '" aria-hidden="true"></span>' +
                  '<div class="submodule-copy">' +
                    '<span class="submodule-name">' + escapeHtml(sub.name) + '</span>' +
                    '<span class="submodule-role">' + escapeHtml(sub.role) + '</span>' +
                  '</div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    /* Connected Interfaces */
    const connections = Array.isArray(entity.connections) ? entity.connections : [];
    const connectionsHtml = connections.length > 0
      ? '<div class="card-meta-section">' +
          '<span class="tech-section-label"><span class="label-square" aria-hidden="true"></span>CONNECTED INTERFACES</span>' +
          '<div class="connections-row">' +
            connections.map(function (conn) {
              const target = entityMap.get(conn.targetId);
              const label = target ? (target.acronym || target.title) : conn.targetId;
              const fullTitle = target ? target.title : conn.targetId;
              return (
                '<button type="button" class="conn-pill" data-jump-entity="' + escapeHtml(conn.targetId) + '" title="Jump to ' + escapeHtml(fullTitle) + '">' +
                  '<span class="conn-arrow" aria-hidden="true">&rarr;</span>' +
                  '<span class="conn-target">' + escapeHtml(label) + '</span>' +
                  (conn.relation ? '<span class="conn-relation">&middot; ' + escapeHtml(conn.relation) + '</span>' : '') +
                '</button>'
              );
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    const cardClasses = [
      'entity-card',
      'view-' + activeView,
      isWide ? 'is-wide-card' : ''
    ].filter(Boolean).join(' ');

    const has3dView = cfg.views.indexOf('3d') !== -1;
    const hasLive3dView = cfg.views.indexOf('live3d') !== -1;

    return (
      '<article class="' + cardClasses + '" id="card-' + escapeHtml(entity.id) + '" data-entity-id="' + escapeHtml(entity.id) + '" style="--entity-accent:' + accent + '">' +
        /* Docked Figure Chrome Bar ABOVE Stage (zero overlap with 3D labels/diagrams) */
        '<div class="card-figure-bar">' +
          '<div class="figure-bar-top">' +
            '<div class="figure-bar-badges">' +
              '<span class="plate-pill">#' + escapeHtml(plateNum) + ' &middot; ' + escapeHtml(layerCode) + '</span>' +
              '<span class="acronym-pill">' + escapeHtml(entity.acronym || entity.id.toUpperCase()) + '</span>' +
              '<span class="kind-badge kind-' + escapeHtml(cfg.kind) + '" title="' + escapeHtml(kindInfo.note || '') + '">' + escapeHtml(kindInfo.label) + '</span>' +
            '</div>' +
            '<div class="figure-bar-actions">' +
              '<button type="button" class="card-expand-btn" data-open-modal="' + escapeHtml(entity.id) + '" title="Open Full-Screen Blueprint Inspector" aria-label="Expand ' + escapeHtml(entity.title) + '">' +
                '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
                  '<path d="M9.5 2.5H13.5V6.5M6.5 13.5H2.5V9.5M13.5 2.5L9.2 6.8M2.5 13.5L6.8 9.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
                '</svg>' +
                '<span>Expand</span>' +
              '</button>' +
            '</div>' +
          '</div>' +

          '<div class="figure-bar-controls">' +
            '<div class="card-view-tabs" role="tablist" aria-label="Figure views for ' + escapeHtml(entity.title) + '">' +
              tabsHtml +
            '</div>' +

            '<div class="figure-bar-context">' +
              /* 3D Labels Mode Control (On / Numbers / Off) */
              (has3dView
                ? '<div class="labels-mode-control" role="group" aria-label="3D overlay labels"' + (activeView !== '3d' ? ' hidden' : '') + '>' +
                    '<span class="control-micro-label">LABELS</span>' +
                    '<div class="segmented-mini">' +
                      '<button type="button" class="seg-mini-btn' + (labelMode === 'full' ? ' is-active' : '') + '" data-card-label-mode="full" aria-pressed="' + (labelMode === 'full' ? 'true' : 'false') + '">On</button>' +
                      '<button type="button" class="seg-mini-btn' + (labelMode === 'pins' ? ' is-active' : '') + '" data-card-label-mode="pins" aria-pressed="' + (labelMode === 'pins' ? 'true' : 'false') + '">Numbers</button>' +
                      '<button type="button" class="seg-mini-btn' + (labelMode === 'off' ? ' is-active' : '') + '" data-card-label-mode="off" aria-pressed="' + (labelMode === 'off' ? 'true' : 'false') + '">Off</button>' +
                    '</div>' +
                  '</div>'
                : '') +

              /* Live 3D Cutaway + Labels Controls */
              (hasLive3dView
                ? '<div class="live3d-extra-controls"' + (activeView !== 'live3d' ? ' hidden' : '') + '>' +
                    '<label class="control-micro-label" for="peel-' + escapeHtml(entity.id) + '">CUTAWAY</label>' +
                    '<input type="range" id="peel-' + escapeHtml(entity.id) + '" class="draft-slider mini-slider card-peel-slider" min="0" max="100" value="' + cutawayPct + '" step="1" style="--slider-pct:' + cutawayPct + '%" aria-label="Cutaway peel depth for ' + escapeHtml(entity.title) + '">' +
                    '<span class="mini-slider-val card-peel-val">' + cutawayPct + '%</span>' +
                    '<button type="button" class="mini-toggle-btn card-live-labels-btn' + (liveLabels ? ' is-active' : '') + '" aria-pressed="' + (liveLabels ? 'true' : 'false') + '">Labels: ' + (liveLabels ? 'On' : 'Off') + '</button>' +
                  '</div>'
                : '') +

              (cfg.rationale
                ? '<details class="why-disclosure">' +
                    '<summary class="why-summary">Why this figure?</summary>' +
                    '<div class="why-drawer">' + escapeHtml(cfg.rationale) + '</div>' +
                  '</details>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>' +

        /* Visual Stage */
        '<div class="card-stage">' +
          (has3dView
            ? '<div class="card-pane card-pane-3d"' + (activeView !== '3d' ? ' hidden' : '') + '>' +
                '<div class="card-art-host">' +
                  (entity.imagePath
                    ? '<img class="card-art-img" src="' + escapeHtml(entity.imagePath) + '" alt="' + escapeHtml(entity.title) + ' isometric 3D cutaway illustration" loading="lazy" decoding="async" data-open-modal="' + escapeHtml(entity.id) + '">'
                    : '') +
                  '<div class="stage-placeholder card-art-fallback"' + (entity.imagePath ? ' hidden' : '') + '>' +
                    '<span class="placeholder-code">3D ART UNAVAILABLE</span>' +
                    '<p class="placeholder-desc">Switch to Block Diagram or Live 3D view above.</p>' +
                  '</div>' +
                '</div>' +
              '</div>'
            : '') +

          '<div class="card-pane card-pane-diagram"' + (activeView !== 'diagram' ? ' hidden' : '') + '>' +
            '<div class="card-diagram-host"></div>' +
          '</div>' +

          (hasLive3dView
            ? '<div class="card-pane card-pane-live3d"' + (activeView !== 'live3d' ? ' hidden' : '') + '>' +
                '<div class="card-live3d-host">' +
                  '<canvas class="card-iso-canvas" aria-label="Interactive live 3D isometric model for ' + escapeHtml(entity.title) + '"></canvas>' +
                '</div>' +
              '</div>'
            : '') +
        '</div>' +

        /* Compact Numbered Labeled Parts Strip (3D view) */
        '<div class="labeled-parts-strip" hidden>' +
          '<div class="parts-strip-header">' +
            '<span class="parts-strip-label">LABELED PARTS</span>' +
            '<span class="parts-strip-hint">Hover a chip or numbered pin to highlight</span>' +
          '</div>' +
          '<div class="parts-chips-list"></div>' +
        '</div>' +

        /* Walkthrough Bar (Block Diagram & Live 3D views) */
        '<div class="walkthrough-bar" hidden>' +
          '<div class="walkthrough-controls">' +
            '<div class="walkthrough-transport">' +
              '<button type="button" class="wt-btn wt-prev" data-card-wt="prev" aria-label="Previous step">&#9664; Prev</button>' +
              '<button type="button" class="wt-btn wt-play" data-card-wt="playToggle" aria-pressed="false">&#9654; Play walkthrough</button>' +
              '<button type="button" class="wt-btn wt-next" data-card-wt="next" aria-label="Next step">Next &#9654;</button>' +
              '<span class="wt-step-badge">Overview</span>' +
            '</div>' +
            '<div class="walkthrough-speed" role="group" aria-label="Walkthrough speed">' +
              '<span class="speed-group-label">SPEED</span>' +
              '<div class="speed-pills">' +
                '<button type="button" class="speed-btn' + (speed === 0.5 ? ' is-active' : '') + '" data-card-wt-speed="0.5" aria-pressed="' + (speed === 0.5 ? 'true' : 'false') + '">0.5&times;</button>' +
                '<button type="button" class="speed-btn' + (speed === 1 ? ' is-active' : '') + '" data-card-wt-speed="1" aria-pressed="' + (speed === 1 ? 'true' : 'false') + '">1&times;</button>' +
                '<button type="button" class="speed-btn' + (speed === 1.5 ? ' is-active' : '') + '" data-card-wt-speed="1.5" aria-pressed="' + (speed === 1.5 ? 'true' : 'false') + '">1.5&times;</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="walkthrough-caption">' +
            '<strong class="wt-caption-title">Overview</strong>' +
            '<p class="wt-caption-text"></p>' +
          '</div>' +
        '</div>' +

        /* Structured Technical Panel Directly Below Visual (Preserved) */
        '<div class="card-body">' +
          '<div class="card-header-block">' +
            '<div class="card-category-row">' +
              '<span class="card-category">' + escapeHtml(entity.category || (fields[0] || layerCode)) + '</span>' +
              (aliasText ? '<span class="card-aliases">' + escapeHtml(aliasText) + '</span>' : '') +
            '</div>' +
            '<h3 class="card-title">' + escapeHtml(entity.title) + '</h3>' +
            (entity.subtitle ? '<p class="card-subtitle">' + escapeHtml(entity.subtitle) + '</p>' : '') +
          '</div>' +

          specsHtml +

          '<div class="card-narrative-grid">' +
            '<div class="what-it-does-block">' +
              '<span class="tech-section-label"><span class="label-square" aria-hidden="true"></span>WHAT IT DOES</span>' +
              '<p class="what-it-does-text">' + formatRichText(entity.whatItDoes || '') + '</p>' +
            '</div>' +

            '<div class="example-callout">' +
              '<span class="tech-section-label"><span class="label-square" aria-hidden="true"></span>REAL-WORLD EXAMPLE</span>' +
              '<p class="example-text">' + formatRichText(entity.example || '') + '</p>' +
            '</div>' +
          '</div>' +

          fieldsHtml +
          submodulesHtml +
          connectionsHtml +
        '</div>' +
      '</article>'
    );
  }

  function renderGallery() {
    if (!dom.gallery) return;

    pauseAllWalkthroughs();
    destroyAllCardInstances();

    const matches = getFilteredEntities();
    updateFilterStatusUI(matches.length);

    if (matches.length === 0) {
      dom.gallery.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-code">NO MATCHING PLATES &middot; 0 / ' + atlasData.entities.length + '</div>' +
          '<h3>No architecture modules match your current filters</h3>' +
          '<p>Try searching for another hardware subsystem (such as CPU, GPU, HBM, HBF, CXL, PCIe, MMU, ONFI/OFNI, TCG, or BMC) or reset active discipline filters.</p>' +
          '<button type="button" class="tech-btn is-active" data-action="reset-all-filters">Reset All Filters</button>' +
        '</div>';
      return;
    }

    const sectionsHtml = atlasData.layers.map(function (layer) {
      const layerEntities = matches.filter(function (e) { return e.layer === layer.id; });
      if (layerEntities.length === 0) return '';

      const layerColor = sanitizeColor(layer.color, '#2563EB');
      const countLabel = layerEntities.length === 1 ? '1 MODULE' : (layerEntities.length + ' MODULES');

      return (
        '<section class="layer-section" id="layer-' + escapeHtml(layer.id) + '" aria-labelledby="layer-heading-' + escapeHtml(layer.id) + '">' +
          '<header class="layer-banner" style="--layer-color:' + layerColor + '">' +
            '<div class="layer-banner-main">' +
              '<span class="layer-code-badge">' + escapeHtml(layer.code) + '</span>' +
              '<div>' +
                '<h2 class="layer-banner-title" id="layer-heading-' + escapeHtml(layer.id) + '">' + escapeHtml(layer.name) + '</h2>' +
                (layer.description ? '<p class="layer-banner-desc">' + escapeHtml(layer.description) + '</p>' : '') +
              '</div>' +
            '</div>' +
            '<span class="layer-banner-count">' + countLabel + '</span>' +
          '</header>' +
          '<div class="cards-grid">' +
            layerEntities.map(buildEntityCardHtml).join('') +
          '</div>' +
        '</section>'
      );
    }).join('');

    dom.gallery.innerHTML = sectionsHtml;
    updateGridRowSpans();

    /* Attach image error handlers & mount each card's active visual */
    dom.gallery.querySelectorAll('.entity-card').forEach(function (cardEl) {
      const entityId = cardEl.getAttribute('data-entity-id');
      const img = cardEl.querySelector('.card-art-img');
      const fallback = cardEl.querySelector('.card-art-fallback');

      if (img) {
        const onImgError = function () {
          state.failedImages.add(entityId);
          img.hidden = true;
          if (fallback) fallback.hidden = false;
        };
        img.addEventListener('error', onImgError);
        if (!img.getAttribute('src') || (img.complete && img.naturalWidth === 0)) {
          onImgError();
        }
      }

      switchCardVisual(cardEl, entityId, getCardActiveView(entityId), { scroll: false, rebalance: false });
    });
  }

  function navigateToEntity(entityId, options) {
    const opts = options || {};
    const entity = entityMap.get(entityId);
    if (!entity) return;

    let cardEl = document.getElementById('card-' + entityId);
    if (!cardEl) {
      state.activeLayer = 'all';
      state.activeField = 'all';
      state.searchQuery = '';
      if (dom.searchInput) dom.searchInput.value = '';
      updateHeaderNavUI();
      renderFieldFilterPills();
      renderGallery();
      cardEl = document.getElementById('card-' + entityId);
      if (!opts.silent) {
        showToast('Cleared active filters to jump to #' + formatPlateNumber(entity.number) + ' \u00B7 ' + entity.acronym);
      }
    }

    if (!cardEl) return;

    cardEl.scrollIntoView({ behavior: opts.instant ? 'instant' : 'smooth', block: 'start' });

    document.querySelectorAll('.entity-card.is-highlighted').forEach(function (el) {
      el.classList.remove('is-highlighted');
    });
    void cardEl.offsetWidth;
    cardEl.classList.add('is-highlighted');

    if (highlightTimer) window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(function () {
      cardEl.classList.remove('is-highlighted');
    }, 2200);
  }

  function bindGalleryEvents() {
    if (!dom.gallery) return;

    dom.gallery.addEventListener('click', function (evt) {
      if (evt.target.closest('[data-action="reset-all-filters"]')) {
        resetAllFilters(false);
        return;
      }

      /* Per-card view tab switching */
      const viewTab = evt.target.closest('[data-card-view]');
      if (viewTab) {
        const cardEl = viewTab.closest('.entity-card');
        if (!cardEl) return;
        const entityId = cardEl.getAttribute('data-entity-id');
        const nextView = viewTab.getAttribute('data-card-view');
        state.cardViewOverride.set(entityId, nextView);
        switchCardVisual(cardEl, entityId, nextView, { scroll: true, rebalance: true });
        return;
      }

      /* 3D Labels On / Numbers / Off segmented buttons */
      const labelBtn = evt.target.closest('[data-card-label-mode]');
      if (labelBtn) {
        const cardEl = labelBtn.closest('.entity-card');
        if (!cardEl) return;
        const entityId = cardEl.getAttribute('data-entity-id');
        const mode = labelBtn.getAttribute('data-card-label-mode');
        state.cardLabelMode.set(entityId, mode);
        cardEl.querySelectorAll('[data-card-label-mode]').forEach(function (b) {
          const active = b.getAttribute('data-card-label-mode') === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const rec = cardInstances.get(entityId);
        if (rec && rec.annoCtl && typeof rec.annoCtl.setMode === 'function') {
          rec.annoCtl.setMode(mode);
        }
        return;
      }

      /* Live 3D Labels toggle */
      const liveLblBtn = evt.target.closest('.card-live-labels-btn');
      if (liveLblBtn) {
        const cardEl = liveLblBtn.closest('.entity-card');
        if (!cardEl) return;
        const entityId = cardEl.getAttribute('data-entity-id');
        const nextVal = !getCardLiveLabels(entityId);
        state.cardLiveLabels.set(entityId, nextVal);
        liveLblBtn.classList.toggle('is-active', nextVal);
        liveLblBtn.setAttribute('aria-pressed', nextVal ? 'true' : 'false');
        liveLblBtn.textContent = 'Labels: ' + (nextVal ? 'On' : 'Off');
        const rec = cardInstances.get(entityId);
        if (rec && rec.isoCtl && typeof rec.isoCtl.setLabels === 'function') {
          rec.isoCtl.setLabels(nextVal);
        }
        return;
      }

      /* Walkthrough transport (Prev / Play / Next) */
      const wtBtn = evt.target.closest('[data-card-wt]');
      if (wtBtn) {
        const cardEl = wtBtn.closest('.entity-card');
        if (!cardEl) return;
        const entityId = cardEl.getAttribute('data-entity-id');
        const action = wtBtn.getAttribute('data-card-wt');
        const barEl = cardEl.querySelector('.walkthrough-bar');
        handleWalkthroughAction(cardInstances.get(entityId), 'card:' + entityId, barEl, action);
        return;
      }

      /* Walkthrough speed pills */
      const spdBtn = evt.target.closest('[data-card-wt-speed]');
      if (spdBtn) {
        const cardEl = spdBtn.closest('.entity-card');
        if (!cardEl) return;
        const entityId = cardEl.getAttribute('data-entity-id');
        const spd = Number(spdBtn.getAttribute('data-card-wt-speed')) || 1;
        state.cardSpeed.set(entityId, spd);
        const barEl = cardEl.querySelector('.walkthrough-bar');
        handleWalkthroughAction(cardInstances.get(entityId), 'card:' + entityId, barEl, 'speed', spd);
        return;
      }

      /* Expand / image click -> Open Deep-Dive Blueprint Modal on card's active view */
      const modalTrigger = evt.target.closest('[data-open-modal]');
      if (modalTrigger) {
        const entityId = modalTrigger.getAttribute('data-open-modal');
        if (entityId) {
          openInspectorModal(entityId, { view: getCardActiveView(entityId) });
        }
        return;
      }

      /* Related field pill -> Filter atlas */
      const fieldBtn = evt.target.closest('[data-card-field]');
      if (fieldBtn) {
        const field = fieldBtn.getAttribute('data-card-field');
        const nextField = state.activeField === field ? 'all' : field;
        setFieldFilter(nextField, true);
        showToast(nextField === 'all' ? 'Showing all engineering fields' : ('Filtered by field: ' + nextField));
        return;
      }

      /* Connected entity jump pill */
      const jumpBtn = evt.target.closest('[data-jump-entity]');
      if (jumpBtn) {
        navigateToEntity(jumpBtn.getAttribute('data-jump-entity'));
      }
    });

    /* Delegated Cutaway slider input for Live 3D cards */
    dom.gallery.addEventListener('input', function (evt) {
      const slider = evt.target.closest('.card-peel-slider');
      if (!slider) return;
      const cardEl = slider.closest('.entity-card');
      if (!cardEl) return;
      const entityId = cardEl.getAttribute('data-entity-id');
      const pct = Number(slider.value);
      const ratio = pct / 100;

      state.cardCutaway.set(entityId, ratio);
      syncSliderVisual(slider);
      const valEl = cardEl.querySelector('.card-peel-val');
      if (valEl) valEl.textContent = pct + '%';

      const rec = cardInstances.get(entityId);
      if (rec && rec.isoCtl && typeof rec.isoCtl.setCutaway === 'function') {
        rec.isoCtl.setCutaway(ratio);
      }
    });
  }

  /* ------------------------------------------------------------------------
     SECTION 4: FULL-SCREEN DEEP-DIVE BLUEPRINT INSPECTOR MODAL
     ------------------------------------------------------------------------ */
  function destroyModalVisual() {
    if (!modalInstance) return;
    destroyVisualRecord(modalInstance, 'modal');
    modalInstance = null;
  }

  function updateModalLabelModeUI() {
    if (!dom.modalLabelsControl) return;
    dom.modalLabelsControl.querySelectorAll('[data-modal-label-mode]').forEach(function (btn) {
      const active = btn.getAttribute('data-modal-label-mode') === state.modalLabelMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function switchModalView(view, initialStep) {
    if (!state.modalEntityId) return;
    const entity = entityMap.get(state.modalEntityId);
    if (!entity) return;
    const cfg = getVisualConfig(entity.id);
    const activeView = cfg.views.indexOf(view) !== -1 ? view : cfg.primary;
    state.modalView = activeView;

    destroyModalVisual();

    /* Update modal tabs */
    if (dom.modalViewTabs) {
      dom.modalViewTabs.querySelectorAll('[data-modal-view]').forEach(function (tab) {
        const active = tab.getAttribute('data-modal-view') === activeView;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    if (dom.modalViewTag) {
      dom.modalViewTag.textContent = getViewTabLabel(activeView, cfg).toUpperCase();
    }

    if (dom.modalStage) {
      dom.modalStage.classList.toggle('is-diagram-mode', activeView === 'diagram');
    }

    if (dom.modalPane3d) dom.modalPane3d.hidden = (activeView !== '3d');
    if (dom.modalPaneDiagram) dom.modalPaneDiagram.hidden = (activeView !== 'diagram');
    if (dom.modalPaneLive3d) dom.modalPaneLive3d.hidden = (activeView !== 'live3d');

    /* Sync modal 3D image */
    if (activeView === '3d' && dom.modalArtImg && dom.modalArtFallback) {
      const hasFailed = state.failedImages.has(entity.id) || !entity.imagePath;
      dom.modalArtImg.hidden = hasFailed;
      dom.modalArtFallback.hidden = !hasFailed;
      dom.modalArtImg.alt = (entity.title || '') + ' high-resolution isometric 3D cutaway illustration';
      dom.modalArtImg.onerror = function () {
        state.failedImages.add(entity.id);
        dom.modalArtImg.hidden = true;
        dom.modalArtFallback.hidden = false;
      };
      if (!hasFailed) {
        dom.modalArtImg.src = entity.imagePath;
      } else {
        dom.modalArtImg.removeAttribute('src');
      }
    }

    /* Sync modal controls */
    updateModalLabelModeUI();
    const pct = Math.round(state.modalCutaway * 100);
    if (dom.modalCutawaySlider) {
      dom.modalCutawaySlider.value = String(pct);
      syncSliderVisual(dom.modalCutawaySlider);
    }
    if (dom.modalCutawayValue) dom.modalCutawayValue.textContent = pct + '%';
    if (dom.modalLiveLabelsBtn) {
      dom.modalLiveLabelsBtn.classList.toggle('is-active', state.modalLiveLabels);
      dom.modalLiveLabelsBtn.setAttribute('aria-pressed', state.modalLiveLabels ? 'true' : 'false');
      dom.modalLiveLabelsBtn.textContent = 'Labels: ' + (state.modalLiveLabels ? 'On' : 'Off');
    }

    modalInstance = mountVisualInto({
      entityId: entity.id,
      view: activeView,
      isModal: true,
      playbackKey: 'modal',
      artHost: dom.modalArtHost,
      artImg: dom.modalArtImg,
      artFallback: dom.modalArtFallback,
      diagHost: dom.modalDiagramHost,
      liveHost: dom.modalLive3dHost,
      liveCanvas: dom.modalCanvas,
      partsStrip: dom.modalPartsStrip,
      partsChips: dom.modalPartsChips,
      labelsControl: dom.modalLabelsControl,
      liveControls: dom.modalLive3dControls,
      walkthroughBar: dom.modalWalkthroughBar,
      labelMode: state.modalLabelMode,
      cutaway: state.modalCutaway,
      liveLabels: state.modalLiveLabels,
      speed: state.modalSpeed,
      initialStep: initialStep
    });
  }

  function renderModalChromeAndDatasheet(entity) {
    const accent = sanitizeColor(entity.accentColor, getLayerColor(entity.layer));
    const layer = layerMap.get(entity.layer);
    const layerCode = layer ? layer.code : getLayerCode(entity.layer);
    const plateNum = formatPlateNumber(entity.number);
    const cfg = getVisualConfig(entity.id);
    const kindInfo = getKindInfo(cfg.kind);
    const entityIndex = atlasData.entities.findIndex(function (e) { return e.id === entity.id; });

    if (dom.modalSheet) dom.modalSheet.style.setProperty('--modal-accent', accent);

    if (dom.modalBadges) {
      dom.modalBadges.innerHTML =
        '<span class="plate-pill">PLATE #' + escapeHtml(plateNum) + ' &middot; ' + escapeHtml(layerCode) + '</span>' +
        '<span class="acronym-pill" style="--entity-accent:' + accent + '">' + escapeHtml(entity.acronym || entity.id.toUpperCase()) + '</span>' +
        '<span class="kind-badge kind-' + escapeHtml(cfg.kind) + '">' + escapeHtml(kindInfo.label) + '</span>';
    }

    if (dom.modalTitle) dom.modalTitle.textContent = entity.title || '';
    if (dom.modalSubtitle) dom.modalSubtitle.textContent = entity.subtitle || '';
    if (dom.modalStepIndex) {
      dom.modalStepIndex.textContent = formatPlateNumber(entityIndex + 1) + ' / ' + formatPlateNumber(atlasData.entities.length);
    }

    if (dom.modalViewTabs) {
      dom.modalViewTabs.innerHTML = cfg.views.map(function (v) {
        return (
          '<button type="button" class="view-tab-btn" role="tab" aria-selected="false" data-modal-view="' + escapeHtml(v) + '">' +
            escapeHtml(getViewTabLabel(v, cfg)) +
          '</button>'
        );
      }).join('');
    }

    if (dom.modalWhyDisclosure && dom.modalWhyText) {
      dom.modalWhyDisclosure.open = false;
      dom.modalWhyDisclosure.hidden = !cfg.rationale;
      dom.modalWhyText.textContent = cfg.rationale || '';
    }

    /* Render Datasheet */
    if (!dom.modalDatasheet) return;

    const specs = Array.isArray(entity.specs) ? entity.specs : [];
    const specsHtml = specs.length > 0
      ? '<div class="spec-strip">' +
          specs.map(function (spec) {
            return (
              '<div class="spec-cell">' +
                '<span class="spec-label">' + escapeHtml(spec.label) + '</span>' +
                '<span class="spec-value">' + escapeHtml(spec.value) + '</span>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      : '';

    const fields = Array.isArray(entity.fields) ? entity.fields : [];
    const fieldsHtml = fields.length > 0
      ? '<div class="card-meta-section">' +
          '<span class="tech-section-label"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>RELATED ACADEMIC &amp; ENGINEERING FIELDS (CLICK TO FILTER ATLAS)</span>' +
          '<div class="card-fields-list">' +
            fields.map(function (field) {
              return '<button type="button" class="field-tag" data-modal-field="' + escapeHtml(field) + '">' + escapeHtml(field) + '</button>';
            }).join('') +
          '</div>' +
        '</div>'
      : '';

    const submodules = Array.isArray(entity.submodules) ? entity.submodules : [];
    const submodulesTableHtml = submodules.length > 0
      ? '<div class="card-meta-section">' +
          '<span class="tech-section-label"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>INTERNAL SUBMODULE ARCHITECTURE BREAKDOWN</span>' +
          '<div class="submodule-table-wrap">' +
            '<table class="submodule-table">' +
              '<thead><tr><th>Submodule Block</th><th>Architectural Role &amp; Function</th></tr></thead>' +
              '<tbody>' +
                submodules.map(function (sub) {
                  const subColor = sanitizeColor(sub.color, accent);
                  return (
                    '<tr>' +
                      '<td><span class="submodule-table-name"><span class="submodule-table-swatch" style="--sub-color:' + subColor + '"></span>' + escapeHtml(sub.name) + '</span></td>' +
                      '<td class="submodule-table-role">' + escapeHtml(sub.role) + '</td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>'
      : '';

    const directConns = Array.isArray(entity.connections) ? entity.connections : [];
    const reverseConns = (reverseConnMap.get(entity.id) || []).filter(function (rev) {
      return !directConns.some(function (dc) { return dc.targetId === rev.sourceId; });
    });

    const directConnHtml = directConns.length > 0
      ? directConns.map(function (conn) {
          const target = entityMap.get(conn.targetId);
          if (!target) return '';
          const tColor = sanitizeColor(target.accentColor, getLayerColor(target.layer));
          return (
            '<button type="button" class="modal-conn-card" data-modal-jump="' + escapeHtml(target.id) + '" style="--conn-accent:' + tColor + '">' +
              '<span class="modal-conn-card-main">' +
                '<span class="modal-conn-card-title">#' + escapeHtml(formatPlateNumber(target.number)) + ' ' + escapeHtml(target.acronym) + ' &mdash; ' + escapeHtml(target.title) + '</span>' +
                '<span class="modal-conn-card-rel">' + escapeHtml(conn.relation || 'Direct architectural interface') + '</span>' +
              '</span>' +
              '<span class="modal-conn-card-go">Inspect &rarr;</span>' +
            '</button>'
          );
        }).join('')
      : '<p class="modal-conn-empty">Top-level system boundary module.</p>';

    const reverseConnHtml = reverseConns.length > 0
      ? reverseConns.map(function (rev) {
          const source = entityMap.get(rev.sourceId);
          if (!source) return '';
          const sColor = sanitizeColor(source.accentColor, getLayerColor(source.layer));
          return (
            '<button type="button" class="modal-conn-card" data-modal-jump="' + escapeHtml(source.id) + '" style="--conn-accent:' + sColor + '">' +
              '<span class="modal-conn-card-main">' +
                '<span class="modal-conn-card-title">#' + escapeHtml(formatPlateNumber(source.number)) + ' ' + escapeHtml(source.acronym) + ' &mdash; ' + escapeHtml(source.title) + '</span>' +
                '<span class="modal-conn-card-rel">References via: ' + escapeHtml(rev.relation || 'system interconnect') + '</span>' +
              '</span>' +
              '<span class="modal-conn-card-go">Inspect &rarr;</span>' +
            '</button>'
          );
        }).join('')
      : '<p class="modal-conn-empty">All linked modules are listed under Direct Interfaces.</p>';

    dom.modalDatasheet.innerHTML =
      specsHtml +
      '<div class="modal-narrative-row">' +
        '<div class="modal-panel-box">' +
          '<span class="tech-section-label"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>WHAT IT DOES</span>' +
          '<p>' + formatRichText(entity.whatItDoes || '') + '</p>' +
        '</div>' +
        '<div class="modal-panel-box is-example" style="--modal-accent:' + accent + '">' +
          '<span class="tech-section-label" style="color:' + accent + '"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>REAL-WORLD CONCRETE EXAMPLE</span>' +
          '<p>' + formatRichText(entity.example || '') + '</p>' +
        '</div>' +
      '</div>' +
      fieldsHtml +
      submodulesTableHtml +
      '<div class="modal-conn-grid">' +
        '<div class="modal-conn-group">' +
          '<span class="tech-section-label"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>DIRECT INTERFACES (' + directConns.length + ')</span>' +
          '<div class="modal-conn-list">' + directConnHtml + '</div>' +
        '</div>' +
        '<div class="modal-conn-group">' +
          '<span class="tech-section-label"><span class="label-square" style="background:' + accent + '" aria-hidden="true"></span>UPSTREAM &amp; PEER REFERENCES (' + reverseConns.length + ')</span>' +
          '<div class="modal-conn-list">' + reverseConnHtml + '</div>' +
        '</div>' +
      '</div>';
  }

  function openInspectorModal(entityId, options) {
    const opts = options || {};
    const entity = entityMap.get(entityId);
    if (!entity || !dom.modal) return;

    pauseAllWalkthroughs();

    const wasClosed = dom.modal.hidden;
    if (wasClosed) {
      lastFocusedElement = document.activeElement;
    }

    const cfg = getVisualConfig(entityId);
    const requestedView = opts.view || getCardActiveView(entityId) || cfg.primary;
    const resolvedView = cfg.views.indexOf(requestedView) !== -1 ? requestedView : cfg.primary;

    state.modalEntityId = entityId;
    state.modalLabelMode = getCardLabelMode(entityId);
    state.modalCutaway = getCardCutaway(entityId);
    state.modalLiveLabels = getCardLiveLabels(entityId);
    state.modalSpeed = getCardSpeed(entityId);

    renderModalChromeAndDatasheet(entity);

    dom.modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (dom.modalBody) dom.modalBody.scrollTop = 0;

    switchModalView(resolvedView, opts.step !== undefined ? opts.step : null);

    if (wasClosed && dom.modalCloseBtn) {
      dom.modalCloseBtn.focus();
    }
  }

  function stepModalEntity(delta) {
    if (!state.modalEntityId || !atlasData.entities.length) return;
    const idx = atlasData.entities.findIndex(function (e) { return e.id === state.modalEntityId; });
    if (idx === -1) return;
    const nextIdx = (idx + delta + atlasData.entities.length) % atlasData.entities.length;
    const nextEnt = atlasData.entities[nextIdx];
    const nextCfg = getVisualConfig(nextEnt.id);
    openInspectorModal(nextEnt.id, { view: nextCfg.primary });
  }

  function closeInspectorModal() {
    if (!dom.modal || dom.modal.hidden) return;
    destroyModalVisual();
    dom.modal.hidden = true;
    state.modalEntityId = null;
    document.body.style.overflow = '';

    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
      lastFocusedElement = null;
    }
  }

  function bindModalEvents() {
    if (dom.modalBackdrop) dom.modalBackdrop.addEventListener('click', closeInspectorModal);
    if (dom.modalCloseBtn) dom.modalCloseBtn.addEventListener('click', closeInspectorModal);
    if (dom.modalPrevBtn) dom.modalPrevBtn.addEventListener('click', function () { stepModalEntity(-1); });
    if (dom.modalNextBtn) dom.modalNextBtn.addEventListener('click', function () { stepModalEntity(1); });

    if (dom.modalViewTabs) {
      dom.modalViewTabs.addEventListener('click', function (evt) {
        const tab = evt.target.closest('[data-modal-view]');
        if (tab) switchModalView(tab.getAttribute('data-modal-view'), null);
      });
    }

    if (dom.modalStage) {
      dom.modalStage.addEventListener('click', function (evt) {
        const sw = evt.target.closest('[data-modal-switch-view]');
        if (sw) switchModalView(sw.getAttribute('data-modal-switch-view'), null);
      });
    }

    if (dom.modalLabelsControl) {
      dom.modalLabelsControl.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-modal-label-mode]');
        if (!btn) return;
        state.modalLabelMode = btn.getAttribute('data-modal-label-mode');
        updateModalLabelModeUI();
        if (modalInstance && modalInstance.annoCtl && typeof modalInstance.annoCtl.setMode === 'function') {
          modalInstance.annoCtl.setMode(state.modalLabelMode);
        }
      });
    }

    if (dom.modalCutawaySlider) {
      dom.modalCutawaySlider.addEventListener('input', function () {
        const pct = Number(dom.modalCutawaySlider.value);
        state.modalCutaway = pct / 100;
        syncSliderVisual(dom.modalCutawaySlider);
        if (dom.modalCutawayValue) dom.modalCutawayValue.textContent = pct + '%';
        if (modalInstance && modalInstance.isoCtl && typeof modalInstance.isoCtl.setCutaway === 'function') {
          modalInstance.isoCtl.setCutaway(state.modalCutaway);
        }
      });
    }

    if (dom.modalLiveLabelsBtn) {
      dom.modalLiveLabelsBtn.addEventListener('click', function () {
        state.modalLiveLabels = !state.modalLiveLabels;
        dom.modalLiveLabelsBtn.classList.toggle('is-active', state.modalLiveLabels);
        dom.modalLiveLabelsBtn.setAttribute('aria-pressed', state.modalLiveLabels ? 'true' : 'false');
        dom.modalLiveLabelsBtn.textContent = 'Labels: ' + (state.modalLiveLabels ? 'On' : 'Off');
        if (modalInstance && modalInstance.isoCtl && typeof modalInstance.isoCtl.setLabels === 'function') {
          modalInstance.isoCtl.setLabels(state.modalLiveLabels);
        }
      });
    }

    if (dom.modalWtPrev) {
      dom.modalWtPrev.addEventListener('click', function () {
        handleWalkthroughAction(modalInstance, 'modal', dom.modalWalkthroughBar, 'prev');
      });
    }
    if (dom.modalWtPlay) {
      dom.modalWtPlay.addEventListener('click', function () {
        handleWalkthroughAction(modalInstance, 'modal', dom.modalWalkthroughBar, 'playToggle');
      });
    }
    if (dom.modalWtNext) {
      dom.modalWtNext.addEventListener('click', function () {
        handleWalkthroughAction(modalInstance, 'modal', dom.modalWalkthroughBar, 'next');
      });
    }
    if (dom.modalWtSpeedPills) {
      dom.modalWtSpeedPills.addEventListener('click', function (evt) {
        const btn = evt.target.closest('[data-modal-wt-speed]');
        if (!btn) return;
        const spd = Number(btn.getAttribute('data-modal-wt-speed')) || 1;
        state.modalSpeed = spd;
        handleWalkthroughAction(modalInstance, 'modal', dom.modalWalkthroughBar, 'speed', spd);
      });
    }

    if (dom.modalDatasheet) {
      dom.modalDatasheet.addEventListener('click', function (evt) {
        const connBtn = evt.target.closest('[data-modal-jump]');
        if (connBtn) {
          const targetId = connBtn.getAttribute('data-modal-jump');
          if (targetId && entityMap.has(targetId)) {
            openInspectorModal(targetId, { view: getVisualConfig(targetId).primary });
          }
          return;
        }
        const fieldBtn = evt.target.closest('[data-modal-field]');
        if (fieldBtn) {
          const field = fieldBtn.getAttribute('data-modal-field');
          closeInspectorModal();
          setFieldFilter(field, true);
          showToast('Filtered atlas by field: ' + field);
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     QA URL PARAMS, HASH NAVIGATION & GLOBAL SHORTCUTS
     ------------------------------------------------------------------------ */
  function applyInitialUrlState() {
    let params = null;
    try {
      params = new URLSearchParams(window.location.search || '');
    } catch (e) {
      params = null;
    }

    /* ?view=recommended|3d|diagram|live3d */
    if (params) {
      const viewParam = (params.get('view') || '').trim().toLowerCase();
      if (['recommended', '3d', 'diagram', 'live3d'].indexOf(viewParam) !== -1) {
        state.globalView = viewParam;
        updateGlobalViewUI();
      }
    }

    renderGallery();

    /* ?open=<id>&tab=<3d|diagram|live3d>&step=<n> */
    if (params) {
      const openId = (params.get('open') || '').trim();
      if (openId && entityMap.has(openId)) {
        const tabParam = (params.get('tab') || '').trim().toLowerCase();
        const stepRaw = params.get('step');
        const stepVal = (stepRaw !== null && stepRaw !== '') ? Number(stepRaw) : null;
        openInspectorModal(openId, {
          view: tabParam || getVisualConfig(openId).primary,
          step: Number.isFinite(stepVal) ? stepVal : null
        });
        return;
      }
    }

    /* #<card-anchor> scrolling */
    const rawHash = (window.location.hash || '').replace(/^#/, '').trim();
    if (rawHash) {
      const strippedId = rawHash.replace(/^card-/, '');
      const jumpHash = function () {
        if (entityMap.has(strippedId)) {
          navigateToEntity(strippedId, { instant: true, silent: true });
        } else {
          const el = document.getElementById(rawHash);
          if (el) {
            el.scrollIntoView({ behavior: 'instant', block: 'start' });
          }
        }
      };
      window.requestAnimationFrame(function () { window.setTimeout(jumpHash, 80); });
      window.addEventListener('load', function () { window.setTimeout(jumpHash, 60); }, { once: true });
    }
  }

  function bindGlobalShortcuts() {
    document.addEventListener('keydown', function (evt) {
      const modalOpen = dom.modal && !dom.modal.hidden;

      if (evt.key === 'Escape' && modalOpen) {
        evt.preventDefault();
        closeInspectorModal();
        return;
      }

      if (modalOpen) {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
          if (evt.key === 'ArrowLeft') {
            evt.preventDefault();
            stepModalEntity(-1);
          } else if (evt.key === 'ArrowRight') {
            evt.preventDefault();
            stepModalEntity(1);
          }
        }
        return;
      }

      if (evt.key === '/' && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          evt.preventDefault();
          if (dom.searchInput) {
            dom.searchInput.focus();
            dom.searchInput.select();
          }
        }
      }
    });

    if (dom.floatingTopBtn) {
      const onScroll = function () {
        dom.floatingTopBtn.hidden = window.scrollY < 520;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      dom.floatingTopBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      onScroll();
    }

    window.addEventListener('resize', function () {
      if (heroController && typeof heroController.resize === 'function') heroController.resize();
      if (modalInstance && modalInstance.isoCtl && typeof modalInstance.isoCtl.resize === 'function') {
        modalInstance.isoCtl.resize();
      }
    });

    window.addEventListener('beforeunload', function () {
      pauseAllWalkthroughs();
      destroyAllCardInstances();
      destroyModalVisual();
      if (heroResizeObserver) heroResizeObserver.disconnect();
      if (heroController && typeof heroController.destroy === 'function') heroController.destroy();
    });
  }

  /* ------------------------------------------------------------------------
     DOM CACHE & BOOTSTRAP
     ------------------------------------------------------------------------ */
  function cacheDom() {
    dom.headerEdition = document.getElementById('header-edition');
    dom.heroEditionMeta = document.getElementById('hero-edition-meta');
    dom.headerLayerNav = document.getElementById('header-layer-nav');
    dom.atlasTitle = document.getElementById('atlas-title');
    dom.atlasSubtitle = document.getElementById('atlas-subtitle');
    dom.heroLayerIndex = document.getElementById('hero-layer-index');
    dom.heroLiveIndicator = document.getElementById('hero-live-indicator');
    dom.heroLiveLabel = document.getElementById('hero-live-label');
    dom.heroCoordReadout = document.getElementById('hero-coord-readout');

    dom.heroExplodeSlider = document.getElementById('hero-explode-slider');
    dom.heroExplodeValue = document.getElementById('hero-explode-value');
    dom.heroCutawaySlider = document.getElementById('hero-cutaway-slider');
    dom.heroCutawayValue = document.getElementById('hero-cutaway-value');
    dom.heroSpeedPills = document.getElementById('hero-speed-pills');
    dom.heroAnimateBtn = document.getElementById('hero-animate-btn');
    dom.heroAnimateIcon = document.getElementById('hero-animate-icon');
    dom.heroAnimateText = document.getElementById('hero-animate-text');
    dom.heroResetBtn = document.getElementById('hero-reset-btn');
    dom.signalPathPills = document.getElementById('signal-path-pills');
    dom.signalPathTelemetry = document.getElementById('signal-path-telemetry');
    dom.heroCanvasStage = document.getElementById('hero-canvas-stage');
    dom.heroCanvas = document.getElementById('hero-iso-canvas');
    dom.heroHoverHud = document.getElementById('hero-hover-hud');
    dom.hudStratum = document.getElementById('hud-stratum');
    dom.hudAcronym = document.getElementById('hud-acronym');
    dom.hudTitle = document.getElementById('hud-title');
    dom.hudSummary = document.getElementById('hud-summary');

    dom.filterSection = document.getElementById('atlas-filters');
    dom.searchInput = document.getElementById('atlas-search');
    dom.searchClearBtn = document.getElementById('search-clear-btn');
    dom.searchKbd = document.getElementById('search-kbd');
    dom.resultCounter = document.getElementById('result-counter');
    dom.resetFiltersBtn = document.getElementById('reset-filters-btn');
    dom.fieldFilterPills = document.getElementById('field-filter-pills');

    dom.auditEyebrow = document.getElementById('audit-eyebrow');
    dom.auditSummaryStats = document.getElementById('audit-summary-stats');
    dom.auditToggleBtn = document.getElementById('audit-toggle-btn');
    dom.auditToggleLabel = document.getElementById('audit-toggle-label');
    dom.auditTableWrap = document.getElementById('audit-table-wrap');
    dom.auditTableBody = document.getElementById('audit-table-body');

    dom.gallerySection = document.getElementById('atlas-gallery-section');
    dom.gallery = document.getElementById('atlas-gallery');

    dom.modal = document.getElementById('inspector-modal');
    dom.modalBackdrop = document.getElementById('modal-backdrop');
    dom.modalSheet = document.getElementById('modal-sheet');
    dom.modalBody = document.getElementById('modal-body');
    dom.modalBadges = document.getElementById('modal-badges');
    dom.modalTitle = document.getElementById('modal-entity-title');
    dom.modalSubtitle = document.getElementById('modal-entity-subtitle');
    dom.modalViewTabs = document.getElementById('modal-view-tabs');
    dom.modalStepIndex = document.getElementById('modal-step-index');
    dom.modalPrevBtn = document.getElementById('modal-prev-btn');
    dom.modalNextBtn = document.getElementById('modal-next-btn');
    dom.modalCloseBtn = document.getElementById('modal-close-btn');

    dom.modalViewTag = document.getElementById('modal-view-tag');
    dom.modalWhyDisclosure = document.getElementById('modal-why-disclosure');
    dom.modalWhyText = document.getElementById('modal-why-text');
    dom.modalLabelsControl = document.getElementById('modal-labels-control');
    dom.modalLive3dControls = document.getElementById('modal-live3d-controls');
    dom.modalCutawaySlider = document.getElementById('modal-cutaway-slider');
    dom.modalCutawayValue = document.getElementById('modal-cutaway-value');
    dom.modalLiveLabelsBtn = document.getElementById('modal-live-labels-btn');

    dom.modalStage = document.getElementById('modal-stage');
    dom.modalPane3d = document.getElementById('modal-pane-3d');
    dom.modalPaneDiagram = document.getElementById('modal-pane-diagram');
    dom.modalPaneLive3d = document.getElementById('modal-pane-live3d');
    dom.modalArtHost = document.getElementById('modal-art-host');
    dom.modalArtImg = document.getElementById('modal-art-img');
    dom.modalArtFallback = document.getElementById('modal-art-fallback');
    dom.modalDiagramHost = document.getElementById('modal-diagram-host');
    dom.modalLive3dHost = document.getElementById('modal-live3d-host');
    dom.modalCanvas = document.getElementById('modal-iso-canvas');

    dom.modalPartsStrip = document.getElementById('modal-parts-strip');
    dom.modalPartsChips = document.getElementById('modal-parts-chips');
    dom.modalWalkthroughBar = document.getElementById('modal-walkthrough-bar');
    dom.modalWtPrev = document.getElementById('modal-wt-prev');
    dom.modalWtPlay = document.getElementById('modal-wt-play');
    dom.modalWtNext = document.getElementById('modal-wt-next');
    dom.modalWtSpeedPills = document.getElementById('modal-wt-speed-pills');
    dom.modalDatasheet = document.getElementById('modal-datasheet');

    dom.floatingTopBtn = document.getElementById('floating-top-btn');
    dom.toast = document.getElementById('atlas-toast');
  }

  function init() {
    cacheDom();

    if (!window.ATLAS_DATA || !Array.isArray(window.ATLAS_DATA.entities)) {
      if (dom.gallery) {
        dom.gallery.innerHTML =
          '<div class="atlas-error-banner">' +
            '<strong>DATA MODULE NOT LOADED (window.ATLAS_DATA)</strong>' +
            'Ensure <code>js/data.js</code> is present alongside <code>index.html</code> and reload the page.' +
          '</div>';
      }
      return;
    }

    atlasData = window.ATLAS_DATA;
    buildDataIndexes();

    hydrateStaticMeta();
    updateHeaderNavUI();
    updateGlobalViewUI();
    renderFigureAudit();
    renderFieldFilterPills();

    initHeroExplorer();
    bindHeaderEvents();
    bindFilterEvents();
    bindAuditEvents();
    bindGalleryEvents();
    bindModalEvents();
    bindGlobalShortcuts();

    applyInitialUrlState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
