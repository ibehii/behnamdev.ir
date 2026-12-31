import { geoDistance, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';

interface WorldTopology extends Topology {
  objects: {
    countries: GeometryCollection;
  };
}

const countries = feature(
  worldAtlas as unknown as WorldTopology,
  (worldAtlas as unknown as WorldTopology).objects.countries,
);

const SPHERE = { type: 'Sphere' } as const;
const ISFAHAN: [number, number] = [51.668, 32.6546];
const PIN_LABEL = 'جایی که من هستم';
const TOP_MARGIN = 46;
const AUTO_ROTATE_SPEED = 0.45;
const DRAG_SENSITIVITY = 0.5;

export function mountWireframeGlobe(container: HTMLElement): () => void {
  const canvas = container.querySelector<HTMLCanvasElement>('canvas');
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let strokeColor = getComputedStyle(container).color;
  let width = 0;
  let height = 0;
  let rotation: [number, number] = [-ISFAHAN[0], -4];
  let isVisible = true;
  let isDragging = false;
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;

  const projection = geoOrthographic().precision(0.1);
  const path = geoPath(projection, ctx);

  const drawPin = (radius: number) => {
    const dist = geoDistance(ISFAHAN, [-rotation[0], -rotation[1]]);
    if (dist >= Math.PI / 2) return;

    const rawVis = Math.max(0, Math.min(1, (Math.PI / 2 - dist) / 0.38));
    const vis = rawVis * rawVis * (3 - 2 * rawVis);
    if (vis <= 0.01) return;

    const projected = projection(ISFAHAN);
    if (!projected) return;
    const [px, py] = projected;

    // Fade pin out smoothly if dragged below the visible container horizon.
    if (py > height - 6) return;

    const lineTopY = Math.max(24, Math.min(py - 32, TOP_MARGIN - 10));
    const fontFamily = getComputedStyle(container).fontFamily || 'sans-serif';

    ctx.save();
    ctx.fillStyle = strokeColor;
    ctx.strokeStyle = strokeColor;

    ctx.globalAlpha = vis * 0.6;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py - 4);
    ctx.lineTo(px, lineTopY);
    ctx.stroke();

    ctx.globalAlpha = vis;
    ctx.beginPath();
    ctx.arc(px, py, radius > 180 ? 2.6 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = vis * 0.92;
    ctx.font = `500 13px ${fontFamily}`;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    const halfText = ctx.measureText(PIN_LABEL).width / 2 + 8;
    const labelX = Math.max(halfText, Math.min(width - halfText, px));
    ctx.fillText(PIN_LABEL, labelX, lineTopY - 5);
    ctx.restore();
  };

  const draw = () => {
    if (width <= 0 || height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const radius = width < 640 ? width / 2 - 1 : (width / 2) * 0.9;
    projection
      .scale(radius)
      .translate([width / 2, TOP_MARGIN + radius])
      .rotate(rotation);

    ctx.strokeStyle = strokeColor;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.globalAlpha = 1;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    path(countries);
    ctx.stroke();

    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    path(SPHERE);
    ctx.stroke();

    drawPin(radius);
  };

  const resize = () => {
    const nextW = Math.round(container.clientWidth);
    const nextH = Math.round(container.clientHeight);
    if (nextW <= 0 || nextH <= 0 || (nextW === width && nextH === height)) return;
    width = nextW;
    height = nextH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.opacity = '1';
    draw();
  };

  const tick = () => {
    rafId = 0;
    if (!isVisible || isDragging || reducedMotion.matches) return;
    rotation = [(rotation[0] + AUTO_ROTATE_SPEED) % 360, rotation[1]];
    draw();
    rafId = requestAnimationFrame(tick);
  };

  const schedule = () => {
    if (!rafId && isVisible && !isDragging && !reducedMotion.matches) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const stop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    if (event.pointerType === 'mouse') {
      isDragging = true;
      canvas.style.cursor = 'grabbing';
      stop();
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture unavailable on detached target.
      }
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;

    if (!isDragging) {
      if (Math.abs(dx) < 6 || Math.abs(dy) > Math.abs(dx)) return;
      isDragging = true;
      stop();
    }

    lastX = event.clientX;
    lastY = event.clientY;
    rotation = [
      rotation[0] + dx * DRAG_SENSITIVITY,
      Math.max(-90, Math.min(90, rotation[1] - dy * DRAG_SENSITIVITY)),
    ];
    draw();
  };

  const endDrag = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return;
    activePointerId = null;
    if (isDragging) {
      isDragging = false;
      canvas.style.cursor = 'grab';
      try {
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Already released by browser.
      }
      schedule();
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      isVisible = Boolean(entries[0]?.isIntersecting);
      if (isVisible) {
        draw();
        schedule();
      } else {
        stop();
      }
    },
    { threshold: 0.05 },
  );
  visibilityObserver.observe(container);

  const themeObserver = new MutationObserver(() => {
    strokeColor = getComputedStyle(container).color;
    draw();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const onMotionChange = () => {
    if (reducedMotion.matches) stop();
    else schedule();
  };
  reducedMotion.addEventListener('change', onMotionChange);

  document.fonts?.ready.then(() => {
    draw();
  });

  resize();
  schedule();

  return () => {
    stop();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    themeObserver.disconnect();
    reducedMotion.removeEventListener('change', onMotionChange);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', endDrag);
    canvas.removeEventListener('pointercancel', endDrag);
  };
}
