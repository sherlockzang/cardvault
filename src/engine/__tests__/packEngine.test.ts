import { describe, expect, it, beforeEach } from 'vitest';
import {
  COLLECTIONS,
  F1_2026_TIN_COLLECTION,
  F1_COLLECTION,
  FCB_COLLECTION,
} from '../../config/collections';
import { getEffectivePoolConfig } from '../../config/poolConfig';
import { CARD_CATALOG } from '../../data/catalog';
import type { CardDefinition, NumberedTier, SeriesId, VariantId } from '../../types/game';
import {
  clearSaveState,
  COLLECTION_STORAGE_KEYS,
  loadSaveState,
  parseImportedSaveStrict,
  persistSaveState,
} from '../storage';
import {
  createInitialSave,
  dismissActivePack,
  getBinderCardTotalCount,
  getRemainingSerials,
  isCardSpecialHit,
  isCurrentBoxFinished,
  openPack,
  revealAllInActivePack,
  revealCardAt,
  startNextBox,
} from '../packEngine';

function makeMockCatalog(count = 280): CardDefinition[] {
  const cards: CardDefinition[] = [];
  for (let i = 1; i <= count; i += 1) {
    const series: SeriesId =
      i <= 120
        ? 'squad'
        : i <= 170
        ? 'moments'
        : i <= 200
        ? 'duos_team'
        : i <= 240
        ? 'legends'
        : i <= 258
        ? 'culture'
        : 'trophies';
    const isSpecialTheme = series !== 'squad';
    const numberedTiers: NumberedTier[] =
      series === 'trophies'
        ? [25, 10, 5, 1]
        : [50, 25, 10, 5, 1];
    cards.push({
      cardNo: i,
      code: `FCB-${String(i).padStart(3, '0')}`,
      series,
      title: `Card ${i}`,
      subtitle: `Subtitle ${i}`,
      subject: `Player ${(i % 25) + 1}`,
      description: `Description for card ${i}`,
      photoPath: `/cards/FCB-${String(i).padStart(3, '0')}.jpg`,
      photoSource: {
        provider: 'Wikimedia Commons',
        credit: 'Photographer',
        sourceUrl: 'https://commons.wikimedia.org',
        originPage: 'https://commons.wikimedia.org',
        licenseOrNote: 'CC BY-SA 4.0',
      },
      isSpecialTheme,
      availableParallels: ['silver_prism', 'red_refractor', 'allianz_diamond'],
      numberedTiers,
      baseWeight: 1,
      supportsAuto: series !== 'culture',
      supportsRelic: true,
      signaturePath: series !== 'culture' ? '/signatures/harry-kane.svg' : undefined,
      relicStyle: 'home_red',
    });
  }
  return cards;
}

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Real 280-card catalog integration', () => {
  it('loads 280 unique cards covering all 6 series and elevated Harry Kane presence', () => {
    expect(CARD_CATALOG).toHaveLength(280);
    const nos = new Set(CARD_CATALOG.map((c) => c.cardNo));
    expect(nos.size).toBe(280);
    const kaneSquad = CARD_CATALOG.filter(
      (c) => c.series === 'squad' && c.subject === 'Harry Kane'
    );
    expect(kaneSquad.length).toBeGreaterThanOrEqual(24);
    const bayernDuos = CARD_CATALOG.filter((c) => c.series === 'duos_team');
    expect(bayernDuos).toHaveLength(30);
    expect(bayernDuos.every((c) => c.orientation === 'landscape')).toBe(true);
    const mullerDier = CARD_CATALOG.find((c) => c.code === 'FCB-199');
    expect(mullerDier?.orientation).toBe('landscape');
  });

  it('pulls valid Topps packs from the real 280-card catalog', () => {
    const rng = makeSeededRng(202526);
    const config = getEffectivePoolConfig();
    let save = createInitialSave();
    for (let p = 1; p <= 10; p += 1) {
      save = openPack(save, p, CARD_CATALOG, rng);
      const cards = save.activePack!.cards;
      expect(cards).toHaveLength(5);
      expect(new Set(cards.map((c) => c.cardNo)).size).toBe(5);
      const specialCount = cards.filter((c) => {
        const def = CARD_CATALOG.find((d) => d.cardNo === c.cardNo)!;
        return isCardSpecialHit(def, c.variantId, config.variants);
      }).length;
      expect(specialCount).toBeGreaterThanOrEqual(1);
      save = revealAllInActivePack(save);
      save = dismissActivePack(save);
    }
    expect(isCurrentBoxFinished(save)).toBe(true);
  });
});

describe('packEngine', () => {
  const catalog = makeMockCatalog(280);

  it('starts with Box #1 and 10 unopened packs', () => {
    const save = createInitialSave();
    expect(save.currentBox.boxNumber).toBe(1);
    expect(save.currentBox.openedPackNumbers).toEqual([]);
    expect(save.activePack).toBeNull();
  });

  it('enforces 5 distinct cardNos, >= 1 special card per pack, and global serial uniqueness over 2,000 packs', () => {
    const rng = makeSeededRng(202526);
    const config = getEffectivePoolConfig();
    let save = createInitialSave();
    const seenSerials = new Set<string>();

    for (let boxIdx = 0; boxIdx < 200; boxIdx += 1) {
      for (let packNo = 1; packNo <= 10; packNo += 1) {
        save = openPack(save, packNo, catalog, rng);
        expect(save.activePack).not.toBeNull();
        const cards = save.activePack!.cards;
        expect(cards).toHaveLength(5);

        const cardNos = new Set(cards.map((c) => c.cardNo));
        expect(cardNos.size).toBe(5);

        const specialHits = cards.filter((c) => {
          const def = catalog.find((d) => d.cardNo === c.cardNo)!;
          return isCardSpecialHit(def, c.variantId, config.variants);
        });
        expect(specialHits.length).toBeGreaterThanOrEqual(1);

        for (const c of cards) {
          const def = catalog.find((d) => d.cardNo === c.cardNo)!;
          const vCfg = config.variants[c.variantId];
          if (vCfg.isAuto && c.variantId !== 'num_1') {
            expect(def.supportsAuto).toBe(true);
          }
          if (vCfg.isRelic) {
            expect(def.supportsRelic).toBe(true);
          }
          if (c.printRun && c.serialNumber !== undefined) {
            expect(c.serialNumber).toBeGreaterThanOrEqual(1);
            expect(c.serialNumber).toBeLessThanOrEqual(c.printRun);
            const key = `${c.cardNo}:${c.variantId}:${c.serialNumber}`;
            expect(seenSerials.has(key)).toBe(false);
            seenSerials.add(key);
          }
        }

        save = revealAllInActivePack(save);
        save = dismissActivePack(save);
      }
      save = startNextBox(save);
    }

    expect(save.totalPacksOpened).toBe(2000);
    expect(save.totalCardsPulled).toBe(10000);
  });

  it('supports mid-pack refresh without double-deducting packs or double-counting binder cards', () => {
    const rng = makeSeededRng(99);
    let save = createInitialSave();

    save = openPack(save, 1, catalog, rng);
    expect(save.currentBox.openedPackNumbers).toEqual([1]);
    expect(save.totalPacksOpened).toBe(1);

    save = revealCardAt(save, 0);
    save = revealCardAt(save, 1);

    const blockedOpen = openPack(save, 2, catalog, rng);
    expect(blockedOpen.currentBox.openedPackNumbers).toEqual([1]);
    expect(blockedOpen.totalPacksOpened).toBe(1);

    const reloaded = JSON.parse(JSON.stringify(save));
    const afterReReveal = revealCardAt(reloaded, 0);
    expect(afterReReveal.totalCardsPulled).toBe(2);

    let resumed = revealCardAt(reloaded, 2);
    resumed = revealCardAt(resumed, 3);
    resumed = revealCardAt(resumed, 4);
    expect(resumed.totalCardsPulled).toBe(5);
    expect(Object.keys(resumed.binder)).toHaveLength(5);
  });

  it('never re-issues exhausted numbered tiers and falls back cleanly', () => {
    const smallCatalog = catalog.slice(0, 5);
    let save = createInitialSave();
    const exhaustedVariants: Array<[VariantId, NumberedTier]> = [
      ['num_1', 1],
      ['num_5', 5],
      ['auto_relic_5', 5],
    ];
    for (const c of smallCatalog) {
      for (const [vId, pr] of exhaustedVariants) {
        save.issuedSerials[`${c.cardNo}:${vId}`] = Array.from(
          { length: pr },
          (_, i) => i + 1
        );
      }
    }

    const rng = makeSeededRng(777);
    for (let i = 0; i < 30; i += 1) {
      const packNo = (i % 10) + 1;
      if (i > 0 && i % 10 === 0) {
        save = startNextBox(save);
      }
      save = openPack(save, packNo, smallCatalog, rng);
      for (const pulled of save.activePack!.cards) {
        expect(pulled.variantId).not.toBe('num_1');
        expect(pulled.variantId).not.toBe('num_5');
        expect(pulled.variantId).not.toBe('auto_relic_5');
      }
      save = revealAllInActivePack(save);
      save = dismissActivePack(save);
    }

    for (const c of smallCatalog) {
      expect(getRemainingSerials(save.issuedSerials, c.cardNo, 'num_1', 1)).toEqual([]);
      expect(getRemainingSerials(save.issuedSerials, c.cardNo, 'num_5', 5)).toEqual([]);
      expect(
        getRemainingSerials(save.issuedSerials, c.cardNo, 'auto_relic_5', 5)
      ).toEqual([]);
    }
  });

  it('counts duplicate base cards while preserving individual serials for numbered copies', () => {
    let save = createInitialSave();
    const cardNo = 9;

    save = {
      ...save,
      activePack: {
        boxNumber: 1,
        packNumber: 1,
        openedAt: '2026-01-01T00:00:00Z',
        cards: [
          {
            instanceId: 'i1',
            cardNo,
            variantId: 'base',
            revealed: false,
            committedToBinder: false,
            isNewCardNo: true,
            isNewVariant: true,
            boxNumber: 1,
            packNumber: 1,
            pulledAt: '2026-01-01T00:00:00Z',
          },
          {
            instanceId: 'i2',
            cardNo,
            variantId: 'base',
            revealed: false,
            committedToBinder: false,
            isNewCardNo: false,
            isNewVariant: false,
            boxNumber: 1,
            packNumber: 1,
            pulledAt: '2026-01-01T00:00:00Z',
          },
          {
            instanceId: 'i3',
            cardNo,
            variantId: 'auto_25',
            printRun: 25,
            serialNumber: 3,
            revealed: false,
            committedToBinder: false,
            isNewCardNo: false,
            isNewVariant: true,
            boxNumber: 1,
            packNumber: 1,
            pulledAt: '2026-01-01T00:00:00Z',
          },
          {
            instanceId: 'i4',
            cardNo,
            variantId: 'auto_25',
            printRun: 25,
            serialNumber: 18,
            revealed: false,
            committedToBinder: false,
            isNewCardNo: false,
            isNewVariant: false,
            boxNumber: 1,
            packNumber: 1,
            pulledAt: '2026-01-01T00:00:00Z',
          },
        ],
      },
    };

    save = revealAllInActivePack(save);
    const entry = save.binder[cardNo];
    expect(entry.baseCount).toBe(2);
    expect(entry.numberedCopies.map((n) => n.serialNumber)).toEqual([3, 18]);
    expect(getBinderCardTotalCount(entry)).toBe(4);
    expect(Object.keys(save.binder)).toHaveLength(1);
  });

  it('completes Box #1 after 10 packs and unlocks Box #2', () => {
    const rng = makeSeededRng(123);
    let save = createInitialSave();
    for (let p = 1; p <= 10; p += 1) {
      save = openPack(save, p, catalog, rng);
      save = revealAllInActivePack(save);
      save = dismissActivePack(save);
    }
    expect(isCurrentBoxFinished(save)).toBe(true);
    expect(save.boxesCompleted).toBe(1);

    save = startNextBox(save);
    expect(save.currentBox.boxNumber).toBe(2);
    expect(save.currentBox.openedPackNumbers).toEqual([]);
    expect(save.history).toHaveLength(10);
  });
});

describe('Multi-collection F1 2025 & strict save isolation', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    const memoryStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    };
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: memoryStorage },
      configurable: true,
      writable: true,
    });
  });

  it('loads the 160-card F1 2025 Topps Chrome catalog with drivers, teams, and rookies', () => {
    expect(F1_COLLECTION.catalog).toHaveLength(160);
    expect(COLLECTIONS.map((c) => c.id)).toEqual(['fcb-2025-26', 'f1-2026-tin', 'f1-2025']);
    const nos = new Set(F1_COLLECTION.catalog.map((c) => c.cardNo));
    expect(nos.size).toBe(160);
    expect(F1_COLLECTION.catalog[0].code).toBe('F1-001');
    expect(F1_COLLECTION.catalog[159].code).toBe('F1-160');

    const rookies = F1_COLLECTION.catalog.filter((c) => c.isRookie);
    expect(rookies.length).toBeGreaterThanOrEqual(5);
    expect(F1_COLLECTION.catalog.every((c) => Boolean(c.teamColor && c.photoPosition))).toBe(true);
  });

  it('pulls valid F1 packs and enforces global serial uniqueness using F1 pool config', () => {
    const rng = makeSeededRng(202575);
    const f1Config = F1_COLLECTION.defaultPoolConfig;
    let save = createInitialSave(undefined, 'f1-2025');
    const seenSerials = new Set<string>();

    for (let box = 0; box < 20; box += 1) {
      for (let packNo = 1; packNo <= 10; packNo += 1) {
        save = openPack(save, packNo, F1_COLLECTION.catalog, rng, undefined, f1Config);
        const cards = save.activePack!.cards;
        expect(cards).toHaveLength(5);
        expect(new Set(cards.map((c) => c.cardNo)).size).toBe(5);

        const specialCount = cards.filter((c) => {
          const def = F1_COLLECTION.catalogMap.get(c.cardNo)!;
          return isCardSpecialHit(def, c.variantId, f1Config.variants);
        }).length;
        expect(specialCount).toBeGreaterThanOrEqual(1);

        for (const c of cards) {
          if (c.printRun && c.serialNumber !== undefined) {
            const key = `${c.cardNo}:${c.variantId}:${c.serialNumber}`;
            expect(seenSerials.has(key)).toBe(false);
            seenSerials.add(key);
          }
        }

        save = revealAllInActivePack(save, f1Config.variants);
        save = dismissActivePack(save, undefined, f1Config);
      }
      save = startNextBox(save, undefined, f1Config);
    }

    expect(save.totalPacksOpened).toBe(200);
    expect(save.totalCardsPulled).toBe(1000);
  });

  it('isolates Bayern and F1 localStorage saves, resets, and JSON imports', () => {
    const rng = makeSeededRng(909);
    expect(COLLECTION_STORAGE_KEYS['fcb-2025-26']).toBe('fcb_2526_box_break_v1');
    expect(COLLECTION_STORAGE_KEYS['f1-2025']).toBe('f1_2025_box_break_v1');

    // Open and save 1 pack in Bayern
    let fcbSave = loadSaveState('fcb-2025-26');
    fcbSave = openPack(fcbSave, 1, FCB_COLLECTION.catalog, rng, undefined, FCB_COLLECTION.defaultPoolConfig);
    fcbSave = revealAllInActivePack(fcbSave, FCB_COLLECTION.variantMap);
    fcbSave = dismissActivePack(fcbSave, undefined, FCB_COLLECTION.defaultPoolConfig);
    persistSaveState(fcbSave, 'fcb-2025-26');

    // F1 must still start fresh (0 packs, 0 binder)
    let f1Save = loadSaveState('f1-2025');
    expect(f1Save.totalPacksOpened).toBe(0);
    expect(Object.keys(f1Save.binder)).toHaveLength(0);

    // Open and save 1 pack in F1
    f1Save = openPack(f1Save, 1, F1_COLLECTION.catalog, rng, undefined, F1_COLLECTION.defaultPoolConfig);
    f1Save = revealAllInActivePack(f1Save, F1_COLLECTION.variantMap);
    f1Save = dismissActivePack(f1Save, undefined, F1_COLLECTION.defaultPoolConfig);
    persistSaveState(f1Save, 'f1-2025');

    // Clearing F1 must NOT affect Bayern
    const clearedF1 = clearSaveState('f1-2025');
    expect(clearedF1.totalPacksOpened).toBe(0);
    const reloadedFcb = loadSaveState('fcb-2025-26');
    expect(reloadedFcb.totalPacksOpened).toBe(1);
    expect(Object.keys(reloadedFcb.binder)).toHaveLength(5);

    // Reject cross-collection save import
    const badF1IntoFcb = parseImportedSaveStrict(JSON.stringify(f1Save), 'fcb-2025-26');
    expect(badF1IntoFcb.save).toBeNull();
    expect(badF1IntoFcb.error).toBeTruthy();

    const badFcbIntoF1 = parseImportedSaveStrict(JSON.stringify(fcbSave), 'f1-2025');
    expect(badFcbIntoF1.save).toBeNull();
    expect(badFcbIntoF1.error).toBeTruthy();

    // Legacy Bayern JSON without collectionId imports into Bayern but is rejected by F1
    const legacyFcbJson = JSON.stringify({ ...fcbSave, collectionId: undefined });
    expect(parseImportedSaveStrict(legacyFcbJson, 'fcb-2025-26').save).not.toBeNull();
    expect(parseImportedSaveStrict(legacyFcbJson, 'f1-2025').save).toBeNull();
  });
});

describe('F1 2026 Topps NOW Collector Tin (200 cards) & 3-way isolation', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    const memoryStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    };
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: memoryStorage },
      configurable: true,
      writable: true,
    });
  });

  it('loads the 200-card F1 2026 Tin catalog covering all 11 constructors & 22 2026 drivers', () => {
    const catalog = F1_2026_TIN_COLLECTION.catalog;
    expect(catalog).toHaveLength(200);
    expect(new Set(catalog.map((c) => c.cardNo)).size).toBe(200);
    expect(catalog[0].code).toBe('F26-001');
    expect(catalog[199].code).toBe('F26-200');

    const seriesSet = new Set(catalog.map((c) => c.series));
    expect(seriesSet.size).toBe(6);

    const squad = catalog.filter((c) => c.series === 'squad');
    expect(squad).toHaveLength(66);

    const squadNames = new Set(squad.map((c) => c.subject));
    for (const driver of [
      'Kimi Antonelli',
      'George Russell',
      'Max Verstappen',
      'Isack Hadjar',
      'Lando Norris',
      'Oscar Piastri',
      'Lewis Hamilton',
      'Charles Leclerc',
      'Arvid Lindblad',
      'Franco Colapinto',
      'Nico Hülkenberg',
      'Gabriel Bortoleto',
      'Sergio Pérez',
      'Valtteri Bottas',
    ]) {
      expect(squadNames.has(driver)).toBe(true);
    }

    const constructors = new Set(squad.map((c) => c.position));
    expect(constructors.size).toBe(11);
    expect(constructors.has('Audi F1 Team')).toBe(true);
    expect(constructors.has('Cadillac F1 Team')).toBe(true);

    const lindblad = squad.find((c) => c.subject === 'Arvid Lindblad');
    expect(lindblad?.isRookie).toBe(true);
    expect(lindblad?.jerseyNo).toBe(41);

    const maxCard = squad.find((c) => c.subject === 'Max Verstappen');
    expect(maxCard?.jerseyNo).toBe(3);

    const norrisCard = squad.find((c) => c.subject === 'Lando Norris');
    expect(norrisCard?.jerseyNo).toBe(1);

    expect(catalog.every((c) => Boolean(c.teamColor && c.photoPosition))).toBe(true);
  });

  it('pulls valid F1 2026 Tin packs and enforces global serial uniqueness over 120 packs', () => {
    const rng = makeSeededRng(202601);
    const tinConfig = F1_2026_TIN_COLLECTION.defaultPoolConfig;
    let save = createInitialSave(undefined, 'f1-2026-tin');
    const seenSerials = new Set<string>();

    for (let box = 0; box < 12; box += 1) {
      for (let packNo = 1; packNo <= 10; packNo += 1) {
        save = openPack(save, packNo, F1_2026_TIN_COLLECTION.catalog, rng, undefined, tinConfig);
        const cards = save.activePack!.cards;
        expect(cards).toHaveLength(5);
        expect(new Set(cards.map((c) => c.cardNo)).size).toBe(5);

        const specialCount = cards.filter((c) => {
          const def = F1_2026_TIN_COLLECTION.catalogMap.get(c.cardNo)!;
          return isCardSpecialHit(def, c.variantId, tinConfig.variants);
        }).length;
        expect(specialCount).toBeGreaterThanOrEqual(1);

        for (const c of cards) {
          if (c.printRun && c.serialNumber !== undefined) {
            const key = `${c.cardNo}:${c.variantId}:${c.serialNumber}`;
            expect(seenSerials.has(key)).toBe(false);
            seenSerials.add(key);
          }
        }

        save = revealAllInActivePack(save, tinConfig.variants);
        save = dismissActivePack(save, undefined, tinConfig);
      }
      save = startNextBox(save, undefined, tinConfig);
    }

    expect(save.totalPacksOpened).toBe(120);
    expect(save.totalCardsPulled).toBe(600);
  });

  it('enforces strict 3-way isolation across fcb-2025-26, f1-2025, and f1-2026-tin', () => {
    const rng = makeSeededRng(777);
    expect(COLLECTION_STORAGE_KEYS['f1-2026-tin']).toBe('f1_2026_now_tin_box_break_v1');

    let fcbSave = loadSaveState('fcb-2025-26');
    fcbSave = openPack(fcbSave, 1, FCB_COLLECTION.catalog, rng, undefined, FCB_COLLECTION.defaultPoolConfig);
    fcbSave = revealAllInActivePack(fcbSave, FCB_COLLECTION.variantMap);
    fcbSave = dismissActivePack(fcbSave, undefined, FCB_COLLECTION.defaultPoolConfig);
    persistSaveState(fcbSave, 'fcb-2025-26');

    let f1Save = loadSaveState('f1-2025');
    f1Save = openPack(f1Save, 1, F1_COLLECTION.catalog, rng, undefined, F1_COLLECTION.defaultPoolConfig);
    f1Save = revealAllInActivePack(f1Save, F1_COLLECTION.variantMap);
    f1Save = dismissActivePack(f1Save, undefined, F1_COLLECTION.defaultPoolConfig);
    persistSaveState(f1Save, 'f1-2025');

    // New 2026 Tin starts fresh despite active progress in Bayern & F1 2025
    let tinSave = loadSaveState('f1-2026-tin');
    expect(tinSave.totalPacksOpened).toBe(0);
    expect(Object.keys(tinSave.binder)).toHaveLength(0);

    tinSave = openPack(tinSave, 1, F1_2026_TIN_COLLECTION.catalog, rng, undefined, F1_2026_TIN_COLLECTION.defaultPoolConfig);
    tinSave = revealAllInActivePack(tinSave, F1_2026_TIN_COLLECTION.variantMap);
    tinSave = dismissActivePack(tinSave, undefined, F1_2026_TIN_COLLECTION.defaultPoolConfig);
    persistSaveState(tinSave, 'f1-2026-tin');

    // Clearing 2026 Tin must leave Bayern & F1 2025 untouched
    const clearedTin = clearSaveState('f1-2026-tin');
    expect(clearedTin.totalPacksOpened).toBe(0);
    expect(loadSaveState('fcb-2025-26').totalPacksOpened).toBe(1);
    expect(loadSaveState('f1-2025').totalPacksOpened).toBe(1);

    // Reject cross-collection JSON imports in every direction
    expect(parseImportedSaveStrict(JSON.stringify(tinSave), 'fcb-2025-26').save).toBeNull();
    expect(parseImportedSaveStrict(JSON.stringify(tinSave), 'f1-2025').save).toBeNull();
    expect(parseImportedSaveStrict(JSON.stringify(fcbSave), 'f1-2026-tin').save).toBeNull();
    expect(parseImportedSaveStrict(JSON.stringify(f1Save), 'f1-2026-tin').save).toBeNull();
    const legacyFcbJson = JSON.stringify({ ...fcbSave, collectionId: undefined });
    expect(parseImportedSaveStrict(legacyFcbJson, 'f1-2026-tin').save).toBeNull();
    expect(parseImportedSaveStrict(JSON.stringify(tinSave), 'f1-2026-tin').save).not.toBeNull();
  });

  it('validates orientation and photoFit metadata across all 360 F1 cards', () => {
    const f1All = [...F1_COLLECTION.catalog, ...F1_2026_TIN_COLLECTION.catalog];
    expect(f1All).toHaveLength(360);
    for (const c of f1All) {
      expect(['portrait', 'landscape']).toContain(c.orientation);
      if (c.photoFit !== undefined) {
        expect(['cover', 'contain']).toContain(c.photoFit);
      }
    }
    const landscapeCars = f1All.filter((c) => c.series === 'duos_team');
    expect(landscapeCars.every((c) => c.orientation === 'landscape')).toBe(true);
  });

  it('inlines official logos cleanly, unifies container labels, deduplicates F1 assets, and preserves legacy saves', () => {
    for (const col of COLLECTIONS) {
      expect(col.crestAsset).toBeTruthy();
      expect(col.logoAsset).toBeTruthy();
      if (col.compactCrestAsset) {
        expect(col.compactCrestAsset).toBeTruthy();
      }
      expect(col.labels.containerUnit).toBe('盒');
    }

    for (const col of [F1_2026_TIN_COLLECTION, F1_COLLECTION]) {
      const seenPaths = new Set<string>();
      const seenOrigins = new Set<string>();
      for (const card of col.catalog) {
        expect(seenPaths.has(card.photoPath)).toBe(false);
        seenPaths.add(card.photoPath);

        const origin = card.photoSource?.originPage;
        expect(Boolean(origin)).toBe(true);
        expect(seenOrigins.has(origin!)).toBe(false);
        seenOrigins.add(origin!);
      }
    }

    // Legacy 60-card (f1-2025) & 80-card (f1-2026-tin) saves must still resolve cleanly after expansion
    const legacyF125 = createInitialSave(undefined, 'f1-2025');
    legacyF125.binder['1'] = { cardNo: 1, baseCount: 2, parallelCounts: {}, numberedCopies: [], pullLogs: [] };
    legacyF125.binder['9'] = { cardNo: 9, baseCount: 1, parallelCounts: {}, numberedCopies: [], pullLogs: [] };
    legacyF125.binder['60'] = {
      cardNo: 60,
      baseCount: 0,
      parallelCounts: {},
      numberedCopies: [{
        instanceId: 'legacy-f1-60',
        serialNumber: 7,
        printRun: 50,
        variantId: 'num_50',
        boxNumber: 1,
        packNumber: 1,
        pulledAt: '2026-01-01T00:00:00.000Z',
      }],
      pullLogs: [],
    };
    persistSaveState(legacyF125, 'f1-2025');

    const loaded25 = loadSaveState('f1-2025');
    expect(Object.keys(loaded25.binder)).toHaveLength(3);
    expect(getBinderCardTotalCount(loaded25.binder['60'])).toBe(1);
    for (const no of [1, 9, 60]) {
      expect(F1_COLLECTION.catalogMap.get(no)).toBeDefined();
    }

    const legacyTin = createInitialSave(undefined, 'f1-2026-tin');
    legacyTin.binder['1'] = { cardNo: 1, baseCount: 1, parallelCounts: {}, numberedCopies: [], pullLogs: [] };
    legacyTin.binder['17'] = { cardNo: 17, baseCount: 1, parallelCounts: {}, numberedCopies: [], pullLogs: [] };
    legacyTin.binder['22'] = { cardNo: 22, baseCount: 1, parallelCounts: {}, numberedCopies: [], pullLogs: [] };
    legacyTin.binder['80'] = {
      cardNo: 80,
      baseCount: 0,
      parallelCounts: {},
      numberedCopies: [{
        instanceId: 'legacy-f26-80',
        serialNumber: 3,
        printRun: 25,
        variantId: 'num_25',
        boxNumber: 1,
        packNumber: 1,
        pulledAt: '2026-01-01T00:00:00.000Z',
      }],
      pullLogs: [],
    };
    persistSaveState(legacyTin, 'f1-2026-tin');

    const loaded26 = loadSaveState('f1-2026-tin');
    expect(Object.keys(loaded26.binder)).toHaveLength(4);
    expect(getBinderCardTotalCount(loaded26.binder['80'])).toBe(1);
    for (const no of [1, 17, 22, 80]) {
      expect(F1_2026_TIN_COLLECTION.catalogMap.get(no)).toBeDefined();
    }
  });
});
