import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BoxStageView } from './components/BoxStageView';
import { type ActiveTab, HeaderNav } from './components/HeaderNav';
import {
  getLoadedCollectionBundle,
  loadCollectionBundle,
  type LoadedCollectionBundle,
} from './config/catalogLoader';
import { getCollectionMeta } from './config/collectionMeta';
import {
  dismissActivePack,
  openPack,
  revealAllInActivePack,
  revealCardAt,
  startNextBox,
} from './engine/packEngine';
import { playCardFlipSound, playPackTearSound } from './engine/sound';
import {
  clearSaveState,
  loadActiveCollectionId,
  loadSaveState,
  parseImportedSaveStrict,
  persistActiveCollectionId,
  persistSaveState,
} from './engine/storage';
import type {
  CollectionId,
  GameSaveState,
  PoolConfigOverrides,
} from './types/game';
import { assetUrl } from './utils/assetUrl';

const loadBinderView = () =>
  import('./components/BinderView').then((m) => ({ default: m.BinderView }));
const loadHistoryView = () =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }));
const loadPoolConfigView = () =>
  import('./components/PoolConfigView').then((m) => ({ default: m.PoolConfigView }));
const loadCardDetailModal = () =>
  import('./components/CardDetailModal').then((m) => ({ default: m.CardDetailModal }));
const loadCollectionSwitcherModal = () =>
  import('./components/CollectionSwitcherModal').then((m) => ({
    default: m.CollectionSwitcherModal,
  }));

const BinderView = lazy(loadBinderView);
const HistoryView = lazy(loadHistoryView);
const PoolConfigView = lazy(loadPoolConfigView);
const CardDetailModal = lazy(loadCardDetailModal);
const CollectionSwitcherModal = lazy(loadCollectionSwitcherModal);

function prefetchTab(tab: ActiveTab): void {
  if (tab === 'binder') {
    void loadBinderView();
  } else if (tab === 'history') {
    void loadHistoryView();
  } else if (tab === 'config') {
    void loadPoolConfigView();
  }
}

function prefetchSwitcher(): void {
  void loadCollectionSwitcherModal();
}

interface AppVaultState {
  collectionId: CollectionId;
  save: GameSaveState;
}

const ViewLoadingShell: React.FC<{ label?: string }> = ({ label = '正在加载卡盒视图…' }) => (
  <div className="panel-card view-loading-shell" role="status" aria-live="polite">
    <span>{label}</span>
  </div>
);

export const App: React.FC = () => {
  // Single atomic { collectionId, save } state guarantees zero cross-collection overwrite
  const [vault, setVault] = useState<AppVaultState>(() => {
    const initialId = loadActiveCollectionId();
    return {
      collectionId: initialId,
      save: loadSaveState(initialId),
    };
  });
  const [loadedBundle, setLoadedBundle] = useState<LoadedCollectionBundle | null>(
    () => getLoadedCollectionBundle(vault.collectionId) ?? null
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('break');
  const [inspectCardNo, setInspectCardNo] = useState<number | null>(null);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);

  const collectionMeta = getCollectionMeta(vault.collectionId);
  const { save } = vault;
  const activeBundle =
    loadedBundle && loadedBundle.collection.id === vault.collectionId
      ? loadedBundle
      : null;

  // Non-blocking save persistence via requestIdleCallback with lifecycle flush guarantees
  const didMountPersistRef = useRef(false);
  const pendingSaveRef = useRef<AppVaultState | null>(null);
  const idleHandleRef = useRef<{ type: 'idle' | 'timeout'; id: number } | null>(null);
  const themeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current);
      }
    };
  }, []);

  const cancelScheduledSave = useCallback(() => {
    const handle = idleHandleRef.current;
    if (!handle) return;
    if (handle.type === 'idle' && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(handle.id);
    } else {
      window.clearTimeout(handle.id);
    }
    idleHandleRef.current = null;
  }, []);

  const flushPendingSave = useCallback(() => {
    cancelScheduledSave();
    const pending = pendingSaveRef.current;
    if (!pending) return;
    pendingSaveRef.current = null;
    persistSaveState(pending.save, pending.collectionId);
  }, [cancelScheduledSave]);

  useEffect(() => {
    if (!didMountPersistRef.current) {
      didMountPersistRef.current = true;
      return;
    }
    pendingSaveRef.current = vault;
    cancelScheduledSave();

    const commit = () => {
      idleHandleRef.current = null;
      const pending = pendingSaveRef.current;
      if (!pending) return;
      pendingSaveRef.current = null;
      persistSaveState(pending.save, pending.collectionId);
    };

    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(commit, { timeout: 400 });
      idleHandleRef.current = { type: 'idle', id };
    } else {
      const id = window.setTimeout(commit, 180);
      idleHandleRef.current = { type: 'timeout', id };
    }
  }, [vault, cancelScheduledSave]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingSave();
      }
    };
    const onPageHide = () => {
      flushPendingSave();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      flushPendingSave();
    };
  }, [flushPendingSave]);

  // Initial & reactive catalog loading
  useEffect(() => {
    const targetId = vault.collectionId;
    const cached = getLoadedCollectionBundle(targetId);
    if (cached) {
      setLoadedBundle((prev) => (prev === cached ? prev : cached));
      return;
    }
    let cancelled = false;
    void loadCollectionBundle(targetId).then((bundle) => {
      if (!cancelled) {
        setLoadedBundle(bundle);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [vault.collectionId]);

  useEffect(() => {
    const theme = save.preferences.theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-collection', collectionMeta.id);
    document.title = collectionMeta.labels.pageTitle;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#eef1f6' : '#07080c');
    }
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) {
      favicon.setAttribute(
        'href',
        assetUrl(collectionMeta.compactCrestAsset ?? collectionMeta.crestAsset)
      );
    }
  }, [save.preferences.theme, collectionMeta]);

  const config = collectionMeta.defaultPoolConfig;
  const remainingPacks =
    config.packsPerBox - save.currentBox.openedPackNumbers.length;
  const uniqueOwned = Object.keys(save.binder).length;

  const switchSeqRef = useRef(0);
  const handleSwitchCollection = useCallback(
    async (nextId: CollectionId) => {
      setInspectCardNo(null);
      setIsSwitcherOpen(false);
      flushPendingSave();

      if (nextId === vault.collectionId) return;
      const seq = ++switchSeqRef.current;

      const bundle = await loadCollectionBundle(nextId);
      if (switchSeqRef.current !== seq) return;

      cancelScheduledSave();
      pendingSaveRef.current = null;
      setLoadedBundle(bundle);
      setVault((prev) => {
        if (prev.collectionId === nextId) return prev;
        persistSaveState(prev.save, prev.collectionId);
        persistActiveCollectionId(nextId);
        return {
          collectionId: nextId,
          save: loadSaveState(nextId),
        };
      });
    },
    [vault.collectionId, flushPendingSave, cancelScheduledSave]
  );

  const handleOpenPack = useCallback((packNumber: number) => {
    setVault((prev) => {
      const bundle = getLoadedCollectionBundle(prev.collectionId);
      if (!bundle) return prev;
      const col = bundle.collection;
      return {
        ...prev,
        save: openPack(
          prev.save,
          packNumber,
          col.catalog,
          Math.random,
          undefined,
          col.defaultPoolConfig
        ),
      };
    });
  }, []);

  const handleRevealSlot = useCallback((slotIndex: number) => {
    setVault((prev) => {
      const col =
        getLoadedCollectionBundle(prev.collectionId)?.collection ??
        getCollectionMeta(prev.collectionId);
      const target = prev.save.activePack?.cards[slotIndex];
      if (target && !target.revealed) {
        const rank = col.variantMap[target.variantId].rarityRank;
        playCardFlipSound(prev.save.preferences.soundEnabled, rank);
      }
      return {
        ...prev,
        save: revealCardAt(prev.save, slotIndex, col.variantMap),
      };
    });
  }, []);

  const handleRevealAll = useCallback(() => {
    setVault((prev) => {
      const col =
        getLoadedCollectionBundle(prev.collectionId)?.collection ??
        getCollectionMeta(prev.collectionId);
      if (prev.save.activePack) {
        const maxRank = Math.max(
          ...prev.save.activePack.cards
            .filter((c) => !c.revealed)
            .map((c) => col.variantMap[c.variantId].rarityRank),
          1
        );
        playCardFlipSound(prev.save.preferences.soundEnabled, maxRank);
      }
      return {
        ...prev,
        save: revealAllInActivePack(prev.save, col.variantMap),
      };
    });
  }, []);

  const handleDismissPack = useCallback(() => {
    setVault((prev) => {
      const col =
        getLoadedCollectionBundle(prev.collectionId)?.collection ??
        getCollectionMeta(prev.collectionId);
      return {
        ...prev,
        save: dismissActivePack(prev.save, undefined, col.defaultPoolConfig),
      };
    });
  }, []);

  const handleStartNextBox = useCallback(() => {
    setVault((prev) => {
      const col =
        getLoadedCollectionBundle(prev.collectionId)?.collection ??
        getCollectionMeta(prev.collectionId);
      playPackTearSound(prev.save.preferences.soundEnabled);
      return {
        ...prev,
        save: startNextBox(prev.save, undefined, col.defaultPoolConfig),
      };
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setVault((prev) => ({
      ...prev,
      save: {
        ...prev.save,
        preferences: {
          ...prev.save.preferences,
          soundEnabled: !prev.save.preferences.soundEnabled,
        },
      },
    }));
  }, []);

  const handleToggleTheme = useCallback(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      document.documentElement.classList.add('is-theme-transitioning');
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current);
      }
      themeTimerRef.current = window.setTimeout(() => {
        themeTimerRef.current = null;
        document.documentElement.classList.remove('is-theme-transitioning');
      }, 300);
    }
    setVault((prev) => ({
      ...prev,
      save: {
        ...prev.save,
        preferences: {
          ...prev.save.preferences,
          theme: prev.save.preferences.theme === 'light' ? 'dark' : 'light',
        },
      },
    }));
  }, []);

  const handleUpdateOverrides = useCallback((overrides: PoolConfigOverrides) => {
    setVault((prev) => ({
      ...prev,
      save: {
        ...prev.save,
        poolOverrides: overrides,
      },
    }));
  }, []);

  const handleExportSave = useCallback(() => {
    flushPendingSave();
    const blob = new Blob([JSON.stringify(save, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${collectionMeta.id}-save-box${save.currentBox.boxNumber}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [save, collectionMeta.id, flushPendingSave]);

  const handleImportSave = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      const result = parseImportedSaveStrict(jsonText, vault.collectionId);
      if (!result.save) {
        return { ok: false, error: result.error };
      }
      const imported = result.save;
      flushPendingSave();
      persistSaveState(imported, vault.collectionId);
      setVault((prev) => ({
        ...prev,
        save: imported,
      }));
      return { ok: true };
    },
    [vault.collectionId, flushPendingSave]
  );

  const handleResetSave = useCallback(() => {
    flushPendingSave();
    setVault((prev) => ({
      ...prev,
      save: clearSaveState(prev.collectionId),
    }));
  }, [flushPendingSave]);

  const handleOpenSwitcher = useCallback(() => {
    setIsSwitcherOpen(true);
  }, []);

  const inspectedCard =
    activeBundle && inspectCardNo !== null
      ? activeBundle.collection.catalogMap.get(inspectCardNo) ?? null
      : null;

  return (
    <>
      <HeaderNav
        collection={collectionMeta}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onPrefetchTab={prefetchTab}
        onOpenSwitcher={handleOpenSwitcher}
        onPrefetchSwitcher={prefetchSwitcher}
        uniqueOwned={uniqueOwned}
        totalCatalog={collectionMeta.totalCards}
        currentBoxNumber={save.currentBox.boxNumber}
        remainingPacks={remainingPacks}
        soundEnabled={save.preferences.soundEnabled}
        onToggleSound={handleToggleSound}
        theme={save.preferences.theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="main-container">
        {!activeBundle ? (
          <ViewLoadingShell label={`正在加载 ${collectionMeta.labels.brandTitleShort} 卡库…`} />
        ) : (
          <div key={`${activeBundle.collection.id}-${activeTab}`} className="tab-view-stage">
            {activeTab === 'break' && (
              <BoxStageView
                key={activeBundle.collection.id}
                collection={activeBundle.collection}
                save={save}
                catalogMap={activeBundle.collection.catalogMap}
                onOpenPack={handleOpenPack}
                onRevealSlot={handleRevealSlot}
                onRevealAll={handleRevealAll}
                onDismissPack={handleDismissPack}
                onStartNextBox={handleStartNextBox}
                onInspectCard={setInspectCardNo}
              />
            )}

            {activeTab === 'binder' && (
              <Suspense fallback={<ViewLoadingShell label="正在加载卡册图鉴…" />}>
                <BinderView
                  key={activeBundle.collection.id}
                  collection={activeBundle.collection}
                  catalog={activeBundle.collection.catalog}
                  searchIndex={activeBundle.searchIndex}
                  binder={save.binder}
                  onInspectCard={setInspectCardNo}
                />
              </Suspense>
            )}

            {activeTab === 'history' && (
              <Suspense fallback={<ViewLoadingShell label="正在加载拆包记录…" />}>
                <HistoryView
                  key={activeBundle.collection.id}
                  collection={activeBundle.collection}
                  history={save.history}
                  catalogMap={activeBundle.collection.catalogMap}
                  onInspectCard={setInspectCardNo}
                />
              </Suspense>
            )}

            {activeTab === 'config' && (
              <Suspense fallback={<ViewLoadingShell label="正在加载卡池设置…" />}>
                <PoolConfigView
                  key={activeBundle.collection.id}
                  collection={activeBundle.collection}
                  save={save}
                  catalog={activeBundle.collection.catalog}
                  onUpdateOverrides={handleUpdateOverrides}
                  onExportSave={handleExportSave}
                  onImportSave={handleImportSave}
                  onResetSave={handleResetSave}
                />
              </Suspense>
            )}
          </div>
        )}
      </main>

      {activeBundle && inspectedCard !== null && (
        <Suspense fallback={null}>
          <CardDetailModal
            collection={activeBundle.collection}
            card={inspectedCard}
            binderEntry={save.binder[inspectedCard.cardNo]}
            issuedSerials={save.issuedSerials}
            totalCards={activeBundle.collection.catalog.length}
            onNavigateCard={setInspectCardNo}
            onClose={() => setInspectCardNo(null)}
          />
        </Suspense>
      )}

      {isSwitcherOpen && (
        <Suspense fallback={null}>
          <CollectionSwitcherModal
            isOpen={isSwitcherOpen}
            activeCollectionId={collectionMeta.id}
            activeUniqueOwned={uniqueOwned}
            activeBoxNumber={save.currentBox.boxNumber}
            activeTotalPacksOpened={save.totalPacksOpened}
            onSelectCollection={handleSwitchCollection}
            onClose={() => setIsSwitcherOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
};

export default App;
