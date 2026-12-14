import { usePageSlice } from './usePageSlice';
import React, { useDeferredValue, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { buildSearchIndex } from '../config/catalogLoader';
import type { CollectionDefinition } from '../config/collectionMeta';
import { formatSerial } from '../config/poolConfig';
import { getBinderCardTotalCount } from '../engine/packEngine';
import type {
  BinderCardEntry,
  CardDefinition,
  SeriesId,
  VariantId,
} from '../types/game';
import { ToppsCardFront } from './TradingCard';
import { assetUrl } from '../utils/assetUrl';

interface BinderViewProps {
  collection: CollectionDefinition;
  catalog: CardDefinition[];
  searchIndex?: Map<number, string>;
  binder: Record<number, BinderCardEntry>;
  onInspectCard: (cardNo: number) => void;
}

type OwnershipFilter = 'all' | 'owned' | 'missing';
type RarityFilter =
  | 'all'
  | 'has_parallel'
  | 'has_auto'
  | 'has_relic'
  | 'has_numbered'
  | 'has_1_of_1'
  | 'eligible_1_of_1';
type SortMode = 'cardNo' | 'count_desc' | 'rarity_desc';

export const BinderView: React.FC<BinderViewProps> = ({
  collection,
  catalog,
  searchIndex,
  binder,
  onInspectCard,
}) => {
  const { seriesList, seriesMap, variantMap, quickFilters, labels } = collection;
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [seriesFilter, setSeriesFilter] = useState<SeriesId | 'all'>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  const [rookiesOnly, setRookiesOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('cardNo');

  const resolvedSearchIndex = useMemo(
    () => searchIndex ?? buildSearchIndex(catalog),
    [searchIndex, catalog]
  );

  const getHighestOwnedVariant = (entry?: BinderCardEntry): VariantId => {
    if (!entry) return 'base';
    let best: VariantId = 'base';
    let bestRank = entry.baseCount > 0 ? 1 : 0;

    for (const [vId, cnt] of Object.entries(entry.parallelCounts)) {
      if (cnt <= 0) continue;
      const rank = variantMap[vId as VariantId]?.rarityRank ?? 0;
      if (rank > bestRank) {
        bestRank = rank;
        best = vId as VariantId;
      }
    }

    for (const nc of entry.numberedCopies) {
      const rank = variantMap[nc.variantId]?.rarityRank ?? 0;
      if (rank > bestRank) {
        bestRank = rank;
        best = nc.variantId;
      }
    }
    return best;
  };

  const getBestSerialForDisplay = (entry?: BinderCardEntry) => {
    if (!entry || entry.numberedCopies.length === 0) return undefined;
    return [...entry.numberedCopies].sort(
      (a, b) => variantMap[b.variantId].rarityRank - variantMap[a.variantId].rarityRank
    )[0];
  };

  const uniqueOwnedCount = useMemo(() => {
    let owned = 0;
    for (const c of catalog) {
      if (binder[c.cardNo]) owned += 1;
    }
    return owned;
  }, [catalog, binder]);

  const seriesProgress = useMemo(() => {
    const totals = new Map<SeriesId, number>();
    const ownedCounts = new Map<SeriesId, number>();
    for (const c of catalog) {
      totals.set(c.series, (totals.get(c.series) ?? 0) + 1);
      if (binder[c.cardNo]) {
        ownedCounts.set(c.series, (ownedCounts.get(c.series) ?? 0) + 1);
      }
    }
    return seriesList.map((s) => ({
      ...s,
      total: totals.get(s.id) ?? 0,
      owned: ownedCounts.get(s.id) ?? 0,
    }));
  }, [seriesList, catalog, binder]);

  const filteredCards = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = catalog.filter((card) => {
      const entry = binder[card.cardNo];
      const isOwned = Boolean(entry);

      if (rookiesOnly && !card.isRookie) return false;
      if (seriesFilter !== 'all' && card.series !== seriesFilter) return false;
      if (ownershipFilter === 'owned' && !isOwned) return false;
      if (ownershipFilter === 'missing' && isOwned) return false;

      if (rarityFilter === 'has_parallel') {
        const hasP =
          entry &&
          Object.values(entry.parallelCounts).some((cnt) => cnt > 0);
        if (!hasP) return false;
      } else if (rarityFilter === 'has_auto') {
        const hasA =
          entry &&
          ((entry.parallelCounts.auto ?? 0) > 0 ||
            entry.numberedCopies.some((nc) => variantMap[nc.variantId].isAuto));
        if (!hasA) return false;
      } else if (rarityFilter === 'has_relic') {
        const hasR =
          entry &&
          ((entry.parallelCounts.relic ?? 0) > 0 ||
            entry.numberedCopies.some((nc) => variantMap[nc.variantId].isRelic));
        if (!hasR) return false;
      } else if (rarityFilter === 'has_numbered') {
        if (!entry || entry.numberedCopies.length === 0) return false;
      } else if (rarityFilter === 'has_1_of_1') {
        if (!entry || !entry.numberedCopies.some((nc) => nc.printRun === 1)) {
          return false;
        }
      } else if (rarityFilter === 'eligible_1_of_1') {
        if (!card.numberedTiers.includes(1)) return false;
      }

      if (q) {
        const haystack = resolvedSearchIndex.get(card.cardNo) ?? '';
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortMode === 'count_desc') {
      list.sort(
        (a, b) =>
          getBinderCardTotalCount(binder[b.cardNo]) -
          getBinderCardTotalCount(binder[a.cardNo])
      );
    } else if (sortMode === 'rarity_desc') {
      const rankMap = new Map<number, number>();
      for (const c of list) {
        const entry = binder[c.cardNo];
        rankMap.set(
          c.cardNo,
          entry ? variantMap[getHighestOwnedVariant(entry)].rarityRank : 0
        );
      }
      list.sort((a, b) => {
        const diff = (rankMap.get(b.cardNo) ?? 0) - (rankMap.get(a.cardNo) ?? 0);
        return diff !== 0 ? diff : a.cardNo - b.cardNo;
      });
    } else {
      list.sort((a, b) => a.cardNo - b.cardNo);
    }

    return list;
  }, [catalog, binder, deferredSearch, resolvedSearchIndex, seriesFilter, ownershipFilter, rarityFilter, rookiesOnly, sortMode, variantMap]);

  const progressPct = catalog.length
    ? Math.round((uniqueOwnedCount / catalog.length) * 1000) / 10
    : 0;
  const hasLandscapeCards = useMemo(
    () => filteredCards.some((c) => c.orientation === 'landscape'),
    [filteredCards]
  );

  const page = usePageSlice(filteredCards, 24);

  return (
    <div>
      <section className="binder-progress-panel">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.35rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BookOpen size={20} color="var(--fcb-red)" />
              {labels.binderTitle}
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              已点亮 <strong style={{ color: 'var(--champ-gold)' }}>{uniqueOwnedCount}</strong> / {catalog.length} 个独立卡号（{progressPct}%），尚缺{' '}
              <strong>{catalog.length - uniqueOwnedCount}</strong> 张卡完成全图鉴。
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {quickFilters.map((qf) => {
              const isActive = qf.rookiesOnly
                ? rookiesOnly
                : Boolean(qf.searchQuery && search === qf.searchQuery);
              return (
                <button
                  key={qf.id}
                  type="button"
                  className={isActive ? 'btn-gold' : 'btn-secondary'}
                  onClick={() => {
                    if (qf.rookiesOnly) {
                      setRookiesOnly((prev) => !prev);
                    } else if (qf.searchQuery) {
                      setRookiesOnly(false);
                      setSearch((prev) => (prev === qf.searchQuery ? '' : qf.searchQuery!));
                    }
                  }}
                >
                  {qf.label}
                </button>
              );
            })}
            <button
              type="button"
              className={ownershipFilter === 'missing' ? 'btn-primary' : 'btn-secondary'}
              onClick={() =>
                setOwnershipFilter((prev) => (prev === 'missing' ? 'all' : 'missing'))
              }
            >
              {ownershipFilter === 'missing' ? '查看全部卡号' : `只看缺卡 (${catalog.length - uniqueOwnedCount})`}
            </button>
          </div>
        </div>

        <div className="box-progress-bar" style={{ marginTop: '14px' }}>
          <div className="box-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="series-progress-grid">
          {seriesProgress.map((sp) => {
            const pct = sp.total ? Math.round((sp.owned / sp.total) * 100) : 0;
            const active = seriesFilter === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
                className={`series-stat-card ${active ? 'active' : ''}`}
                onClick={() =>
                  setSeriesFilter((prev) => (prev === sp.id ? 'all' : sp.id))
                }
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <span
                    className="series-accent"
                    data-series={sp.id}
                    style={{ fontSize: '0.82rem', fontWeight: 700, ['--s-accent' as string]: sp.accentColor }}
                  >
                    {sp.name}
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {sp.owned}/{sp.total}
                  </span>
                </div>
                <div
                  style={{
                    height: '5px',
                    borderRadius: '999px',
                    background: 'var(--border-subtle)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    className="series-bar-fill"
                    data-series={sp.id}
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      ['--s-accent' as string]: sp.accentColor,
                    }}
                  />
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  缺 {sp.total - sp.owned} 张
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="filter-toolbar">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            type="search"
            className="search-input"
            aria-label={labels.searchPlaceholder}
            placeholder={labels.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="filter-select"
          value={seriesFilter}
          onChange={(e) => setSeriesFilter(e.target.value as SeriesId | 'all')}
          aria-label="按系列筛选"
        >
          <option value="all">全部系列 ({catalog.length})</option>
          {seriesList.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          value={ownershipFilter}
          onChange={(e) => setOwnershipFilter(e.target.value as OwnershipFilter)}
          aria-label="按拥有状态筛选"
        >
          <option value="all">全部状态</option>
          <option value="owned">已拥有 ({uniqueOwnedCount})</option>
          <option value="missing">缺卡 ({catalog.length - uniqueOwnedCount})</option>
        </select>

        <select
          className="filter-select"
          value={rarityFilter}
          onChange={(e) => setRarityFilter(e.target.value as RarityFilter)}
          aria-label="按稀有度筛选"
        >
          <option value="all">全部版本/工艺</option>
          <option value="has_auto">已拥有签字卡</option>
          <option value="has_relic">已拥有物料卡</option>
          <option value="has_parallel">已拥有平行卡</option>
          <option value="has_numbered">已拥有带编卡</option>
          <option value="has_1_of_1">已拥有 1/1</option>
          <option value="eligible_1_of_1">卡池含 1/1 档位</option>
        </select>

        <select
          className="filter-select"
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          aria-label="排序方式"
        >
          <option value="cardNo">卡号升序</option>
          <option value="count_desc">持有总数最多</option>
          <option value="rarity_desc">最高稀有度优先</option>
        </select>
      </div>

      <div style={{ marginBottom: '12px', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span>
          当前筛选显示 <strong>{filteredCards.length}</strong> 张独立卡号（点击任意卡面可预览平行/签字/物料工艺与高清大图）
        </span>
        {(search.trim() !== '' || seriesFilter !== 'all' || ownershipFilter !== 'all' || rarityFilter !== 'all' || rookiesOnly) && (
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '4px 10px', fontSize: '0.76rem' }}
            onClick={() => {
              setSearch('');
              setSeriesFilter('all');
              setOwnershipFilter('all');
              setRarityFilter('all');
              setRookiesOnly(false);
            }}
          >
            清空筛选
          </button>
        )}
      </div>

      {filteredCards.length === 0 ? (
        <div className="panel-card" style={{ textAlign: 'center', padding: '48px 20px' }}>
          <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
            当前筛选条件下没有匹配的卡片。
          </p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setSearch('');
              setSeriesFilter('all');
              setOwnershipFilter('all');
              setRarityFilter('all');
              setRookiesOnly(false);
            }}
          >
            重置所有筛选条件
          </button>
        </div>
      ) : (
        <div className={`binder-grid ${hasLandscapeCards ? 'has-landscape' : ''}`}>
          {page.rows.map((card) => {
            const entry = binder[card.cardNo];
            const isLandscape = card.orientation === 'landscape';
            if (!entry) {
              const s = seriesMap[card.series];
              const showDistinctSubject = card.subject.toLowerCase() !== card.title.toLowerCase();
              return (
                <button
                  key={card.cardNo}
                  type="button"
                  className={`binder-slot-unowned ${isLandscape ? 'is-landscape' : ''}`}
                  onClick={() => onInspectCard(card.cardNo)}
                >
                  <img
                    src={assetUrl(card.photoPath)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="binder-slot-ghost-img"
                    style={{ objectPosition: card.photoPosition || '50% 20%' }}
                  />
                  <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                    <span className="badge-code">{card.code}</span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                      未拥有
                    </span>
                  </div>
                  <div style={{ position: 'relative', zIndex: 2 }}>
                    <span
                      className="series-pill series-accent"
                      data-series={s.id}
                      style={{
                        ['--s-accent' as string]: s.accentColor,
                        border: `1px solid ${s.accentColor}44`,
                        display: 'inline-block',
                        marginBottom: '6px',
                      }}
                    >
                      {s.name}
                    </span>
                    <div className="binder-slot-title">
                      {card.title}
                    </div>
                    <div className="binder-slot-sub">
                      {showDistinctSubject ? `${card.subject} · ${card.subtitle}` : card.subtitle}
                    </div>
                    {card.numberedTiers.length > 0 && (
                      <div className="binder-tiers-line">
                        <Sparkles size={10} />
                        <span>带编 {card.numberedTiers.map((t) => (t === 1 ? '1/1' : `/${t}`)).join(' ')}</span>
                      </div>
                    )}
                  </div>
                </button>
              );
            }

            const highestVariant = getHighestOwnedVariant(entry);
            const bestSerial = getBestSerialForDisplay(entry);
            const totalCount = getBinderCardTotalCount(entry);
            const highestCfg = variantMap[highestVariant];

            return (
              <div key={card.cardNo} className={`binder-owned-wrap ${isLandscape ? 'is-landscape' : ''}`}>
                <div
                  className={`binder-card-scene ${isLandscape ? 'is-landscape' : ''}`}
                  data-series={card.series}
                >
                  <ToppsCardFront
                    collection={collection}
                    card={card}
                    variantId={highestVariant}
                    serialNumber={bestSerial?.serialNumber}
                    printRun={bestSerial?.printRun}
                    interactive
                    compact
                    onSelectCard={onInspectCard}
                  />
                </div>
                <div className="binder-card-meta-bar">
                  <span
                    className="binder-meta-left variant-accent"
                    data-variant={highestVariant}
                    style={{ ['--v-accent' as string]: highestCfg.badgeColor }}
                  >
                    <span className="binder-meta-code">{card.code}</span>
                    <span>
                      {bestSerial
                        ? formatSerial(bestSerial.serialNumber, bestSerial.printRun)
                        : highestVariant !== 'base'
                        ? highestCfg.shortLabel
                        : 'BASE'}
                    </span>
                  </span>
                  <span className="binder-meta-count" title="累计拥有张数">
                    <CheckCircle2 size={11} color="var(--status-success)" />
                    <span>×{totalCount}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {page.more && (
        <button ref={page.trigger} type="button" className="btn-secondary page-more" onClick={page.next}>
          加载更多卡片
        </button>
      )}
    </div>
  );
};
