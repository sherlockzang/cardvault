import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Box,
  CheckCircle2,
  Eye,
  PackageOpen,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { CollectionDefinition } from '../config/collectionMeta';
import {
  formatSerial,
  getEffectivePoolConfig,
} from '../config/poolConfig';
import { isCurrentBoxFinished } from '../engine/packEngine';
import { playPackTearSound } from '../engine/sound';
import type { CardDefinition, GameSaveState } from '../types/game';
import { TradingCard } from './TradingCard';
import { assetUrl } from '../utils/assetUrl';

const CONFETTI_SHARDS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i * 20 - 170) * (Math.PI / 180);
  const dist = 135 + (i % 4) * 34;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist - 30),
    rot: (i % 2 === 0 ? 1 : -1) * (140 + i * 24),
    delay: (i % 5) * 30,
    hue: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#dc052d' : '#f8fafc',
  };
});

interface BoxStageViewProps {
  collection: CollectionDefinition;
  save: GameSaveState;
  catalogMap: Map<number, CardDefinition>;
  onOpenPack: (packNumber: number) => void;
  onRevealSlot: (slotIndex: number) => void;
  onRevealAll: () => void;
  onDismissPack: () => void;
  onStartNextBox: () => void;
  onInspectCard: (cardNo: number) => void;
}

export const BoxStageView: React.FC<BoxStageViewProps> = ({
  collection,
  save,
  catalogMap,
  onOpenPack,
  onRevealSlot,
  onRevealAll,
  onDismissPack,
  onStartNextBox,
  onInspectCard,
}) => {
  const { seriesMap, variantMap, labels } = collection;
  const containerCode = labels.containerCode ?? 'BOX';
  const containerUnit = labels.containerUnit ?? '盒';
  const config = useMemo(
    () => getEffectivePoolConfig(save.poolOverrides, collection.defaultPoolConfig),
    [save.poolOverrides, collection.defaultPoolConfig]
  );
  const packsPerBox = config.packsPerBox;
  const openedSet = useMemo(
    () => new Set(save.currentBox.openedPackNumbers),
    [save.currentBox.openedPackNumbers]
  );
  const remainingPacks = packsPerBox - openedSet.size;
  const nextPackNumber = useMemo(
    () =>
      Array.from({ length: packsPerBox }, (_, i) => i + 1).find(
        (p) => !openedSet.has(p)
      ),
    [packsPerBox, openedSet]
  );

  const boxFinished = isCurrentBoxFinished(save, packsPerBox);
  const boxHistory = useMemo(
    () => save.history.filter((h) => h.boxNumber === save.currentBox.boxNumber),
    [save.history, save.currentBox.boxNumber]
  );

  // Sequential one-by-one spotlight index (0..4), or 5 = full 5-card pack review
  const [spotlightIndex, setSpotlightIndex] = useState<number>(0);
  const [dealDir, setDealDir] = useState<'initial' | 'next' | 'prev'>('initial');
  const [settledIds, setSettledIds] = useState<Set<string>>(() => new Set());
  const [justFlippedId, setJustFlippedId] = useState<string | null>(null);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const prevRevealedMapRef = useRef<Map<string, boolean>>(new Map());
  const revealTimersRef = useRef<number[]>([]);
  const [rippingPackNo, setRippingPackNo] = useState<number | null>(null);
  const ripTimerRef = useRef<number | null>(null);

  const clearRevealTimers = useCallback(() => {
    for (const id of revealTimersRef.current) {
      window.clearTimeout(id);
    }
    revealTimersRef.current = [];
  }, []);

  const finishPackRip = useCallback(
    (packNo: number) => {
      if (ripTimerRef.current !== null) {
        window.clearTimeout(ripTimerRef.current);
        ripTimerRef.current = null;
      }
      setRippingPackNo(null);
      onOpenPack(packNo);
    },
    [onOpenPack]
  );

  const startPackRip = useCallback(
    (packNo: number) => {
      if (rippingPackNo !== null) return;
      playPackTearSound(save.preferences.soundEnabled);
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        onOpenPack(packNo);
        return;
      }
      setRippingPackNo(packNo);
      ripTimerRef.current = window.setTimeout(() => {
        finishPackRip(packNo);
      }, 820);
    },
    [rippingPackNo, save.preferences.soundEnabled, onOpenPack, finishPackRip]
  );

  useEffect(() => {
    return () => {
      if (ripTimerRef.current !== null) {
        window.clearTimeout(ripTimerRef.current);
      }
      clearRevealTimers();
    };
  }, [clearRevealTimers]);

  // Sync spotlight and initial settled state on load / reload / new pack opened
  const activePackKey = save.activePack
    ? `${save.activePack.boxNumber}-${save.activePack.packNumber}`
    : null;

  useLayoutEffect(() => {
    clearRevealTimers();
    setDealDir('initial');
    setJustFlippedId(null);
    setCelebratingId(null);
    if (!save.activePack) {
      prevRevealedMapRef.current = new Map();
      setSettledIds(new Set());
      setSpotlightIndex(0);
      return;
    }
    const initMap = new Map<string, boolean>();
    const initialSettled = new Set<string>();
    for (const c of save.activePack.cards) {
      initMap.set(c.instanceId, c.revealed);
      if (c.revealed) {
        initialSettled.add(c.instanceId);
      }
    }
    prevRevealedMapRef.current = initMap;
    setSettledIds(initialSettled);
    const firstUnrevealed = save.activePack.cards.findIndex((c) => !c.revealed);
    setSpotlightIndex(firstUnrevealed === -1 ? save.activePack.cards.length : firstUnrevealed);
  }, [activePackKey, clearRevealTimers]);

  // Detect false -> true card flips and synchronize reveal effects past 90deg flip midpoint
  useEffect(() => {
    const activePack = save.activePack;
    if (!activePack) return;
    const prevMap = prevRevealedMapRef.current;
    const newlyRevealed = activePack.cards.filter(
      (c) => c.revealed && prevMap.get(c.instanceId) === false
    );
    const nextMap = new Map<string, boolean>();
    for (const c of activePack.cards) {
      nextMap.set(c.instanceId, c.revealed);
    }
    prevRevealedMapRef.current = nextMap;

    if (newlyRevealed.length === 0) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (newlyRevealed.length > 1 || reducedMotion) {
      setSettledIds((prev) => {
        const next = new Set(prev);
        for (const c of newlyRevealed) next.add(c.instanceId);
        return next;
      });
      if (newlyRevealed.length === 1 && reducedMotion) {
        const only = newlyRevealed[0];
        if ((variantMap[only.variantId]?.rarityRank ?? 1) >= 4) {
          setCelebratingId(only.instanceId);
          const doneTimer = window.setTimeout(() => {
            setCelebratingId((curr) => (curr === only.instanceId ? null : curr));
          }, 900);
          revealTimersRef.current.push(doneTimer);
        }
      }
      return;
    }

    const pulled = newlyRevealed[0];
    const pulledId = pulled.instanceId;
    const rank = variantMap[pulled.variantId]?.rarityRank ?? 1;

    setJustFlippedId(pulledId);
    const clearFlipTimer = window.setTimeout(() => {
      setJustFlippedId((curr) => (curr === pulledId ? null : curr));
    }, 700);
    revealTimersRef.current.push(clearFlipTimer);

    const settleTimer = window.setTimeout(() => {
      setSettledIds((prev) => {
        if (prev.has(pulledId)) return prev;
        const next = new Set(prev);
        next.add(pulledId);
        return next;
      });
      if (rank >= 4) {
        setCelebratingId(pulledId);
        const celebTimer = window.setTimeout(() => {
          setCelebratingId((curr) => (curr === pulledId ? null : curr));
        }, 1100);
        revealTimersRef.current.push(celebTimer);
      }
    }, 210);
    revealTimersRef.current.push(settleTimer);
  }, [save.activePack, variantMap]);

  // Preload all 5 active pack photos & autographs so flipping cards 1-5 feels instant
  useEffect(() => {
    const activePack = save.activePack;
    if (!activePack) return;
    const preloaded: HTMLImageElement[] = [];
    for (const slot of activePack.cards) {
      const cardDef = catalogMap.get(slot.cardNo);
      if (!cardDef) continue;
      const photoImg = new Image();
      photoImg.decoding = 'async';
      photoImg.src = assetUrl(cardDef.photoPath);
      photoImg.decode?.().catch(() => {});
      preloaded.push(photoImg);

      const v = variantMap[slot.variantId];
      if (v?.isAuto && cardDef.supportsAuto && cardDef.signaturePath) {
        const sigImg = new Image();
        sigImg.decoding = 'async';
        sigImg.src = assetUrl(cardDef.signaturePath);
        sigImg.decode?.().catch(() => {});
        preloaded.push(sigImg);
      }
    }
    return () => {
      preloaded.length = 0;
    };
  }, [activePackKey, catalogMap, variantMap]);

  const allRevealedInActive = save.activePack
    ? save.activePack.cards.every((c) => c.revealed)
    : false;
  const activeCardCount = save.activePack?.cards.length ?? 0;
  const isReviewModeActive =
    Boolean(save.activePack) && allRevealedInActive && spotlightIndex >= activeCardCount;

  useEffect(() => {
    const activePack = save.activePack;
    if (!activePack || isReviewModeActive) return;
    const packCards = activePack.cards;
    const idx = Math.min(spotlightIndex, packCards.length - 1);
    const current = packCards[idx];
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]')) return;
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName ?? '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || targetEl?.isContentEditable) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCelebratingId(null);
        setJustFlippedId(null);
        setDealDir('next');
        setSpotlightIndex((prev) => Math.min(packCards.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCelebratingId(null);
        setJustFlippedId(null);
        setDealDir('prev');
        setSpotlightIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === ' ' || e.code === 'Space') {
        if (targetEl?.closest('header, .top-header')) return;
        e.preventDefault();
        if (!current.revealed) {
          onRevealSlot(idx);
        } else {
          setCelebratingId(null);
          setJustFlippedId(null);
          setDealDir('next');
          const nextUnrev = packCards.findIndex((c, i) => i > idx && !c.revealed);
          if (nextUnrev !== -1) {
            setSpotlightIndex(nextUnrev);
          } else if (idx + 1 < packCards.length && !packCards[idx + 1].revealed) {
            setSpotlightIndex(idx + 1);
          } else {
            setSpotlightIndex(packCards.length);
          }
        }
      } else if (e.key === 'Enter') {
        if ((tag === 'BUTTON' || tag === 'A') && targetEl && targetEl.offsetParent !== null) {
          return;
        }
        e.preventDefault();
        if (!current.revealed) {
          onRevealSlot(idx);
        } else {
          setCelebratingId(null);
          setJustFlippedId(null);
          setDealDir('next');
          const nextUnrev = packCards.findIndex((c, i) => i > idx && !c.revealed);
          if (nextUnrev !== -1) {
            setSpotlightIndex(nextUnrev);
          } else if (idx + 1 < packCards.length && !packCards[idx + 1].revealed) {
            setSpotlightIndex(idx + 1);
          } else {
            setSpotlightIndex(packCards.length);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [save.activePack, isReviewModeActive, spotlightIndex, onRevealSlot]);

  // Active pack sequential spotlight & review
  if (save.activePack) {
    const { boxNumber, packNumber, cards } = save.activePack;
    const revealedCount = cards.filter((c) => c.revealed).length;
    const allRevealed = revealedCount === cards.length;
    const isFinalPackInBox = openedSet.size >= packsPerBox;
    const isReviewMode = allRevealed && spotlightIndex >= cards.length;

    if (!isReviewMode) {
      const idx = Math.min(spotlightIndex, cards.length - 1);
      const currentPulled = cards[idx];
      const def = catalogMap.get(currentPulled.cardNo);
      const vCfg = variantMap[currentPulled.variantId];
      const nextUnrevealedAfterCurrent = cards.findIndex(
        (c, i) => i > idx && !c.revealed
      );

      const isVisuallyRevealed =
        currentPulled.revealed && settledIds.has(currentPulled.instanceId);
      const isFreshHit = celebratingId === currentPulled.instanceId;
      const isJustFlipped = justFlippedId === currentPulled.instanceId;

      const getHitCallout = () => {
        if (!isVisuallyRevealed || vCfg.rarityRank < 4) return null;
        if (currentPulled.variantId === 'num_1') return '1/1 FOILFRACTOR HIT!';
        if (currentPulled.variantId === 'auto_relic_5') return 'CERTIFIED AUTOGRAPH & RELIC /5 HIT!';
        if (vCfg.isAuto && currentPulled.printRun) return `TOPPS CERTIFIED AUTOGRAPH /${currentPulled.printRun}!`;
        if (vCfg.isAuto) return 'TOPPS CERTIFIED AUTOGRAPH!';
        if (vCfg.isRelic) return 'MATCH-WORN RELIC HIT!';
        if (vCfg.isNumbered && currentPulled.serialNumber && currentPulled.printRun) {
          return `LIMITED NUMBERED ${formatSerial(currentPulled.serialNumber, currentPulled.printRun)}!`;
        }
        return 'ICY DIAMOND PARALLEL!';
      };

      const hitCallout = getHitCallout();
      const hitAuraClass = isVisuallyRevealed
        ? vCfg.rarityRank >= 8
          ? 'hit-aura-tier-high'
          : vCfg.rarityRank >= 4
          ? 'hit-aura-tier-mid'
          : ''
        : '';
      const showHitShockwave = isFreshHit && vCfg.rarityRank >= 4;
      const showSecondaryShockwave = isFreshHit && vCfg.rarityRank >= 8;
      const showMajorConfetti =
        isFreshHit &&
        (vCfg.isAuto || vCfg.isRelic || currentPulled.printRun === 1 || vCfg.rarityRank >= 8);

      const isCurrentLandscape = def?.orientation === 'landscape';

      const handleNextCard = () => {
        setCelebratingId(null);
        setJustFlippedId(null);
        setDealDir('next');
        if (nextUnrevealedAfterCurrent !== -1) {
          setSpotlightIndex(nextUnrevealedAfterCurrent);
        } else if (idx + 1 < cards.length && !cards[idx + 1].revealed) {
          setSpotlightIndex(idx + 1);
        } else {
          setSpotlightIndex(cards.length);
        }
      };

      const handleRevealAllClick = () => {
        clearRevealTimers();
        setCelebratingId(null);
        setJustFlippedId(null);
        onRevealAll();
        setSpotlightIndex(cards.length);
      };

      return (
        <div className="rip-stage">
          <div className="rip-header">
            <div className="rip-header-meta">
              <div className="rip-header-kicker">
                <span className="rip-header-brand-prefix">{collection.logoAlt.toUpperCase()} · </span>
                第 {boxNumber} 盒 · 第 {packNumber} 包
              </div>
              <h2 className="rip-header-title">
                第 {idx + 1} / {cards.length} 张<span className="rip-header-substage"> · 逐张揭晓</span>
              </h2>
              <p className={`rip-sub-hint ${!isVisuallyRevealed ? 'is-unrevealed' : ''}`}>
                {isVisuallyRevealed
                  ? `${def?.title ?? ''} · ${vCfg.name}${
                      currentPulled.serialNumber && currentPulled.printRun
                        ? ` (${formatSerial(currentPulled.serialNumber, currentPulled.printRun)})`
                        : ''
                    }`
                  : '点击卡面翻开当前卡片'}
              </p>
            </div>

            {!allRevealed && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-secondary rip-reveal-all-btn"
                  onClick={handleRevealAllClick}
                >
                  <Eye size={15} />
                  <span>一键翻完整包</span>
                </button>
              </div>
            )}
          </div>

          {/* Single-Card Center Spotlight */}
          <div className="spotlight-stage">
            <div className="spotlight-hit-slot">
              {hitCallout && (
                <div
                  className={`spotlight-hit-banner variant-accent ${isFreshHit ? 'is-fresh-hit' : ''}`}
                  data-variant={currentPulled.variantId}
                  style={{ ['--v-accent' as string]: vCfg.badgeColor }}
                >
                  <Sparkles size={14} />
                  <span>{hitCallout}</span>
                </div>
              )}
            </div>

            <div className={`spotlight-stack-wrap ${hitAuraClass} ${isCurrentLandscape ? 'is-landscape' : ''} ${isJustFlipped ? 'is-just-flipped' : ''}`}>
              {showHitShockwave && (
                <div
                  key={`wave-${currentPulled.instanceId}`}
                  className={`hit-shockwave-ring ${isCurrentLandscape ? 'is-landscape' : ''}`}
                  style={{ ['--hit-color' as string]: vCfg.badgeColor }}
                  aria-hidden="true"
                />
              )}
              {showSecondaryShockwave && (
                <div
                  key={`wave2-${currentPulled.instanceId}`}
                  className={`hit-shockwave-ring is-secondary ${isCurrentLandscape ? 'is-landscape' : ''}`}
                  style={{ ['--hit-color' as string]: vCfg.badgeColor }}
                  aria-hidden="true"
                />
              )}
              {showMajorConfetti && (
                <div
                  key={`confetti-${currentPulled.instanceId}`}
                  className="hit-confetti-burst"
                  aria-hidden="true"
                >
                  {CONFETTI_SHARDS.map((shard) => (
                    <span
                      key={shard.id}
                      className="hit-confetti-shard"
                      style={{
                        ['--tx' as string]: `${shard.tx}px`,
                        ['--ty' as string]: `${shard.ty}px`,
                        ['--rot' as string]: `${shard.rot}deg`,
                        ['--delay' as string]: `${shard.delay}ms`,
                        background: shard.hue,
                      }}
                    />
                  ))}
                </div>
              )}
              {idx < cards.length - 1 && (
                <>
                  <div className={`stack-shadow-card stack-back-2 ${isCurrentLandscape ? 'is-landscape' : ''}`} />
                  <div className={`stack-shadow-card stack-back-1 ${isCurrentLandscape ? 'is-landscape' : ''}`} />
                </>
              )}
              {def && (
                <div key={`deal-${currentPulled.instanceId}`} className={`spotlight-card-deal deal-${dealDir}`}>
                  <TradingCard
                    key={currentPulled.instanceId}
                    collection={collection}
                    card={def}
                    variantId={currentPulled.variantId}
                    serialNumber={currentPulled.serialNumber}
                    printRun={currentPulled.printRun}
                    revealed={currentPulled.revealed}
                    isNewCardNo={isVisuallyRevealed && currentPulled.isNewCardNo}
                    onFlip={() => onRevealSlot(idx)}
                    onInspect={() => onInspectCard(def.cardNo)}
                    spotlight
                  />
                </div>
              )}
            </div>

            <div className="spotlight-controls">
              <div
                key={currentPulled.revealed ? 'revealed' : 'unrevealed'}
                className="spotlight-controls-group"
              >
                {!currentPulled.revealed ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={(e) => {
                      if (e.detail > 0) e.currentTarget.blur();
                      onRevealSlot(idx);
                    }}
                  >
                    <span>翻开第 {idx + 1} 张</span>
                  </button>
                ) : (
                  <>
                    {def && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={(e) => {
                          if (e.detail > 0) e.currentTarget.blur();
                          onInspectCard(def.cardNo);
                        }}
                      >
                        <span>查看详情 / 卡背</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-gold"
                      onClick={(e) => {
                        if (e.detail > 0) e.currentTarget.blur();
                        handleNextCard();
                      }}
                    >
                      <span>
                        {allRevealed
                          ? '查看本包 5 张总览'
                          : `下一张 (${idx + 2}/${cards.length})`}
                      </span>
                      <ArrowRight size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="spotlight-kbd-hint">
              快捷键：空格翻卡 / 下一张 · ← → 切换卡位
            </div>

            {/* Pack Slot Progress Strip */}
            <div className="spotlight-strip">
              {cards.map((slotCard, sIdx) => {
                const sDef = catalogMap.get(slotCard.cardNo);
                const sVar = variantMap[slotCard.variantId];
                const isCurrent = sIdx === idx;
                return (
                  <button
                    key={slotCard.instanceId}
                    type="button"
                    className={`spotlight-thumb-slot ${isCurrent ? 'is-current' : ''} ${
                      slotCard.revealed ? 'is-revealed' : ''
                    } ${slotCard.revealed && sDef?.orientation === 'landscape' ? 'is-landscape-thumb' : ''}`}
                    onClick={(e) => {
                      if (e.detail > 0) e.currentTarget.blur();
                      if (sIdx !== idx) {
                        setCelebratingId(null);
                        setJustFlippedId(null);
                        setDealDir(sIdx > idx ? 'next' : 'prev');
                        setSpotlightIndex(sIdx);
                      }
                    }}
                    title={slotCard.revealed && sDef ? sDef.title : `第 ${sIdx + 1} 张`}
                  >
                    {slotCard.revealed && sDef ? (
                      <>
                        <img
                          src={assetUrl(sDef.photoPath)}
                          alt={sDef.title}
                          decoding="async"
                          style={{ objectPosition: sDef.photoPosition || '50% 20%' }}
                        />
                        <span
                          className="slot-mini-tag"
                          style={{ color: sVar.badgeColor }}
                        >
                          {slotCard.serialNumber && slotCard.printRun
                            ? formatSerial(slotCard.serialNumber, slotCard.printRun)
                            : sVar.shortLabel}
                        </span>
                      </>
                    ) : (
                      <div className="slot-unflipped-mini">
                        <img
                          src={assetUrl(collection.compactCrestAsset ?? collection.crestAsset)}
                          alt=""
                          decoding="async"
                          className={collection.crestShape === 'wide' ? 'is-wide-logo' : undefined}
                        />
                        <span>#{sIdx + 1}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    // Full 5-card Pack Review after all 5 cards are revealed
    const newCardsInPack = cards.filter((c) => c.isNewCardNo).length;
    const specialHitsInPack = cards.filter((c) => c.variantId !== 'base').length;
    const landscapeReviewCards = cards.filter(
      (c) => catalogMap.get(c.cardNo)?.orientation === 'landscape'
    );
    const portraitReviewCards = cards.filter(
      (c) => catalogMap.get(c.cardNo)?.orientation !== 'landscape'
    );
    const hasLandscapeInPack = landscapeReviewCards.length > 0;
    const orderedReviewCards = hasLandscapeInPack
      ? [...landscapeReviewCards, ...portraitReviewCards]
      : cards;
    const portraitCountInPack = portraitReviewCards.length;

    return (
      <div className="rip-stage">
        <div className="rip-header rip-review-header">
          <div>
            <div
              className="rip-review-kicker"
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                color: 'var(--champ-gold)',
                letterSpacing: '0.08em',
              }}
            >
              {labels.boxHeroKicker} · 第 {boxNumber} 盒 · 第 {packNumber} 包
            </div>
            <h2
              className="rip-review-title"
              style={{ margin: '4px 0 2px', fontSize: '1.45rem' }}
            >
              本包 5 张卡总览
            </h2>
            <p
              className="rip-review-desc"
              style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}
            >
              已全部收入卡册，点击任意卡面可翻转查看卡背介绍与工艺效果。
            </p>
          </div>

          <button
            type="button"
            className="btn-primary rip-review-cta"
            onClick={onDismissPack}
          >
            <span>
              {isFinalPackInBox
                ? `完成第 ${boxNumber} 盒，查看收获`
                : `收下本包，拆第 ${nextPackNumber ?? packNumber + 1} 包`}
            </span>
            <ArrowRight size={17} />
          </button>
        </div>

        <div className={`rip-cards-row ${hasLandscapeInPack ? 'has-landscape' : ''}`}>
          {orderedReviewCards.map((pulled, rIdx) => {
            const def = catalogMap.get(pulled.cardNo);
            if (!def) return null;
            const prevDef = rIdx > 0 ? catalogMap.get(orderedReviewCards[rIdx - 1].cardNo) : undefined;
            const needsBreak =
              hasLandscapeInPack &&
              prevDef?.orientation === 'landscape' &&
              def.orientation !== 'landscape';
            return (
              <React.Fragment key={pulled.instanceId}>
                {needsBreak && <div className="rip-orientation-break" aria-hidden="true" />}
                <div
                  className={`rip-review-item ${def.orientation === 'landscape' ? 'is-landscape' : ''}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    ['--stagger-i' as string]: rIdx,
                  }}
                >
                  <TradingCard
                    collection={collection}
                    card={def}
                    variantId={pulled.variantId}
                    serialNumber={pulled.serialNumber}
                    printRun={pulled.printRun}
                    revealed={true}
                    isNewCardNo={pulled.isNewCardNo}
                    onInspect={() => onInspectCard(def.cardNo)}
                  />
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.73rem',
                      color: 'var(--text-secondary)',
                      padding: '0 4px',
                    }}
                  >
                    <span className="review-status">
                      {pulled.isNewCardNo ? (
                        <strong style={{ color: 'var(--status-success)' }}>首次入册</strong>
                      ) : (
                        <span>重复收藏</span>
                      )}
                    </span>
                    <button
                      type="button"
                      style={{ color: 'var(--champ-gold)', fontWeight: 600 }}
                      onClick={() => onInspectCard(def.cardNo)}
                    >
                      <span className="review-link-prefix">卡背与</span>详情 →
                    </button>
                  </div>
                </div>
              </React.Fragment>
            );
          })}

          <div
            className={`rip-review-item rip-next-pack-slot ${
              hasLandscapeInPack
                ? `${portraitCountInPack % 2 === 0 ? 'is-full-bar ' : ''}is-tablet-full-bar`
                : ''
            }`}
            style={{ ['--stagger-i' as string]: cards.length }}
          >
            <button
              type="button"
              className="rip-next-pack-card"
              onClick={onDismissPack}
            >
              <div className="rip-next-pack-watermark" aria-hidden="true" />
              <div className="rip-next-pack-top">
                <img
                  src={assetUrl(collection.logoAsset)}
                  alt={collection.logoAlt}
                  className="rip-next-pack-logo"
                />
                <span className="rip-next-pack-badge">
                  PACK #{String(packNumber).padStart(2, '0')}
                </span>
              </div>

              <div className="rip-next-pack-center">
                <img
                  src={assetUrl(collection.crestAsset)}
                  alt={collection.crestAlt}
                  data-logo-id={collection.id}
                  className={`rip-next-pack-crest${
                    collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                  }`}
                />
                <div className="rip-next-pack-copy">
                  <span className="rip-next-pack-kicker">PACK COMPLETE</span>
                  <strong className="rip-next-pack-title">本包战果</strong>
                  <div className="rip-next-pack-stats">
                    <span className="is-new">新入册 {newCardsInPack}/5</span>
                    <span className="is-hit">特卡 {specialHitsInPack} 张</span>
                  </div>
                </div>
              </div>

              <div className="rip-next-pack-btn-bar">
                <span>
                  {isFinalPackInBox
                    ? `查看本${containerUnit}收获`
                    : `拆第 ${nextPackNumber ?? packNumber + 1} 包`}
                </span>
                <ArrowRight size={15} />
              </div>
            </button>

            <div className="rip-next-pack-footer">
              <span>
                第 {boxNumber} {containerUnit} · {isFinalPackInBox ? `本${containerUnit}已完` : `剩 ${remainingPacks} 包`}
              </span>
              <button
                type="button"
                className="rip-next-pack-link"
                onClick={onDismissPack}
              >
                {isFinalPackInBox ? `本${containerUnit}战报 →` : '继续拆包 →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Completed Box Summary
  if (boxFinished) {
    const allBoxCards = boxHistory.flatMap((p) =>
      p.cards.map((c) => ({ ...c, packNumber: p.packNumber }))
    );
    const numberedHits = allBoxCards.filter((c) => c.serialNumber !== undefined);
    const autoOrRelicHits = allBoxCards.filter(
      (c) => variantMap[c.variantId].isAuto || variantMap[c.variantId].isRelic
    );
    const parallelHits = allBoxCards.filter(
      (c) =>
        c.variantId !== 'base' &&
        c.serialNumber === undefined &&
        !variantMap[c.variantId].isAuto &&
        !variantMap[c.variantId].isRelic
    );
    const uniqueInBox = new Set(allBoxCards.map((c) => c.cardNo)).size;
    const majorHits = allBoxCards.filter(
      (c) =>
        c.serialNumber !== undefined ||
        variantMap[c.variantId].isAuto ||
        variantMap[c.variantId].isRelic
    );

    return (
      <div className="panel-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
            paddingBottom: '20px',
            borderBottom: '1px solid var(--border-subtle)',
            marginBottom: '20px',
          }}
        >
          <div>
            <div className="box-hero-kicker">{labels.boxHeroKicker}</div>
            <h2 style={{ margin: '6px 0 4px', fontSize: '1.65rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Trophy size={24} color="var(--champ-gold)" />
              第 {save.currentBox.boxNumber} {containerUnit}已全部拆完！
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              {packsPerBox} 包共 {allBoxCards.length} 张卡已收入卡册：{uniqueInBox} 个独立卡号 · {autoOrRelicHits.length} 张签字/物料特卡 · {numberedHits.length} 张带编卡 · {parallelHits.length} 张折射平行卡。
            </p>
          </div>
          <button type="button" className="btn-gold" onClick={onStartNextBox}>
            <PackageOpen size={18} />
            <span>开启第 {save.currentBox.boxNumber + 1} {containerUnit}</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '22px' }}>
          <div className="detail-section">
            <h4>{labels.stat3Label} 特卡</h4>
            <div className="stat-num-blue" style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
              {autoOrRelicHits.length} 张
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Topps Certified Autograph & Authentic Relic
            </div>
          </div>

          <div className="detail-section">
            <h4>带编限量卡</h4>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--champ-gold)' }}>
              {numberedHits.length} 张
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {numberedHits.length > 0
                ? numberedHits
                    .slice(0, 3)
                    .map((h) => {
                      const def = catalogMap.get(h.cardNo);
                      return `${def?.subject ?? h.cardNo} (${formatSerial(h.serialNumber!, h.printRun!)})`;
                    })
                    .join(' · ')
                : `本${containerUnit}未出带编，下一${containerUnit}继续追逐`}
            </div>
          </div>

          <div className="detail-section">
            <h4>全图鉴进度</h4>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--status-success)' }}>
              {Object.keys(save.binder).length} / {collection.catalog.length}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              累计已拆 {save.totalPacksOpened} 包 · 共 {save.totalCardsPulled} 张卡
            </div>
          </div>
        </div>

        {majorHits.length > 0 && (
          <div style={{ marginBottom: '18px' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>本{containerUnit}重磅 Hit 明细</h3>
            <div className="history-pack-grid">
              {majorHits.map((h) => {
                const def = catalogMap.get(h.cardNo);
                if (!def) return null;
                const variant = variantMap[h.variantId];
                return (
                  <button
                    key={h.instanceId}
                    type="button"
                    className="history-mini-card"
                    onClick={() => onInspectCard(def.cardNo)}
                  >
                    <img
                      src={assetUrl(def.photoPath)}
                      alt={def.title}
                      className={`history-mini-thumb ${def.orientation === 'landscape' ? 'is-landscape' : ''}`}
                      style={{ objectPosition: def.photoPosition || '50% 20%' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        className="variant-accent"
                        data-variant={variant.id}
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', ['--v-accent' as string]: variant.badgeColor, fontWeight: 700 }}
                      >
                        {h.serialNumber ? formatSerial(h.serialNumber, h.printRun!) : variant.shortLabel} · 第{h.packNumber}包
                      </div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {def.title}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        {def.code} · {seriesMap[def.series].name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentBoxAllCards = boxHistory.flatMap((p) =>
    p.cards.map((c) => ({ ...c, packNumber: p.packNumber }))
  );
  const currentBoxHits = currentBoxAllCards
    .filter((c) => c.variantId !== 'base')
    .sort((a, b) => variantMap[b.variantId].rarityRank - variantMap[a.variantId].rarityRank)
    .slice(0, 8);

  const boxStaticFoilCount = currentBoxAllCards.filter((c) => {
    const v = variantMap[c.variantId];
    return v.isSpecial && !v.isNumbered && !v.isAuto && !v.isRelic;
  }).length;
  const boxNumberedCount = currentBoxAllCards.filter(
    (c) => variantMap[c.variantId].isNumbered
  ).length;
  const boxAutoRelicCount = currentBoxAllCards.filter(
    (c) => variantMap[c.variantId].isAuto || variantMap[c.variantId].isRelic
  ).length;
  const boxOneOfOneCount = currentBoxAllCards.filter(
    (c) => c.printRun === 1
  ).length;

  const boxConfigLines = labels.boxConfigLines(config.minSpecialCardsPerPack, collection.catalog.length);

  return (
    <>
      {rippingPackNo !== null && (
        <div
          className="pack-rip-overlay"
          onClick={() => finishPackRip(rippingPackNo)}
          role="button"
          tabIndex={0}
          aria-label={`正在撕开第 ${rippingPackNo} 包，点击跳过`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
              e.preventDefault();
              finishPackRip(rippingPackNo);
            }
          }}
        >
          <div className="pack-rip-stage">
            <div className="rip-light-burst" aria-hidden="true" />
            <div className="rip-foil-cap" aria-hidden="true">
              <div className="pack-crimp-top" />
              <div className="rip-cap-band">PACK {String(rippingPackNo).padStart(2, '0')} · TOPPS SEAL</div>
            </div>
            <div className="rip-laser-seam" aria-hidden="true" />
            <div className="rip-foil-body">
              <div className="pack-foil-seam" aria-hidden="true" />
              <div className="rip-foil-center">
                <img
                  src={assetUrl(collection.crestAsset)}
                  alt=""
                  className={`rip-foil-crest${
                    collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                  }`}
                />
                <img src={assetUrl(collection.logoAsset)} alt={collection.logoAlt} className="rip-foil-logo" />
                <div className="rip-foil-sub">{labels.ripFoilSub}</div>
              </div>
              <div className="rip-foil-footer">{config.cardsPerPack} CARDS PER PACK</div>
              <div className="pack-crimp-bottom" />
            </div>
            <div className="pack-rip-skip-hint">正在拆开第 {rippingPackNo} 包 · 点击可立即揭晓</div>
          </div>
        </div>
      )}

      <div className="box-dashboard">
      <aside className="box-panel">
        <div className="box-visual-hero">
          <div className="box-hero-glint" aria-hidden="true" />
          <div className="box-hero-watermark" aria-hidden="true" />
          <div className="box-hero-brand-row">
            <img src={assetUrl(collection.logoAsset)} alt={collection.logoAlt} className="box-hero-brand-logo" />
            <img
              src={assetUrl(collection.crestAsset)}
              alt={collection.crestAlt}
              className={`box-hero-crest${
                collection.crestShape === 'wide' ? ' is-wide-logo' : ''
              }`}
            />
          </div>
          <div className="box-hero-seal" style={{ position: 'relative', zIndex: 1 }}>{labels.boxHeroSeal}</div>
          <div className="box-hero-kicker" style={{ position: 'relative', zIndex: 1 }}>{labels.boxHeroKicker}</div>
          <h2 className="box-hero-title" style={{ position: 'relative', zIndex: 1 }}>{containerCode} #{String(save.currentBox.boxNumber).padStart(2, '0')} · 第 {save.currentBox.boxNumber} {containerUnit}</h2>
          <p className="box-hero-sub" style={{ position: 'relative', zIndex: 1 }}>
            {labels.boxHeroDesc}
          </p>

          <div className="box-progress-bar" style={{ position: 'relative', zIndex: 1 }}>
            <div
              className="box-progress-fill"
              style={{ width: `${(openedSet.size / packsPerBox) * 100}%` }}
            />
          </div>
          <div className="box-hero-progress-meta">
            <span>已拆 {openedSet.size} / {packsPerBox} 包</span>
            <strong className="box-hero-remaining">剩余 {remainingPacks} 包</strong>
          </div>
        </div>

        {nextPackNumber !== undefined && (
          <button
            type="button"
            className="btn-primary"
            style={{ width: '100%', marginBottom: '16px' }}
            disabled={rippingPackNo !== null}
            onClick={() => startPackRip(nextPackNumber)}
          >
            <PackageOpen size={18} />
            <span>拆开第 {nextPackNumber} 包</span>
          </button>
        )}

        <div className="detail-section" style={{ marginBottom: '14px' }}>
          <h4>{labels.boxTrackerTitle}</h4>
          <div className="box-hit-tracker-grid">
            <div className="box-hit-stat">
              <span>{labels.stat1Label}</span>
              <strong className="stat-num-cyan">{boxStaticFoilCount}</strong>
            </div>
            <div className="box-hit-stat">
              <span>{labels.stat2Label}</span>
              <strong className="variant-accent" data-variant="num_50" style={{ ['--v-accent' as string]: 'var(--champ-gold)' }}>{boxNumberedCount}</strong>
            </div>
            <div className="box-hit-stat">
              <span>{labels.stat3Label}</span>
              <strong className="stat-num-blue">{boxAutoRelicCount}</strong>
            </div>
            <div className="box-hit-stat">
              <span>{labels.stat4Label}</span>
              {boxOneOfOneCount > 0 ? (
                <strong className="variant-accent" data-variant="num_1" style={{ ['--v-accent' as string]: '#FDE047' }}>
                  {boxOneOfOneCount}
                </strong>
              ) : (
                <strong style={{ color: 'var(--status-success)' }}>LIVE</strong>
              )}
            </div>
          </div>
          <div className="rainbow-guide-strip" aria-label="平行版本彩虹阶梯">
            {collection.rainbowLadder.map((tier) => (
              <span
                key={tier.label}
                className="rainbow-guide-pill"
                style={{ ['--tier-dot' as string]: tier.color }}
              >
                <i className="rainbow-guide-dot" aria-hidden="true" />
                {tier.label}
              </span>
            ))}
          </div>
        </div>

        <div className="detail-section" style={{ marginBottom: '14px' }}>
          <h4>{containerUnit === '盒' ? '盒内配置' : `${containerUnit}配置`}</h4>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            {boxConfigLines.map((line, lineIdx) => (
              <li key={lineIdx}>{line}</li>
            ))}
          </ul>
        </div>

        <div className="detail-section">
          <h4>本{containerUnit}已出特卡</h4>
          {currentBoxHits.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              点击卡包托盘中的任意未拆卡包即可开包
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {currentBoxHits.map((hit) => {
                const def = catalogMap.get(hit.cardNo);
                if (!def) return null;
                const v = variantMap[hit.variantId];
                return (
                  <button
                    key={hit.instanceId}
                    type="button"
                    className="history-mini-card"
                    style={{ width: '100%' }}
                    onClick={() => onInspectCard(def.cardNo)}
                  >
                    <img
                      src={assetUrl(def.photoPath)}
                      alt={def.title}
                      className={`history-mini-thumb ${def.orientation === 'landscape' ? 'is-landscape' : ''}`}
                      style={{ objectPosition: def.photoPosition || '50% 20%' }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {def.title}
                      </div>
                      <div
                        className="variant-accent"
                        data-variant={v.id}
                        style={{ fontSize: '0.71rem', ['--v-accent' as string]: v.badgeColor, fontFamily: 'var(--font-mono)' }}
                      >
                        {hit.serialNumber ? `${v.shortLabel} (${formatSerial(hit.serialNumber, hit.printRun!)})` : v.name} · 第{hit.packNumber}包
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      <section className="pack-tray-section">
        <div className="tray-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Box size={20} color="var(--fcb-red)" />
              {containerUnit}内卡包托盘（{packsPerBox} 包）
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              点击任意未拆铝箔包，逐张揭晓本包 5 张卡片。
            </p>
          </div>
          <div className="tag-chip">
            <Sparkles size={14} color="#D8B05B" />
            <span>累计已完成 {save.boxesCompleted} {containerUnit}</span>
          </div>
        </div>

        <div className="tray-grid">
          {Array.from({ length: packsPerBox }, (_, i) => i + 1).map((packNo) => {
            const isOpened = openedSet.has(packNo);
            const record = boxHistory.find((h) => h.packNumber === packNo);
            const bestCard = record?.cards[record.cards.length - 1];
            const bestVariant = bestCard ? variantMap[bestCard.variantId] : null;

            return (
              <button
                key={packNo}
                type="button"
                disabled={isOpened || rippingPackNo !== null}
                className={`foil-pack ${isOpened ? 'opened' : ''} ${rippingPackNo === packNo ? 'is-ripping' : ''}`}
                onClick={() => startPackRip(packNo)}
              >
                <div className="pack-crimp-top" />
                {!isOpened && <div className="pack-foil-seam" aria-hidden="true" />}
                <div className="pack-body-content">
                  <div className="pack-top-row">
                    <div className="pack-num-label">PACK {String(packNo).padStart(2, '0')}</div>
                    {!isOpened && (
                      <img
                        src={assetUrl(collection.compactCrestAsset ?? collection.crestAsset)}
                        alt=""
                        className={`pack-mini-crest${
                          collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                        }`}
                      />
                    )}
                  </div>
                  <div className="pack-center-brand">
                    {!isOpened ? (
                      <>
                        <img
                          src={assetUrl(collection.logoAsset)}
                          alt={collection.logoAlt}
                          className="pack-topps-logo"
                        />
                        <div className="pack-series-tag">{labels.packSeriesTag}</div>
                      </>
                    ) : (
                      <div className="pack-opened-mark">
                        <div className="pack-title-center">OPENED</div>
                        <span className="pack-opened-sub">
                          <CheckCircle2 size={12} color="var(--status-success)" /> 已拆开
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pack-status-foot">
                  {isOpened && bestCard && bestVariant ? (
                    <span
                      className="variant-accent"
                      data-variant={bestVariant.id}
                      style={{ ['--v-accent' as string]: bestVariant.badgeColor, fontFamily: 'var(--font-mono)' }}
                    >
                      <Award size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                      {bestCard.serialNumber && bestCard.printRun
                        ? formatSerial(bestCard.serialNumber, bestCard.printRun)
                        : bestVariant.id === 'base'
                        ? seriesMap[catalogMap.get(bestCard.cardNo)?.series ?? 'squad'].name
                        : bestVariant.shortLabel}
                    </span>
                  ) : (
                    <span className="pack-tap-cta">{config.cardsPerPack} CARDS · 撕开铝箔包</span>
                  )}
                </div>
                <div className="pack-crimp-bottom" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
    </>
  );
};
