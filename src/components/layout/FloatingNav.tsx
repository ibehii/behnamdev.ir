import {
  type MouseEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  MotionConfig,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { flushSync } from 'react-dom';

export interface NavItem {
  id: string;
  label: string;
}

const DEFAULT_ITEMS: NavItem[] = [
  { id: 'intro', label: 'خانه' },
  { id: 'work', label: 'سوابق کاری' },
  { id: 'contact', label: 'تماس' },
];

const LIQUID_SPRING = { stiffness: 420, damping: 26, mass: 0.7 };
const DRAG_THRESHOLD = 4;

const rubberBand = (delta: number, max: number, factor = 72) =>
  max * Math.tanh(delta / factor);

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  navRect: DOMRect;
  itemRects: Array<{ id: string; left: number; right: number }>;
  dragging: boolean;
}

const SUN_PATHS = [
  'M12.4058 17.7625C15.1672 17.7625 17.4058 15.5239 17.4058 12.7625C17.4058 10.0011 15.1672 7.76251 12.4058 7.76251C9.64434 7.76251 7.40576 10.0011 7.40576 12.7625C7.40576 15.5239 9.64434 17.7625 12.4058 17.7625Z',
  'M12.4058 1.76251V3.76251',
  'M12.4058 21.7625V23.7625',
  'M4.62598 4.98248L6.04598 6.40248',
  'M18.7656 19.1225L20.1856 20.5425',
  'M1.40576 12.7625H3.40576',
  'M21.4058 12.7625H23.4058',
  'M4.62598 20.5425L6.04598 19.1225',
  'M18.7656 6.40248L20.1856 4.98248',
];

const MOON_PATH =
  'M21.1918 13.2013C21.0345 14.9035 20.3957 16.5257 19.35 17.8781C18.3044 19.2305 16.8953 20.2571 15.2875 20.8379C13.6797 21.4186 11.9398 21.5294 10.2713 21.1574C8.60281 20.7854 7.07479 19.9459 5.86602 18.7371C4.65725 17.5283 3.81774 16.0003 3.4457 14.3318C3.07367 12.6633 3.18451 10.9234 3.76526 9.31561C4.346 7.70783 5.37263 6.29868 6.72501 5.25307C8.07739 4.20746 9.69959 3.56862 11.4018 3.41132C10.4052 4.75958 9.92564 6.42077 10.0503 8.09273C10.175 9.76469 10.8957 11.3364 12.0812 12.5219C13.2667 13.7075 14.8384 14.4281 16.5104 14.5528C18.1823 14.6775 19.8435 14.1979 21.1918 13.2013Z';

function SolarSwitch({ isDark }: { isDark: boolean }) {
  const duration = 0.7;
  const scaleMoon = useMotionValue(isDark ? 1 : 0);
  const scaleSun = useMotionValue(isDark ? 0 : 1);
  const pathLengthMoon = useTransform(scaleMoon, [0.6, 1], [0, 1]);
  const pathLengthSun = useTransform(scaleSun, [0.6, 1], [0, 1]);

  return (
    <motion.span
      className="grid place-items-center"
      initial={false}
      animate={isDark ? 'checked' : 'unchecked'}
    >
      <motion.svg
        width="18"
        height="18"
        viewBox="0 0 25 25"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        {SUN_PATHS.map((d) => (
          <motion.path
            key={d}
            d={d}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            variants={{ checked: { scale: 0 }, unchecked: { scale: 1 } }}
            transition={{ duration }}
            style={{ pathLength: pathLengthSun, scale: scaleSun }}
          />
        ))}
        <motion.path
          d={MOON_PATH}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          variants={{ checked: { scale: 1 }, unchecked: { scale: 0 } }}
          transition={{ duration }}
          style={{ pathLength: pathLengthMoon, scale: scaleMoon }}
        />
      </motion.svg>
    </motion.span>
  );
}

export function FloatingNav({ items = DEFAULT_ITEMS }: { items?: NavItem[] }) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? 'intro');
  const [isDark, setIsDark] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef(new Map<string, HTMLAnchorElement>());
  const dragRef = useRef<DragSession | null>(null);
  const activeIdRef = useRef(activeId);
  const suppressClickRef = useRef(false);
  const suppressObserverUntilRef = useRef(0);

  activeIdRef.current = activeId;

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rawScaleX = useMotionValue(1);
  const rawScaleY = useMotionValue(1);

  const x = useSpring(rawX, LIQUID_SPRING);
  const y = useSpring(rawY, LIQUID_SPRING);
  const scaleX = useSpring(rawScaleX, LIQUID_SPRING);
  const scaleY = useSpring(rawScaleY, LIQUID_SPRING);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = toggleRef.current;
      if (!el) return;
      const t = Math.min(scrollY / 140, 1);
      const eased = 1 - t * t * (3 - 2 * t);
      el.style.opacity = String(eased);
      el.style.visibility = eased === 0 ? 'hidden' : 'visible';
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    setIsDark(document.documentElement.dataset.theme === 'dark');
  }, []);

  const toggleTheme = (event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    const apply = () => {
      root.dataset.theme = next;
      localStorage.setItem('theme', next);
      flushSync(() => setIsDark(next === 'dark'));
    };

    if (
      !document.startViewTransition ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      apply();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.hypot(
      Math.max(cx, innerWidth - cx),
      Math.max(cy, innerHeight - cy),
    );

    root.style.setProperty('--theme-x', `${cx}px`);
    root.style.setProperty('--theme-y', `${cy}px`);

    document.startViewTransition(apply).ready.then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${cx}px ${cy}px)`,
            `circle(${radius}px at ${cx}px ${cy}px)`,
          ],
        },
        {
          duration: 750,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          fill: 'forwards',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  };

  useEffect(() => {
    const visibleRatios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(
            entry.target.id,
            entry.isIntersecting ? entry.intersectionRatio : 0,
          );
        }

        if (dragRef.current?.dragging || Date.now() < suppressObserverUntilRef.current) {
          return;
        }

        let bestId = '';
        let bestRatio = 0;
        for (const item of items) {
          const ratio = visibleRatios.get(item.id) ?? 0;
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = item.id;
          }
        }

        if (bestId) {
          setActiveId(bestId);
        }
      },
      {
        rootMargin: '-18% 0px -52% 0px',
        threshold: [0, 0.15, 0.35, 0.6, 0.85],
      },
    );

    for (const item of items) {
      const section = document.getElementById(item.id);
      if (section) {
        observer.observe(section);
      }
    }

    return () => observer.disconnect();
  }, [items]);

  const scrubToClientX = (
    clientX: number,
    itemRects: DragSession['itemRects'],
  ) => {
    let hitId: string | null = null;
    let closestId = itemRects[0]?.id ?? null;
    let minDist = Infinity;

    for (const rect of itemRects) {
      if (clientX >= rect.left && clientX <= rect.right) {
        hitId = rect.id;
        break;
      }
      const center = (rect.left + rect.right) / 2;
      const dist = Math.abs(clientX - center);
      if (dist < minDist) {
        minDist = dist;
        closestId = rect.id;
      }
    }

    const nextId = hitId ?? closestId;
    if (!nextId || nextId === activeIdRef.current) return;

    activeIdRef.current = nextId;
    setActiveId(nextId);
    suppressObserverUntilRef.current = Date.now() + 650;
    document.getElementById(nextId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const nav = navRef.current;
    if (!nav) return;

    const itemRects = items
      .map((item) => {
        const el = itemRefs.current.get(item.id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { id: item.id, left: r.left, right: r.right };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      navRect: nav.getBoundingClientRect(),
      itemRects,
      dragging: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;

    if (!session.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      session.dragging = true;
      setIsDragging(true);
      try {
        navRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if mobile browser already ended the pointer.
      }
    }

    scrubToClientX(event.clientX, session.itemRects);

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const { left, right } = session.navRect;
    const overX =
      event.clientX < left
        ? event.clientX - left
        : event.clientX > right
          ? event.clientX - right
          : 0;

    const pullY = rubberBand(dy, 14, 72);
    const overPullX = rubberBand(overX, 12, 64);
    const pullX = overPullX + rubberBand(dx, 2.5, 110);

    const vRatio = Math.abs(pullY) / 14;
    const hRatio = Math.abs(overPullX) / 12;

    rawX.set(pullX);
    rawY.set(pullY);
    rawScaleX.set(1 + hRatio * 0.065 - vRatio * 0.035);
    rawScaleY.set(1 + vRatio * 0.075 - hRatio * 0.045);
  };

  const resetSpring = () => {
    rawX.set(0);
    rawY.set(0);
    rawScaleX.set(1);
    rawScaleY.set(1);
  };

  const finishDrag = (pointerId?: number) => {
    const session = dragRef.current;
    if (!session) return;
    if (pointerId !== undefined && session.pointerId !== pointerId) return;
    dragRef.current = null;

    if (pointerId !== undefined) {
      try {
        if (navRef.current?.hasPointerCapture(pointerId)) {
          navRef.current.releasePointerCapture(pointerId);
        }
      } catch {
        // Already released by the browser.
      }
    }

    resetSpring();

    if (!session.dragging) return;

    setIsDragging(false);
    suppressClickRef.current = true;
    suppressObserverUntilRef.current = Date.now() + 500;
    setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    const targetId = activeIdRef.current;
    if (!document.getElementById(targetId)) {
      window.location.href = `/#${targetId}`;
    }
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    finishDrag(event.pointerId);
  };

  useEffect(() => {
    const onEnd = () => finishDrag();
    addEventListener('pointerup', onEnd);
    addEventListener('pointercancel', onEnd);
    addEventListener('touchend', onEnd, { passive: true });
    addEventListener('touchcancel', onEnd, { passive: true });
    addEventListener('blur', onEnd);
    return () => {
      removeEventListener('pointerup', onEnd);
      removeEventListener('pointercancel', onEnd);
      removeEventListener('touchend', onEnd);
      removeEventListener('touchcancel', onEnd);
      removeEventListener('blur', onEnd);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <button
        type="button"
        onClick={toggleTheme}
        aria-pressed={isDark}
        aria-label="حالت تاریک"
        ref={toggleRef}
        className="fixed start-3 top-[1.375rem] z-40 grid size-9 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:text-foreground sm:start-6"
      >
        <SolarSwitch isDark={isDark} />
      </button>
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <motion.nav
          ref={navRef}
          aria-label="ناوبری اصلی"
          data-dragging={isDragging ? 'true' : undefined}
          style={{ x, y, scaleX, scaleY }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onClickCapture={(event) => {
            if (suppressClickRef.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          className={`liquid-glass-nav pointer-events-auto flex items-center gap-1 rounded-full px-2 py-1.5 touch-none select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {items.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(item.id, el);
                  else itemRefs.current.delete(item.id);
                }}
                href={`/#${item.id}`}
                draggable={false}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => {
                  setActiveId(item.id);
                  suppressObserverUntilRef.current = Date.now() + 650;
                }}
                className={`relative isolate whitespace-nowrap min-h-9 px-4 inline-flex items-center justify-center rounded-full text-sm font-medium transition-colors duration-150 touch-none ${
                  isActive
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="active-nav-pill"
                    animate={{ scale: isDragging ? 1.07 : 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="liquid-glass-lens absolute inset-0 -z-10 rounded-full"
                  />
                )}
                <span>{item.label}</span>
              </a>
            );
          })}
        </motion.nav>
      </header>
    </MotionConfig>
  );
}

export default FloatingNav;
