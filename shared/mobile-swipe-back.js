(function () {
  'use strict';

  const edgeWidth = 24;
  const minimumTravel = 64;
  const maximumDrift = 32;
  const horizontalRatio = 1.8;
  const reserved = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],[draggable="true"],[data-swipe-back-ignore]';

  function click(root, selector) {
    const control = Array.from(root.querySelectorAll(selector)).find(element => {
      if (typeof element.click !== 'function' || element.matches(':disabled') ||
          element.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]')) return false;
      return element.getClientRects().length > 0 &&
        element.ownerDocument.defaultView.getComputedStyle(element).visibility === 'visible';
    });
    if (!control) return false;
    control.click();
    return true;
  }

  function install({ surface = document.documentElement, back }) {
    const getSurface = typeof surface === 'function' ? surface : () => surface;
    const owner = (getSurface() || document.documentElement).ownerDocument;
    const view = owner.defaultView;
    let start = null;
    let suppressClickUntil = 0;

    function begin(event, point, identifier, kind) {
      start = null;
      const screen = getSurface();
      if (!screen || !point || event.defaultPrevented) return;
      const bounds = screen.getBoundingClientRect();
      const left = Math.max(0, bounds.left);
      const right = Math.min(view.innerWidth, bounds.right);
      const { clientX: x, clientY: y } = point;
      if (x < left || x > right || y < Math.max(0, bounds.top) ||
          y > Math.min(view.innerHeight, bounds.bottom)) return;
      const direction = x - left <= edgeWidth ? 1 : right - x <= edgeWidth ? -1 : 0;
      if (!direction || view.getSelection()?.type === 'Range') return;
      for (const node of event.composedPath()) {
        if (node.nodeType !== 1) continue;
        if (node.matches(reserved)) return;
        const style = view.getComputedStyle(node);
        if (style.touchAction === 'none' ||
            (node.scrollWidth > node.clientWidth + 1 && /^(auto|scroll)$/.test(style.overflowX))) return;
        if (node === screen) break;
      }
      start = { identifier, kind, x, y, direction, screen, dragging: false };
    }

    function movement(point) {
      return {
        horizontal: (point.clientX - start.x) * start.direction,
        vertical: Math.abs(point.clientY - start.y)
      };
    }

    function move(event, point, identifier) {
      if (!point || identifier !== start.identifier || getSurface() !== start.screen) {
        start = null;
        return;
      }
      const { horizontal, vertical } = movement(point);
      if (vertical > maximumDrift || (vertical > 12 && vertical > horizontal) || horizontal < -12) {
        start = null;
      } else if (horizontal > 14 && horizontal >= vertical * horizontalRatio) {
        if (event.cancelable) event.preventDefault();
        if (start.kind === 'mouse' && !start.dragging) {
          start.dragging = true;
          // Capture after commitment so an ordinary press still activates its original control.
          try { start.screen.setPointerCapture?.(identifier); } catch (_) {}
        }
      }
    }

    function end(event, point, identifier) {
      const active = point && identifier === start.identifier && getSurface() === start.screen;
      const delta = active && movement(point);
      const kind = start.kind;
      start = null;
      if (delta && delta.horizontal >= minimumTravel && delta.vertical <= maximumDrift &&
          delta.horizontal >= delta.vertical * horizontalRatio && back()) {
        if (kind === 'mouse') suppressClickUntil = view.performance.now() + 250;
        if (event.cancelable) event.preventDefault();
      }
    }

    function touchBegin(event) {
      const point = event.touches.length === 1 ? event.touches[0] : null;
      begin(event, point, point?.identifier, 'touch');
    }

    function touchMove(event) {
      if (start?.kind !== 'touch') return;
      const point = event.touches.length === 1 ? event.touches[0] : null;
      move(event, point, point?.identifier);
    }

    function touchEnd(event) {
      if (start?.kind !== 'touch') return;
      const point = event.touches.length ? null : event.changedTouches[0];
      end(event, point, point?.identifier);
    }

    function mouseBegin(event) {
      if (event.pointerType !== 'mouse') return;
      suppressClickUntil = 0;
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      begin(event, event, event.pointerId, 'mouse');
    }

    function mouseMove(event) {
      if (event.pointerType !== 'mouse' || start?.kind !== 'mouse') return;
      move(event, event.buttons === 1 ? event : null, event.pointerId);
    }

    function mouseEnd(event) {
      if (event.pointerType !== 'mouse' || event.button !== 0 || start?.kind !== 'mouse') return;
      end(event, event, event.pointerId);
    }

    function preventNativeDrag(event) {
      if (start?.kind === 'mouse') event.preventDefault();
    }

    function preventDragSelection(event) {
      if (start?.kind === 'mouse' && start.dragging) event.preventDefault();
    }

    function suppressDragClick(event) {
      if (!event.isTrusted || !event.detail || view.performance.now() > suppressClickUntil) return;
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
    }

    function cancel() {
      start = null;
    }

    const events = [
      ['touchstart', touchBegin, true],
      ['touchmove', touchMove, false],
      ['touchend', touchEnd, false],
      ['touchcancel', cancel, true],
      ['pointerdown', mouseBegin, true],
      ['pointermove', mouseMove, false],
      ['pointerup', mouseEnd, false],
      ['pointercancel', event => { if (event.pointerType === 'mouse') cancel(); }, true],
      ['dragstart', preventNativeDrag, false],
      ['selectstart', preventDragSelection, false],
      ['click', suppressDragClick, false]
    ];
    for (const [type, listener, passive] of events) owner.addEventListener(type, listener, { capture: true, passive });
    view.addEventListener('blur', cancel);
    return () => {
      cancel();
      for (const [type, listener] of events) owner.removeEventListener(type, listener, true);
      view.removeEventListener('blur', cancel);
    };
  }

  window.MobileSwipeBack = { install, click };
})();
