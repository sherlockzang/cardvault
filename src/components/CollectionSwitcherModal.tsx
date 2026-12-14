import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Layers, Sparkles, X } from 'lucide-react';
import { prefetchCollectionCatalog } from '../config/catalogLoader';
import { COLLECTION_METAS } from '../config/collectionMeta';
import {
  getCollectionProgressSummary,
  type CollectionProgressSummary,
} from '../engine/storage';
import type { CollectionId } from '../types/game';
import { assetUrl } from '../utils/assetUrl';

interface CollectionSwitcherModalProps {
  isOpen: boolean;
  activeCollectionId: CollectionId;
  activeUniqueOwned: number;
  activeBoxNumber: number;
  activeTotalPacksOpened: number;
  onSelectCollection: (id: CollectionId) => void;
  onClose: () => void;
}

export const CollectionSwitcherModal: React.FC<CollectionSwitcherModalProps> = ({
  isOpen,
  activeCollectionId,
  activeUniqueOwned,
  activeBoxNumber,
  activeTotalPacksOpened,
  onSelectCollection,
  onClose,
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const requestClose = useCallback(
    (after?: () => void) => {
      if (isClosing) return;
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        onClose();
        after?.();
        return;
      }
      setIsClosing(true);
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
        after?.();
      }, 180);
    },
    [isClosing, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, requestClose]);

  const inactiveSummaries = useMemo(() => {
    if (!isOpen) return {} as Record<CollectionId, CollectionProgressSummary>;
    const map = {} as Record<CollectionId, CollectionProgressSummary>;
    for (const col of COLLECTION_METAS) {
      if (col.id !== activeCollectionId) {
        map[col.id] = getCollectionProgressSummary(col.id);
      }
    }
    return map;
  }, [isOpen, activeCollectionId]);

  if (!isOpen) return null;

  return (
    <div
      className={`modal-backdrop switcher-backdrop ${isClosing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="切换收藏卡盒系列"
    >
      <div className={`switcher-panel ${isClosing ? 'is-closing' : ''}`}>
        <div className="switcher-header">
          <div>
            <div className="switcher-kicker">TOPPS HOBBY VAULT · MULTI-COLLECTION</div>
            <h2 className="switcher-heading">选择要拆的卡盒系列</h2>
            <p className="switcher-sub">
              每个球队 / 赛季卡盒拥有完全独立的图鉴、编号池与拆包存档，切换互不干扰。
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => requestClose()}
            aria-label="关闭切换窗口"
          >
            <X size={18} />
          </button>
        </div>

        <div className="switcher-grid">
          {COLLECTION_METAS.map((col) => {
            const isActive = col.id === activeCollectionId;
            const summary = isActive
              ? {
                  uniqueOwned: activeUniqueOwned,
                  boxNumber: activeBoxNumber,
                  totalPacksOpened: activeTotalPacksOpened,
                }
              : inactiveSummaries[col.id] ?? getCollectionProgressSummary(col.id);
            const total = col.totalCards;
            const pct = total > 0 ? Math.round((summary.uniqueOwned / total) * 1000) / 10 : 0;

            return (
              <button
                key={col.id}
                type="button"
                className={`switcher-box-card ${isActive ? 'is-active' : ''}`}
                data-collection-preview={col.id}
                style={{ ['--col-accent' as string]: col.accentColor }}
                onPointerEnter={() => prefetchCollectionCatalog(col.id)}
                onFocus={() => prefetchCollectionCatalog(col.id)}
                onClick={() => {
                  prefetchCollectionCatalog(col.id);
                  requestClose(() => onSelectCollection(col.id));
                }}
              >
                <div className="switcher-box-top">
                  <div className="switcher-top-strip">
                    <span className="switcher-sport-badge">{col.labels.switcherBadge}</span>
                    {isActive ? (
                      <span className="switcher-active-pill">
                        <CheckCircle2 size={13} /> 当前卡盒
                      </span>
                    ) : (
                      col.labels.switcherPillTag && (
                        <span className="switcher-feature-pill">{col.labels.switcherPillTag}</span>
                      )
                    )}
                  </div>
                  <div className="switcher-logo-lockup">
                    <img
                      src={assetUrl(col.crestAsset)}
                      alt={col.crestAlt}
                      data-logo-id={col.id}
                      decoding="async"
                      className={`switcher-crest${col.crestShape === 'wide' ? ' is-wide-logo' : ''}`}
                    />
                    <span className="switcher-logo-sep" aria-hidden="true" />
                    <img
                      src={assetUrl(col.logoAsset)}
                      alt={col.logoAlt}
                      decoding="async"
                      className="switcher-topps-logo"
                    />
                  </div>
                </div>

                <div className="switcher-box-body">
                  <h3 className="switcher-box-title">{col.labels.brandTitleFull}</h3>
                  <p className="switcher-box-desc">{col.labels.heroSummaryDesc}</p>
                </div>

                <div className="switcher-box-stats">
                  <div className="switcher-progress-row">
                    <span>
                      图鉴 <strong>{summary.uniqueOwned}</strong> / {total} ({pct}%)
                    </span>
                    <span className="switcher-box-num">
                      第 {summary.boxNumber} {col.labels.containerUnit ?? '盒'} · {summary.totalPacksOpened} 包
                    </span>
                  </div>
                  <div className="switcher-progress-track">
                    <div
                      className="switcher-progress-fill"
                      style={{ width: `${pct}%`, background: col.accentColor }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="switcher-footer-note">
          <Layers size={14} />
          <span>支持持续扩展更多球队与赛季卡盒</span>
          <span className="switcher-sep">·</span>
          <Sparkles size={13} />
          <span>深/浅色与音效偏好跨盒同步</span>
        </div>
      </div>
    </div>
  );
};
