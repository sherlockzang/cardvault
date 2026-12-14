import f1CardsJson from '../data/f1-cards.json';
import f12026TinCardsJson from '../data/f1-2026-tin-cards.json';
import { CARD_CATALOG, CATALOG_MAP } from '../data/catalog';
import {
  F1_2026_TIN_COLLECTION_META,
  F1_COLLECTION_META,
  FCB_COLLECTION_META,
  type CollectionDefinition,
  type CollectionLabels,
  type CollectionMeta,
  type CollectionQuickFilter,
  type RainbowTierSpec,
} from './collectionMeta';
import type { CardDefinition, CollectionId } from '../types/game';

export type {
  CollectionDefinition,
  CollectionLabels,
  CollectionMeta,
  CollectionQuickFilter,
  RainbowTierSpec,
};

function hydrateCollection(
  meta: CollectionMeta,
  catalog: CardDefinition[],
  catalogMap?: Map<number, CardDefinition>
): CollectionDefinition {
  const { totalCards: _totalCards, ...restMeta } = meta;
  return {
    ...restMeta,
    catalog,
    catalogMap: catalogMap ?? new Map<number, CardDefinition>(catalog.map((c) => [c.cardNo, c])),
    defaultPoolConfig: {
      ...meta.defaultPoolConfig,
      totalUniqueCards: catalog.length,
    },
  };
}

export const FCB_COLLECTION: CollectionDefinition = hydrateCollection(
  FCB_COLLECTION_META,
  CARD_CATALOG,
  CATALOG_MAP
);

export const F1_COLLECTION: CollectionDefinition = hydrateCollection(
  F1_COLLECTION_META,
  f1CardsJson as CardDefinition[]
);

export const F1_2026_TIN_COLLECTION: CollectionDefinition = hydrateCollection(
  F1_2026_TIN_COLLECTION_META,
  f12026TinCardsJson as CardDefinition[]
);

export const COLLECTIONS: CollectionDefinition[] = [
  FCB_COLLECTION,
  F1_2026_TIN_COLLECTION,
  F1_COLLECTION,
];

export const COLLECTION_MAP: Record<CollectionId, CollectionDefinition> = {
  'fcb-2025-26': FCB_COLLECTION,
  'f1-2026-tin': F1_2026_TIN_COLLECTION,
  'f1-2025': F1_COLLECTION,
};

export function getCollection(id: CollectionId): CollectionDefinition {
  return COLLECTION_MAP[id] ?? FCB_COLLECTION;
}
