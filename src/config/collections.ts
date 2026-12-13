import f1CardsJson from '../data/f1-cards.json';
import f12026TinCardsJson from '../data/f1-2026-tin-cards.json';
import fcbCrestAsset from '../assets/fcb-crest.png?inline';
import f1OfficialAsset from '../assets/f1-official.svg?inline';
import f175OfficialAsset from '../assets/f1-75-official.svg?inline';
import toppsOfficialAsset from '../assets/topps-official.svg?inline';
import { CARD_CATALOG, CATALOG_MAP } from '../data/catalog';
import {
  DEFAULT_POOL_CONFIG,
  NUMBERED_VARIANT_LIST,
  SERIES_LIST,
  SERIES_MAP,
  VARIANT_LIST,
  VARIANT_MAP,
  type PoolConfig,
  type SeriesConfig,
  type VariantConfig,
} from './poolConfig';
import type {
  CardDefinition,
  CollectionId,
  SeriesId,
  VariantId,
} from '../types/game';

export interface RainbowTierSpec {
  label: string;
  color: string;
}

export interface CollectionQuickFilter {
  id: string;
  label: string;
  searchQuery?: string;
  rookiesOnly?: boolean;
}

export interface CollectionLabels {
  pageTitle: string;
  brandTitleFull: string;
  brandTitleShort: string;
  seasonTag: string;
  brandSubClub: string;
  brandSubSeason: string;
  brandSubTeam: string;
  cardBackClub: string;
  cardBackSet: string;
  cardBackFootCopyright: string;
  cardBackFooterLeft: string;
  cardBackFooterRight: string;
  packSeriesTag: string;
  ripFoilSub: string;
  boxHeroSeal: string;
  boxHeroKicker: string;
  boxHeroDesc: string;
  boxTrackerTitle: string;
  stat1Label: string;
  stat2Label: string;
  stat3Label: string;
  stat4Label: string;
  boxConfigLines: (minSpecial: number, totalCards: number) => string[];
  binderTitle: string;
  searchPlaceholder: string;
  poolTitle: string;
  poolDesc: string;
  specNumberLabel: string;
  specPositionLabel: string;
  specSeasonValue: string;
  momentCompLabel: string;
  momentOppLabel: string;
  momentResLabel: string;
  momentKicker: string;
  legendKicker: string;
  trophyKicker: string;
  baseKicker: string;
  certDescPrefix: string;
  certAutoDesc: string;
  certRelicDesc: string;
  certBothDesc: string;
  heroSummaryDesc: string;
  switcherSubtitle: string;
  switcherBadge: string;
  containerCode?: string;
  containerUnit?: string;
  switcherPillTag?: string;
}

export interface CollectionDefinition {
  id: CollectionId;
  storageKey: string;
  crestAsset: string;
  compactCrestAsset?: string;
  crestShape: 'circle' | 'wide';
  crestAlt: string;
  logoAsset: string;
  logoAlt: string;
  accentColor: string;
  catalog: CardDefinition[];
  catalogMap: Map<number, CardDefinition>;
  seriesList: SeriesConfig[];
  seriesMap: Record<SeriesId, SeriesConfig>;
  variantList: VariantConfig[];
  variantMap: Record<VariantId, VariantConfig>;
  numberedVariantList: VariantConfig[];
  defaultPoolConfig: PoolConfig;
  rainbowLadder: RainbowTierSpec[];
  quickFilters: CollectionQuickFilter[];
  labels: CollectionLabels;
}

// ===== 1. FC BAYERN MÜNCHEN 2025–26 TEAM SET =====
export const FCB_COLLECTION: CollectionDefinition = {
  id: 'fcb-2025-26',
  storageKey: 'fcb_2526_box_break_v1',
  crestAsset: fcbCrestAsset,
  crestShape: 'circle',
  crestAlt: 'FC Bayern München',
  logoAsset: toppsOfficialAsset,
  logoAlt: 'Topps',
  accentColor: '#DC052D',
  catalog: CARD_CATALOG,
  catalogMap: CATALOG_MAP,
  seriesList: SERIES_LIST,
  seriesMap: SERIES_MAP,
  variantList: VARIANT_LIST,
  variantMap: VARIANT_MAP,
  numberedVariantList: NUMBERED_VARIANT_LIST,
  defaultPoolConfig: DEFAULT_POOL_CONFIG,
  rainbowLadder: [
    { label: 'BASE', color: '#94A3B8' },
    { label: 'STATIC', color: '#CBD5E1' },
    { label: 'RED', color: '#EF4444' },
    { label: 'HALO', color: '#38BDF8' },
    { label: '/50', color: '#D8B05B' },
    { label: '/25', color: '#F97316' },
    { label: '/10', color: '#F59E0B' },
    { label: '/5', color: '#F43F5E' },
    { label: '1/1', color: '#FDE047' },
  ],
  quickFilters: [
    { id: 'kane', label: '凯恩专栏', searchQuery: 'Harry Kane' },
  ],
  labels: {
    pageTitle: 'CardVault · 拜仁慕尼黑 2025–26 队盒',
    brandTitleFull: '拜仁慕尼黑 2025–26 队盒',
    brandTitleShort: '拜仁队盒',
    seasonTag: 'TEAM SET',
    brandSubClub: 'FC BAYERN · ',
    brandSubSeason: '2025–26',
    brandSubTeam: ' TEAM SET',
    cardBackClub: 'FC BAYERN MÜNCHEN',
    cardBackSet: 'TEAM SET · MIA SAN MIA',
    cardBackFootCopyright: '© FC BAYERN MÜNCHEN · 2025–26',
    cardBackFooterLeft: 'OFFICIAL TRADING CARD',
    cardBackFooterRight: 'TOPPS AUTHENTIC',
    packSeriesTag: 'FC BAYERN 25–26',
    ripFoilSub: '2025–26 FC BAYERN TEAM SET',
    boxHeroSeal: 'OFFICIAL TEAM SET · HOBBY',
    boxHeroKicker: '2025–26 FC BAYERN HOBBY BOX',
    boxHeroDesc: '10 包 × 5 张 · Static Silver / Halo 冰钻折射 · 认证签字与 1/1 Foilfractor。',
    boxTrackerTitle: 'INSIDE THIS BOX · 本盒出货追踪',
    stat1Label: 'STATIC / FOIL',
    stat2Label: 'NUMBERED',
    stat3Label: 'AUTO / RELIC',
    stat4Label: '1/1 CHASE',
    boxConfigLines: (minSpecial, totalCards) => [
      `${totalCards} 张独立基础卡号 · First Squad / Pitch Pursuits / Die Bayern`,
      `每包保底 ≥ ${minSpecial} 张特卡（Static / Halo 折射）`,
      '限量编号：/50 /25 /10 /5 1/1',
    ],
    binderTitle: '拜仁队盒图鉴',
    searchPlaceholder: '搜索球员、卡号、对手或赛事',
    poolTitle: '拜仁队盒抽取权重',
    poolDesc: 'Topps Hobby 队盒配置：支持自由调节各系列权重、签字卡/物料卡/带编折射掉率与保底规则，下一包生效。',
    specNumberLabel: 'NUMBER',
    specPositionLabel: 'POSITION',
    specSeasonValue: '2025–26',
    momentCompLabel: '比赛档案',
    momentOppLabel: 'OPPONENT',
    momentResLabel: 'RESULT',
    momentKicker: 'TOPPS NOW® MATCH ARCHIVE',
    legendKicker: 'CLUB LEGEND PROFILE',
    trophyKicker: 'CHAMPIONSHIP RECORD',
    baseKicker: '2025–26 TEAM SET PROFILE',
    certDescPrefix: 'Congratulations! This card features an authentic FC Bayern ',
    certAutoDesc: 'player autograph',
    certRelicDesc: 'match-worn jersey swatch',
    certBothDesc: 'autograph and match-worn memorabilia piece',
    heroSummaryDesc: '德甲第 35 冠 · 德国杯冠军 · 280 卡完整赛季队盒',
    switcherSubtitle: '足球 · 280 卡 Topps 队盒',
    switcherBadge: 'FOOTBALL · 2025–26 · TEAM SET',
    containerUnit: '盒',
  },
};

// ===== 2. FORMULA 1 2025 75TH ANNIVERSARY TOPPS CHROME =====
const F1_SERIES_LIST: SeriesConfig[] = [
  {
    id: 'squad',
    name: '现役车手',
    englishName: '2025 F1 Grid Drivers',
    subsetTag: 'F1 GRID 2025',
    description: '2025 赛季 F1 正式车手（维斯塔潘、汉密尔顿转会法拉利、安东内利等超级新秀 RC），含银浪、棋盘与车手签字',
    accentColor: '#E10600',
    isSpecialTheme: false,
    weight: 1.15,
  },
  {
    id: 'moments',
    name: '大奖赛瞬间',
    englishName: 'Grand Prix Winners',
    subsetTag: 'GRAND PRIX',
    description: '摩纳哥、银石、蒙扎、铃鹿、拉斯维加斯夜赛等分站高光与雨战经典瞬间',
    accentColor: '#F59E0B',
    isSpecialTheme: true,
    weight: 0.92,
  },
  {
    id: 'duos_team',
    name: '十大车队赛车',
    englishName: 'Constructors & Cars',
    subsetTag: 'CONSTRUCTORS',
    description: '法拉利、红牛、迈凯伦、梅赛德斯等 10 支围场车队战车涂装与空气动力学摄影特辑',
    accentColor: '#38BDF8',
    isSpecialTheme: true,
    weight: 0.9,
  },
  {
    id: 'legends',
    name: 'F1 名宿堂',
    englishName: 'F1 Legends',
    subsetTag: 'HALL OF FAME',
    description: '塞纳、舒马赫、劳达、普罗斯特、维特尔、莱科宁等传世世界冠军名宿',
    accentColor: '#A78BFA',
    isSpecialTheme: true,
    weight: 0.84,
  },
  {
    id: 'culture',
    name: '围场与传奇赛道',
    englishName: 'Paddock & Circuits',
    subsetTag: 'THE PADDOCK',
    description: '2 秒极速进站、五盏红灯熄灭发车、斯帕红水弯、摩纳哥发卡弯及车队领队策略席',
    accentColor: '#34D399',
    isSpecialTheme: true,
    weight: 0.78,
  },
  {
    id: 'trophies',
    name: '冠军领奖台',
    englishName: 'Podium & 75th Chase',
    subsetTag: 'THE GRAIL',
    description: 'F1 75 周年纪念、世界冠军捧杯与香槟礼赞，主打低编与 1/1 Superfractor',
    accentColor: '#F5C542',
    isSpecialTheme: true,
    weight: 0.76,
  },
];

const F1_SERIES_MAP: Record<SeriesId, SeriesConfig> = Object.fromEntries(
  F1_SERIES_LIST.map((s) => [s.id, s])
) as Record<SeriesId, SeriesConfig>;

const F1_VARIANT_LIST: VariantConfig[] = [
  {
    id: 'base',
    name: '铬亮基础 Chrome Base',
    englishName: 'Topps Chrome Base',
    shortLabel: 'CHROME',
    isSpecial: false,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 1,
    standardWeight: 670,
    specialSlotWeight: 140,
    badgeColor: '#94A3B8',
  },
  {
    id: 'silver_prism',
    name: '黑白银浪 RayWave',
    englishName: 'B&W RayWave Refractor',
    shortLabel: 'RAYWAVE',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 2,
    standardWeight: 138,
    specialSlotWeight: 255,
    badgeColor: '#E2E8F0',
  },
  {
    id: 'red_refractor',
    name: '黑白格纹旗 Checker',
    englishName: 'Checker Flag Refractor',
    shortLabel: 'CHECKER',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 3,
    standardWeight: 82,
    specialSlotWeight: 195,
    badgeColor: '#EF4444',
  },
  {
    id: 'allianz_diamond',
    name: '75 周年钻纹 75th',
    englishName: '75th Anniversary Refractor',
    shortLabel: '75TH DIA',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 4,
    standardWeight: 38,
    specialSlotWeight: 105,
    badgeColor: '#38BDF8',
  },
  {
    id: 'relic',
    name: '赛服切片 Suit Relic',
    englishName: 'Race-Worn Suit Relic',
    shortLabel: 'RELIC',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: true,
    rarityRank: 5,
    standardWeight: 20,
    specialSlotWeight: 86,
    badgeColor: '#FB923C',
  },
  {
    id: 'num_50',
    name: '金框折射 /50',
    englishName: 'Gold Refractor /50',
    shortLabel: 'GOLD /50',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 50,
    rarityRank: 6,
    standardWeight: 16,
    specialSlotWeight: 72,
    badgeColor: '#F5C542',
  },
  {
    id: 'num_25',
    name: '木瓜橙折射 /25',
    englishName: 'Orange Refractor /25',
    shortLabel: 'ORANGE /25',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 25,
    rarityRank: 7,
    standardWeight: 7.5,
    specialSlotWeight: 46,
    badgeColor: '#F97316',
  },
  {
    id: 'auto',
    name: 'Chrome 认证签字 Auto',
    englishName: 'Chrome Autograph',
    shortLabel: 'AUTO',
    isSpecial: true,
    isNumbered: false,
    isAuto: true,
    isRelic: false,
    rarityRank: 8,
    standardWeight: 9,
    specialSlotWeight: 52,
    badgeColor: '#60A5FA',
  },
  {
    id: 'auto_25',
    name: '橙折签字 /25',
    englishName: 'Orange Auto /25',
    shortLabel: 'AUTO /25',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 25,
    rarityRank: 9,
    standardWeight: 3.6,
    specialSlotWeight: 25,
    badgeColor: '#38BDF8',
  },
  {
    id: 'num_10',
    name: '黑金碳纤 /10',
    englishName: 'Black Carbon Refractor /10',
    shortLabel: 'CARBON /10',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 10,
    rarityRank: 10,
    standardWeight: 2.6,
    specialSlotWeight: 18,
    badgeColor: '#F59E0B',
  },
  {
    id: 'auto_10',
    name: '碳纤签字 /10',
    englishName: 'Black Carbon Auto /10',
    shortLabel: 'AUTO /10',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 10,
    rarityRank: 11,
    standardWeight: 1.7,
    specialSlotWeight: 12,
    badgeColor: '#C084FC',
  },
  {
    id: 'num_5',
    name: '跃马红低编 /5',
    englishName: 'Red Refractor /5',
    shortLabel: 'RED /5',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 5,
    rarityRank: 12,
    standardWeight: 1.1,
    specialSlotWeight: 8,
    badgeColor: '#F43F5E',
  },
  {
    id: 'auto_relic_5',
    name: '首秀徽章双特 /5',
    englishName: 'Debut Patch Auto Relic /5',
    shortLabel: 'PATCH AUTO /5',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: true,
    printRun: 5,
    rarityRank: 13,
    standardWeight: 0.75,
    specialSlotWeight: 6.5,
    badgeColor: '#FB7185',
  },
  {
    id: 'num_1',
    name: '超折孤品 1/1',
    englishName: 'Superfractor Gold Vinyl 1/1',
    shortLabel: 'SUPER 1/1',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 1,
    rarityRank: 14,
    standardWeight: 0.35,
    specialSlotWeight: 3.2,
    badgeColor: '#FDE047',
  },
];

const F1_VARIANT_MAP: Record<VariantId, VariantConfig> = Object.fromEntries(
  F1_VARIANT_LIST.map((v) => [v.id, v])
) as Record<VariantId, VariantConfig>;

const F1_NUMBERED_VARIANT_LIST: VariantConfig[] = F1_VARIANT_LIST.filter(
  (v) => v.isNumbered && v.printRun !== undefined
);

const F1_CARDS = f1CardsJson as CardDefinition[];

const F1_POOL_CONFIG: PoolConfig = {
  totalUniqueCards: F1_CARDS.length,
  packsPerBox: 10,
  cardsPerPack: 5,
  minSpecialCardsPerPack: 1,
  series: F1_SERIES_MAP,
  variants: F1_VARIANT_MAP,
};

export const F1_COLLECTION: CollectionDefinition = {
  id: 'f1-2025',
  storageKey: 'f1_2025_box_break_v1',
  crestAsset: f175OfficialAsset,
  compactCrestAsset: f1OfficialAsset,
  crestShape: 'wide',
  crestAlt: 'Formula 1 75th Anniversary',
  logoAsset: toppsOfficialAsset,
  logoAlt: 'Topps',
  accentColor: '#E10600',
  catalog: F1_CARDS,
  catalogMap: new Map(F1_CARDS.map((card) => [card.cardNo, card])),
  seriesList: F1_SERIES_LIST,
  seriesMap: F1_SERIES_MAP,
  variantList: F1_VARIANT_LIST,
  variantMap: F1_VARIANT_MAP,
  numberedVariantList: F1_NUMBERED_VARIANT_LIST,
  defaultPoolConfig: F1_POOL_CONFIG,
  rainbowLadder: [
    { label: 'CHROME', color: '#94A3B8' },
    { label: 'RAYWAVE', color: '#CBD5E1' },
    { label: 'CHECKER', color: '#EF4444' },
    { label: '75TH', color: '#38BDF8' },
    { label: '/50', color: '#F5C542' },
    { label: '/25', color: '#F97316' },
    { label: '/10', color: '#F59E0B' },
    { label: '/5', color: '#F43F5E' },
    { label: '1/1', color: '#FDE047' },
  ],
  quickFilters: [
    { id: 'verstappen', label: 'Verstappen', searchQuery: 'Max Verstappen' },
    { id: 'hamilton', label: 'Hamilton 红衣', searchQuery: 'Lewis Hamilton' },
    { id: 'rookie', label: '新秀 RC', rookiesOnly: true },
  ],
  labels: {
    pageTitle: 'CardVault · F1 2025 75周年卡盒',
    brandTitleFull: 'F1 2025 75周年卡盒',
    brandTitleShort: 'F1 2025 卡盒',
    seasonTag: 'CHROME 75TH',
    brandSubClub: 'FORMULA 1 · ',
    brandSubSeason: '2025',
    brandSubTeam: ' TOPPS CHROME 75TH',
    cardBackClub: 'FORMULA 1® RACING',
    cardBackSet: 'TOPPS CHROME · 75TH ANNIVERSARY',
    cardBackFootCopyright: '© FORMULA 1 · TOPPS CHROME 2025',
    cardBackFooterLeft: 'FIA F1 WORLD CHAMPIONSHIP',
    cardBackFooterRight: 'TOPPS CHROME',
    packSeriesTag: 'F1 2025 · 75TH',
    ripFoilSub: '2025 TOPPS CHROME FORMULA 1',
    boxHeroSeal: '75TH ANNIVERSARY · HOBBY BOX',
    boxHeroKicker: '2025 TOPPS CHROME FORMULA 1',
    boxHeroDesc: '10 包 × 5 张 · 银浪 RayWave / 格纹旗 Checker / 新秀首秀徽章与 1/1 Superfractor。',
    boxTrackerTitle: 'IN THE PADDOCK · 本盒出货追踪',
    stat1Label: 'REFRACTORS',
    stat2Label: 'NUMBERED',
    stat3Label: 'AUTO / SUIT',
    stat4Label: 'SUPER 1/1',
    boxConfigLines: (minSpecial, totalCards) => [
      `${totalCards} 张全赛季独立卡号 · 20 车手 / 10 车队战车 / 24 站大奖赛与名宿`,
      `每包保底 ≥ ${minSpecial} 张特卡（RayWave / 格纹旗 / 75 周年折射）`,
      '追逐档：新秀 RC · /50 /25 /10 /5 · 1/1 Superfractor',
    ],
    binderTitle: 'F1 2025 卡盒图鉴',
    searchPlaceholder: '搜索车手、车号、车队或分站',
    poolTitle: 'F1 2025 卡池与掉率',
    poolDesc: 'Topps Chrome F1 专属卡池：自由调整 6 大主题系列与 RayWave/Checker/Superfractor 权重，与拜仁完全独立。',
    specNumberLabel: 'CAR #',
    specPositionLabel: 'CONSTRUCTOR',
    specSeasonValue: '2025 F1',
    momentCompLabel: '大奖赛分站档案',
    momentOppLabel: 'CIRCUIT',
    momentResLabel: 'RACE SPEC',
    momentKicker: 'TOPPS CHROME® GRAND PRIX',
    legendKicker: 'HALL OF FAME LEGEND',
    trophyKicker: 'WORLD CHAMPIONSHIP GLORY',
    baseKicker: '2025 F1 CHROME PROFILE',
    certDescPrefix: 'This card certifies an authentic Formula 1 ',
    certAutoDesc: 'driver autograph',
    certRelicDesc: 'race-worn Nomex suit swatch',
    certBothDesc: 'driver autograph & Debut Patch memorabilia',
    heroSummaryDesc: '诺里斯首冠与汉密尔顿红衣首秀 · 10 支车队 20 位车手 · 160 卡 75 周年纪念盒',
    switcherSubtitle: 'F1 · 160 卡 Topps Chrome 盒',
    switcherBadge: 'FORMULA 1 · 2025 · CHROME 75TH',
    containerUnit: '盒',
  },
};

// ===== 3. FORMULA 1 2026 TOPPS NOW COLLECTOR TIN (200 CARDS) =====
const F1_2026_TIN_SERIES_LIST: SeriesConfig[] = [
  {
    id: 'squad',
    name: '2026 现役车手',
    englishName: '2026 Full 11-Team Grid',
    subsetTag: 'F1 GRID 2026',
    description: '2026 全新规 11 支车队 22 位正赛主力（安东内利 #12、维斯塔潘 #3、诺里斯 #1、新秀 Lindblad RC、凯迪拉克与奥迪厂队）',
    accentColor: '#E10600',
    isSpecialTheme: false,
    weight: 1.15,
  },
  {
    id: 'moments',
    name: 'Topps NOW 分站高光',
    englishName: '2026 Topps NOW Moments',
    subsetTag: 'TOPPS NOW',
    description: '澳大利亚揭幕战、上海首胜、汉密尔顿西班牙夺魁、蒙扎主胜、墨西哥提前四轮加冕到阿布扎比收官大战',
    accentColor: '#F59E0B',
    isSpecialTheme: true,
    weight: 0.92,
  },
  {
    id: 'duos_team',
    name: 'Shakedown 战车',
    englishName: '2026 Shakedown Chassis',
    subsetTag: 'SHAKEDOWN',
    description: '致敬 2025 Topps 铁盒 Shakedown：完整收录 2026 十一支车队真车特辑（含 W17、SF-26、Audi R26、Cadillac MAC-26）',
    accentColor: '#38BDF8',
    isSpecialTheme: true,
    weight: 0.9,
  },
  {
    id: 'legends',
    name: '传奇殿堂 Icons',
    englishName: 'Icons of the Grid',
    subsetTag: 'ICONS OF F1',
    description: '塞纳、舒马赫、阿斯卡里、吉姆·克拉克、马里奥·安德雷蒂、劳达等铁盒殿堂传奇车手',
    accentColor: '#A78BFA',
    isSpecialTheme: true,
    weight: 0.84,
  },
  {
    id: 'culture',
    name: '闪电头盔与围场',
    englishName: 'Lightning Lids & Paddock',
    subsetTag: 'LIGHTNING LIDS',
    description: '铁盒独占 Lightning Lids 头盔艺术特卡、极速换胎、五盏红灯发车与车队领队策略席',
    accentColor: '#34D399',
    isSpecialTheme: true,
    weight: 0.78,
  },
  {
    id: 'trophies',
    name: 'Diamond 100 与冠军',
    englishName: 'Diamond 100 Club & WDC',
    subsetTag: 'DIAMOND 100',
    description: '安东内利最年轻总冠军、梅奔九冠王朝、Diamond 100 俱乐部与 1/1 Foilfractor 终极奖杯追逐',
    accentColor: '#F5C542',
    isSpecialTheme: true,
    weight: 0.76,
  },
];

const F1_2026_TIN_SERIES_MAP: Record<SeriesId, SeriesConfig> = Object.fromEntries(
  F1_2026_TIN_SERIES_LIST.map((s) => [s.id, s])
) as Record<SeriesId, SeriesConfig>;

const F1_2026_TIN_VARIANT_LIST: VariantConfig[] = [
  {
    id: 'base',
    name: '铁盒基础 Base',
    englishName: 'Topps NOW Tin Base',
    shortLabel: 'BASE',
    isSpecial: false,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 1,
    standardWeight: 670,
    specialSlotWeight: 140,
    badgeColor: '#94A3B8',
  },
  {
    id: 'silver_prism',
    name: '钻石折棱 Diamond Foil',
    englishName: 'Diamond Tin Foil',
    shortLabel: 'DIAMOND',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 2,
    standardWeight: 138,
    specialSlotWeight: 255,
    badgeColor: '#E2E8F0',
  },
  {
    id: 'red_refractor',
    name: '铁盒限定 Limited Edition',
    englishName: 'Crimson Limited Edition Foil',
    shortLabel: 'LE FOIL',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 3,
    standardWeight: 82,
    specialSlotWeight: 195,
    badgeColor: '#F43F5E',
  },
  {
    id: 'allianz_diamond',
    name: '钻石百强 100 Club',
    englishName: 'Diamond 100 Club Parallel',
    shortLabel: '100 CLUB',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: false,
    rarityRank: 4,
    standardWeight: 38,
    specialSlotWeight: 105,
    badgeColor: '#38BDF8',
  },
  {
    id: 'relic',
    name: '赛服实物 Race Relic',
    englishName: 'Race Suit / Chassis Relic',
    shortLabel: 'RELIC',
    isSpecial: true,
    isNumbered: false,
    isAuto: false,
    isRelic: true,
    rarityRank: 5,
    standardWeight: 20,
    specialSlotWeight: 86,
    badgeColor: '#F59E0B',
  },
  {
    id: 'num_50',
    name: '金箔折射 /50',
    englishName: 'Gold Foil /50',
    shortLabel: 'GOLD /50',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 50,
    rarityRank: 6,
    standardWeight: 16,
    specialSlotWeight: 72,
    badgeColor: '#FACC15',
  },
  {
    id: 'num_25',
    name: '橙箔折射 /25',
    englishName: 'Orange Foil /25',
    shortLabel: 'ORANGE /25',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 25,
    rarityRank: 7,
    standardWeight: 7.5,
    specialSlotWeight: 46,
    badgeColor: '#FB923C',
  },
  {
    id: 'auto',
    name: '铁盒亲签 Topps Auto',
    englishName: 'Topps NOW Certified Auto',
    shortLabel: 'AUTO',
    isSpecial: true,
    isNumbered: false,
    isAuto: true,
    isRelic: false,
    rarityRank: 8,
    standardWeight: 9,
    specialSlotWeight: 52,
    badgeColor: '#60A5FA',
  },
  {
    id: 'auto_25',
    name: '橙箔签字 /25',
    englishName: 'Orange Foil Auto /25',
    shortLabel: 'AUTO /25',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 25,
    rarityRank: 9,
    standardWeight: 3.6,
    specialSlotWeight: 25,
    badgeColor: '#FB923C',
  },
  {
    id: 'num_10',
    name: '黑曜金属 /10',
    englishName: 'Black Foil /10',
    shortLabel: 'BLACK /10',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 10,
    rarityRank: 10,
    standardWeight: 2.6,
    specialSlotWeight: 18,
    badgeColor: '#CBD5E1',
  },
  {
    id: 'auto_10',
    name: '黑箔签字 /10',
    englishName: 'Black Foil Auto /10',
    shortLabel: 'AUTO /10',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 10,
    rarityRank: 11,
    standardWeight: 1.7,
    specialSlotWeight: 12,
    badgeColor: '#C084FC',
  },
  {
    id: 'num_5',
    name: '绯红限量 /5',
    englishName: 'Red Foil /5',
    shortLabel: 'RED /5',
    isSpecial: true,
    isNumbered: true,
    isAuto: false,
    isRelic: false,
    printRun: 5,
    rarityRank: 12,
    standardWeight: 1.1,
    specialSlotWeight: 8,
    badgeColor: '#EF4444',
  },
  {
    id: 'auto_relic_5',
    name: '实物签字 /5',
    englishName: 'Relic Autograph /5',
    shortLabel: 'RELIC AUTO /5',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: true,
    printRun: 5,
    rarityRank: 13,
    standardWeight: 0.75,
    specialSlotWeight: 6.5,
    badgeColor: '#F43F5E',
  },
  {
    id: 'num_1',
    name: '箔折孤品 1/1',
    englishName: 'Topps NOW Foilfractor 1/1',
    shortLabel: '1/1 FOIL',
    isSpecial: true,
    isNumbered: true,
    isAuto: true,
    isRelic: false,
    printRun: 1,
    rarityRank: 14,
    standardWeight: 0.35,
    specialSlotWeight: 3.2,
    badgeColor: '#FDE047',
  },
];

const F1_2026_TIN_VARIANT_MAP: Record<VariantId, VariantConfig> = Object.fromEntries(
  F1_2026_TIN_VARIANT_LIST.map((v) => [v.id, v])
) as Record<VariantId, VariantConfig>;

const F1_2026_TIN_NUMBERED_VARIANT_LIST: VariantConfig[] = F1_2026_TIN_VARIANT_LIST.filter(
  (v) => v.isNumbered && v.printRun !== undefined
);

const F1_2026_TIN_CARDS = f12026TinCardsJson as CardDefinition[];

const F1_2026_TIN_POOL_CONFIG: PoolConfig = {
  totalUniqueCards: F1_2026_TIN_CARDS.length,
  packsPerBox: 10,
  cardsPerPack: 5,
  minSpecialCardsPerPack: 1,
  series: F1_2026_TIN_SERIES_MAP,
  variants: F1_2026_TIN_VARIANT_MAP,
};

export const F1_2026_TIN_COLLECTION: CollectionDefinition = {
  id: 'f1-2026-tin',
  storageKey: 'f1_2026_now_tin_box_break_v1',
  crestAsset: f1OfficialAsset,
  compactCrestAsset: f1OfficialAsset,
  crestShape: 'wide',
  crestAlt: 'Formula 1',
  logoAsset: toppsOfficialAsset,
  logoAlt: 'Topps',
  accentColor: '#E10600',
  catalog: F1_2026_TIN_CARDS,
  catalogMap: new Map<number, CardDefinition>(
    F1_2026_TIN_CARDS.map((card) => [card.cardNo, card])
  ),
  seriesList: F1_2026_TIN_SERIES_LIST,
  seriesMap: F1_2026_TIN_SERIES_MAP,
  variantList: F1_2026_TIN_VARIANT_LIST,
  variantMap: F1_2026_TIN_VARIANT_MAP,
  numberedVariantList: F1_2026_TIN_NUMBERED_VARIANT_LIST,
  defaultPoolConfig: F1_2026_TIN_POOL_CONFIG,
  rainbowLadder: [
    { label: 'BASE', color: '#94A3B8' },
    { label: 'DIAMOND', color: '#E2E8F0' },
    { label: 'LE FOIL', color: '#F43F5E' },
    { label: '100 CLUB', color: '#38BDF8' },
    { label: '/50', color: '#FACC15' },
    { label: '/25', color: '#FB923C' },
    { label: '/10', color: '#CBD5E1' },
    { label: '/5', color: '#EF4444' },
    { label: '1/1', color: '#FDE047' },
  ],
  quickFilters: [
    { id: 'antonelli', label: 'Antonelli 冠军', searchQuery: 'Antonelli' },
    { id: 'hamilton', label: 'Hamilton 红衣', searchQuery: 'Hamilton' },
    { id: 'cadillac', label: 'Cadillac 新队', searchQuery: 'Cadillac' },
    { id: 'rookies', label: '新秀 RC', rookiesOnly: true },
  ],
  labels: {
    pageTitle: 'CardVault · F1 2026 典藏铁盒',
    brandTitleFull: 'F1 2026 典藏铁盒',
    brandTitleShort: 'F1 2026 铁盒',
    seasonTag: 'TOPPS NOW',
    brandSubClub: 'FORMULA 1 · ',
    brandSubSeason: '2026',
    brandSubTeam: ' TOPPS NOW TIN',
    cardBackClub: 'FORMULA 1® 2026 ERA',
    cardBackSet: 'TOPPS NOW · DIAMOND COLLECTOR TIN',
    cardBackFootCopyright: '© FORMULA 1 · TOPPS NOW 2026 TIN',
    cardBackFooterLeft: 'FIA F1 2026 CHAMPIONSHIP',
    cardBackFooterRight: 'TOPPS NOW TIN',
    packSeriesTag: 'F1 2026 · NOW TIN',
    ripFoilSub: '2026 TOPPS NOW COLLECTOR TIN',
    boxHeroSeal: '2025 TIN HERITAGE · 2026 EDITION',
    boxHeroKicker: '2026 FORMULA 1 TOPPS NOW TIN',
    boxHeroDesc:
      '10 包 × 5 张 · 完美复刻 2025 Topps 典藏铁盒工艺：Diamond 钻石折 / Limited Edition / 100 Club / Foilfractor 1/1。',
    boxTrackerTitle: 'COLLECTOR TIN VAULT · 本铁盒出货追踪',
    stat1Label: 'DIAMOND / LE',
    stat2Label: 'NUMBERED',
    stat3Label: 'AUTO / RELIC',
    stat4Label: '1/1 FOIL',
    boxConfigLines: (minSpecial, totalCards) => [
      `${totalCards} 张 2026 全赛季精粹 · 11 支车队 22 位车手 / Topps NOW 分站实录`,
      `每包保底 ≥ ${minSpecial} 张铁盒特卡（Diamond 折 / LE 限量 / 100 Club）`,
      '追逐档：Antonelli 冠军金卡 · Lindblad RC · /50~/5 · 1/1 Foilfractor',
    ],
    binderTitle: 'F1 2026 铁盒图鉴',
    searchPlaceholder: '搜索车手、车号、车队或分站',
    poolTitle: 'F1 2026 卡池与掉率',
    poolDesc:
      '模仿 2025 铁盒配置并沿用拜仁队盒概率架构：可微调 6 大子系列与 14 阶 Foil 稀有度，与拜仁/F1 2025 完全独立。',
    specNumberLabel: 'CAR #',
    specPositionLabel: 'CONSTRUCTOR',
    specSeasonValue: '2026 F1',
    momentCompLabel: '2026 分站实录',
    momentOppLabel: 'CIRCUIT',
    momentResLabel: 'RESULT',
    momentKicker: 'TOPPS NOW® 2026 MOMENT',
    legendKicker: 'ICONS OF THE GRID',
    trophyKicker: 'DIAMOND 100 & CHAMPIONS',
    baseKicker: '2026 TOPPS NOW TIN PROFILE',
    certDescPrefix: 'This Topps NOW Tin card certifies an authentic Formula 1 ',
    certAutoDesc: '2026 driver autograph',
    certRelicDesc: 'race-worn suit & carbon chassis relic',
    certBothDesc: 'autograph & championship memorabilia piece',
    heroSummaryDesc:
      '安东内利最年轻总冠军 · 11 支车队 22 位车手 · 200 卡完整赛季铁盒',
    switcherSubtitle: 'F1 · 200 卡 Topps NOW 铁盒',
    switcherBadge: 'FORMULA 1 · 2026 · TOPPS NOW',
    containerCode: 'TIN',
    containerUnit: '盒',
    switcherPillTag: '2026 新赛季',
  },
};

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
