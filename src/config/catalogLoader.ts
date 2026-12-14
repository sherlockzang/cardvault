import { getCollectionMeta, type CollectionDefinition } from './collectionMeta';
import type { CardDefinition, CollectionId } from '../types/game';

export interface LoadedCollectionBundle {
  collection: CollectionDefinition;
  searchIndex: Map<number, string>;
}

const bundleCache = new Map<CollectionId, LoadedCollectionBundle>();
const pendingLoads = new Map<CollectionId, Promise<LoadedCollectionBundle>>();

export function buildSearchIndex(catalog: CardDefinition[]): Map<number, string> {
  const index = new Map<number, string>();
  for (const card of catalog) {
    index.set(
      card.cardNo,
      [
        card.code,
        String(card.cardNo),
        card.title,
        card.subtitle,
        card.subject,
        card.description,
        ...(card.players ?? []),
        card.matchMeta?.opponent ?? '',
        card.matchMeta?.event ?? '',
        card.matchMeta?.date ?? '',
        card.legendMeta?.era ?? '',
        card.trophyMeta?.competition ?? '',
      ]
        .join(' ')
        .toLowerCase()
    );
  }
  return index;
}

async function importCatalogFor(id: CollectionId): Promise<CardDefinition[]> {
  if (id === 'f1-2025') {
    const mod = await import('../data/f1-cards.json');
    return mod.default as CardDefinition[];
  }
  if (id === 'f1-2026-tin') {
    const mod = await import('../data/f1-2026-tin-cards.json');
    return mod.default as CardDefinition[];
  }
  const mod = await import('../data/cards.json');
  return mod.default as CardDefinition[];
}

export function getLoadedCollectionBundle(id: CollectionId): LoadedCollectionBundle | undefined {
  return bundleCache.get(id);
}

export function loadCollectionBundle(id: CollectionId): Promise<LoadedCollectionBundle> {
  const cached = bundleCache.get(id);
  if (cached) {
    return Promise.resolve(cached);
  }
  const existing = pendingLoads.get(id);
  if (existing) {
    return existing;
  }

  const promise = importCatalogFor(id)
    .then((catalog) => {
      const meta = getCollectionMeta(id);
      const catalogMap = new Map<number, CardDefinition>(
        catalog.map((card) => [card.cardNo, card])
      );
      const { totalCards: _totalCards, ...restMeta } = meta;
      const collection: CollectionDefinition = {
        ...restMeta,
        catalog,
        catalogMap,
        defaultPoolConfig: {
          ...meta.defaultPoolConfig,
          totalUniqueCards: catalog.length,
        },
      };
      const bundle: LoadedCollectionBundle = {
        collection,
        searchIndex: buildSearchIndex(catalog),
      };
      bundleCache.set(id, bundle);
      return bundle;
    })
    .finally(() => {
      pendingLoads.delete(id);
    });

  pendingLoads.set(id, promise);
  return promise;
}

export function prefetchCollectionCatalog(id: CollectionId): void {
  if (bundleCache.has(id) || pendingLoads.has(id)) return;
  void loadCollectionBundle(id).catch(() => {});
}
