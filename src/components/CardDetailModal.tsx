import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  RotateCw,
  Trophy,
  X,
} from 'lucide-react';
import type { CollectionDefinition } from '../config/collectionMeta';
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
  const closeTimerRef = useRef<number | null>(null);
  const prevCardNoRef = useRef<number | null>(card?.cardNo ?? null);
  const [isClosing, setIsClosing] = useState(false);
  const [navDir, setNavDir] = useState<'next' | 'prev' | null>(null);

  useLayoutEffect(() => {
    if (!card) {
      prevCardNoRef.current = null;
      setNavDir(null);
      return;
    }
    if (prevCardNoRef.current !== null && prevCardNoRef.current !== card.cardNo) {
      setNavDir(card.cardNo > prevCardNoRef.current ? 'next' : 'prev');
    } else {
      setNavDir(null);
    }
    prevCardNoRef.current = card.cardNo;
    panelRef.current?.scrollTo(0, 0);
  }, [card?.cardNo]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onClose();
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 180);
  }, [isClosing, onClose]);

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
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape') {
        requestClose();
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
  }, [card, totalCards, onNavigateCard, requestClose]);

  useEffect(() => {
    if (!card) return;
    const neighbors = [card.cardNo - 1, card.cardNo + 1];
    const imgs: HTMLImageElement[] = [];
    for (const no of neighbors) {
      const neighbor = collection.catalogMap.get(no);
      if (!neighbor) continue;
      const img = new Image();
      img.decoding = 'async';
      img.src = assetUrl(neighbor.photoPath);
      img.decode?.().catch(() => {});
      imgs.push(img);
    }
    return () => {
      imgs.length = 0;
    };
  }, [card, collection.catalogMap]);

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

  const variants = [...new Set(allConfiguredVariants)].map(id => {
    const cfg = variantMap[id];
    const copies = binderEntry?.numberedCopies.filter(copy => copy.variantId === id) ?? [];
    const count = cfg.isNumbered ? copies.length
      : id === 'base' ? binderEntry?.baseCount ?? 0 : binderEntry?.parallelCounts[id] ?? 0;
    const remaining = cfg.isNumbered && cfg.printRun
      ? getRemainingSerials(issuedSerials, card.cardNo, id, cfg.printRun).length : null;
    return { id, cfg, copies, count, remaining };
  });
  const owned = variants.filter(v => v.count > 0);
  const current = variants.find(v => v.id === previewVariant);
  const selectVariant = (id: VariantId) => {
    setPreviewVariant(id);
    setShowCardBack(false);
    panelRef.current?.scrollTo(0, 0);
  };

  return (
    <div
      className={`modal-backdrop ${isClosing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`${card.code} ${card.title} 详情`}
    >
      <div
        ref={panelRef}
        className={`modal-panel ${isLandscape ? 'is-landscape' : ''} ${isClosing ? 'is-closing' : ''}`}
      >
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
            onClick={requestClose}
            aria-label="关闭卡片详情"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-left">
          <div
            key={`scene-${card.code}`}
            className={`modal-card-slot modal-card-transition ${navDir ? `slide-${navDir}` : ''}`}
          >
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
                  eager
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
                    decoding="async"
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
                    decoding="async"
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
                    decoding="async"
                    className="ed-back-foot-logo"
                  />
                  <span>{labels.cardBackFootCopyright}</span>
                </div>
              </div>
              </div>
            </div>
          </div>
          </div>

          <div className="preview-tools">
            <label className="preview-picker">
              <i style={{ background: pvCfg.badgeColor }} />
              {pvCfg.shortLabel}
              <ChevronDown size={15} />
              <select aria-label="切换预览版本" value={previewVariant}
                onPointerDown={e => e.currentTarget.setAttribute('data-pointer', '')}
                onBlur={e => e.currentTarget.removeAttribute('data-pointer')}
                onKeyDown={e => e.currentTarget.removeAttribute('data-pointer')}
                onChange={e => selectVariant(e.target.value as VariantId)}>
                {variants.map(({ id, cfg, count, remaining }) => (
                  <option key={id} value={id}>
                    {cfg.name}{count ? ` · 已有 ${count} 张` : ''}
                    {remaining !== null ? ` · 剩 ${remaining}/${cfg.printRun}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn-secondary" onClick={() => setShowCardBack(v => !v)}>
              <RotateCw size={15} />{showCardBack ? '看正面' : '看卡背'}
            </button>
          </div>
          <small className="detail-serial-hint">
            {current && current.remaining !== null
              ? `${matchingNumbered ? '收藏编号' : '示例编号'} · 剩余 ${current.remaining}/${pvCfg.printRun}`
              : '\u00A0'}
          </small>
        </div>

        <div
          className={`modal-right modal-card-transition ${navDir ? `slide-${navDir}` : ''}`}
          key={card.code}
        >
          <div className="detail-eyebrow">
            <strong className="detail-code">{card.code} / {totalCards}</strong>
            {series.name}
          </div>
          <div className="detail-intro">
            <h2>{card.title}</h2>
            {!card.title.toLowerCase().includes(card.subject.toLowerCase()) && card.subject + ' · '}
            {card.subtitle}
            <p>{card.description}</p>
          </div>
          <section className="collection-summary">
            <div><strong>我的收藏 · {totalOwned} 张</strong>{owned.length} / {variants.length} 个版本</div>
            <progress value={owned.length} max={variants.length} aria-label="版本收集进度" />
            {!owned.length && <span>尚未收集，可在卡面下方切换版本预览。</span>}
            {owned.map(({ id, cfg, count, copies }) => (
              <button key={id} className="owned-finish" onClick={() => selectVariant(id)}
                aria-pressed={previewVariant === id}>
                <i style={{ background: cfg.badgeColor }} />
                <span>{cfg.name}
                  {copies.map(nc => (
                    <small key={nc.serialNumber}>
                      {formatSerial(nc.serialNumber, nc.printRun)} · 第 {nc.boxNumber} 盒 · 第 {nc.packNumber} 包
                    </small>
                  ))}
                </span>
                × {count}
              </button>
            ))}
          </section>
          <div className="detail-folds">
            <details>
              <summary>卡片资料与图片来源</summary>
              <p>{[series.subsetTag, card.supportsAuto && '含签字版', card.supportsRelic && '含物料版'].filter(Boolean).join(' · ')}</p>
              {displayPlayers.length > 0 && <p>出镜人物 · {displayPlayers.join(' / ')}</p>}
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
              <p>{card.photoSource.licenseOrNote}</p>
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
            </details>
            {binderEntry && binderEntry.pullLogs.length > 0 && (
              <details>
                <summary>最近拆包记录</summary>
                {binderEntry.pullLogs.slice(0, 8).map(log => (
                  <p key={log.instanceId}>
                    第 {log.boxNumber} 盒 · 第 {log.packNumber} 包 · {variantMap[log.variantId].name}
                    {log.serialNumber && log.printRun && ' ' + formatSerial(log.serialNumber, log.printRun)}
                    <small>{new Date(log.pulledAt).toLocaleString('zh-CN')}</small>
                  </p>
                ))}
              </details>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
