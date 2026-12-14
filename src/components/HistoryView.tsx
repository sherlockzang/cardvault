import { usePageSlice } from './usePageSlice';
import React, { useMemo, useState } from 'react';
import { CalendarClock, History, PackageCheck } from 'lucide-react';
import type { CollectionDefinition } from '../config/collectionMeta';
import { formatSerial } from '../config/poolConfig';
import type { CardDefinition, PackHistoryRecord } from '../types/game';
import { assetUrl } from '../utils/assetUrl';

interface HistoryViewProps {
  collection: CollectionDefinition;
  history: PackHistoryRecord[];
  catalogMap: Map<number, CardDefinition>;
  onInspectCard: (cardNo: number) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  collection,
  history,
  catalogMap,
  onInspectCard,
}) => {
  const boxNumbers = useMemo(() => {
    const set = new Set(history.map((h) => h.boxNumber));
    return Array.from(set).sort((a, b) => b - a);
  }, [history]);

  const [selectedBox, setSelectedBox] = useState<number | 'all'>('all');

  const filtered = useMemo(() => {
    const list =
      selectedBox === 'all'
        ? history
        : history.filter((h) => h.boxNumber === selectedBox);
    return [...list].sort((a, b) => {
      if (b.boxNumber !== a.boxNumber) return b.boxNumber - a.boxNumber;
      return b.packNumber - a.packNumber;
    });
  }, [history, selectedBox]);

  const page = usePageSlice(filtered, 8);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="panel-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={20} color="var(--fcb-red)" />
            拆盒与拆包追溯记录
          </h2>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            完整保留每一盒、每一包开出的 5 张卡及其版本与带编号码，点击卡片可直达卡册详情。
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={selectedBox === 'all' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setSelectedBox('all')}
          >
            全部盒子 ({history.length} 包)
          </button>
          {boxNumbers.map((bNo) => (
            <button
              key={bNo}
              type="button"
              className={selectedBox === bNo ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setSelectedBox(bNo)}
            >
              第 {bNo} 盒
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel-card" style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-secondary)' }}>
          暂无拆包记录，请前往「拆盒台」拆开第一包卡。
        </div>
      ) : (
        page.rows.map((pack) => (
          <div key={pack.id} className="panel-card history-pack-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="tag-chip" style={{ color: 'var(--champ-gold)', borderColor: 'rgba(216,176,91,0.4)' }}>
                  <PackageCheck size={14} /> 第 {pack.boxNumber} 盒 · 第 {pack.packNumber} 包
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {pack.cards.every((c) => c.revealed) ? '已全部揭晓' : '尚有未翻卡片'}
                </span>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', fontFamily: 'var(--font-mono)' }}>
                <CalendarClock size={13} />
                {new Date(pack.openedAt).toLocaleString('zh-CN')}
              </div>
            </div>

            <div className="history-pack-grid">
              {pack.cards.map((item) => {
                const def = catalogMap.get(item.cardNo);
                if (!def) return null;
                const variant = collection.variantMap[item.variantId];
                const series = collection.seriesMap[def.series];

                if (!item.revealed) {
                  return (
                    <div
                      key={item.instanceId}
                      className="history-mini-card"
                      style={{ opacity: 0.6, cursor: 'default' }}
                    >
                      <div className="history-mini-thumb history-mini-unflipped">
                        未翻
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>待揭晓卡片</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>请回拆盒台翻开</div>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={item.instanceId}
                    type="button"
                    className="history-mini-card"
                    onClick={() => onInspectCard(def.cardNo)}
                  >
                    <img
                      loading="lazy"
                      decoding="async"
                      src={assetUrl(def.photoPath)}
                      alt={def.title}
                      className={`history-mini-thumb ${def.orientation === 'landscape' ? 'is-landscape' : ''}`}
                      style={{ objectPosition: def.photoPosition || '50% 20%' }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className="variant-accent"
                        data-variant={variant.id}
                        style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', ['--v-accent' as string]: variant.badgeColor, fontWeight: 700 }}
                      >
                        {def.code} ·{' '}
                        {item.serialNumber && item.printRun
                          ? formatSerial(item.serialNumber, item.printRun)
                          : variant.name}
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {def.title}
                      </div>
                      <div
                        className="series-accent"
                        data-series={series.id}
                        style={{ fontSize: '0.7rem', ['--s-accent' as string]: series.accentColor }}
                      >
                        {series.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
      {page.more && (
        <button ref={page.trigger} type="button" className="btn-secondary page-more" onClick={page.next}>
          加载更多拆包记录
        </button>
      )}
    </div>
  );
};
