// 外部悬浮状态胶囊：仅在耗时 AI 任务运行中出现，支持自由拖拽记忆位置、打开面板自动隐藏、右侧一键取消、完成变绿✓ 2秒原地淡出
import {
  CAPSULE_ID,
  CAPSULE_POS_KEY,
  CAPSULE_DONE_DURATION_MS,
  CAPSULE_ERROR_DURATION_MS
} from '../constants.js';
import { getUiDocument } from '../env.js';

const DEFAULT_TOP = 56;
const DEFAULT_LEFT = 16;
const VIEWPORT_MARGIN = 8;
const DRAG_THRESHOLD_PX = 5;
const FADE_OUT_MS = 220;

const CAPSULE_CSS = `
#${CAPSULE_ID} {
  position: fixed !important;
  z-index: 2147482900 !important;
  display: none;
  align-items: center;
  gap: 8px;
  padding: 6px 10px 6px 9px;
  border-radius: 999px;
  background: rgba(15, 20, 30, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.28);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #edf2f7;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  font-size: 12px;
  line-height: 1.25;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  cursor: grab;
  opacity: 0;
  transform: scale(0.96);
  transition: opacity 0.2s ease, transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  box-sizing: border-box;
  max-width: calc(100vw - 16px);
}
#${CAPSULE_ID}.is-visible {
  display: inline-flex;
  opacity: 1;
  transform: scale(1);
}
#${CAPSULE_ID}.is-fading {
  display: inline-flex;
  opacity: 0;
  transform: scale(0.96);
  pointer-events: none;
}
#${CAPSULE_ID}.is-dragging {
  cursor: grabbing;
  transition: none !important;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.58), 0 0 0 2px rgba(91, 140, 255, 0.32);
}
#${CAPSULE_ID}.is-done {
  border-color: rgba(52, 211, 153, 0.5);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(52, 211, 153, 0.16);
}
#${CAPSULE_ID}.is-error {
  border-color: rgba(248, 113, 113, 0.52);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(248, 113, 113, 0.18);
}
#${CAPSULE_ID} .aa-cap-icon {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
}
#${CAPSULE_ID} .aa-cap-spinner {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 2px solid rgba(91, 140, 255, 0.28);
  border-top-color: #60a5fa;
  border-right-color: #818cf8;
  animation: aaCapsuleSpin 0.8s linear infinite;
  box-sizing: border-box;
}
@keyframes aaCapsuleSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
#${CAPSULE_ID} .aa-cap-check {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: rgba(52, 211, 153, 0.2);
  color: #34d399;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: aaCapsulePop 0.2s ease-out;
}
#${CAPSULE_ID} .aa-cap-err {
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: rgba(248, 113, 113, 0.2);
  color: #f87171;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  animation: aaCapsulePop 0.2s ease-out;
}
@keyframes aaCapsulePop {
  from { transform: scale(0.6); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
#${CAPSULE_ID} .aa-cap-text {
  font-weight: 600;
  color: #eef2f8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 190px;
}
#${CAPSULE_ID} .aa-cap-extra {
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(91, 140, 255, 0.2);
  color: #bfdbfe;
  border: 1px solid rgba(91, 140, 255, 0.32);
  white-space: nowrap;
  flex-shrink: 0;
}
#${CAPSULE_ID} .aa-cap-cancel {
  appearance: none;
  border: 1px solid rgba(248, 113, 113, 0.36);
  background: rgba(248, 113, 113, 0.14);
  color: #fca5a5;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.35;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
#${CAPSULE_ID} .aa-cap-cancel:hover {
  background: rgba(248, 113, 113, 0.28);
  border-color: rgba(248, 113, 113, 0.65);
  color: #fff;
}
#${CAPSULE_ID} .aa-cap-dismiss {
  appearance: none;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  border-radius: 999px;
  width: 20px;
  height: 20px;
  padding: 0;
  font-size: 13px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
#${CAPSULE_ID} .aa-cap-dismiss:hover {
  background: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.35);
  color: #fff;
}
`;

const CHECK_SVG =
  '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';

const ERROR_SVG =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';

function readSavedPosition(storage) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(CAPSULE_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      Number.isFinite(Number(parsed.left)) &&
      Number.isFinite(Number(parsed.top))
    ) {
      return {
        left: Math.round(Number(parsed.left)),
        top: Math.round(Number(parsed.top))
      };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeSavedPosition(storage, pos) {
  if (!storage || typeof storage.setItem !== 'function' || !pos) return;
  try {
    storage.setItem(
      CAPSULE_POS_KEY,
      JSON.stringify({ left: Math.round(pos.left), top: Math.round(pos.top) })
    );
  } catch {
    // 存储只读或写满时仅保留内存坐标，不打扰主流程
  }
}

export function createFloatingCapsule({
  storage = null,
  isEnabled = () => true,
  getActiveTasks = () => [],
  onCancelTask = () => {},
  onOpenTab = () => {},
  doneDurationMs = CAPSULE_DONE_DURATION_MS,
  errorDurationMs = CAPSULE_ERROR_DURATION_MS,
  fadeOutMs = FADE_OUT_MS
} = {}) {
  let rootEl = null;
  let styleEl = null;
  let mountedDoc = null;
  let mountedWin = null;
  let panelOpen = false;
  let destroyed = false;

  // 当前瞬态（完成/失败），仅在无活跃任务且面板关闭时生效
  let transient = null;
  let hideTimer = null;
  let fadeTimer = null;

  // 坐标持久化（内存 + localStorage）
  let savedPos = readSavedPosition(storage);
  let currentPos = null;

  // 当前渲染对应的任务信息
  let currentDisplayedTaskType = null;
  let currentDisplayedTab = 'ai';

  // 拖拽状态
  let dragState = null;
  let lastDragEndAt = 0;
  let lastPointerDownAt = 0;
  let listenedWin = null;

  const clearTimers = () => {
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (fadeTimer !== null) {
      clearTimeout(fadeTimer);
      fadeTimer = null;
    }
  };

  const getViewportMetrics = () => {
    const win = mountedWin || (mountedDoc && mountedDoc.defaultView) || (typeof window !== 'undefined' ? window : null);
    if (!win) return { width: 1280, height: 720, offsetLeft: 0, offsetTop: 0 };
    const vv = win.visualViewport;
    const width = Number(vv ? vv.width : win.innerWidth) || 1280;
    const height = Number(vv ? vv.height : win.innerHeight) || 720;
    const offsetLeft = Number(vv ? vv.offsetLeft : 0) || 0;
    const offsetTop = Number(vv ? vv.offsetTop : 0) || 0;
    return { width, height, offsetLeft, offsetTop };
  };

  const getCapsuleSize = () => {
    if (rootEl && typeof rootEl.getBoundingClientRect === 'function') {
      const rect = rootEl.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        return { width: rect.width, height: rect.height };
      }
    }
    const w = rootEl && Number(rootEl.offsetWidth) > 0 ? Number(rootEl.offsetWidth) : 180;
    const h = rootEl && Number(rootEl.offsetHeight) > 0 ? Number(rootEl.offsetHeight) : 34;
    return { width: w, height: h };
  };

  const clampPosition = (left, top) => {
    const vp = getViewportMetrics();
    const sz = getCapsuleSize();
    const minLeft = vp.offsetLeft + VIEWPORT_MARGIN;
    const minTop = vp.offsetTop + VIEWPORT_MARGIN;
    const maxLeft = Math.max(minLeft, vp.offsetLeft + vp.width - sz.width - VIEWPORT_MARGIN);
    const maxTop = Math.max(minTop, vp.offsetTop + vp.height - sz.height - VIEWPORT_MARGIN);
    return {
      left: Math.round(Math.min(Math.max(left, minLeft), maxLeft)),
      top: Math.round(Math.min(Math.max(top, minTop), maxTop))
    };
  };

  const applyPositionToDom = pos => {
    if (!rootEl || !pos) return;
    currentPos = pos;
    if (rootEl.style) {
      if (typeof rootEl.style.setProperty === 'function') {
        rootEl.style.setProperty('left', `${pos.left}px`, 'important');
        rootEl.style.setProperty('top', `${pos.top}px`, 'important');
        rootEl.style.setProperty('right', 'auto', 'important');
        rootEl.style.setProperty('bottom', 'auto', 'important');
      } else {
        rootEl.style.left = `${pos.left}px`;
        rootEl.style.top = `${pos.top}px`;
      }
    }
  };

  const resolveAndApplyPosition = () => {
    const base = savedPos || { left: DEFAULT_LEFT, top: DEFAULT_TOP };
    const clamped = clampPosition(base.left, base.top);
    applyPositionToDom(clamped);
  };

  const detachDragListeners = () => {
    if (!mountedWin) return;
    try {
      mountedWin.removeEventListener('pointermove', onDragMove);
      mountedWin.removeEventListener('pointerup', onDragEnd);
      mountedWin.removeEventListener('pointercancel', onDragEnd);
      mountedWin.removeEventListener('mousemove', onDragMove);
      mountedWin.removeEventListener('mouseup', onDragEnd);
      mountedWin.removeEventListener('touchmove', onDragMove);
      mountedWin.removeEventListener('touchend', onDragEnd);
      mountedWin.removeEventListener('touchcancel', onDragEnd);
    } catch {
      // ignore
    }
  };

  const abortDrag = () => {
    const active = dragState;
    dragState = null;
    detachDragListeners();
    if (rootEl) {
      rootEl.classList.remove('is-dragging');
      if (active && active.pointerId !== undefined && typeof rootEl.releasePointerCapture === 'function') {
        try {
          rootEl.releasePointerCapture(active.pointerId);
        } catch {
          // ignore
        }
      }
    }
  };

  const hideImmediately = () => {
    clearTimers();
    abortDrag();
    transient = null;
    lastDragEndAt = 0;
    if (!rootEl) return;
    rootEl.classList.remove('is-visible', 'is-fading', 'is-done', 'is-error', 'is-dragging');
    if (rootEl.style) rootEl.style.display = 'none';
  };

  const startFadeOutAndHide = () => {
    if (!rootEl || destroyed) return;
    if (dragState) {
      // 用户恰好正在拖动胶囊时推迟淡出，待松手后再收起
      dragState.pendingFadeOut = true;
      return;
    }
    clearTimers();
    // 保持当前位置原地淡出，不重置 left / top
    rootEl.classList.remove('is-visible', 'is-dragging');
    rootEl.classList.add('is-fading');
    fadeTimer = setTimeout(() => {
      fadeTimer = null;
      transient = null;
      if (!rootEl || destroyed) return;
      rootEl.classList.remove('is-fading', 'is-done', 'is-error');
      if (rootEl.style) rootEl.style.display = 'none';
    }, Math.max(0, Number(fadeOutMs) || 0));
  };

  const getPointerCoords = ev => {
    if (!ev) return null;
    if (ev.touches && ev.touches.length > 0) {
      return { x: Number(ev.touches[0].clientX) || 0, y: Number(ev.touches[0].clientY) || 0 };
    }
    if (Number.isFinite(Number(ev.clientX)) && Number.isFinite(Number(ev.clientY))) {
      return { x: Number(ev.clientX), y: Number(ev.clientY) };
    }
    return null;
  };

  const onDragMove = ev => {
    if (!dragState || !rootEl || destroyed) return;
    if (dragState.pointerId !== undefined && ev.pointerId !== undefined && ev.pointerId !== dragState.pointerId) {
      return;
    }
    const pt = getPointerCoords(ev);
    if (!pt) return;
    const dx = pt.x - dragState.startX;
    const dy = pt.y - dragState.startY;
    if (!dragState.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      dragState.moved = true;
      rootEl.classList.add('is-dragging');
    }
    if (typeof ev.preventDefault === 'function') ev.preventDefault();
    const clamped = clampPosition(dragState.originLeft + dx, dragState.originTop + dy);
    applyPositionToDom(clamped);
  };

  const onDragEnd = ev => {
    if (!dragState) return;
    if (dragState.pointerId !== undefined && ev && ev.pointerId !== undefined && ev.pointerId !== dragState.pointerId) {
      return;
    }
    const wasMoved = dragState.moved;
    const pointerId = dragState.pointerId;
    const shouldFadeOut = Boolean(dragState.pendingFadeOut);
    dragState = null;
    detachDragListeners();
    if (rootEl) {
      rootEl.classList.remove('is-dragging');
      if (pointerId !== undefined && typeof rootEl.releasePointerCapture === 'function') {
        try {
          rootEl.releasePointerCapture(pointerId);
        } catch {
          // ignore
        }
      }
    }
    if (wasMoved && currentPos) {
      savedPos = { left: currentPos.left, top: currentPos.top };
      writeSavedPosition(storage, savedPos);
      lastDragEndAt = Date.now();
    }
    if (shouldFadeOut && !destroyed && (getActiveTasks() || []).length === 0) {
      startFadeOutAndHide();
    }
  };

  const onViewportResize = () => {
    if (destroyed || dragState || !rootEl || !rootEl.isConnected) return;
    if (rootEl.classList.contains('is-visible') || rootEl.classList.contains('is-fading')) {
      resolveAndApplyPosition();
    }
  };

  const detachWinListeners = () => {
    if (!listenedWin) return;
    const prev = listenedWin;
    listenedWin = null;
    try {
      prev.removeEventListener('resize', onViewportResize);
      if (prev.visualViewport) {
        prev.visualViewport.removeEventListener('resize', onViewportResize);
        prev.visualViewport.removeEventListener('scroll', onViewportResize);
      }
    } catch {
      // ignore
    }
  };

  const attachWinListeners = win => {
    if (!win || listenedWin === win) return;
    detachWinListeners();
    listenedWin = win;
    try {
      win.addEventListener('resize', onViewportResize);
      if (win.visualViewport) {
        win.visualViewport.addEventListener('resize', onViewportResize);
        win.visualViewport.addEventListener('scroll', onViewportResize);
      }
    } catch {
      // ignore
    }
  };

  const ensureMounted = () => {
    if (destroyed) return false;
    const doc = getUiDocument();
    if (!doc) return false;
    if (rootEl && rootEl.isConnected && mountedDoc === doc) return true;

    // 跨文档重建时先清理旧文档节点与旧 window 监听
    abortDrag();
    detachWinListeners();
    if (rootEl && typeof rootEl.remove === 'function') {
      try {
        rootEl.remove();
      } catch {
        // ignore
      }
    }
    if (styleEl && typeof styleEl.remove === 'function') {
      try {
        styleEl.remove();
      } catch {
        // ignore
      }
    }
    rootEl = null;
    styleEl = null;

    // 清理目标文档中的旧孤儿节点（含热重载残留）
    try {
      const stale = typeof doc.getElementById === 'function' ? doc.getElementById(CAPSULE_ID) : null;
      if (stale && typeof stale.remove === 'function') stale.remove();
      const staleStyle = typeof doc.getElementById === 'function' ? doc.getElementById(`${CAPSULE_ID}-style`) : null;
      if (staleStyle && typeof staleStyle.remove === 'function') staleStyle.remove();
    } catch {
      // ignore
    }

    const mountRoot = doc.documentElement || doc.body;
    if (!mountRoot || typeof doc.createElement !== 'function') return false;

    const st = doc.createElement('style');
    st.id = `${CAPSULE_ID}-style`;
    st.textContent = CAPSULE_CSS;

    const el = doc.createElement('div');
    el.id = CAPSULE_ID;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('title', '拖动可调整位置；点击打开对应面板');
    el.innerHTML =
      '<span class="aa-cap-icon" data-aa-capsule-icon></span>' +
      '<span class="aa-cap-text" data-aa-capsule-text></span>' +
      '<span class="aa-cap-extra" data-aa-capsule-extra style="display:none;"></span>' +
      '<button type="button" class="aa-cap-cancel" data-aa-capsule-cancel title="取消当前任务">取消</button>' +
      '<button type="button" class="aa-cap-dismiss" data-aa-capsule-dismiss style="display:none;" title="关闭提示">×</button>';

    const startDrag = ev => {
      if (destroyed || !rootEl || dragState) return;
      const now = Date.now();
      if (ev.type === 'pointerdown') {
        lastPointerDownAt = now;
      } else if ((ev.type === 'mousedown' || ev.type === 'touchstart') && now - lastPointerDownAt < 400) {
        return;
      }
      if (ev.button !== undefined && ev.button !== 0 && ev.type !== 'touchstart') return;
      const target = ev.target;
      if (
        target &&
        typeof target.closest === 'function' &&
        (target.closest('[data-aa-capsule-cancel]') || target.closest('[data-aa-capsule-dismiss]'))
      ) {
        return;
      }
      const pt = getPointerCoords(ev);
      if (!pt) return;
      const origin = currentPos || clampPosition((savedPos || {}).left ?? DEFAULT_LEFT, (savedPos || {}).top ?? DEFAULT_TOP);
      dragState = {
        pointerId: ev.pointerId,
        startX: pt.x,
        startY: pt.y,
        originLeft: origin.left,
        originTop: origin.top,
        moved: false,
        pendingFadeOut: false
      };
      if (ev.pointerId !== undefined && typeof rootEl.setPointerCapture === 'function') {
        try {
          rootEl.setPointerCapture(ev.pointerId);
        } catch {
          // ignore
        }
      }
      if (mountedWin) {
        if (ev.type === 'pointerdown') {
          mountedWin.addEventListener('pointermove', onDragMove);
          mountedWin.addEventListener('pointerup', onDragEnd);
          mountedWin.addEventListener('pointercancel', onDragEnd);
        } else if (ev.type === 'mousedown') {
          mountedWin.addEventListener('mousemove', onDragMove);
          mountedWin.addEventListener('mouseup', onDragEnd);
        } else if (ev.type === 'touchstart') {
          mountedWin.addEventListener('touchmove', onDragMove, { passive: false });
          mountedWin.addEventListener('touchend', onDragEnd);
          mountedWin.addEventListener('touchcancel', onDragEnd);
        }
      }
    };

    const uiWin = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    el.addEventListener('pointerdown', startDrag);
    el.addEventListener('mousedown', startDrag);
    el.addEventListener('touchstart', startDrag, { passive: false });

    el.addEventListener('click', ev => {
      if (destroyed) return;
      const target = ev.target;
      const cancelBtn = target && typeof target.closest === 'function' ? target.closest('[data-aa-capsule-cancel]') : null;
      if (cancelBtn) {
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
        if (currentDisplayedTaskType) {
          onCancelTask(currentDisplayedTaskType);
        }
        return;
      }
      const dismissBtn = target && typeof target.closest === 'function' ? target.closest('[data-aa-capsule-dismiss]') : null;
      if (dismissBtn) {
        if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
        transient = null;
        startFadeOutAndHide();
        return;
      }
      if (lastDragEndAt > 0 && Date.now() - lastDragEndAt < 350) {
        lastDragEndAt = 0;
        return;
      }
      lastDragEndAt = 0;
      onOpenTab(currentDisplayedTab || 'ai');
    });

    mountRoot.appendChild(st);
    mountRoot.appendChild(el);
    styleEl = st;
    rootEl = el;
    mountedDoc = doc;
    mountedWin = uiWin;

    attachWinListeners(mountedWin);
    return true;
  };

  const renderDomState = ({ mode, text, extraText = '', showCancel = false, showDismiss = false, taskType = null, tab = 'ai' }) => {
    if (!ensureMounted()) return;
    currentDisplayedTaskType = taskType;
    currentDisplayedTab = tab;

    const iconEl = rootEl.querySelector ? rootEl.querySelector('[data-aa-capsule-icon]') : null;
    const textEl = rootEl.querySelector ? rootEl.querySelector('[data-aa-capsule-text]') : null;
    const extraEl = rootEl.querySelector ? rootEl.querySelector('[data-aa-capsule-extra]') : null;
    const cancelEl = rootEl.querySelector ? rootEl.querySelector('[data-aa-capsule-cancel]') : null;
    const dismissEl = rootEl.querySelector ? rootEl.querySelector('[data-aa-capsule-dismiss]') : null;

    if (iconEl) {
      if (mode === 'running') {
        iconEl.innerHTML = '<span class="aa-cap-spinner"></span>';
      } else if (mode === 'done') {
        iconEl.innerHTML = `<span class="aa-cap-check">${CHECK_SVG}</span>`;
      } else if (mode === 'error') {
        iconEl.innerHTML = `<span class="aa-cap-err">${ERROR_SVG}</span>`;
      }
    }
    if (textEl) textEl.textContent = text;
    if (extraEl) {
      if (extraText) {
        extraEl.textContent = extraText;
        if (extraEl.style) extraEl.style.display = 'inline-flex';
      } else {
        extraEl.textContent = '';
        if (extraEl.style) extraEl.style.display = 'none';
      }
    }
    if (cancelEl && cancelEl.style) {
      cancelEl.style.display = showCancel ? '' : 'none';
    }
    if (dismissEl && dismissEl.style) {
      dismissEl.style.display = showDismiss ? 'inline-flex' : 'none';
    }

    rootEl.classList.remove('is-fading', 'is-done', 'is-error');
    if (mode === 'done') rootEl.classList.add('is-done');
    if (mode === 'error') rootEl.classList.add('is-error');
    if (rootEl.style) rootEl.style.display = 'inline-flex';
    if (dragState && currentPos) {
      applyPositionToDom(clampPosition(currentPos.left, currentPos.top));
    } else {
      resolveAndApplyPosition();
    }
    rootEl.classList.add('is-visible');
  };

  const sync = () => {
    if (destroyed) return;
    if (!isEnabled()) {
      hideImmediately();
      return;
    }
    if (panelOpen) {
      hideImmediately();
      return;
    }
    const active = getActiveTasks() || [];
    if (active.length > 0) {
      clearTimers();
      transient = null;
      const primary = active[0];
      const extraText = active.length > 1 ? `+${active.length - 1}` : '';
      renderDomState({
        mode: 'running',
        text: primary.runningLabel || '杀古风进行中…',
        extraText,
        showCancel: true,
        showDismiss: false,
        taskType: primary.type,
        tab: primary.tab || 'ai'
      });
      return;
    }
    if (transient) {
      renderDomState({
        mode: transient.status,
        text: transient.label,
        extraText: '',
        showCancel: false,
        showDismiss: true,
        taskType: null,
        tab: transient.tab || 'ai'
      });
      return;
    }
    hideImmediately();
  };

  const notifyTaskFinished = ({ taskType, outcome, label = '', tab = 'ai', sticky = false } = {}) => {
    if (destroyed) return;
    if (!isEnabled()) {
      hideImmediately();
      return;
    }
    const active = getActiveTasks() || [];
    if (active.length > 0) {
      // 仍有其他后台任务在跑，无缝切回剩余活跃任务继续转圈
      sync();
      return;
    }
    if (panelOpen) {
      // 面板开着时用户已在面板内看到结果，不弹胶囊也不挂起瞬态
      hideImmediately();
      return;
    }
    if (outcome === 'cancelled' || outcome === 'silent-end') {
      transient = null;
      if (rootEl && rootEl.classList.contains('is-visible')) {
        startFadeOutAndHide();
      } else {
        hideImmediately();
      }
      return;
    }
    if (outcome === 'done') {
      clearTimers();
      const isSticky = Boolean(sticky);
      transient = { status: 'done', taskType, label: label || '已完成', tab, sticky: isSticky };
      sync();
      if (!isSticky) {
        hideTimer = setTimeout(() => {
          hideTimer = null;
          startFadeOutAndHide();
        }, Math.max(0, Number(doneDurationMs) || 0));
      }
      return;
    }
    if (outcome === 'error') {
      clearTimers();
      const isSticky = Boolean(sticky);
      transient = { status: 'error', taskType, label: label || '运行失败', tab, sticky: isSticky };
      sync();
      if (!isSticky) {
        hideTimer = setTimeout(() => {
          hideTimer = null;
          startFadeOutAndHide();
        }, Math.max(0, Number(errorDurationMs) || 0));
      }
    }
  };

  const setPanelOpen = open => {
    panelOpen = Boolean(open);
    if (panelOpen) {
      hideImmediately();
    } else {
      sync();
    }
  };

  const getState = () => ({
    enabled: Boolean(isEnabled()),
    panelOpen,
    visible: Boolean(rootEl && rootEl.classList.contains('is-visible')),
    fading: Boolean(rootEl && rootEl.classList.contains('is-fading')),
    sticky: Boolean(transient && transient.sticky),
    mode:
      !rootEl || (!rootEl.classList.contains('is-visible') && !rootEl.classList.contains('is-fading'))
        ? 'idle'
        : rootEl.classList.contains('is-done')
          ? 'done'
          : rootEl.classList.contains('is-error')
            ? 'error'
            : 'running',
    taskType: currentDisplayedTaskType,
    position: currentPos ? { ...currentPos } : null,
    savedPosition: savedPos ? { ...savedPos } : null
  });

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    clearTimers();
    abortDrag();
    detachWinListeners();
    if (rootEl && typeof rootEl.remove === 'function') {
      try {
        rootEl.remove();
      } catch {
        // ignore
      }
    }
    if (styleEl && typeof styleEl.remove === 'function') {
      try {
        styleEl.remove();
      } catch {
        // ignore
      }
    }
    rootEl = null;
    styleEl = null;
    mountedDoc = null;
    mountedWin = null;
  };

  return {
    sync,
    notifyTaskFinished,
    setPanelOpen,
    getState,
    destroy
  };
}
