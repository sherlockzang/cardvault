import { useLens } from './useLens';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  History,
  Moon,
  PackageOpen,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CollectionMeta } from '../config/collectionMeta';
import type { ThemeMode } from '../types/game';
import { assetUrl } from '../utils/assetUrl';

export type ActiveTab = 'break' | 'binder' | 'history' | 'config';

const TAB_ORDER: ActiveTab[] = ['break', 'binder', 'history', 'config'];

interface HeaderNavProps {
  collection: CollectionMeta;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onPrefetchTab?: (tab: ActiveTab) => void;
  onOpenSwitcher: () => void;
  onPrefetchSwitcher?: () => void;
  uniqueOwned: number;
  totalCatalog: number;
  currentBoxNumber: number;
  remainingPacks: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = React.memo(({
  collection,
  activeTab,
  onTabChange,
  onPrefetchTab,
  onOpenSwitcher,
  onPrefetchSwitcher,
  uniqueOwned,
  totalCatalog,
  currentBoxNumber,
  remainingPacks,
  soundEnabled,
  onToggleSound,
  theme,
  onToggleTheme,
}) => {
  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<ActiveTab, HTMLButtonElement | null>>({
    break: null,
    binder: null,
    history: null,
    config: null,
  });

  const [dropletRect, setDropletRect] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [themeSpin, setThemeSpin] = useState(false);

  const lastScrollYRef = useRef(0);
  const scrollAccumRef = useRef(0);
  const lastInnerHeightRef = useRef<number>(
    typeof window !== 'undefined' ? window.innerHeight : 0
  );

  const [scrubRect, setScrubRect] = useState<{ left: number; width: number } | null>(null);
  const [scrubTargetTab, setScrubTargetTab] = useState<ActiveTab | null>(null);
  const suppressNextClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    target?: ActiveTab;
    isScrubbing: boolean;
    dropletWidth: number;
  } | null>(null);

  const measureActiveDroplet = useCallback(() => {
    const activeBtn = tabRefs.current[activeTab];
    if (!activeBtn) return;
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    setDropletRect(old => old.left === left && old.width === width ? old : { left, width });
  }, [activeTab]);

  useLayoutEffect(() => {
    measureActiveDroplet();
  }, [measureActiveDroplet, currentBoxNumber, remainingPacks, uniqueOwned]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureActiveDroplet())
        : null;
    ro?.observe(navEl);
    const onResize = () => {
      if (window.innerWidth > 960) {
        setIsMinimized(false);
      }
      measureActiveDroplet();
    };
    window.addEventListener('resize', onResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [measureActiveDroplet]);

  // Reset minimized orb whenever user switches tab
  useEffect(() => {
    setIsMinimized(false);
  }, [activeTab]);

  // Scroll-direction Threads-style collapse / expand hardened against iOS Safari bounce & bar resize
  useEffect(() => {
    const getMaxScroll = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    lastInnerHeightRef.current = window.innerHeight;
    lastScrollYRef.current = Math.max(0, Math.min(window.scrollY, getMaxScroll()));

    const onScroll = () => {
      const rawY = window.scrollY;
      const maxScroll = getMaxScroll();
      const clampedY = Math.max(0, Math.min(rawY, maxScroll));

      const nextScrolled = clampedY > 14;
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (window.innerWidth > 960) {
        setIsMinimized(false);
        lastInnerHeightRef.current = window.innerHeight;
        lastScrollYRef.current = clampedY;
        scrollAccumRef.current = 0;
        return;
      }

      if (Math.abs(window.innerHeight - lastInnerHeightRef.current) > 2) {
        lastInnerHeightRef.current = window.innerHeight;
        lastScrollYRef.current = clampedY;
        scrollAccumRef.current = 0;
        return;
      }

      const delta = clampedY - lastScrollYRef.current;
      lastScrollYRef.current = clampedY;

      if (clampedY <= 36) {
        scrollAccumRef.current = 0;
        setIsMinimized(false);
        return;
      }

      if (rawY > maxScroll || (delta < 0 && clampedY >= maxScroll - 20)) {
        scrollAccumRef.current = 0;
        return;
      }

      if ((delta > 0 && scrollAccumRef.current < 0) || (delta < 0 && scrollAccumRef.current > 0)) {
        scrollAccumRef.current = 0;
      }
      scrollAccumRef.current += delta;

      if (scrollAccumRef.current > 22 && clampedY > 52) {
        scrollAccumRef.current = 0;
        setIsMinimized(true);
      } else if (scrollAccumRef.current < -32 && clampedY < maxScroll - 20) {
        scrollAccumRef.current = 0;
        setIsMinimized(false);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const findNearestTab = (pointerLocalX: number): ActiveTab => {
    let best: ActiveTab = activeTab;
    let bestDist = Infinity;
    for (const id of TAB_ORDER) {
      const btn = tabRefs.current[id];
      if (!btn) continue;
      const center = btn.offsetLeft + btn.offsetWidth / 2;
      const dist = Math.abs(pointerLocalX - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = id;
      }
    }
    return best;
  };

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (isMinimized) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    suppressNextClickRef.current = false;
    const activeBtn = tabRefs.current[activeTab];
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      isScrubbing: false,
      dropletWidth: activeBtn?.offsetWidth ?? dropletRect.width,
    };
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    const navEl = navRef.current;
    if (!d || !navEl || d.pointerId !== e.pointerId) return;
    if (!d.isScrubbing && e.pointerType === 'mouse' && !(e.buttons & 1)) {
      dragRef.current = null;
      return;
    }

    const deltaX = Math.abs(e.clientX - d.startX);
    if (!d.isScrubbing && deltaX < Math.abs(e.clientY - d.startY)) return;
    if (!d.isScrubbing && deltaX > 6) {
      d.isScrubbing = true;
      suppressNextClickRef.current = true;
      try {
        navEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }

    if (d.isScrubbing) {
      const rect = navEl.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const targetTab = findNearestTab(localX);
      // Interpolate the lens width between adjacent tab centers while dragging.
      let w = d.dropletWidth;
      let previousCenter = 0;
      for (const tab of TAB_ORDER) {
        const button = tabRefs.current[tab];
        if (!button) continue;
        const center = button.offsetLeft + button.offsetWidth / 2;
        if (previousCenter && localX < center) {
          const t = Math.max(0, (localX - previousCenter) / (center - previousCenter));
          w += t * (button.offsetWidth - w);
          break;
        }
        previousCenter = center;
        w = button.offsetWidth;
      }
      const clampedLeft = Math.max(4, Math.min(rect.width - w - 4, localX - w / 2));
      navEl.style.setProperty('--lens-x', `${Math.round(20 + 60 * localX / rect.width)}%`);
      setScrubRect({ left: clampedLeft, width: w });
      d.target = targetTab;
      setScrubTargetTab(targetTab);
    }
  };

  const endScrubGesture = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    const navEl = navRef.current;
    if (!d || d.pointerId !== e.pointerId) return;

    if (d.isScrubbing) {
      const finalTab = d.target;
      setScrubRect(null);
      setScrubTargetTab(null);
      try {
        if (navEl?.hasPointerCapture(e.pointerId)) {
          navEl.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      if (e.type !== 'pointercancel' && finalTab && finalTab !== activeTab) {
        onTabChange(finalTab);
      }
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }
    dragRef.current = null;
  };

  const handleThemeBtnClick = () => {
    setThemeSpin(true);
    window.setTimeout(() => setThemeSpin(false), 360);
    onToggleTheme();
  };

  const highlightedTab = scrubTargetTab ?? activeTab;
  const { left: dropletX, width: dropletW } = scrubRect ?? dropletRect;
  useLens(navRef, dropletX, dropletW, scrubRect !== null);

  const handleTabClick = (tab: ActiveTab, e: React.MouseEvent<HTMLButtonElement>) => {
    if (isMinimized) {
      e.stopPropagation();
      setIsMinimized(false);
      return;
    }
    if (suppressNextClickRef.current || tab === activeTab) return;
    onTabChange(tab);
  };

  return (
    <header className={`top-header ${isScrolled ? 'is-scrolled' : ''} ${isMinimized ? 'is-minimized' : ''}`}>
      <div className="header-inner">
        <div className="header-glass-surface" aria-hidden="true" />

        <button
          type="button"
          className="brand-block brand-switcher-btn"
          onClick={onOpenSwitcher}
          onPointerEnter={onPrefetchSwitcher}
          onFocus={onPrefetchSwitcher}
          aria-label="切换卡盒系列"
          title="点击切换其他球队或赛季卡盒"
        >
          <img
            src={assetUrl(collection.crestAsset)}
            alt={collection.crestAlt}
            className={`club-crest-img${collection.crestShape === 'wide' ? ' is-wide-logo' : ''}`}
          />
          <div className="brand-titles">
            <h1>
              <span className="brand-title-full">{collection.labels.brandTitleFull}</span>
              <span className="brand-title-short">{collection.labels.brandTitleShort}</span>
              <span className="season-tag">{collection.labels.seasonTag}</span>
              <ChevronDown size={15} className="brand-switch-chevron" aria-hidden="true" />
            </h1>
            <div className="brand-sub">
              <img
                src={assetUrl(collection.logoAsset)}
                alt={collection.logoAlt}
                className="header-topps-pill"
              />
              <span className="brand-sub-divider" aria-hidden="true" />
              <span>
                <span className="brand-sub-club">{collection.labels.brandSubClub}</span>
                {collection.labels.brandSubSeason}
                <span className="brand-sub-team">{collection.labels.brandSubTeam}</span>
              </span>
            </div>
          </div>
        </button>

        <nav
          ref={navRef}
          className={`nav-tabs ${scrubRect !== null ? 'is-scrubbing' : ''} ${
            isMinimized ? 'is-minimized' : ''
          }`}
          aria-label="主导航"
          onClick={() => {
            if (isMinimized) {
              setIsMinimized(false);
            }
          }}
          onTransitionEnd={(e) => {
            if (e.target === navRef.current && !isMinimized) {
              measureActiveDroplet();
            }
          }}
          onPointerDown={handleNavPointerDown}
          onPointerMove={handleNavPointerMove}
          onPointerUp={endScrubGesture}
          onPointerCancel={endScrubGesture}
        >
          <div
            className={`lg-active-droplet ${
              scrubRect !== null ? 'is-scrubbing' : ''
            }`}
            style={{
              opacity: dropletW > 0 ? 1 : 0,
            }}
            aria-hidden="true"
          >
            <span className="lg-droplet-glint" />
          </div>

          <button
            ref={(el) => {
              tabRefs.current.break = el;
            }}
            type="button"
            className={`nav-tab ${highlightedTab === 'break' ? 'active' : ''}`}
            title="拆盒台"
            aria-label={isMinimized && activeTab === 'break' ? '展开底部导航栏' : '拆盒台'}
            onPointerEnter={() => onPrefetchTab?.('break')}
            onFocus={() => onPrefetchTab?.('break')}
            onClick={(e) => handleTabClick('break', e)}
          >
            <PackageOpen size={20} />
            <span>拆盒台</span>
            <span className="nav-pill">
              第{currentBoxNumber}盒 · 剩{remainingPacks}包
            </span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.binder = el;
            }}
            type="button"
            className={`nav-tab ${highlightedTab === 'binder' ? 'active' : ''}`}
            title="卡册图鉴"
            aria-label={isMinimized && activeTab === 'binder' ? '展开底部导航栏' : '卡册图鉴'}
            onPointerEnter={() => onPrefetchTab?.('binder')}
            onFocus={() => onPrefetchTab?.('binder')}
            onClick={(e) => handleTabClick('binder', e)}
          >
            <BookOpen size={20} />
            <span>卡册图鉴</span>
            <span className="nav-pill">
              {uniqueOwned}/{totalCatalog}
            </span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.history = el;
            }}
            type="button"
            className={`nav-tab ${highlightedTab === 'history' ? 'active' : ''}`}
            title="拆包记录"
            aria-label={isMinimized && activeTab === 'history' ? '展开底部导航栏' : '拆包记录'}
            onPointerEnter={() => onPrefetchTab?.('history')}
            onFocus={() => onPrefetchTab?.('history')}
            onClick={(e) => handleTabClick('history', e)}
          >
            <History size={20} />
            <span>拆包记录</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.config = el;
            }}
            type="button"
            className={`nav-tab ${highlightedTab === 'config' ? 'active' : ''}`}
            title="卡池存档"
            aria-label={isMinimized && activeTab === 'config' ? '展开底部导航栏' : '卡池存档'}
            onPointerEnter={() => onPrefetchTab?.('config')}
            onFocus={() => onPrefetchTab?.('config')}
            onClick={(e) => handleTabClick('config', e)}
          >
            <SlidersHorizontal size={20} />
            <span>卡池存档</span>
          </button>
        </nav>

        <div className="header-actions">
          <div className="stat-chip" title="独立卡号收集进度">
            <span className="stat-chip-label">图鉴收集</span>
            <strong>
              {uniqueOwned} / {totalCatalog}
            </strong>
          </div>
          <button
            type="button"
            className={`icon-btn theme-toggle-btn ${themeSpin ? 'is-spinning' : ''}`}
            onClick={handleThemeBtnClick}
            title={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
            aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色模式'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSound}
            title={soundEnabled ? '关闭音效' : '开启音效'}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </div>
    </header>
  );
});
