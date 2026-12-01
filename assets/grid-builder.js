/**
 * Client Grid Builder — Interactive 3:4 Instagram Grid Composer (1080 × 1440)
 * Allows clients on Final Delivery pages to arrange their delivered portraits into
 * 7 classic 3:4 editorial grid templates, pan & pinch-to-zoom with strict cover
 * clamping (never leaving empty gaps), pick tones per cell, and download a
 * crisp 1080 × 1440 JPEG locally without affecting Google Drive or live servers.
 */
(function (root) {
  "use strict";

  const FORMATS = {
    post: { id: "post", label: "Post", ratioText: "3:4", w: 1080, h: 1440, gap: 8 },
    story: { id: "story", label: "Story", ratioText: "9:16", w: 1080, h: 1920, gap: 8 }
  };
  const EXPORT_W = FORMATS.post.w;
  const EXPORT_H = FORMATS.post.h;
  const BORDER_PX = FORMATS.post.gap;
  const MAX_ZOOM = 3.5;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  /**
   * Distributes `total` pixels across `count` cells with exact `gap` outer margins
   * and `gap` inner dividers, returning arrays of positions (`offsets`) and `sizes`.
   */
  function distributeTrack(total, count, gap) {
    const avail = total - gap * (count + 1);
    const base = Math.floor(avail / count);
    const rem = avail - base * count;
    const offsets = [];
    const sizes = [];
    let cursor = gap;
    for (let i = 0; i < count; i++) {
      const size = base + (i < rem ? 1 : 0);
      offsets.push(cursor);
      sizes.push(size);
      cursor += size + gap;
    }
    return { offsets, sizes };
  }

  function buildRegularGridCells(cols, rows, W, H, gap) {
    const xTrack = distributeTrack(W, cols, gap);
    const yTrack = distributeTrack(H, rows, gap);
    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({
          x: xTrack.offsets[c],
          y: yTrack.offsets[r],
          w: xTrack.sizes[c],
          h: yTrack.sizes[r]
        });
      }
    }
    return cells;
  }

  /**
   * Builds a split grid with `topCols` portrait boxes on the top row (`topRatio` of
   * drawable height) and 1 full-width box on the bottom row, matching uniform `gap`.
   */
  function buildTopColsPlusBottomCells(topCols, topRatio, W, H, gap) {
    const availH = H - gap * 3;
    const topH = Math.round(availH * topRatio);
    const bottomH = availH - topH;
    const topX = distributeTrack(W, topCols, gap);
    const bottomX = distributeTrack(W, 1, gap);
    const cells = [];
    for (let c = 0; c < topCols; c++) {
      cells.push({ x: topX.offsets[c], y: gap, w: topX.sizes[c], h: topH });
    }
    cells.push({ x: bottomX.offsets[0], y: gap + topH + gap, w: bottomX.sizes[0], h: bottomH });
    return cells;
  }

  const TEMPLATES = [
    {
      id: "2x2",
      label: "2×2",
      title: "2×2 Grid (4 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(2, 2, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="1" x2="12" y2="31" stroke="currentColor" stroke-width="1.4"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "2+1",
      label: "2+1",
      title: "2 Top + 1 Wide Bottom · Equal Split (3 Photos)",
      buildCells: (W, H, gap) => buildTopColsPlusBottomCells(2, 0.50, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="1" x2="12" y2="16" stroke="currentColor" stroke-width="1.4"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "2+1-v2",
      label: "2+1 v2",
      title: "2 Tall Top + 1 Wide Bottom (3 Photos)",
      buildCells: (W, H, gap) => buildTopColsPlusBottomCells(2, 0.5814, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="1" x2="12" y2="18.6" stroke="currentColor" stroke-width="1.4"/><line x1="1" y1="18.6" x2="23" y2="18.6" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "3+1",
      label: "3+1",
      title: "3 Top + 1 Wide Bottom · Equal Split (4 Photos)",
      buildCells: (W, H, gap) => buildTopColsPlusBottomCells(3, 0.50, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="8.3" y1="1" x2="8.3" y2="16" stroke="currentColor" stroke-width="1.2"/><line x1="15.7" y1="1" x2="15.7" y2="16" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "3+1-v2",
      label: "3+1 v2",
      title: "3 Tall Top + 1 Wide Bottom (4 Photos)",
      buildCells: (W, H, gap) => buildTopColsPlusBottomCells(3, 0.5521, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="8.3" y1="1" x2="8.3" y2="17.7" stroke="currentColor" stroke-width="1.2"/><line x1="15.7" y1="1" x2="15.7" y2="17.7" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="17.7" x2="23" y2="17.7" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "3x2",
      label: "3×2",
      title: "3 Columns × 2 Rows (6 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(3, 2, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="8.3" y1="1" x2="8.3" y2="31" stroke="currentColor" stroke-width="1.3"/><line x1="15.7" y1="1" x2="15.7" y2="31" stroke="currentColor" stroke-width="1.3"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "3x3",
      label: "3×3",
      title: "3×3 Grid (9 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(3, 3, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="8.3" y1="1" x2="8.3" y2="31" stroke="currentColor" stroke-width="1.2"/><line x1="15.7" y1="1" x2="15.7" y2="31" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="11" x2="23" y2="11" stroke="currentColor" stroke-width="1.2"/><line x1="1" y1="21" x2="23" y2="21" stroke="currentColor" stroke-width="1.2"/></svg>`
    },
    {
      id: "4x4",
      label: "4×4",
      title: "4×4 Grid (16 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(4, 4, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="6.5" y1="1" x2="6.5" y2="31" stroke="currentColor" stroke-width="1"/><line x1="12" y1="1" x2="12" y2="31" stroke="currentColor" stroke-width="1"/><line x1="17.5" y1="1" x2="17.5" y2="31" stroke="currentColor" stroke-width="1"/><line x1="1" y1="8.5" x2="23" y2="8.5" stroke="currentColor" stroke-width="1"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1"/><line x1="1" y1="23.5" x2="23" y2="23.5" stroke="currentColor" stroke-width="1"/></svg>`
    },
    {
      id: "1x2",
      label: "1×2",
      title: "1×2 Stacked Pair (2 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(1, 2, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="1" y1="16" x2="23" y2="16" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "1x3",
      label: "1×3",
      title: "1×3 Stacked Strip (3 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(1, 3, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="1" y1="11" x2="23" y2="11" stroke="currentColor" stroke-width="1.4"/><line x1="1" y1="21" x2="23" y2="21" stroke="currentColor" stroke-width="1.4"/></svg>`
    },
    {
      id: "2x1",
      label: "2×1",
      title: "2×1 Side-by-Side (2 Photos)",
      buildCells: (W, H, gap) => buildRegularGridCells(2, 1, W, H, gap),
      svg: `<svg viewBox="0 0 24 32" aria-hidden="true"><rect x="1" y="1" width="22" height="30" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="1" x2="12" y2="31" stroke="currentColor" stroke-width="1.4"/></svg>`
    }
  ];

  function getTemplateById(id) {
    return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
  }

  /**
   * Computes cover-clamped position and draw dimensions inside any cell.
   * Because zoom >= 1 and panX/panY are normalized in [-1, 1], the image is
   * mathematically guaranteed to completely cover (cellW × cellH) with zero gaps.
   */
  function computeCellImageLayout(cellW, cellH, imgW, imgH, zoom, panX, panY, rotation = 0) {
    const safeCellW = Math.max(1, Number(cellW) || 1);
    const safeCellH = Math.max(1, Number(cellH) || 1);
    const safeImgW = Math.max(1, Number(imgW) || 1);
    const safeImgH = Math.max(1, Number(imgH) || 1);

    const rot = ((Math.round((Number(rotation) || 0) / 90) * 90) % 360 + 360) % 360;
    const isQuarterTurn = (rot === 90 || rot === 270);
    const effW = isQuarterTurn ? safeImgH : safeImgW;
    const effH = isQuarterTurn ? safeImgW : safeImgH;

    const coverScale = Math.max(safeCellW / effW, safeCellH / effH);
    const clampedZoom = clamp(Number(zoom) || 1, 1, MAX_ZOOM);
    const scale = coverScale * clampedZoom;
    const drawW = safeImgW * scale;
    const drawH = safeImgH * scale;
    const boundW = effW * scale;
    const boundH = effH * scale;

    const maxOffsetX = Math.max(0, (boundW - safeCellW) / 2);
    const maxOffsetY = Math.max(0, (boundH - safeCellH) / 2);

    const normPanX = clamp(Number(panX) || 0, -1, 1);
    const normPanY = clamp(Number(panY) || 0, -1, 1);

    const centerX = safeCellW / 2 + normPanX * maxOffsetX;
    const centerY = safeCellH / 2 + normPanY * maxOffsetY;
    const left = centerX - boundW / 2;
    const top = centerY - boundH / 2;

    return {
      left,
      top,
      centerX,
      centerY,
      drawW,
      drawH,
      boundW,
      boundH,
      maxOffsetX,
      maxOffsetY,
      zoom: clampedZoom,
      panX: normPanX,
      panY: normPanY,
      rotation: rot
    };
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Appends &cors=1 so Safari never reuses a previously cached non-CORS <img>
   * response when loading with crossOrigin="anonymous" for Canvas export.
   */
  function toCorsSafeUrl(url) {
    const raw = String(url || "").trim();
    if (!raw) return "";
    if (/^(data:|blob:)/i.test(raw)) return raw;
    if (/[?&]cors=1(?:&|$)/.test(raw)) return raw;
    return `${raw}${raw.includes("?") ? "&" : "?"}cors=1`;
  }

  const mathExports = {
    FORMATS,
    EXPORT_W,
    EXPORT_H,
    BORDER_PX,
    MAX_ZOOM,
    TEMPLATES: TEMPLATES.map((t) => ({ id: t.id, label: t.label, title: t.title })),
    getTemplateCells: (templateId, W = EXPORT_W, H = EXPORT_H, gap = BORDER_PX) => {
      return getTemplateById(templateId).buildCells(W, H, gap);
    },
    computeCellImageLayout,
    toCorsSafeUrl
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = mathExports;
  }
  if (root) {
    root.__khGridBuilderMath = mathExports;
  }

  if (typeof document === "undefined") {
    return;
  }

  // Exported singleton modal state
  let activeModalEl = null;

  function loadCorsImage(primaryUrl, fallbackUrl) {
    return new Promise((resolve, reject) => {
      const tryUrls = [];
      if (primaryUrl) tryUrls.push(toCorsSafeUrl(primaryUrl));
      if (fallbackUrl && fallbackUrl !== primaryUrl) tryUrls.push(toCorsSafeUrl(fallbackUrl));

      let idx = 0;
      function attemptNext() {
        if (idx >= tryUrls.length) {
          reject(new Error("Could not load portrait for export."));
          return;
        }
        const url = tryUrls[idx++];
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.decoding = "async";
        img.onload = () => resolve(img);
        img.onerror = () => attemptNext();
        img.src = url;
      }
      attemptNext();
    });
  }

  root.openClientGridBuilder = function openClientGridBuilder(options) {
    const opts = options || {};
    const catalog = opts.catalog || { looks: [] };
    const shoot = opts.shoot || {};
    const safeSlugName = opts.safeSlugName || "koray-hussein";
    const withDeliveryImgCb = typeof opts.withDeliveryImgCb === "function" ? opts.withDeliveryImgCb : (u) => u;
    const resolveOriginalUrl = typeof opts.resolveOriginalUrl === "function" ? opts.resolveOriginalUrl : () => "";
    const getToneShort = typeof opts.getToneShort === "function"
      ? opts.getToneShort
      : (k) => String(k || "Colour").toUpperCase();
    const supportsNativePhotoShare = typeof opts.supportsNativePhotoShare === "function"
      ? opts.supportsNativePhotoShare
      : () => false;
    const triggerBlobDownload = typeof opts.triggerBlobDownload === "function"
      ? opts.triggerBlobDownload
      : (blob, filename) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            a.remove();
            URL.revokeObjectURL(url);
          }, 1500);
        };

    // Flatten delivered portraits while preserving Look metadata and available tones
    const looks = Array.isArray(catalog.looks) ? catalog.looks : [];
    const allPhotos = [];
    looks.forEach((look, lIdx) => {
      const items = Array.isArray(look.items) ? look.items : [];
      items.forEach((item, pIdx) => {
        const versions = item.versions || {};
        const toneKeys = Object.keys(versions);
        if (toneKeys.length === 0) return;
        const defaultTone = (item.defaultTone && versions[item.defaultTone]) ? item.defaultTone : toneKeys[0];
        allPhotos.push({
          photoKey: `${look.id || lIdx}::${item.filename || pIdx}`,
          lookId: look.id || `look-${lIdx}`,
          lookTitle: look.title || item.lookTitle || `Look ${lIdx + 1}`,
          title: item.title || item.filename || `Portrait ${pIdx + 1}`,
          filename: item.filename || `photo-${pIdx + 1}.jpg`,
          toneKeys,
          defaultTone,
          versions
        });
      });
    });

    if (activeModalEl) {
      activeModalEl.remove();
      activeModalEl = null;
    }

    const canNativeShare = supportsNativePhotoShare();
    let activeFormatId = "post";
    let activeTemplateId = "2x2";
    let selectedCellIndex = 0;
    let activeLookFilter = "all";
    let pickerToneOverride = "auto";
    let isExporting = false;
    let statusMessage = "";

    function getActiveFormat() {
      return FORMATS[activeFormatId] || FORMATS.post;
    }

    // Slot state stored up to 16 cells (for 4x4), preserved when switching templates or formats
    const slotStates = Array.from({ length: 16 }, () => null);
    // Track natural dimensions keyed by image URL so preview & canvas layout stay in sync
    const naturalSizeCache = new Map();

    const modal = document.createElement("div");
    modal.className = "kh-gb-overlay";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Custom Grid Builder");
    activeModalEl = modal;

    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const initFmt = getActiveFormat();
    modal.innerHTML = `
      <div class="kh-gb-shell">
        <header class="kh-gb-topbar">
          <div class="kh-gb-brand">
            <span class="kh-gb-kicker" id="kh-gb-kicker">INSTAGRAM STUDIO · ${initFmt.w} × ${initFmt.h} (${initFmt.label.toUpperCase()})</span>
            <h2 class="kh-gb-heading">build your own grid</h2>
          </div>
          <div class="kh-gb-top-actions">
            <button type="button" class="kh-gb-text-btn" id="kh-gb-autofill-btn" title="Fill empty boxes with your photos">Auto-Fill</button>
            <button type="button" class="kh-gb-text-btn" id="kh-gb-clear-all-btn" title="Clear all boxes">Clear</button>
            <button type="button" class="kh-gb-close-btn" id="kh-gb-close-btn" aria-label="Close Grid Builder">&times;</button>
          </div>
        </header>

        <div class="kh-gb-workspace">
          <!-- Left / Top: Interactive Editorial Grid Stage -->
          <div class="kh-gb-stage-col">
            <div class="kh-gb-stage-frame" id="kh-gb-stage-frame">
              <div class="kh-gb-stage" id="kh-gb-stage" style="aspect-ratio:${initFmt.w} / ${initFmt.h};" aria-label="Interactive photo grid canvas"></div>
            </div>

            <!-- Active Cell Quick Controls -->
            <div class="kh-gb-cell-bar" id="kh-gb-cell-bar">
              <div class="kh-gb-cell-bar-top">
                <span class="kh-gb-cell-label" id="kh-gb-cell-label">Box 1</span>
                <div class="kh-gb-cell-tones" id="kh-gb-cell-tones"></div>
                <div class="kh-gb-cell-btns">
                  <button type="button" class="kh-gb-chip-btn" id="kh-gb-swap-cell-btn" disabled>Swap</button>
                  <button type="button" class="kh-gb-chip-btn" id="kh-gb-rotate-cell-btn" disabled title="Rotate 90°">&#8635; 90°</button>
                  <button type="button" class="kh-gb-chip-btn" id="kh-gb-reset-crop-btn" disabled>Reset Fit</button>
                  <button type="button" class="kh-gb-chip-btn is-danger" id="kh-gb-clear-cell-btn" disabled>Remove</button>
                </div>
              </div>
              <label class="kh-gb-zoom-row" for="kh-gb-zoom-slider">
                <span class="kh-gb-zoom-label">Zoom</span>
                <input type="range" id="kh-gb-zoom-slider" class="kh-gb-zoom-slider" min="1" max="${MAX_ZOOM}" step="0.02" value="1" disabled>
                <span class="kh-gb-zoom-val" id="kh-gb-zoom-val">1.0×</span>
              </label>
            </div>
          </div>

          <!-- Right / Bottom: Format, Templates, Photo Picker & Export -->
          <div class="kh-gb-controls-col">
            <section class="kh-gb-panel-block kh-gb-layout-block" id="kh-gb-layout-block">
              <div class="kh-gb-block-head">
                <span class="kh-gb-block-title" id="kh-gb-layout-heading">1. Format &amp; Layout</span>
                <div class="kh-gb-format-toggle" id="kh-gb-format-toggle" role="group" aria-label="Instagram grid format">
                  <button type="button" class="kh-gb-format-btn is-active" data-gb-format="post" aria-pressed="true">Post <span class="kh-gb-format-dim">3:4</span></button>
                  <button type="button" class="kh-gb-format-btn" data-gb-format="story" aria-pressed="false">Story <span class="kh-gb-format-dim">9:16</span></button>
                </div>
              </div>
              <div class="kh-gb-block-subhead">
                <span class="kh-gb-block-hint" id="kh-gb-template-title"></span>
              </div>
              <div class="kh-gb-template-strip" id="kh-gb-template-strip">
                ${TEMPLATES.map((tpl) => `
                  <button type="button" class="kh-gb-tpl-btn ${tpl.id === activeTemplateId ? "is-active" : ""}" data-gb-tpl="${tpl.id}" title="${escapeHtml(tpl.title)}">
                    <span class="kh-gb-tpl-svg">${tpl.svg}</span>
                    <span class="kh-gb-tpl-label">${escapeHtml(tpl.label)}</span>
                  </button>
                `).join("")}
              </div>
            </section>

            <div class="kh-gb-sheet-backdrop" id="kh-gb-sheet-backdrop"></div>
            <section class="kh-gb-panel-block kh-gb-picker-block" id="kh-gb-picker-block">
              <div class="kh-gb-sheet-header">
                <span class="kh-gb-sheet-title" id="kh-gb-sheet-title">Pick Photo for Box 1</span>
                <button type="button" class="kh-gb-sheet-close" id="kh-gb-sheet-close">Done</button>
              </div>
              <div class="kh-gb-block-head">
                <span class="kh-gb-block-title">2. Tap a Box, Then Pick Photo</span>
                <div class="kh-gb-picker-tone-pills" id="kh-gb-picker-tone-pills"></div>
              </div>

              ${looks.length > 1 ? `
                <div class="kh-gb-look-pills" id="kh-gb-look-pills">
                  <button type="button" class="kh-gb-look-pill is-active" data-gb-look="all">All Looks</button>
                  ${looks.map((l) => `
                    <button type="button" class="kh-gb-look-pill" data-gb-look="${escapeHtml(l.id)}">${escapeHtml(l.title)}</button>
                  `).join("")}
                </div>
              ` : ""}

              <div class="kh-gb-photo-grid" id="kh-gb-photo-grid"></div>
            </section>

            <footer class="kh-gb-export-footer">
              <p class="kh-gb-status" id="kh-gb-status">Drag to position &middot; Use slider to zoom &middot; Exports at ${initFmt.w}×${initFmt.h} px</p>
              <div class="kh-gb-export-actions">
                <button type="button" class="kh-gb-export-btn is-gold" id="kh-gb-download-btn">
                  &darr; Download ${initFmt.label} (${initFmt.w}×${initFmt.h})
                </button>
                ${canNativeShare ? `
                  <button type="button" class="kh-gb-export-btn is-outline" id="kh-gb-share-btn">
                    Save to Camera Roll
                  </button>
                ` : ""}
              </div>
            </footer>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const kickerEl = modal.querySelector("#kh-gb-kicker");
    const stageFrameEl = modal.querySelector("#kh-gb-stage-frame");
    const stageEl = modal.querySelector("#kh-gb-stage");
    const formatToggleEl = modal.querySelector("#kh-gb-format-toggle");
    const templateStripEl = modal.querySelector("#kh-gb-template-strip");
    const templateTitleEl = modal.querySelector("#kh-gb-template-title");
    const pickerBlockEl = modal.querySelector("#kh-gb-picker-block");
    const sheetBackdropEl = modal.querySelector("#kh-gb-sheet-backdrop");
    const sheetTitleEl = modal.querySelector("#kh-gb-sheet-title");
    const sheetCloseEl = modal.querySelector("#kh-gb-sheet-close");
    const photoGridEl = modal.querySelector("#kh-gb-photo-grid");
    const lookPillsEl = modal.querySelector("#kh-gb-look-pills");
    const pickerTonePillsEl = modal.querySelector("#kh-gb-picker-tone-pills");
    const cellLabelEl = modal.querySelector("#kh-gb-cell-label");
    const cellTonesEl = modal.querySelector("#kh-gb-cell-tones");
    const zoomSliderEl = modal.querySelector("#kh-gb-zoom-slider");
    const zoomValEl = modal.querySelector("#kh-gb-zoom-val");
    const swapCellBtn = modal.querySelector("#kh-gb-swap-cell-btn");
    const rotateCellBtn = modal.querySelector("#kh-gb-rotate-cell-btn");
    const resetCropBtn = modal.querySelector("#kh-gb-reset-crop-btn");
    const clearCellBtn = modal.querySelector("#kh-gb-clear-cell-btn");
    const downloadBtn = modal.querySelector("#kh-gb-download-btn");
    const shareBtn = modal.querySelector("#kh-gb-share-btn");
    const statusEl = modal.querySelector("#kh-gb-status");
    const autoFillBtn = modal.querySelector("#kh-gb-autofill-btn");
    const clearAllBtn = modal.querySelector("#kh-gb-clear-all-btn");
    const closeBtn = modal.querySelector("#kh-gb-close-btn");

    let lastGestureWasTapOnEmpty = false;
    let sheetOpenedAt = 0;

    function isMobileLayout() {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(max-width: 820px)").matches;
    }

    function syncStageSize() {
      if (!stageFrameEl || !stageEl) return;
      const availW = stageFrameEl.clientWidth;
      const availH = stageFrameEl.clientHeight;
      if (availW <= 0 || availH <= 0) return;
      const fmt = getActiveFormat();
      const scale = Math.min(availW / fmt.w, availH / fmt.h);
      stageEl.style.width = `${Math.max(120, Math.floor(fmt.w * scale))}px`;
      stageEl.style.height = `${Math.max(160, Math.floor(fmt.h * scale))}px`;
    }

    function openMobilePicker() {
      if (!pickerBlockEl) return;
      sheetOpenedAt = Date.now();
      if (sheetTitleEl) sheetTitleEl.textContent = `Pick Photo for Box ${selectedCellIndex + 1}`;
      pickerBlockEl.classList.add("is-sheet-open");
      if (sheetBackdropEl) sheetBackdropEl.classList.add("is-sheet-open");
    }

    function closeMobilePicker() {
      if (!pickerBlockEl) return;
      pickerBlockEl.classList.remove("is-sheet-open");
      if (sheetBackdropEl) sheetBackdropEl.classList.remove("is-sheet-open");
    }

    // Collect distinct available tones across all delivered portraits for global picker filter
    const availableToneSet = new Set();
    allPhotos.forEach((p) => p.toneKeys.forEach((tk) => availableToneSet.add(tk)));
    const distinctTones = Array.from(availableToneSet);

    function renderPickerTonePills() {
      if (distinctTones.length <= 1) {
        pickerTonePillsEl.innerHTML = "";
        return;
      }
      pickerTonePillsEl.innerHTML = `
        <button type="button" class="kh-gb-tone-mini ${pickerToneOverride === "auto" ? "is-active" : ""}" data-gb-picker-tone="auto">Default</button>
        ${distinctTones.map((tk) => `
          <button type="button" class="kh-gb-tone-mini ${pickerToneOverride === tk ? "is-active" : ""}" data-gb-picker-tone="${escapeHtml(tk)}">${escapeHtml(getToneShort(tk, shoot))}</button>
        `).join("")}
      `;
    }

    function getFilteredPhotos() {
      if (activeLookFilter === "all") return allPhotos;
      return allPhotos.filter((p) => p.lookId === activeLookFilter);
    }

    function resolvePhotoVersion(photo, preferredTone) {
      if (!photo) return null;
      const tk = (preferredTone && preferredTone !== "auto" && photo.versions[preferredTone])
        ? preferredTone
        : photo.defaultTone;
      return {
        toneKey: tk,
        version: photo.versions[tk] || photo.versions[photo.toneKeys[0]]
      };
    }

    function getPlacedPhotoInfo(slot) {
      if (!slot || !slot.photo) return null;
      const resolved = resolvePhotoVersion(slot.photo, slot.toneKey);
      return resolved ? { photo: slot.photo, toneKey: resolved.toneKey, version: resolved.version } : null;
    }

    function applyCellImageTransform(cellIdx) {
      const cellEl = stageEl.querySelector(`[data-gb-cell="${cellIdx}"]`);
      if (!cellEl) return;
      const imgEl = cellEl.querySelector(".kh-gb-cell-img");
      const slot = slotStates[cellIdx];
      if (!imgEl || !slot || !slot.photo) return;

      const cellW = cellEl.clientWidth;
      const cellH = cellEl.clientHeight;
      if (cellW <= 0 || cellH <= 0) return;

      const info = getPlacedPhotoInfo(slot);
      const srcUrl = info && info.version ? withDeliveryImgCb(info.version.previewUrl) : "";
      const cachedDim = naturalSizeCache.get(srcUrl);
      const natW = (imgEl.naturalWidth > 0 ? imgEl.naturalWidth : (cachedDim && cachedDim.w)) || 1200;
      const natH = (imgEl.naturalHeight > 0 ? imgEl.naturalHeight : (cachedDim && cachedDim.h)) || 1800;

      const layout = computeCellImageLayout(cellW, cellH, natW, natH, slot.zoom, slot.panX, slot.panY, slot.rotation || 0);
      slot.zoom = layout.zoom;
      slot.panX = layout.panX;
      slot.panY = layout.panY;
      slot.rotation = layout.rotation;

      const tx = layout.centerX - layout.drawW / 2;
      const ty = layout.centerY - layout.drawH / 2;
      imgEl.style.width = `${layout.drawW}px`;
      imgEl.style.height = `${layout.drawH}px`;
      imgEl.style.transformOrigin = "center center";
      imgEl.style.transform = layout.rotation
        ? `translate3d(${tx}px, ${ty}px, 0) rotate(${layout.rotation}deg)`
        : `translate3d(${tx}px, ${ty}px, 0)`;
    }

    function refreshAllCellTransforms() {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const count = tpl.buildCells(fmt.w, fmt.h, fmt.gap).length;
      for (let i = 0; i < count; i++) {
        applyCellImageTransform(i);
      }
    }

    function setStatus(msg, isError) {
      statusMessage = msg || "";
      if (!statusEl) return;
      const fmt = getActiveFormat();
      statusEl.textContent = statusMessage || `Drag to position · Use slider to zoom · Exports at ${fmt.w}×${fmt.h} px`;
      statusEl.classList.toggle("is-error", !!isError);
    }

    function syncFormatChrome() {
      const fmt = getActiveFormat();
      if (kickerEl) {
        kickerEl.textContent = `INSTAGRAM STUDIO · ${fmt.w} × ${fmt.h} (${fmt.label.toUpperCase()})`;
      }
      stageEl.style.aspectRatio = `${fmt.w} / ${fmt.h}`;
      stageEl.classList.toggle("is-story", fmt.id === "story");
      syncStageSize();
      if (formatToggleEl) {
        formatToggleEl.querySelectorAll("[data-gb-format]").forEach((btn) => {
          const isMatch = btn.dataset.gbFormat === fmt.id;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
        });
      }
      if (!isExporting) {
        downloadBtn.innerHTML = `&darr; Download ${fmt.label} (${fmt.w}×${fmt.h})`;
      }
      if (!statusMessage) setStatus("");
    }

    function updateCellBar() {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const cells = tpl.buildCells(fmt.w, fmt.h, fmt.gap);
      if (selectedCellIndex >= cells.length) selectedCellIndex = 0;

      const slot = slotStates[selectedCellIndex];
      const hasPhoto = !!(slot && slot.photo);
      const placedCount = cells.filter((_, idx) => !!(slotStates[idx] && slotStates[idx].photo)).length;

      templateTitleEl.textContent = `${fmt.label} (${fmt.ratioText}) · ${tpl.title} · ${placedCount}/${cells.length} filled`;

      if (hasPhoto) {
        const info = getPlacedPhotoInfo(slot);
        cellLabelEl.textContent = `Box ${selectedCellIndex + 1} · ${slot.photo.title}`;
        zoomSliderEl.disabled = false;
        zoomSliderEl.value = String(clamp(slot.zoom || 1, 1, MAX_ZOOM));
        zoomValEl.textContent = `${(slot.zoom || 1).toFixed(2).replace(/\.00$/, ".0")}×`;
        if (swapCellBtn) swapCellBtn.disabled = false;
        if (rotateCellBtn) rotateCellBtn.disabled = false;
        resetCropBtn.disabled = false;
        clearCellBtn.disabled = false;

        if (slot.photo.toneKeys.length > 1) {
          cellTonesEl.innerHTML = slot.photo.toneKeys.map((tk) => `
            <button type="button" class="kh-gb-tone-mini ${info && info.toneKey === tk ? "is-active" : ""}" data-gb-cell-tone="${escapeHtml(tk)}">${escapeHtml(getToneShort(tk, shoot))}</button>
          `).join("");
        } else {
          cellTonesEl.innerHTML = "";
        }
      } else {
        cellLabelEl.textContent = `Box ${selectedCellIndex + 1} · Empty (tap box to pick)`;
        zoomSliderEl.disabled = true;
        zoomSliderEl.value = "1";
        zoomValEl.textContent = "1.0×";
        if (swapCellBtn) swapCellBtn.disabled = false;
        if (rotateCellBtn) rotateCellBtn.disabled = true;
        resetCropBtn.disabled = true;
        clearCellBtn.disabled = true;
        cellTonesEl.innerHTML = "";
      }

      downloadBtn.disabled = placedCount === 0 || isExporting;
      if (shareBtn) shareBtn.disabled = placedCount === 0 || isExporting;
    }

    function renderStage() {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const cells = tpl.buildCells(fmt.w, fmt.h, fmt.gap);
      if (selectedCellIndex >= cells.length) selectedCellIndex = 0;

      syncFormatChrome();

      // Render percentage coordinates derived directly from active format dimensions so outer
      // border & divider proportions stay faithful to the Post (1080×1440) or Story (1080×1920) export.
      stageEl.innerHTML = cells.map((rect, idx) => {
        const slot = slotStates[idx];
        const info = getPlacedPhotoInfo(slot);
        const isSelected = idx === selectedCellIndex;
        const leftPct = (rect.x / fmt.w) * 100;
        const topPct = (rect.y / fmt.h) * 100;
        const widthPct = (rect.w / fmt.w) * 100;
        const heightPct = (rect.h / fmt.h) * 100;
        const imgSrc = info && info.version ? withDeliveryImgCb(info.version.previewUrl) : "";

        return `
          <div
            class="kh-gb-cell ${isSelected ? "is-selected" : ""} ${info ? "is-filled" : "is-empty"}"
            data-gb-cell="${idx}"
            style="left:${leftPct.toFixed(4)}%;top:${topPct.toFixed(4)}%;width:${widthPct.toFixed(4)}%;height:${heightPct.toFixed(4)}%;"
            role="button"
            tabindex="0"
            aria-label="Grid box ${idx + 1}${info ? `: ${escapeHtml(info.photo.title)}` : " (empty)"}"
          >
            ${info ? `
              <img class="kh-gb-cell-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(info.photo.title)}" draggable="false">
            ` : `
              <span class="kh-gb-cell-placeholder">
                <span class="kh-gb-cell-plus">+</span>
                <span class="kh-gb-cell-num">Box ${idx + 1}</span>
              </span>
            `}
          </div>
        `;
      }).join("");

      // Attach onload layout syncing for each filled image
      stageEl.querySelectorAll(".kh-gb-cell").forEach((cellEl) => {
        const idx = Number(cellEl.dataset.gbCell);
        const imgEl = cellEl.querySelector(".kh-gb-cell-img");
        if (imgEl) {
          imgEl.addEventListener("load", () => {
            if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
              naturalSizeCache.set(imgEl.src, { w: imgEl.naturalWidth, h: imgEl.naturalHeight });
            }
            applyCellImageTransform(idx);
          });
          if (imgEl.complete && imgEl.naturalWidth > 0) {
            naturalSizeCache.set(imgEl.src, { w: imgEl.naturalWidth, h: imgEl.naturalHeight });
          }
          requestAnimationFrame(() => applyCellImageTransform(idx));
        }
      });

      updateCellBar();
    }

    function renderPhotoPicker() {
      const photos = getFilteredPhotos();
      if (photos.length === 0) {
        photoGridEl.innerHTML = `<p class="kh-gb-empty-picker">No delivered portraits available in this look.</p>`;
        return;
      }

      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const activeCount = tpl.buildCells(fmt.w, fmt.h, fmt.gap).length;
      const usedCountMap = new Map();
      for (let i = 0; i < activeCount; i++) {
        const st = slotStates[i];
        if (st && st.photo) {
          usedCountMap.set(st.photo.photoKey, (usedCountMap.get(st.photo.photoKey) || 0) + 1);
        }
      }

      photoGridEl.innerHTML = photos.map((photo) => {
        const resolved = resolvePhotoVersion(photo, pickerToneOverride);
        const previewSrc = resolved && resolved.version ? withDeliveryImgCb(resolved.version.previewUrl) : "";
        const usedTimes = usedCountMap.get(photo.photoKey) || 0;
        const activeSlot = slotStates[selectedCellIndex];
        const isCurrentCellPhoto = activeSlot && activeSlot.photo && activeSlot.photo.photoKey === photo.photoKey;

        return `
          <button
            type="button"
            class="kh-gb-photo-btn ${isCurrentCellPhoto ? "is-in-active" : ""}"
            data-gb-photo-key="${escapeHtml(photo.photoKey)}"
            title="${escapeHtml(`${photo.lookTitle} · ${photo.title}`)}"
          >
            <img src="${escapeHtml(previewSrc)}" alt="${escapeHtml(photo.title)}" loading="lazy" decoding="async">
            ${usedTimes > 0 ? `<span class="kh-gb-photo-used">${usedTimes}</span>` : ""}
          </button>
        `;
      }).join("");
    }

    function selectCell(idx) {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const count = tpl.buildCells(fmt.w, fmt.h, fmt.gap).length;
      if (idx < 0 || idx >= count) return;
      selectedCellIndex = idx;
      stageEl.querySelectorAll(".kh-gb-cell").forEach((el) => {
        el.classList.toggle("is-selected", Number(el.dataset.gbCell) === idx);
      });
      updateCellBar();
      renderPhotoPicker();
    }

    function assignPhotoToSelectedCell(photo) {
      if (!photo) return;
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const count = tpl.buildCells(fmt.w, fmt.h, fmt.gap).length;
      const chosenTone = (pickerToneOverride !== "auto" && photo.versions[pickerToneOverride])
        ? pickerToneOverride
        : photo.defaultTone;

      slotStates[selectedCellIndex] = {
        photo,
        toneKey: chosenTone,
        zoom: 1,
        panX: 0,
        panY: 0,
        rotation: 0
      };

      if (isMobileLayout()) {
        // Keep the newly filled box selected on mobile so user can drag/pinch immediately, and close sheet
        closeMobilePicker();
      } else {
        // Advance smoothly to the next empty cell on desktop so filling grids takes one click per image
        let nextEmpty = -1;
        for (let offset = 1; offset <= count; offset++) {
          const probe = (selectedCellIndex + offset) % count;
          if (!slotStates[probe] || !slotStates[probe].photo) {
            nextEmpty = probe;
            break;
          }
        }
        if (nextEmpty !== -1) {
          selectedCellIndex = nextEmpty;
        }
      }

      setStatus("");
      renderStage();
      renderPhotoPicker();
    }

    if (sheetCloseEl) {
      sheetCloseEl.addEventListener("click", closeMobilePicker);
    }
    if (sheetBackdropEl) {
      sheetBackdropEl.addEventListener("click", () => {
        if (Date.now() - sheetOpenedAt < 300) return;
        closeMobilePicker();
      });
    }
    if (swapCellBtn) {
      swapCellBtn.addEventListener("click", () => {
        if (isMobileLayout()) {
          openMobilePicker();
        } else if (pickerBlockEl) {
          pickerBlockEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    }

    // Format switcher (Post 3:4 vs Story 9:16)
    if (formatToggleEl) {
      formatToggleEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-gb-format]");
        if (!btn) return;
        const newFmt = btn.dataset.gbFormat;
        if (!newFmt || !FORMATS[newFmt] || newFmt === activeFormatId) return;
        activeFormatId = newFmt;
        setStatus("");
        renderStage();
        renderPhotoPicker();
        requestAnimationFrame(refreshAllCellTransforms);
      });
    }

    // Template switcher
    templateStripEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gb-tpl]");
      if (!btn) return;
      const newId = btn.dataset.gbTpl;
      if (!newId || newId === activeTemplateId) return;
      activeTemplateId = newId;
      templateStripEl.querySelectorAll("[data-gb-tpl]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.gbTpl === activeTemplateId);
      });
      setStatus("");
      renderStage();
      renderPhotoPicker();
    });

    // Look filter pills
    if (lookPillsEl) {
      lookPillsEl.addEventListener("click", (e) => {
        const pill = e.target.closest("[data-gb-look]");
        if (!pill) return;
        activeLookFilter = pill.dataset.gbLook || "all";
        lookPillsEl.querySelectorAll("[data-gb-look]").forEach((p) => {
          p.classList.toggle("is-active", p.dataset.gbLook === activeLookFilter);
        });
        renderPhotoPicker();
      });
    }

    // Global picker tone toggle
    pickerTonePillsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gb-picker-tone]");
      if (!btn) return;
      pickerToneOverride = btn.dataset.gbPickerTone || "auto";
      renderPickerTonePills();
      renderPhotoPicker();
    });

    // Photo picker tap
    photoGridEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gb-photo-key]");
      if (!btn) return;
      const photo = allPhotos.find((p) => p.photoKey === btn.dataset.gbPhotoKey);
      if (photo) assignPhotoToSelectedCell(photo);
    });

    // Active cell tone switch
    cellTonesEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gb-cell-tone]");
      if (!btn) return;
      const slot = slotStates[selectedCellIndex];
      const newTone = btn.dataset.gbCellTone;
      if (!slot || !slot.photo || !slot.photo.versions[newTone]) return;
      slot.toneKey = newTone;
      renderStage();
    });

    // Active cell zoom slider
    zoomSliderEl.addEventListener("input", () => {
      const slot = slotStates[selectedCellIndex];
      if (!slot || !slot.photo) return;
      slot.zoom = clamp(parseFloat(zoomSliderEl.value) || 1, 1, MAX_ZOOM);
      applyCellImageTransform(selectedCellIndex);
      zoomValEl.textContent = `${slot.zoom.toFixed(2).replace(/\.00$/, ".0")}×`;
    });

    // Rotate active cell image in 90° clockwise increments
    if (rotateCellBtn) {
      rotateCellBtn.addEventListener("click", () => {
        const slot = slotStates[selectedCellIndex];
        if (!slot || !slot.photo) return;
        slot.rotation = ((slot.rotation || 0) + 90) % 360;
        applyCellImageTransform(selectedCellIndex);
        updateCellBar();
      });
    }

    // Reset crop & remove active cell
    resetCropBtn.addEventListener("click", () => {
      const slot = slotStates[selectedCellIndex];
      if (!slot || !slot.photo) return;
      slot.zoom = 1;
      slot.panX = 0;
      slot.panY = 0;
      slot.rotation = 0;
      applyCellImageTransform(selectedCellIndex);
      updateCellBar();
    });

    clearCellBtn.addEventListener("click", () => {
      slotStates[selectedCellIndex] = null;
      renderStage();
      renderPhotoPicker();
    });

    // Auto-fill empty boxes
    autoFillBtn.addEventListener("click", () => {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const count = tpl.buildCells(fmt.w, fmt.h, fmt.gap).length;
      const pool = getFilteredPhotos();
      if (pool.length === 0) return;

      let poolIdx = 0;
      for (let i = 0; i < count; i++) {
        if (!slotStates[i] || !slotStates[i].photo) {
          const photo = pool[poolIdx % pool.length];
          poolIdx++;
          const chosenTone = (pickerToneOverride !== "auto" && photo.versions[pickerToneOverride])
            ? pickerToneOverride
            : photo.defaultTone;
          slotStates[i] = {
            photo,
            toneKey: chosenTone,
            zoom: 1,
            panX: 0,
            panY: 0,
            rotation: 0
          };
        }
      }
      setStatus("Auto-filled empty boxes — drag or use the zoom slider to adjust.");
      renderStage();
      renderPhotoPicker();
    });

    // Clear all boxes
    clearAllBtn.addEventListener("click", () => {
      for (let i = 0; i < slotStates.length; i++) slotStates[i] = null;
      selectedCellIndex = 0;
      setStatus("");
      renderStage();
      renderPhotoPicker();
    });

    // Multi-touch pinch-to-zoom & single-pointer drag engine on the grid stage
    const activePointers = new Map();
    let gestureState = null;

    function getPointerPairMetrics() {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      return {
        dist: Math.max(1, Math.hypot(dx, dy)),
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2
      };
    }

    stageEl.addEventListener("pointerdown", (e) => {
      const cellEl = e.target.closest("[data-gb-cell]");
      if (!cellEl) return;
      const cellIdx = Number(cellEl.dataset.gbCell);
      if (!Number.isInteger(cellIdx)) return;

      const slot = slotStates[cellIdx];
      if (slot && slot.photo) {
        try { stageEl.setPointerCapture(e.pointerId); } catch (err) {}
      }
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // If starting a fresh gesture or grabbing a cell, bind to that cell
      if (activePointers.size === 1) {
        selectCell(cellIdx);
        gestureState = {
          cellIdx,
          mode: (slot && slot.photo) ? "pan" : "tap",
          wasEmpty: !(slot && slot.photo),
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          pinchStartDist: 0,
          pinchStartZoom: slot ? slot.zoom : 1
        };
      } else if (activePointers.size === 2 && gestureState) {
        const pair = getPointerPairMetrics();
        const slot = slotStates[gestureState.cellIdx];
        if (pair && slot && slot.photo) {
          gestureState.mode = "pinch";
          gestureState.pinchStartDist = pair.dist;
          gestureState.pinchStartZoom = slot.zoom || 1;
          gestureState.lastX = pair.cx;
          gestureState.lastY = pair.cy;
        }
      }
    });

    stageEl.addEventListener("pointermove", (e) => {
      if (!activePointers.has(e.pointerId) || !gestureState) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const slot = slotStates[gestureState.cellIdx];
      const cellEl = stageEl.querySelector(`[data-gb-cell="${gestureState.cellIdx}"]`);
      if (!slot || !slot.photo || !cellEl) return;

      const imgEl = cellEl.querySelector(".kh-gb-cell-img");
      const info = getPlacedPhotoInfo(slot);
      const srcUrl = info && info.version ? withDeliveryImgCb(info.version.previewUrl) : "";
      const cachedDim = naturalSizeCache.get(srcUrl);
      const natW = (imgEl && imgEl.naturalWidth > 0 ? imgEl.naturalWidth : (cachedDim && cachedDim.w)) || 1200;
      const natH = (imgEl && imgEl.naturalHeight > 0 ? imgEl.naturalHeight : (cachedDim && cachedDim.h)) || 1800;

      if (activePointers.size >= 2 && gestureState.mode === "pinch") {
        const pair = getPointerPairMetrics();
        if (!pair) return;
        const ratio = pair.dist / Math.max(1, gestureState.pinchStartDist);
        slot.zoom = clamp(gestureState.pinchStartZoom * ratio, 1, MAX_ZOOM);

        const dx = pair.cx - gestureState.lastX;
        const dy = pair.cy - gestureState.lastY;
        gestureState.lastX = pair.cx;
        gestureState.lastY = pair.cy;

        const curLayout = computeCellImageLayout(cellEl.clientWidth, cellEl.clientHeight, natW, natH, slot.zoom, slot.panX, slot.panY, slot.rotation || 0);
        if (curLayout.maxOffsetX > 0.5) slot.panX = clamp(slot.panX + dx / curLayout.maxOffsetX, -1, 1);
        if (curLayout.maxOffsetY > 0.5) slot.panY = clamp(slot.panY + dy / curLayout.maxOffsetY, -1, 1);

        gestureState.moved = true;
        applyCellImageTransform(gestureState.cellIdx);
        zoomSliderEl.value = String(slot.zoom);
        zoomValEl.textContent = `${slot.zoom.toFixed(2).replace(/\.00$/, ".0")}×`;
        return;
      }

      if (activePointers.size === 1 && gestureState.mode === "pan") {
        const totalDist = Math.hypot(e.clientX - gestureState.startX, e.clientY - gestureState.startY);
        if (totalDist > 3) gestureState.moved = true;

        const dx = e.clientX - gestureState.lastX;
        const dy = e.clientY - gestureState.lastY;
        gestureState.lastX = e.clientX;
        gestureState.lastY = e.clientY;

        const curLayout = computeCellImageLayout(cellEl.clientWidth, cellEl.clientHeight, natW, natH, slot.zoom, slot.panX, slot.panY, slot.rotation || 0);
        if (curLayout.maxOffsetX > 0.5) slot.panX = clamp(slot.panX + dx / curLayout.maxOffsetX, -1, 1);
        if (curLayout.maxOffsetY > 0.5) slot.panY = clamp(slot.panY + dy / curLayout.maxOffsetY, -1, 1);

        applyCellImageTransform(gestureState.cellIdx);
      }
    });

    function handlePointerEnd(e) {
      activePointers.delete(e.pointerId);
      try {
        if (stageEl.hasPointerCapture && stageEl.hasPointerCapture(e.pointerId)) {
          stageEl.releasePointerCapture(e.pointerId);
        }
      } catch (err) {}
      if (activePointers.size === 1 && gestureState && gestureState.mode === "pinch") {
        const remaining = Array.from(activePointers.values())[0];
        gestureState.mode = "pan";
        gestureState.lastX = remaining.x;
        gestureState.lastY = remaining.y;
      } else if (activePointers.size === 0) {
        lastGestureWasTapOnEmpty = Boolean(gestureState && !gestureState.moved && gestureState.wasEmpty);
        gestureState = null;
      }
    }

    stageEl.addEventListener("pointerup", handlePointerEnd);
    stageEl.addEventListener("pointercancel", handlePointerEnd);

    // Open mobile picker sheet on clean click (avoids iOS synthetic ghost-click hitting backdrop)
    stageEl.addEventListener("click", (e) => {
      if (!isMobileLayout()) return;
      const cellEl = e.target.closest("[data-gb-cell]");
      const cellIdx = cellEl ? Number(cellEl.dataset.gbCell) : selectedCellIndex;
      if (!Number.isInteger(cellIdx) || cellIdx < 0) return;
      const slot = slotStates[cellIdx];
      if (!slot || !slot.photo || lastGestureWasTapOnEmpty) {
        lastGestureWasTapOnEmpty = false;
        selectCell(cellIdx);
        openMobilePicker();
      }
    });

    // Desktop mouse wheel zoom over filled cells
    stageEl.addEventListener("wheel", (e) => {
      const cellEl = e.target.closest("[data-gb-cell]");
      if (!cellEl) return;
      const cellIdx = Number(cellEl.dataset.gbCell);
      const slot = slotStates[cellIdx];
      if (!slot || !slot.photo) return;
      e.preventDefault();
      if (cellIdx !== selectedCellIndex) selectCell(cellIdx);
      const delta = -Math.sign(e.deltaY) * 0.12;
      slot.zoom = clamp((slot.zoom || 1) + delta, 1, MAX_ZOOM);
      applyCellImageTransform(cellIdx);
      zoomSliderEl.value = String(slot.zoom);
      zoomValEl.textContent = `${slot.zoom.toFixed(2).replace(/\.00$/, ".0")}×`;
    }, { passive: false });

    // Keyboard navigation on empty/filled cells
    stageEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const cellEl = e.target.closest("[data-gb-cell]");
        if (cellEl) {
          e.preventDefault();
          selectCell(Number(cellEl.dataset.gbCell));
        }
      }
    });

    const onResize = () => requestAnimationFrame(() => {
      syncStageSize();
      refreshAllCellTransforms();
    });
    window.addEventListener("resize", onResize);
    const stageResizeObserver = (typeof ResizeObserver !== "undefined" && stageFrameEl)
      ? new ResizeObserver(() => onResize())
      : null;
    if (stageResizeObserver) stageResizeObserver.observe(stageFrameEl);

    async function renderExportCanvasBlob() {
      const fmt = getActiveFormat();
      const tpl = getTemplateById(activeTemplateId);
      const cells = tpl.buildCells(fmt.w, fmt.h, fmt.gap);
      const canvas = document.createElement("canvas");
      canvas.width = fmt.w;
      canvas.height = fmt.h;
      const ctx = canvas.getContext("2d");

      // Crisp black outer border & divider grid background
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, fmt.w, fmt.h);

      const loadJobs = cells.map((rect, idx) => {
        const slot = slotStates[idx];
        const info = getPlacedPhotoInfo(slot);
        if (!info || !info.version) return Promise.resolve({ idx, rect, slot, img: null });
        const hiUrl = withDeliveryImgCb(info.version.fullPreviewUrl || info.version.previewUrl);
        const origUrl = resolveOriginalUrl(info.version);
        return loadCorsImage(hiUrl, origUrl).then((img) => ({ idx, rect, slot, img }));
      });

      const loaded = await Promise.all(loadJobs);

      loaded.forEach(({ rect, slot, img }) => {
        if (!img || !slot) {
          // Unfilled slots stay crisp charcoal/black so they never look glitched
          ctx.fillStyle = "#0d0d0d";
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          return;
        }
        const natW = img.naturalWidth || img.width || fmt.w;
        const natH = img.naturalHeight || img.height || fmt.h;
        const layout = computeCellImageLayout(rect.w, rect.h, natW, natH, slot.zoom, slot.panX, slot.panY, slot.rotation || 0);

        ctx.save();
        ctx.beginPath();
        ctx.rect(rect.x, rect.y, rect.w, rect.h);
        ctx.clip();
        ctx.translate(rect.x + layout.centerX, rect.y + layout.centerY);
        if (layout.rotation) {
          ctx.rotate((layout.rotation * Math.PI) / 180);
        }
        ctx.drawImage(img, -layout.drawW / 2, -layout.drawH / 2, layout.drawW, layout.drawH);
        ctx.restore();
      });

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((outBlob) => {
          if (outBlob) resolve(outBlob);
          else reject(new Error(`Could not encode ${fmt.w}×${fmt.h} grid JPEG.`));
        }, "image/jpeg", 0.95);
      });

      return { blob, filename: `${safeSlugName}-${fmt.id}-${tpl.id}-${fmt.w}x${fmt.h}.jpg`, format: fmt };
    }

    async function handleExport(preferNativeShare) {
      if (isExporting) return;
      const fmt = getActiveFormat();
      isExporting = true;
      downloadBtn.disabled = true;
      if (shareBtn) shareBtn.disabled = true;
      downloadBtn.textContent = `Building ${fmt.w}×${fmt.h} ${fmt.label}…`;
      setStatus(`Rendering high-resolution ${fmt.w}×${fmt.h} JPEG…`);

      try {
        const { blob, filename, format } = await renderExportCanvasBlob();
        root.__khLastExportedGrid = { width: format.w, height: format.h, formatId: format.id, size: blob.size, type: blob.type, filename };

        if (preferNativeShare && supportsNativePhotoShare()) {
          const file = new File([blob], filename, { type: "image/jpeg" });
          try {
            await navigator.share({ files: [file], title: filename });
            setStatus(`Saved / Shared ${format.w}×${format.h} ${format.label} ✓`);
            return;
          } catch (shareErr) {
            if (shareErr && shareErr.name === "AbortError") {
              setStatus("Share cancelled.");
              return;
            }
          }
        }

        triggerBlobDownload(blob, filename);
        setStatus(`Downloaded ${filename} (${format.w}×${format.h}) ✓`);
      } catch (err) {
        console.error("Grid export failed:", err);
        setStatus((err && err.message) || "Export failed. Please try again.", true);
      } finally {
        isExporting = false;
        syncFormatChrome();
        updateCellBar();
      }
    }

    downloadBtn.addEventListener("click", () => handleExport(false));
    if (shareBtn) shareBtn.addEventListener("click", () => handleExport(true));

    function closeModal() {
      window.removeEventListener("resize", onResize);
      if (stageResizeObserver) stageResizeObserver.disconnect();
      document.removeEventListener("keydown", onEsc);
      document.body.style.overflow = prevBodyOverflow;
      modal.remove();
      if (activeModalEl === modal) activeModalEl = null;
    }

    function onEsc(e) {
      if (e.key === "Escape") {
        if (pickerBlockEl && pickerBlockEl.classList.contains("is-sheet-open")) {
          closeMobilePicker();
        } else {
          closeModal();
        }
      }
    }

    closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
    document.addEventListener("keydown", onEsc);

    // Expose programmatic test hooks cleanly for unit/browser inspection
    root.__khActiveGridBuilder = {
      selectFormat: (fmtId) => {
        const btn = formatToggleEl && formatToggleEl.querySelector(`[data-gb-format="${fmtId}"]`);
        if (btn) btn.click();
      },
      selectTemplate: (tplId) => {
        const btn = templateStripEl.querySelector(`[data-gb-tpl="${tplId}"]`);
        if (btn) btn.click();
      },
      renderExportCanvasBlob
    };

    renderPickerTonePills();
    renderStage();
    renderPhotoPicker();
    requestAnimationFrame(() => {
      syncStageSize();
      refreshAllCellTransforms();
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
