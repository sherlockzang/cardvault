import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type { CollectionDefinition } from '../config/collectionMeta';
import {
  getEffectivePoolConfig,
  getTotalNumberedCapacityByVariant,
} from '../config/poolConfig';
import type {
  CardDefinition,
  GameSaveState,
  PoolConfigOverrides,
  SeriesId,
  VariantId,
} from '../types/game';

interface PoolConfigViewProps {
  collection: CollectionDefinition;
  save: GameSaveState;
  catalog: CardDefinition[];
  onUpdateOverrides: (overrides: PoolConfigOverrides) => void;
  onExportSave: () => void;
  onImportSave: (jsonText: string) => { ok: boolean; error?: string };
  onResetSave: () => void;
}

export const PoolConfigView: React.FC<PoolConfigViewProps> = ({
  collection,
  save,
  catalog,
  onUpdateOverrides,
  onExportSave,
  onImportSave,
  onResetSave,
}) => {
  const config = getEffectivePoolConfig(save.poolOverrides, collection.defaultPoolConfig);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const numberedStats = useMemo(() => {
    const totals = getTotalNumberedCapacityByVariant(
      catalog,
      collection.numberedVariantList,
      collection.variantMap
    );
    const issuedCounts: Record<string, number> = {};
    for (const [key, arr] of Object.entries(save.issuedSerials)) {
      const [, vId] = key.split(':');
      if (vId) {
        issuedCounts[vId] = (issuedCounts[vId] ?? 0) + arr.length;
      }
    }
    return collection.numberedVariantList.map((v) => ({
      variant: v,
      total: totals[v.id] ?? 0,
      issued: issuedCounts[v.id] ?? 0,
      remaining: (totals[v.id] ?? 0) - (issuedCounts[v.id] ?? 0),
    }));
  }, [catalog, collection.numberedVariantList, collection.variantMap, save.issuedSerials]);

  const handleMinSpecialChange = (val: number) => {
    onUpdateOverrides({
      ...save.poolOverrides,
      minSpecialCardsPerPack: val,
    });
  };

  const handleVariantWeightChange = (
    vId: VariantId,
    field: 'variantWeightsStandard' | 'variantWeightsSpecialSlot',
    val: number
  ) => {
    onUpdateOverrides({
      ...save.poolOverrides,
      [field]: {
        ...(save.poolOverrides[field] ?? {}),
        [vId]: Math.max(0, val),
      },
    });
  };

  const handleSeriesWeightChange = (sId: SeriesId, val: number) => {
    onUpdateOverrides({
      ...save.poolOverrides,
      seriesWeights: {
        ...(save.poolOverrides.seriesWeights ?? {}),
        [sId]: Math.max(0.1, val),
      },
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportSave(text);
    setImportNotice(
      res.ok
        ? '存档导入成功！已恢复当前卡盒图鉴与编号记录。'
        : res.error ?? '导入失败：文件格式不是有效的卡盒存档。'
    );
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <section className="panel-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={20} color="var(--status-success)" />
              {collection.labels.brandTitleShort} · 存档与编号池
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              当前为第 {save.currentBox.boxNumber} 盒 · 累计已拆 {save.totalPacksOpened} 包 · 已入册 {Object.keys(save.binder).length}/{catalog.length} 独立卡号。本系列数据与其他卡盒完全隔离。
            </p>
          </div>

          <div className="save-actions">
            <button type="button" title="导出 JSON 存档" className="btn-secondary" onClick={onExportSave}>
              <Download size={15} />
              <span>导出存档</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              <span>导入存档</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            {!confirmReset ? (
              <button
                type="button"
                className="btn-secondary"
                style={{ borderColor: 'rgba(220, 5, 45, 0.35)', color: 'var(--danger-text)' }}
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={15} />
                <span>重置存档</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                }}
              >
                确认清空「{collection.labels.brandTitleShort}」并从第 1 盒重开
              </button>
            )}
          </div>
        </div>

        {importNotice && (
          <div style={{ marginTop: '12px', fontSize: '0.84rem', color: 'var(--champ-gold)' }}>
            {importNotice}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px', marginTop: '18px' }}>
          {numberedStats.map((st) => (
            <div key={st.variant.id} className="detail-section">
              <div
                className="variant-accent"
                data-variant={st.variant.id}
                style={{ fontSize: '0.76rem', ['--v-accent' as string]: st.variant.badgeColor, fontWeight: 700 }}
              >
                {st.variant.name}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', margin: '4px 0' }}>
                {st.remaining} / {st.total}
              </div>
              <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                已发放 {st.issued} 张（全池唯一）
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <SlidersHorizontal size={20} color="var(--champ-gold)" />
              {collection.labels.poolTitle}
            </h2>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {collection.labels.poolDesc}
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onUpdateOverrides({})}
          >
            恢复默认 Topps 配置
          </button>
        </div>

        <div className="detail-section" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>每包保底特殊卡数量</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              特殊卡包含：特殊主题系列、平行折射、球衣物料、认证签字或带编卡（1–5 张可调）。
            </div>
          </div>
          <select
            className="filter-select"
            value={config.minSpecialCardsPerPack}
            onChange={(e) => handleMinSpecialChange(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                每包至少 {n} 张特殊卡
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '16px' }}>
          <div className="detail-section">
            <h4>6 大系列抽取权重</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {collection.seriesList.map((s) => {
                const currentWeight = config.series[s.id].weight;
                const count = catalog.filter((c) => c.series === s.id).length;
                return (
                  <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div>
                      <span
                        className="series-accent"
                        data-series={s.id}
                        style={{ ['--s-accent' as string]: s.accentColor, fontWeight: 700, fontSize: '0.86rem' }}
                      >
                        {s.name}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginLeft: '6px' }}>
                        ({count} 卡)
                      </span>
                    </div>
                    <input
                      type="number"
                      min={0.1}
                      max={5}
                      step={0.1}
                      className="filter-select"
                      style={{ width: '90px', textAlign: 'right' }}
                      value={currentWeight}
                      onChange={(e) => handleSeriesWeightChange(s.id, Number(e.target.value))}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="detail-section">
            <h4>版本、签字与物料权重</h4>
            <div className="pool-weight-row pool-weight-header">
              <span>版本 / 工艺</span>
              <span>普通位</span>
              <span>高光位</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {collection.variantList.map((v) => {
                const cur = config.variants[v.id];
                return (
                  <div key={v.id} className="pool-weight-row">
                    <span
                      className="variant-accent"
                      data-variant={v.id}
                      style={{ fontSize: '0.8rem', fontWeight: 600, ['--v-accent' as string]: v.badgeColor, minWidth: 0 }}
                    >
                      {v.name}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      title="普通卡位权重"
                      aria-label={`${v.name} 普通卡位权重`}
                      className="filter-select"
                      style={{ padding: '5px 8px', textAlign: 'right', width: '100%' }}
                      value={cur.standardWeight}
                      onChange={(e) =>
                        handleVariantWeightChange(v.id, 'variantWeightsStandard', Number(e.target.value))
                      }
                    />
                    <input
                      type="number"
                      min={0}
                      step={1}
                      title="保底/高光卡位权重"
                      aria-label={`${v.name} 高光卡位权重`}
                      className="filter-select"
                      style={{ padding: '5px 8px', textAlign: 'right', width: '100%' }}
                      value={cur.specialSlotWeight}
                      onChange={(e) =>
                        handleVariantWeightChange(v.id, 'variantWeightsSpecialSlot', Number(e.target.value))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
