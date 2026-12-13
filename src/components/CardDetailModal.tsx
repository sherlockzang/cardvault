import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  MapPin,
  PenTool,
  RotateCw,
  Shirt,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { CollectionDefinition } from '../config/collections';
import {
  formatSerial,
  getCardNumberedVariants,
} from '../config/poolConfig';
import { getBinderCardTotalCount, getRemainingSerials } from '../engine/packEngine';
import { ToppsCardFront } from './TradingCard';
import { assetUrl } from '../utils/assetUrl';
import type {
  BinderCardEntry,
  CardDefinition,
  VariantId,
} from '../types/game';

interface CardDetailModalProps {
  collection: CollectionDefinition;
  card: CardDefinition | null;
  binderEntry?: BinderCardEntry;
  issuedSerials: Record<string, number[]>;
  totalCards?: number;
  onNavigateCard?: (cardNo: number) => void;
  onClose: () => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  collection,
  card,
  binderEntry,
  issuedSerials,
  totalCards = collection.catalog.length,
  onNavigateCard,
  onClose,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => { panelRef.current?.scrollTo(0, 0); }, [card?.cardNo]);
  const { seriesMap, variantMap, labels } = collection;
  const [previewVariant, setPreviewVariant] = useState<VariantId>('base');
  const [showCardBack, setShowCardBack] = useState(false);

  useEffect(() => {
    if (!card) return;
    setShowCardBack(false);
    if (binderEntry?.numberedCopies.length) {
      const sorted = [...binderEntry.numberedCopies].sort(
        (a, b) => variantMap[b.variantId].rarityRank - variantMap[a.variantId].rarityRank
      );
      setPreviewVariant(sorted[0].variantId);
    } else if (binderEntry) {
      const ownedP = Object.entries(binderEntry.parallelCounts)
        .filter(([, count]) => count > 0)
        .sort(
          (a, b) =>
            variantMap[b[0] as VariantId].rarityRank -
            variantMap[a[0] as VariantId].rarityRank
        )
        .map(([v]) => v as VariantId);
      setPreviewVariant(ownedP[0] ?? 'base');
    } else {
      setPreviewVariant('base');
    }
  }, [card, binderEntry, variantMap]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && onNavigateCard && card.cardNo > 1) {
        e.preventDefault();
        onNavigateCard(card.cardNo - 1);
      } else if (e.key === 'ArrowRight' && onNavigateCard && card.cardNo < totalCards) {
        e.preventDefault();
        onNavigateCard(card.cardNo + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, totalCards, onNavigateCard, onClose]);

  if (!card) return null;

  const series = seriesMap[card.series];
  const totalOwned = getBinderCardTotalCount(binderEntry);

  const numberedVars = getCardNumberedVariants(card, variantMap);
  const allConfiguredVariants: VariantId[] = [
    'base',
    ...card.availableParallels.filter((v) => v !== 'base'),
    ...(card.supportsRelic ? (['relic'] as VariantId[]) : []),
    ...(card.supportsAuto ? (['auto'] as VariantId[]) : []),
    ...numberedVars.map((v) => v.id),
  ];

  const pvCfg = variantMap[previewVariant];
  const matchingNumbered = binderEntry?.numberedCopies.find(
    (nc) => nc.variantId === previewVariant
  );
  const previewSerial =
    pvCfg.isNumbered && pvCfg.printRun
      ? matchingNumbered?.serialNumber ?? 1
      : undefined;
  const previewPrintRun = pvCfg.isNumbered ? pvCfg.printRun : undefined;
  const showAuto = Boolean(pvCfg.isAuto && card.supportsAuto && card.signaturePath);
  const showRelic = Boolean(pvCfg.isRelic && card.supportsRelic);
  const isLandscape = card.orientation === 'landscape';
  const displayPlayers = card.players?.some((p) => /[A-Za-z]/.test(p))
    ? card.players.filter((p) => /[A-Za-z]/.test(p))
    : card.players ?? [];

  const specialParallelIds: VariantId[] = [
    ...card.availableParallels.filter((v) => v !== 'base'),
    ...(card.supportsRelic ? (['relic'] as VariantId[]) : []),
    ...(card.supportsAuto ? (['auto'] as VariantId[]) : []),
  ];

  const isVariantOwned = (vId: VariantId): boolean => {
    if (!binderEntry) return false;
    if (vId === 'base') return binderEntry.baseCount > 0;
    const cfg = variantMap[vId];
    if (cfg?.isNumbered) {
      return binderEntry.numberedCopies.some((nc) => nc.variantId === vId);
    }
    return (binderEntry.parallelCounts[vId] ?? 0) > 0;
  };
  const rainbowOwnedCount = allConfiguredVariants.filter(isVariantOwned).length;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${card.code} ${card.title} 详情`}
    >
      <div ref={panelRef} className={`modal-panel ${isLandscape ? 'is-landscape' : ''}`}>
        <div className="detail-navigation">
          <span className="detail-position">{card.code} / {totalCards}</span>
          {onNavigateCard && (
            <>
              <button
                type="button"
                className="icon-btn"
                disabled={card.cardNo <= 1}
                onClick={() => onNavigateCard(card.cardNo - 1)}
                aria-label="上一张卡片"
                title="上一张 (←)"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="icon-btn"
                disabled={card.cardNo >= totalCards}
                onClick={() => onNavigateCard(card.cardNo + 1)}
                aria-label="下一张卡片"
                title="下一张 (→)"
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="关闭卡片详情"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-left">
          <div className={`modal-flip-scene modal-card-preview-box ${isLandscape ? 'is-landscape' : ''}`}>
            <div className={`modal-flip-inner ${showCardBack ? 'is-flipped' : ''}`}>
              <div className="modal-flip-face modal-flip-face-front">
                <ToppsCardFront
                  collection={collection}
                  card={card}
                  variantId={previewVariant}
                  serialNumber={previewSerial}
                  printRun={previewPrintRun}
                  interactive={!showCardBack}
                  onClick={() => setShowCardBack(true)}
                  titleHint="点击翻转查看 Topps 实体卡背"
                />
              </div>
              <div
                className={`modal-flip-face modal-flip-face-back topps-editorial-back ${isLandscape ? 'is-landscape' : ''}`}
                onClick={() => setShowCardBack(false)}
                role="button"
                tabIndex={showCardBack ? 0 : -1}
                onKeyDown={(e) => {
                  if (showCardBack && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setShowCardBack(false);
                  }
                }}
                title="点击翻回卡面正面"
              >
              <div className="topps-editorial-back-inner">
                {/* Authentic Topps Solid Navy + Bayern Red Header Band */}
                <div className="ed-back-band">
                  <div className="ed-back-band-left">
                    <span className="ed-back-no">{card.code}</span>
                    <div className="ed-back-title">{card.title}</div>
                    <div className="ed-back-sub">{card.subtitle}</div>
                  </div>
                  <img
                    src={assetUrl(collection.crestAsset)}
                    alt={collection.crestAlt}
                    className={`ed-back-crest${
                      collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                    }`}
                  />
                </div>

                {/* Classic Topps 3-Column Printed Spec Strip */}
                <div className="ed-back-stats">
                  {card.matchMeta ? (
                    <>
                      <div className="ed-stat-cell">
                        <span>DATE</span>
                        <strong>{card.matchMeta.date}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>{labels.momentOppLabel}</span>
                        <strong>{card.matchMeta.opponent}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>{labels.momentResLabel}</span>
                        <strong>{card.matchMeta.score}</strong>
                      </div>
                    </>
                  ) : card.legendMeta ? (
                    <>
                      <div className="ed-stat-cell">
                        <span>ERA</span>
                        <strong>{card.legendMeta.era.split(',')[0]}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>{labels.specPositionLabel}</span>
                        <strong>{card.legendMeta.position}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>SERIES</span>
                        <strong>{labels.cardBackClub}</strong>
                      </div>
                    </>
                  ) : card.trophyMeta ? (
                    <>
                      <div className="ed-stat-cell">
                        <span>SEASON</span>
                        <strong>{card.trophyMeta.season}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>DATE</span>
                        <strong>{card.trophyMeta.liftDate.split(' ')[0]}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>VENUE</span>
                        <strong>{card.trophyMeta.venue.split(' ')[0]}</strong>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="ed-stat-cell">
                        <span>{card.jerseyNo ? labels.specNumberLabel : 'SERIES'}</span>
                        <strong>{card.jerseyNo ? `#${card.jerseyNo}` : series.name}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>{card.position ? labels.specPositionLabel : 'SUBJECT'}</span>
                        <strong>{card.position || card.subject}</strong>
                      </div>
                      <div className="ed-stat-cell">
                        <span>SEASON</span>
                        <strong>{labels.specSeasonValue}</strong>
                      </div>
                    </>
                  )}
                </div>

                {/* Clean Editorial Write-Up with Subtle Crest Watermark */}
                <div className="ed-back-body">
                  <img
                    src={assetUrl(collection.crestAsset)}
                    alt=""
                    aria-hidden="true"
                    className={`ed-back-watermark${
                      collection.crestShape === 'wide' ? ' is-wide-logo' : ''
                    }`}
                  />
                  <div className="ed-back-kicker">
                    {card.matchMeta
                      ? labels.momentKicker
                      : card.legendMeta
                      ? labels.legendKicker
                      : card.trophyMeta
                      ? labels.trophyKicker
                      : labels.baseKicker}
                  </div>
                  <p className="ed-back-bio">{card.description}</p>

                  {card.legendMeta && (
                    <div className="ed-back-honors">{card.legendMeta.honors}</div>
                  )}

                  {(showAuto || showRelic) && (
                    <div className="ed-back-cert">
                      <strong>
                        {showAuto && showRelic
                          ? 'TOPPS CERTIFIED AUTOGRAPH & RELIC'
                          : showAuto
                          ? 'TOPPS CERTIFIED AUTOGRAPH ISSUE'
                          : 'AUTHENTIC MEMORABILIA RELIC'}
                      </strong>
                      <span>
                        {labels.certDescPrefix}
                        {showAuto && showRelic
                          ? labels.certBothDesc
                          : showAuto
                          ? labels.certAutoDesc
                          : labels.certRelicDesc}
                        .
                      </span>
                    </div>
                  )}
                </div>

                {/* Crisp Topps Print Footer */}
                <div className="ed-back-foot">
                  <img
                    src={assetUrl(collection.logoAsset)}
                    alt={collection.logoAlt}
                    className="ed-back-foot-logo"
                  />
                  <span>{labels.cardBackFootCopyright}</span>
                </div>
              </div>
              </div>
            </div>
          </div>

          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {showCardBack ? 'Topps 实体卡背' : 'Topps NOW 卡面工艺预览'}
            </span>
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 10px', fontSize: '0.75rem' }}
              onClick={() => setShowCardBack((v) => !v)}
            >
              <RotateCw size={13} />
              <span>{showCardBack ? '查看正面' : '翻转看卡背'}</span>
            </button>
          </div>

          <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {allConfiguredVariants.map((vId) => {
                const v = variantMap[vId];
                const isActive = previewVariant === vId;
                return (
                  <button
                    key={vId}
                    type="button"
                    className={`modal-variant-btn ${isActive ? 'is-active' : ''} variant-accent`}
                    data-variant={v.id}
                    onClick={() => {
                      setShowCardBack(false);
                      setPreviewVariant(vId);
                    }}
                    style={{
                      ['--v-accent' as string]: v.badgeColor,
                      borderColor: isActive ? v.badgeColor : 'var(--border-subtle)',
                      background: isActive ? `${v.badgeColor}20` : 'var(--glass-tint)',
                    }}
                  >
                    {v.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-right">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span className="badge-code detail-code" style={{ position: 'static', fontSize: '0.78rem' }}>
                  {card.code} / {totalCards}
                </span>
                <span
                  className="series-pill series-accent"
                  data-series={series.id}
                  style={{
                    ['--s-accent' as string]: series.accentColor,
                    border: `1px solid ${series.accentColor}44`,
                    fontSize: '0.76rem',
                    padding: '2px 8px',
                  }}
                >
                  {series.name} · {series.subsetTag}
                </span>
                {card.supportsAuto && (
                  <span className="tag-chip tag-chip-auto">
                    <PenTool size={12} /> 含签字版
                  </span>
                )}
                {card.supportsRelic && (
                  <span className="tag-chip tag-chip-relic">
                    <Shirt size={12} /> 含物料版
                  </span>
                )}
                <span className="tag-chip">
                  {totalOwned > 0 ? `已收集 ${totalOwned} 张` : '尚未收集'}
                </span>
              </div>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.45rem' }}>{card.title}</h2>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                {card.subject.toLowerCase() !== card.title.toLowerCase()
                  ? `${card.subject} · ${card.subtitle}`
                  : card.subtitle}
              </div>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.65, color: 'var(--text-primary)' }}>
            {card.description}
          </p>

          <div className="detail-section">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Layers size={14} color="var(--fcb-red)" /> 彩虹平行收集 · Rainbow Chase
              </h4>
              <span className="tag-chip" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
                {rainbowOwnedCount} / {allConfiguredVariants.length} 版本点亮
              </span>
            </div>
            <div className="rainbow-ladder-row">
              {allConfiguredVariants.map((vId) => {
                const cfg = variantMap[vId];
                const owned = isVariantOwned(vId);
                return (
                  <button
                    key={vId}
                    type="button"
                    className={`rainbow-step-chip ${owned ? 'is-owned' : ''}`}
                    onClick={() => {
                      setShowCardBack(false);
                      setPreviewVariant(vId);
                    }}
                    style={{ ['--v-accent' as string]: cfg.badgeColor }}
                    title={`预览 ${cfg.name}`}
                  >
                    <span className="rainbow-step-dot" style={{ background: cfg.badgeColor }} />
                    <span className="variant-accent" data-variant={cfg.id} style={{ ['--v-accent' as string]: cfg.badgeColor }}>
                      {cfg.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {card.matchMeta && (
            <div className="detail-section">
              <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} color="#F59E0B" /> {labels.momentCompLabel}
              </h4>
              <div className="meta-grid">
                <div className="meta-item">
                  <label>日期</label>
                  <span>{card.matchMeta.date}</span>
                </div>
                <div className="meta-item">
                  <label>赛事</label>
                  <span>{card.matchMeta.competition}</span>
                </div>
                <div className="meta-item">
                  <label>对手与比分</label>
                  <span>{card.matchMeta.opponent} ({card.matchMeta.score})</span>
                </div>
                <div className="meta-item">
                  <label>赛况</label>
                  <span>{card.matchMeta.event}</span>
                </div>
              </div>
            </div>
          )}

          {card.legendMeta && (
            <div className="detail-section">
              <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={14} color="#A78BFA" /> 名宿档案
              </h4>
              <div className="meta-grid">
                <div className="meta-item">
                  <label>效力年代</label>
                  <span>{card.legendMeta.era}</span>
                </div>
                <div className="meta-item">
                  <label>位置</label>
                  <span>{card.legendMeta.position}</span>
                </div>
                <div className="meta-item" style={{ gridColumn: '1 / -1' }}>
                  <label>荣誉</label>
                  <span>{card.legendMeta.honors}</span>
                </div>
                {card.legendMeta.matchDate && (
                  <div className="meta-item" style={{ gridColumn: '1 / -1' }}>
                    <label>代表战役</label>
                    <span>
                      {card.legendMeta.matchDate} · {card.legendMeta.opponent} ({card.legendMeta.score})
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {card.trophyMeta && (
            <div className="detail-section">
              <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Trophy size={14} color="#D8B05B" /> 冠军档案
              </h4>
              <div className="meta-grid">
                <div className="meta-item">
                  <label>赛事</label>
                  <span>{card.trophyMeta.competition}</span>
                </div>
                <div className="meta-item">
                  <label>赛季</label>
                  <span>{card.trophyMeta.season}</span>
                </div>
                <div className="meta-item">
                  <label>捧杯日期</label>
                  <span>{card.trophyMeta.liftDate}</span>
                </div>
                <div className="meta-item">
                  <label>球场 / 地点</label>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={13} /> {card.trophyMeta.venue}
                  </span>
                </div>
              </div>
            </div>
          )}

          {displayPlayers.length > 0 && (
            <div className="detail-section">
              <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Users size={14} color="#38BDF8" /> 出镜人物
              </h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {displayPlayers.map((p) => (
                  <span key={p} className="tag-chip">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="detail-section">
            <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Layers size={14} color="var(--fcb-red)" /> 已拥有版本与编号
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '8px', marginBottom: '12px' }}>
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: '9px',
                  background: 'var(--glass-tint)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>{variantMap.base.name}</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', marginTop: '2px' }}>
                  × {binderEntry?.baseCount ?? 0}
                </div>
              </div>

              {specialParallelIds.map((pId) => {
                const cfg = variantMap[pId];
                const count = binderEntry?.parallelCounts[pId] ?? 0;
                return (
                  <div
                    key={pId}
                    style={{
                      padding: '9px 11px',
                      borderRadius: '9px',
                      background: count > 0 ? `${cfg.badgeColor}14` : 'var(--glass-tint)',
                      border: `1px solid ${count > 0 ? cfg.badgeColor : 'var(--border-subtle)'}`,
                    }}
                  >
                    <div
                      className="variant-accent"
                      data-variant={cfg.id}
                      style={{ fontSize: '0.74rem', ['--v-accent' as string]: cfg.badgeColor, fontWeight: 600 }}
                    >
                      {cfg.name}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.05rem', marginTop: '2px' }}>
                      × {count}
                    </div>
                  </div>
                );
              })}
            </div>

            {numberedVars.length > 0 && (
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  带编档位余量与收藏编号：
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  {numberedVars.map((vCfg) => {
                    const remaining = getRemainingSerials(
                      issuedSerials,
                      card.cardNo,
                      vCfg.id,
                      vCfg.printRun!
                    ).length;
                    return (
                      <span
                        key={vCfg.id}
                        className="tag-chip variant-accent"
                        data-variant={vCfg.id}
                        style={{ borderColor: `${vCfg.badgeColor}66`, ['--v-accent' as string]: vCfg.badgeColor }}
                      >
                        {vCfg.shortLabel} · 剩 {remaining}/{vCfg.printRun}
                      </span>
                    );
                  })}
                </div>

                {binderEntry && binderEntry.numberedCopies.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {binderEntry.numberedCopies.map((nc) => {
                      const cfg = variantMap[nc.variantId];
                      return (
                        <div
                          key={nc.instanceId}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '8px',
                            background: `${cfg.badgeColor}1c`,
                            border: `1px solid ${cfg.badgeColor}`,
                            fontSize: '0.78rem',
                          }}
                        >
                          <strong
                            className="variant-accent"
                            data-variant={cfg.id}
                            style={{ fontFamily: 'var(--font-mono)', ['--v-accent' as string]: cfg.badgeColor }}
                          >
                            {cfg.name} · {formatSerial(nc.serialNumber, nc.printRun)}
                          </strong>
                          <span style={{ color: 'var(--text-secondary)', marginLeft: '6px' }}>
                            第 {nc.boxNumber} 盒 · 第 {nc.packNumber} 包
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    暂未抽中带编版本
                  </div>
                )}
              </div>
            )}
          </div>

          {binderEntry && binderEntry.pullLogs.length > 0 && (
            <div className="detail-section">
              <h4>拆包记录（最近 {Math.min(binderEntry.pullLogs.length, 8)} 次）</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                {binderEntry.pullLogs.slice(0, 8).map((log) => {
                  const v = variantMap[log.variantId];
                  return (
                    <div
                      key={log.instanceId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.78rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span>
                        第 {log.boxNumber} 盒 · 第 {log.packNumber} 包 ·{' '}
                        <strong
                          className="variant-accent"
                          data-variant={v.id}
                          style={{ ['--v-accent' as string]: v.badgeColor }}
                        >
                          {log.serialNumber && log.printRun
                            ? `${v.name} (${formatSerial(log.serialNumber, log.printRun)})`
                            : v.name}
                        </strong>
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                        {new Date(log.pulledAt).toLocaleString('zh-CN')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="detail-section">
            <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Camera size={14} color="#34D399" /> 照片出处
            </h4>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <div>来源：{card.photoSource.provider} · 摄影：{card.photoSource.credit}</div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '6px' }}>
                <a
                  href={card.photoSource.originPage}
                  target="_blank"
                  rel="noreferrer"
                  className="source-link-primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  原页面 <ExternalLink size={12} />
                </a>
                <a
                  href={card.photoSource.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--champ-gold)', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  原图链接 <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
