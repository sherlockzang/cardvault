import React, { useCallback, useEffect, useRef } from 'react';
import type { CollectionDefinition, CollectionMeta } from '../config/collectionMeta';
import { formatSerial } from '../config/poolConfig';
import type { CardDefinition, NumberedTier, VariantId } from '../types/game';
import { assetUrl } from '../utils/assetUrl';

interface ToppsCardFrontProps {
  collection: CollectionMeta | CollectionDefinition;
  card: CardDefinition;
  variantId: VariantId;
  serialNumber?: number;
  printRun?: NumberedTier;
  isNewCardNo?: boolean;
  compact?: boolean;
  interactive?: boolean;
  eager?: boolean;
  onClick?: () => void;
  onSelectCard?: (cardNo: number) => void;
  titleHint?: string;
}

export const ToppsCardFront: React.FC<ToppsCardFrontProps> = React.memo(({
  collection,
  card,
  variantId,
  serialNumber,
  printRun,
  isNewCardNo,
  compact = false,
  interactive = true,
  eager = false,
  onClick,
  onSelectCard,
  titleHint,
}) => {
  const variant = collection.variantMap[variantId];

  const serialLabel =
    printRun && serialNumber !== undefined
      ? formatSerial(serialNumber, printRun)
      : variant.isSpecial
      ? variant.shortLabel
      : null;

  const showAuto = Boolean(variant.isAuto && card.supportsAuto && card.signaturePath);
  const showRelic = Boolean(variant.isRelic && card.supportsRelic);
  const useGoldInk = variantId === 'num_1' || variantId === 'auto_relic_5';
  const isHeritageGold = card.series === 'legends' || card.series === 'trophies';
  const isTrophyOrOne = card.series === 'trophies' || variantId === 'num_1';
  const isLandscape = card.orientation === 'landscape';
  const isContain = card.photoFit === 'contain';
  const enableTilt = interactive && !compact;
  const clickable = Boolean(onSelectCard || onClick);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const tiltRafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) {
        window.cancelAnimationFrame(tiltRafRef.current);
      }
    };
  }, []);

  const handlePointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enableTilt || e.pointerType !== 'mouse') return;
      rectRef.current = e.currentTarget.getBoundingClientRect();
    },
    [enableTilt]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enableTilt || e.pointerType !== 'mouse') return;
      pendingPointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      if (tiltRafRef.current !== null) return;

      tiltRafRef.current = window.requestAnimationFrame(() => {
        tiltRafRef.current = null;
        const el = cardRef.current;
        const coords = pendingPointerRef.current;
        if (!el || !coords) return;
        const rect = rectRef.current ?? el.getBoundingClientRect();
        rectRef.current = rect;
        if (!rect.width || !rect.height) return;

        const nx = (coords.clientX - rect.left) / rect.width;
        const ny = (coords.clientY - rect.top) / rect.height;
        const tiltY = (nx - 0.5) * 14;
        const tiltX = (0.5 - ny) * 14;
        const foilAngle = 105 + nx * 50;
        el.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
        el.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
        el.style.setProperty('--glare-x', `${(nx * 100).toFixed(1)}%`);
        el.style.setProperty('--glare-y', `${(ny * 100).toFixed(1)}%`);
        el.style.setProperty('--foil-angle', `${foilAngle.toFixed(1)}deg`);
      });
    },
    [enableTilt]
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      rectRef.current = null;
      pendingPointerRef.current = null;
      if (tiltRafRef.current !== null) {
        window.cancelAnimationFrame(tiltRafRef.current);
        tiltRafRef.current = null;
      }
      if (!enableTilt) return;
      e.currentTarget.style.setProperty('--tilt-x', '0deg');
      e.currentTarget.style.setProperty('--tilt-y', '0deg');
      e.currentTarget.style.setProperty('--glare-x', '50%');
      e.currentTarget.style.setProperty('--glare-y', '50%');
      e.currentTarget.style.setProperty('--foil-angle', '118deg');
    },
    [enableTilt]
  );

  const triggerSelect = useCallback(() => {
    if (onSelectCard) {
      onSelectCard(card.cardNo);
    } else if (onClick) {
      onClick();
    }
  }, [onSelectCard, onClick, card.cardNo]);

  return (
    <div
      ref={cardRef}
      className={`card-face card-front variant-${variantId} ${isHeritageGold ? 'is-heritage' : ''} ${isLandscape ? 'is-landscape' : ''} ${isContain ? 'is-photo-contain' : ''} ${compact ? 'is-compact' : ''} ${!interactive ? 'is-static' : ''} ${enableTilt ? 'has-tilt' : ''}`}
      data-series={card.series}
      onClick={clickable ? triggerSelect : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable && interactive ? 0 : -1}
      onKeyDown={(e) => {
        if (clickable && interactive && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          triggerSelect();
        }
      }}
      title={titleHint}
      aria-label={`${card.code} ${card.title} (${variant.name})`}
    >
      <div className="card-inner-frame">
        <div className="card-photo-viewport">
          <img
            src={assetUrl(card.photoPath)}
            alt={`${card.title} - ${card.subject}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={eager ? 'high' : undefined}
            className="card-fullbleed-photo"
            style={{ objectPosition: card.photoPosition || '50% 20%' }}
          />
          <div className="card-bottom-vignette" aria-hidden="true" />
        </div>
        <div className="card-stock-microframe" aria-hidden="true" />
        {variantId !== 'base' && (
          <div className={`foil-overlay foil-${variantId}`} aria-hidden="true" />
        )}
        {interactive && !compact && <div className="card-reveal-sheen" aria-hidden="true" />}
        {enableTilt && <div className="card-glare-layer" aria-hidden="true" />}

        {/* Top Photo Header: Topps Lockup (Left) + Foil Stamp Serial (Right) */}
        <div className="topps-front-header">
          <div className="topps-front-left">
            <img
              src={assetUrl(collection.logoAsset)}
              alt={collection.logoAlt}
              decoding="async"
              className="topps-front-logo"
            />
            {card.subsetTag && (
              <span className="topps-subset-tag">{card.subsetTag}</span>
            )}
          </div>

          <div className="topps-front-right">
            {card.isRookie && <span className="topps-rookie-badge">RC</span>}
            {serialLabel && (
              <span
                className="topps-foil-stamp"
                style={{ color: variant.badgeColor }}
              >
                {serialLabel}
              </span>
            )}
            {isNewCardNo && <span className="badge-new">NEW</span>}
          </div>
        </div>

        {/* Bottom Hits + Layered White/Team-Color Topps Nameplate */}
        <div className="topps-front-bottom-stack">
          {(showAuto || showRelic) && (
            <div className="topps-hits-row">
              {showAuto && card.signaturePath && (
                <div className={`topps-auto-strip ${useGoldInk ? 'ink-gold' : ''}`}>
                  <img
                    src={assetUrl(card.signaturePath)}
                    alt={`${card.subject} autograph`}
                    decoding="async"
                    className="sig-img"
                  />
                </div>
              )}

              {showRelic && (
                <div className="topps-relic-window">
                  <div className={`relic-swatch relic-${card.relicStyle ?? 'home_red'}`} />
                </div>
              )}
            </div>
          )}

          <div
            className={`topps-now-bar ${isTrophyOrOne ? 'is-gold-bar' : ''}`}
            style={
              card.teamColor
                ? { ['--card-team-color' as string]: card.teamColor }
                : undefined
            }
          >
            <div
              className={`topps-bar-crest-wrap${
                collection.crestShape === 'wide' ? ' is-wide-logo' : ''
              }`}
            >
              <img
                src={assetUrl(collection.compactCrestAsset ?? collection.crestAsset)}
                alt={collection.crestAlt}
                decoding="async"
                className="topps-bar-crest"
              />
            </div>

            <div className="topps-bar-ribbons">
              <div className="topps-bar-upper">
                <h4 className="topps-headline">{card.title}</h4>
              </div>
              <div className="topps-bar-lower">
                <p className="topps-subline">{card.subtitle}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

interface TradingCardProps {
  collection: CollectionMeta | CollectionDefinition;
  card: CardDefinition;
  variantId: VariantId;
  serialNumber?: number;
  printRun?: NumberedTier;
  revealed: boolean;
  isNewCardNo?: boolean;
  onFlip?: () => void;
  onInspect?: () => void;
  compact?: boolean;
  spotlight?: boolean;
}

export const TradingCard: React.FC<TradingCardProps> = React.memo(({
  collection,
  card,
  variantId,
  serialNumber,
  printRun,
  revealed,
  isNewCardNo,
  onFlip,
  onInspect,
  compact = false,
  spotlight = false,
}) => {
  const series = collection.seriesMap[card.series];
  const isLandscape = card.orientation === 'landscape';

  return (
    <div
      className={`card-flip-scene ${spotlight ? 'is-spotlight' : ''} ${isLandscape ? 'is-landscape' : ''}`}
      data-series={series.id}
    >
      <div className={`card-flip-inner ${revealed ? 'is-flipped' : ''}`}>
        {/* Authentic Topps Print-Stock Card Back (Unflipped Pack State) */}
        <button
          type="button"
          className="card-face card-back"
          onClick={(e) => {
            e.currentTarget.blur();
            if (onFlip) onFlip();
          }}
          aria-label={`翻开 ${card.code}`}
        >
          <div className="topps-back-inner">
            <div className="topps-back-header">
              <img
                src={assetUrl(collection.logoAsset)}
                alt={collection.logoAlt}
                decoding="async"
                className="topps-back-logo"
              />
              <span className="topps-back-season">{collection.labels.brandSubSeason}</span>
            </div>

            <div className="topps-back-center">
              <div
                className={`topps-back-ring${
                  collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                }`}
              >
                <img
                  src={assetUrl(collection.crestAsset)}
                  alt={collection.crestAlt}
                  decoding="async"
                  className="topps-back-crest"
                />
              </div>
              <div className="topps-back-club">{collection.labels.cardBackClub}</div>
              <div className="topps-back-set">{collection.labels.cardBackSet}</div>
            </div>

            <div className="topps-back-footer">
              <span>{collection.labels.cardBackFooterLeft}</span>
              <span>{collection.labels.cardBackFooterRight}</span>
            </div>
          </div>
        </button>

        <ToppsCardFront
          collection={collection}
          card={card}
          variantId={variantId}
          serialNumber={serialNumber}
          printRun={printRun}
          isNewCardNo={isNewCardNo}
          compact={compact}
          interactive={revealed}
          eager={spotlight}
          onClick={onInspect}
        />
      </div>
    </div>
  );
});
