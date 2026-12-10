// =====================================================
// TRADE TYPES
// =====================================================

export type TradeDirection = 'Long' | 'Short';
export type TradeStatus = 'Active' | 'SL Hit' | 'TP Hit' | 'Panic Closed' | 'Closed';
export type TradeGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
export type TradeType = 'planned' | 'reactional';
export type TradeTimeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D' | '1W';

export const TIMEFRAME_OPTIONS: TradeTimeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];

// Change log entry for tracking trade modifications
export interface TradeChangeLogEntry {
  timestamp: string;
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

// Timestamped note entry for trade journal
export interface TradeNote {
  id: string;
  timestamp: string;
  content: string;
}

// Partial entry (DCA/Bid) for scaling into positions
export interface PartialEntry {
  id: string;
  price: number;
  size: number; // Units or USD depending on sizeUnit
  sizeUnit: 'USD' | 'Units';
  dateTime: string | null;
  isFilled: boolean;
}

// Partial take profit entry
export interface PartialTP {
  id: string;
  price: number;
  percentage: number; // % of position to close
  isHit: boolean;
  pnl?: number;
  closedAt?: string;
}

// Trade screenshot with optional comment
export interface TradeScreenshot {
  id: string;
  url: string; // Supabase storage URL or external URL
  filePath?: string; // Path in Supabase storage bucket
  comment?: string; // Optional caption/comment
  createdAt: string;
  source?: 'upload' | 'tradingview' | 'url'; // How the screenshot was added
}

export interface Trade {
  id: string;
  userId: string;
  token: string;
  dateOpened: string;
  timeOpened: string | null;
  account: string;
  accountId: string | null;
  status: TradeStatus;
  direction: TradeDirection;
  idea: string;
  notes: string; // Legacy single notes field
  tradeNotes: TradeNote[]; // Timestamped notes timeline
  entry: number | null;
  exitPrice: number | null;
  tp: number | null;
  sl: number | null;
  slReason: string;
  riskAmount: number | null;
  pnl: number | null;
  dateClosed: string | null;
  timeClosed: string | null;
  mistakes: string;
  chartUrl: string | null;
  journalId: string | null;
  // New Advanced fields
  leverage: number;
  grade: TradeGrade | null;
  tradeType: TradeType;
  entryRetests: number;
  plannedRR: number | null;
  actualRR: number | null;
  fees: number;
  strategy: string | null;
  confluences: string[];
  partialEntries: PartialEntry[];
  partialTPs: PartialTP[];
  positionSize: number | null;
  positionSizeUnits: 'USD' | 'Units';
  // Modal redesign fields
  entryReason: string | null;
  tpReason: string | null;
  exitReason: string | null;
  rating: TradeRating | null;
  screenshotUrl: string | null;
  screenshotFilePath: string | null;
  screenshots: TradeScreenshot[]; // Multiple screenshots with comments
  // Additional fields
  timeframe: TradeTimeframe | null;
  changeLog: TradeChangeLogEntry[];
  assetType: 'crypto' | 'stocks' | 'metals' | 'commodities' | 'indices' | null;
  tags: string[];
  // Draft state for duplicated trades
  isDraft: boolean;
  // Soft delete - trades are kept for 7 days before permanent deletion
  deletedAt: string | null;
  // Sync source fingerprint (e.g., "hyperliquid:0x7a23...f8a1")
  syncSource: string | null;
  // Sync hash — stable matching key (e.g., "abc123def"), stored separately from notes
  // so user edits to notes don't break re-sync matching
  syncHash: string | null;
}

export interface TradeFormData {
  token: string;
  dateOpened: string;
  timeOpened?: string | null;
  account: string;
  accountId?: string | null;
  status: TradeStatus;
  direction: TradeDirection;
  idea: string;
  notes: string;
  tradeNotes?: TradeNote[];
  entry: number | null;
  exitPrice?: number | null;
  tp: number | null;
  sl: number | null;
  slReason: string;
  riskAmount: number | null;
  pnl: number | null;
  dateClosed: string | null;
  timeClosed?: string | null;
  mistakes: string;
  chartUrl: string | null;
  journalId?: string | null;
  // New Advanced fields
  leverage?: number;
  grade?: TradeGrade | null;
  tradeType?: TradeType;
  entryRetests?: number;
  plannedRR?: number | null;
  actualRR?: number | null;
  fees?: number;
  strategy?: string | null;
  confluences?: string[];
  partialEntries?: PartialEntry[];
  partialTPs?: PartialTP[];
  positionSize?: number | null;
  positionSizeUnits?: 'USD' | 'Units';
  // Modal redesign fields
  entryReason?: string | null;
  tpReason?: string | null;
  exitReason?: string | null;
  rating?: TradeRating | null;
  screenshotUrl?: string | null;
  screenshotFilePath?: string | null;
  screenshots?: TradeScreenshot[]; // Multiple screenshots with comments
  // Additional fields
  timeframe?: TradeTimeframe | null;
  changeLog?: TradeChangeLogEntry[];
  assetType?: 'crypto' | 'stocks' | 'metals' | 'commodities' | 'indices' | null;
  tags?: string[];
  // Draft state for duplicated trades
  isDraft?: boolean;
  // Sync source fingerprint
  syncSource?: string | null;
  // Sync hash — stable matching key stored separately from notes
  syncHash?: string | null;
}

// =====================================================
// TRADE STATISTICS TYPES
// =====================================================

export interface TradeStats {
  totalTrades: number;
  activeTrades: number;
  slHitTrades: number;
  tpHitTrades: number;
  panicClosedTrades: number;
  closedTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnl: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  largestWin: number;
  largestLoss: number;
  expectancy: number;
  totalRisked: number;
  averageRisk: number;
  // New Advanced stats
  averageRR: number;
  totalFees: number;
  averagePnl: number;
}

export interface EquityDataPoint {
  date: string;
  cumulativePnl: number;
  tradeNumber: number;
}

export interface DrawdownDataPoint {
  date: string;
  drawdown: number;
  peak: number;
}

export interface PerformanceByPeriod {
  period: string;
  pnl: number;
  trades: number;
  winRate: number;
}

export interface HeatmapData {
  day: string;
  value: number;
  trades: number;
}

// =====================================================
// DASHBOARD TYPES (Advanced-style)
// =====================================================

export interface DrawdownTracker {
  currentEquity: number;
  peakEquity: number;
  currentDrawdown: number;
  currentDrawdownPercent: number;
  maxDrawdown: number;
  maxDrawdownPercent: number;
  isAtPeak: boolean;
}

export interface TodaysProgress {
  pnl: number;
  tradesCount: number;
  profitTarget: number;
  profitTargetPercent: number;
  lossLimit: number;
  lossLimitPercent: number;
  lossLimitUsed: number;
}

export interface WeeklySummary {
  pnl: number;
  trades: number;
  wins: number;
  losses: number;
}

export interface StreakInfo {
  currentStreak: number;
  currentStreakType: 'win' | 'loss' | null;
  bestWinStreak: number;
  bestLossStreak: number;
}

export interface CorrelationInsight {
  id: string;
  type: 'positive' | 'negative' | 'neutral';
  title: string;
  description: string;
  metric?: number;
}

// =====================================================
// ACCOUNT TYPES (Supabase-backed)
// =====================================================

export type AccountType = 'personal' | 'evaluation' | 'funded';
export type MarketType = 'crypto' | 'forex';
export type AccountStatus = 'active' | 'disabled' | 'breached' | 'phase1Pass';
export type AccountDataSource = 'manual' | 'csv' | 'hyperliquid' | 'exchange_api';
export type ChallengePhase = '1-step';

export interface TradingSettings {
  profitTarget?: number;
  lossLimit?: number;
  maxDailyTrades?: number;
  maxPositions?: number;
  maxLeverage?: number;
  standardRisk?: number | null;
}

export interface LimitsGoals {
  dailyProfitTarget?: number;
  dailyLossLimit?: number;
  weeklyTarget?: number;
  monthlyTarget?: number;
  maxDrawdown?: number;
  maxDrawdownPercent?: number;
}

// Challenge rules for evaluation/funded accounts
export interface ChallengeRules {
  targetPercent?: number;        // For evaluation: e.g., 8%
  targetPhase2Percent?: number;  // For 2-step: phase 2 target
  maxDrawdownPercent?: number;   // Max overall drawdown, e.g., 10%
  dailyDrawdownPercent?: number; // Max daily loss, e.g., 5%
  profitSplit?: number;          // For funded: e.g., 80%
  drawdownType?: string;         // 'static' | 'smart' | 'trailing'
  periodDays?: number;           // Challenge period, e.g., 30 days
  challengeEndDate?: string;     // End date for evaluation challenge
  cost?: number;                 // Challenge cost paid, e.g., $199
  platform?: string;             // e.g., 'cleo', 'bybit', 'mt5'
  planType?: string;             // e.g., 'one-step', 'instant-pro'
}

// Data source configuration (merged from Journal)
export interface DataSourceConfig {
  type: AccountDataSource;
  exchangeName?: string;
  apiKey?: string;
  apiSecret?: string;
  walletAddress?: string; // For Hyperliquid
  lastImportDate?: string;
}

export interface TradingAccount {
  id: string;
  userId: string;
  name: string;
  accountType: AccountType;
  market: MarketType;
  exchange: string | null;
  startingBalance: number;
  currentBalance: number;
  currency: string;
  color: string;
  tradingSettings: TradingSettings;
  limitsGoals: LimitsGoals;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  // Prop firm fields
  propFirm: string | null;
  phase: ChallengePhase | null;
  periodStartDate: string | null;
  breachDate: string | null;
  challengeRules: ChallengeRules | null;
  // Merged from Journal
  tag: string | null;
  dataSource: AccountDataSource;
  dataSourceConfig: DataSourceConfig | null;
}

export interface TradingAccountFormData {
  name: string;
  accountType: AccountType;
  market: MarketType;
  exchange?: string | null;
  startingBalance: number;
  currency: string;
  color: string;
  tradingSettings?: TradingSettings;
  limitsGoals?: LimitsGoals;
  notes?: string | null;
  // Prop firm fields
  propFirm?: string | null;
  phase?: ChallengePhase | null;
  periodStartDate?: string | null;
  breachDate?: string | null;
  challengeRules?: ChallengeRules | null;
  // Merged from Journal
  tag?: string | null;
  dataSource?: AccountDataSource;
  dataSourceConfig?: DataSourceConfig | null;
}

// Prop firms list
export const PROP_FIRMS = [
  { id: 'klein', name: 'Klein Funding', shortName: 'Klein', logoUrl: '/exchanges/KleinFunding.jpg' },
  { id: 'crypto-funded-trader', name: 'Crypto Funded Trader', shortName: 'CFT', logoUrl: '/exchanges/cft.jpg' },
  { id: 'breakout', name: 'Breakout', shortName: 'Breakout', logoUrl: '/exchanges/breakout.png' },
  { id: 'propr', name: 'Propr', shortName: 'Propr', logoUrl: '/exchanges/Propr.jpg' },
  { id: 'other', name: 'Other', shortName: 'Other', logoUrl: null },
] as const;

// Legacy account config (for localStorage migration)
export interface LegacyTradingAccount {
  id: string;
  exchange: string;
  name: string;
  apiKey?: string;
  apiSecret?: string;
  isConnected: boolean;
  createdAt: string;
}

export interface AccountsConfig {
  accounts: LegacyTradingAccount[];
}

// =====================================================
// STRATEGY TYPES
// =====================================================

export interface Strategy {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface StrategyFormData {
  name: string;
  description?: string | null;
  color?: string;
}

// =====================================================
// EXCHANGE TYPES
// =====================================================

export type ExchangeType = 'CEX' | 'DEX';

export interface ExchangeConfig {
  id: string;
  name: string;
  type: ExchangeType;
  icon: string;
  website: string;
  color?: string;    // Brand color for UI
  logoUrl?: string;  // Logo URL for display
}


export interface CalculatorInput {
  capital: number;
  riskAmount?: number;
  riskPercent?: number;
  tradeType: 'long' | 'short';
  leverage: number;
  entryPrice: number;
  takeProfitPrice: number;
  stopLossPrice: number;
}

export interface CalculatorOutput {
  riskedCapital: number;
  marginRequired: number;
  positionSizeUSD: number;
  positionSizeTokens: number;
  liquidationPrice: number;
  riskRewardRatio: number;
  potentialProfit: number;
  potentialLoss: number;
  roe: number;
  percentChange: number;
  entryToSLPercent: number;
  entryToTPPercent: number;
}

export interface DCALevel {
  percent: number;
  amount: number;
}

// =====================================================
// USER PROFILE TYPES
// =====================================================

export type PlanType = 'BASIC' | 'PRO';
export type ThemeType = 'dark' | 'light' | 'system';
export type AuthMethodType = 'email' | 'wallet' | 'google';

export interface ProfileSocialLinks {
  twitter?: string;
  youtube?: string;
  discord?: string;
  telegram?: string;
  website?: string;
}

export interface ProfilePrivacy {
  showPnl: boolean;
  showWinRate: boolean;
  showTrades: boolean;
}

export interface OnboardingData {
  experience?: string;
  markets?: string[];
  style?: string;
  goal?: string;
  completedAt?: string;
}

export interface UserProfile {
  id: string;
  username: string | null;
  email: string;
  plan: PlanType;
  baseCurrency: string;
  theme: ThemeType;
  timezone: string;
  aiCredits: number;
  aiCreditsResetAt: string | null;
  walletAddress: string | null;
  authMethod: AuthMethodType;
  telegram_id: string | null;
  discord_id: string | null;
  // Public profile fields
  socialLinks: ProfileSocialLinks | null;
  isPublic: boolean;
  profilePrivacy: ProfilePrivacy;
  evmWalletAddress: string | null;
  tradesThisMonth: number;
  tradesMonthReset: string | null;
  eliteExpiresAt: string | null;
  xp: number;
  referredBy: string | null;
  onboardingData: OnboardingData | null;
  weeklyEmailDigest: boolean;
  createdAt: string;
  updatedAt: string;
}

// =====================================================
// JOURNAL TYPES
// =====================================================

export type JournalDataSource = 'manual' | 'csv' | 'google_sheets' | 'exchange_api' | 'hyperliquid';

export interface JournalDataSourceConfig {
  type: JournalDataSource;
  // For Exchange API
  exchangeName?: string;
  apiKey?: string;
  apiSecret?: string;
  // For Google Sheets
  sheetId?: string;
  sheetUrl?: string;
  // For CSV
  lastImportDate?: string;
  // For Hyperliquid
  walletAddress?: string;
}

export interface Journal {
  id: string;
  name: string;
  tag: string | null;
  notes: string | null;
  userId: string | null;
  dataSource: JournalDataSource;
  dataSourceConfig: JournalDataSourceConfig | null;
  // Trading account fields
  accountType: AccountType;
  market: MarketType;
  exchange: string | null;
  startingBalance: number;
  currentBalance: number;
  currency: string;
  color: string;
  icon: string | null;
  tradingSettings: TradingSettings;
  limitsGoals: LimitsGoals;
  isActive: boolean;
  // Prop firm fields
  propFirm: string | null;
  phase: ChallengePhase | null;
  periodStartDate: string | null;
  breachDate: string | null;
  challengeRules: ChallengeRules | null;
  // Additional fields
  status: AccountStatus;
  url: string | null;
  // Sync source fingerprint for exchange-connected accounts
  syncSource: string | null;
  // Sidebar visibility toggle
  isVisibleInSidebar: boolean;
  // Prop firm lifecycle tracking
  parentJournalId: string | null;
  lifecycleStatus: string | null;
  payouts: Array<{ date: string; amount: number; notes?: string }>;
  statusChangeLog?: Array<{ from: string; to: string; date: string; reason?: string }>;
  // UI state fields
  isMinimized: boolean;
  isDisabled: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface JournalFormData {
  name: string;
  tag?: string | null;
  notes?: string | null;
  dataSource?: JournalDataSource;
  dataSourceConfig?: JournalDataSourceConfig | null;
  // Trading account fields
  accountType: AccountType;
  market: MarketType;
  exchange?: string | null;
  startingBalance: number;
  currency: string;
  color: string;
  icon?: string | null;
  tradingSettings?: TradingSettings;
  limitsGoals?: LimitsGoals;
  // Prop firm fields
  propFirm?: string | null;
  phase?: ChallengePhase | null;
  periodStartDate?: string | null;
  breachDate?: string | null;
  challengeRules?: ChallengeRules | null;
  // Additional fields
  status: AccountStatus;
  url?: string | null;
}

export interface JournalWithStats extends Journal {
  totalTrades: number;
  totalPnl: number;
  winRate: number;
}

// =====================================================
// QUICK PAIRS CONFIG
// =====================================================

export const QUICK_PAIRS = {
  crypto: ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'],
  forex: ['EUR/USD', 'GBP/USD', 'GBP/JPY', 'USD/JPY', 'AUD/USD'],
  indices: ['NAS100', 'US30', 'SPX500', 'UK100', 'GER40'],
  commodities: ['XAU/USD', 'XAG/USD', 'USOIL', 'UKOIL'],
} as const;

export const LEVERAGE_PRESETS = [1, 5, 10, 25, 50, 100, 200, 500] as const;

export const ACCOUNT_COLORS = [
  '#8B5CF6', // Purple (default)
  '#3B82F6', // Blue
  '#EC4899', // Pink
  '#EF4444', // Red
  '#F97316', // Orange
  '#EAB308', // Yellow
  '#22C55E', // Green
  '#14B8A6', // Teal
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
] as const;

export const CONFLUENCE_OPTIONS = [
  'Breakout',
  'Trend Follow',
  'Support/Resistance',
  'Momentum',
  'FVG Tap',
  'Reversal',
  'Market Structure Break',
  'EMA Bounce',
  'News Event',
  'Liquidity Sweep',
] as const;

// =====================================================
// USER CONFLUENCE TYPES
// =====================================================

export interface UserConfluence {
  id: string;
  userId: string;
  name: string;
  notes: string | null;
  icon: string | null;
  color: string | null;
  isStarred: boolean;
  isHidden: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserConfluenceFormData {
  name: string;
  notes?: string | null;
  icon?: string | null;
  color?: string | null;
  isStarred?: boolean;
  isHidden?: boolean;
  displayOrder?: number;
}

// =====================================================
// USER TAG TYPES
// =====================================================

export interface UserTag {
  id: string;
  userId: string;
  name: string;
  color: string | null;
  isStarred: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserTagFormData {
  name: string;
  color?: string | null;
  isStarred?: boolean;
  displayOrder?: number;
}

// =====================================================
// USER TOKEN FAVORITES TYPES
// =====================================================

export interface UserTokenFavorite {
  id: string;
  userId: string;
  symbol: string;
  displayOrder: number;
  createdAt: string;
}

// =====================================================
// TRADE RATING TYPES
// =====================================================

export type TradeRating = 'happy' | 'satisfied' | 'neutral' | 'frustrated' | 'sad';

export const TRADE_RATINGS: { value: TradeRating; emoji: string; label: string }[] = [
  { value: 'happy', emoji: '😄', label: 'Happy' },
  { value: 'satisfied', emoji: '🙂', label: 'Satisfied' },
  { value: 'neutral', emoji: '😐', label: 'Neutral' },
  { value: 'frustrated', emoji: '😤', label: 'Frustrated' },
  { value: 'sad', emoji: '😢', label: 'Sad' },
];

// Top tokens by market cap (CoinMarketCap)
export const TRENDING_TOKENS = [
  'BTC', 'ETH', 'USDT', 'BNB', 'SOL', 'USDC', 'XRP', 'DOGE',
  'TON', 'ADA', 'SHIB', 'AVAX', 'TRX', 'DOT', 'LINK', 'MATIC',
  'BCH', 'NEAR', 'UNI', 'LTC', 'PEPE', 'ICP', 'APT', 'FET',
  'STX', 'ARB', 'OP', 'INJ', 'SUI', 'HBAR'
] as const;

// Quick access tokens (shown as buttons)
export const QUICK_TOKENS = ['BTC', 'ETH', 'SOL', 'BNB', 'DOGE'] as const;

// =====================================================
// REFERRAL TYPES
// =====================================================

export interface ReferredUser {
  id: string;
  username: string | null;
  avatarStyle: string;
  createdAt: string;
}

export interface ReferralStats {
  referralCode: string;
  totalReferrals: number;
  totalXp: number;
  eliteExpiresAt: string | null;
  referralUrl: string;
  referredUsers: ReferredUser[];
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  username: string;
  referralCount: number;
  totalXp: number;
}

export interface Referral {
  id: string;
  referrerId: string;
  referredId: string;
  xpAwarded: number;
  subscriptionDaysAwarded: number;
  createdAt: string;
}

// =====================================================
// QUEST & REWARD HUB TYPES (Frontend Views)
// =====================================================

export interface Quest {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: string;
  category: string;
  rewardXp: number;
  targetValue: number;
  progress: number;
  status: 'active' | 'claimable' | 'completed';
  isRecurring: boolean;
  streakCount?: number;
}

export interface RewardTier {
  id: string;
  name: string;
  description: string;
  type: string;
  xpCost: number;
  eliteDays: number | null;
  claimed: boolean;
  claimedAt: string | null;
}

export interface EliteStatus {
  isActive: boolean;
  expiresAt: string | null;
  daysRemaining: number;
  history: Array<{ source: string; days: number; date: string }>;
}

// =====================================================
// ASSET TYPES AND LISTS
// =====================================================

export type AssetType = 'crypto' | 'stocks' | 'metals' | 'commodities' | 'indices';

export const ASSET_TYPES: AssetType[] = ['crypto', 'stocks', 'metals', 'commodities', 'indices'];

export const ASSET_TYPE_CONFIG: Record<AssetType, { color: string; label: string }> = {
  crypto: { color: '#F7931A', label: 'Crypto' },
  stocks: { color: '#22C55E', label: 'Stocks' },
  metals: { color: '#FFD700', label: 'Metals' },
  commodities: { color: '#8B4513', label: 'Commodities' },
  indices: { color: '#3B82F6', label: 'Indices' },
};

export interface Asset {
  symbol: string;
  name: string;
  type: AssetType;
}

// US Stocks - Top NASDAQ/NYSE companies
export const STOCKS: Asset[] = [
  // Tech Giants
  { symbol: 'AAPL', name: 'Apple Inc.', type: 'stocks' },
  { symbol: 'MSFT', name: 'Microsoft Corporation', type: 'stocks' },
  { symbol: 'GOOGL', name: 'Alphabet Inc. (Google)', type: 'stocks' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.', type: 'stocks' },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', type: 'stocks' },
  { symbol: 'META', name: 'Meta Platforms Inc.', type: 'stocks' },
  { symbol: 'TSLA', name: 'Tesla Inc.', type: 'stocks' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', type: 'stocks' },
  { symbol: 'INTC', name: 'Intel Corporation', type: 'stocks' },
  { symbol: 'CRM', name: 'Salesforce Inc.', type: 'stocks' },
  { symbol: 'ORCL', name: 'Oracle Corporation', type: 'stocks' },
  { symbol: 'ADBE', name: 'Adobe Inc.', type: 'stocks' },
  { symbol: 'NFLX', name: 'Netflix Inc.', type: 'stocks' },
  { symbol: 'CSCO', name: 'Cisco Systems Inc.', type: 'stocks' },
  { symbol: 'AVGO', name: 'Broadcom Inc.', type: 'stocks' },
  { symbol: 'QCOM', name: 'Qualcomm Inc.', type: 'stocks' },
  { symbol: 'TXN', name: 'Texas Instruments', type: 'stocks' },
  { symbol: 'IBM', name: 'IBM Corporation', type: 'stocks' },
  { symbol: 'NOW', name: 'ServiceNow Inc.', type: 'stocks' },
  { symbol: 'UBER', name: 'Uber Technologies', type: 'stocks' },
  // Finance
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', type: 'stocks' },
  { symbol: 'V', name: 'Visa Inc.', type: 'stocks' },
  { symbol: 'MA', name: 'Mastercard Inc.', type: 'stocks' },
  { symbol: 'BAC', name: 'Bank of America', type: 'stocks' },
  { symbol: 'GS', name: 'Goldman Sachs', type: 'stocks' },
  { symbol: 'MS', name: 'Morgan Stanley', type: 'stocks' },
  { symbol: 'WFC', name: 'Wells Fargo & Co.', type: 'stocks' },
  { symbol: 'AXP', name: 'American Express', type: 'stocks' },
  { symbol: 'PYPL', name: 'PayPal Holdings', type: 'stocks' },
  { symbol: 'SQ', name: 'Block Inc. (Square)', type: 'stocks' },
  // Healthcare
  { symbol: 'JNJ', name: 'Johnson & Johnson', type: 'stocks' },
  { symbol: 'UNH', name: 'UnitedHealth Group', type: 'stocks' },
  { symbol: 'PFE', name: 'Pfizer Inc.', type: 'stocks' },
  { symbol: 'MRK', name: 'Merck & Co.', type: 'stocks' },
  { symbol: 'ABBV', name: 'AbbVie Inc.', type: 'stocks' },
  { symbol: 'LLY', name: 'Eli Lilly & Co.', type: 'stocks' },
  { symbol: 'TMO', name: 'Thermo Fisher Scientific', type: 'stocks' },
  { symbol: 'ABT', name: 'Abbott Laboratories', type: 'stocks' },
  { symbol: 'BMY', name: 'Bristol-Myers Squibb', type: 'stocks' },
  { symbol: 'MRNA', name: 'Moderna Inc.', type: 'stocks' },
  // Consumer
  { symbol: 'WMT', name: 'Walmart Inc.', type: 'stocks' },
  { symbol: 'HD', name: 'Home Depot Inc.', type: 'stocks' },
  { symbol: 'PG', name: 'Procter & Gamble', type: 'stocks' },
  { symbol: 'KO', name: 'Coca-Cola Company', type: 'stocks' },
  { symbol: 'PEP', name: 'PepsiCo Inc.', type: 'stocks' },
  { symbol: 'COST', name: 'Costco Wholesale', type: 'stocks' },
  { symbol: 'MCD', name: "McDonald's Corp.", type: 'stocks' },
  { symbol: 'NKE', name: 'Nike Inc.', type: 'stocks' },
  { symbol: 'SBUX', name: 'Starbucks Corp.', type: 'stocks' },
  { symbol: 'DIS', name: 'Walt Disney Co.', type: 'stocks' },
  // Industrial/Energy
  { symbol: 'XOM', name: 'Exxon Mobil Corp.', type: 'stocks' },
  { symbol: 'CVX', name: 'Chevron Corporation', type: 'stocks' },
  { symbol: 'BA', name: 'Boeing Company', type: 'stocks' },
  { symbol: 'CAT', name: 'Caterpillar Inc.', type: 'stocks' },
  { symbol: 'GE', name: 'General Electric', type: 'stocks' },
  { symbol: 'UPS', name: 'United Parcel Service', type: 'stocks' },
  { symbol: 'FDX', name: 'FedEx Corporation', type: 'stocks' },
  { symbol: 'LMT', name: 'Lockheed Martin', type: 'stocks' },
  { symbol: 'RTX', name: 'RTX Corporation', type: 'stocks' },
  { symbol: 'HON', name: 'Honeywell International', type: 'stocks' },
  // Cloud / Cybersecurity
  { symbol: 'CRWV', name: 'CoreWeave Inc.', type: 'stocks' },
  { symbol: 'CBRS', name: 'Cerberus Cyber Sentinel', type: 'stocks' },
];

// Precious Metals (using standard forex symbols)
export const METALS: Asset[] = [
  { symbol: 'XAUUSD', name: 'Gold', type: 'metals' },
  { symbol: 'XAGUSD', name: 'Silver', type: 'metals' },
  { symbol: 'XPTUSD', name: 'Platinum', type: 'metals' },
  { symbol: 'XPDUSD', name: 'Palladium', type: 'metals' },
  { symbol: 'XCUUSD', name: 'Copper', type: 'metals' },
];

// Metal aliases for search (maps common names to symbols)
export const METAL_ALIASES: Record<string, string> = {
  'gold': 'XAUUSD',
  'silver': 'XAGUSD',
  'platinum': 'XPTUSD',
  'palladium': 'XPDUSD',
  'copper': 'XCUUSD',
  'xau': 'XAUUSD',
  'xag': 'XAGUSD',
  'xpt': 'XPTUSD',
  'xpd': 'XPDUSD',
  'xcu': 'XCUUSD',
};

// Commodities
export const COMMODITIES: Asset[] = [
  { symbol: 'USOIL', name: 'US Crude Oil (WTI)', type: 'commodities' },
  { symbol: 'UKOIL', name: 'Brent Crude Oil', type: 'commodities' },
  { symbol: 'NATGAS', name: 'Natural Gas', type: 'commodities' },
  { symbol: 'WHEAT', name: 'Wheat', type: 'commodities' },
  { symbol: 'CORN', name: 'Corn', type: 'commodities' },
  { symbol: 'SOYBEAN', name: 'Soybean', type: 'commodities' },
  { symbol: 'COFFEE', name: 'Coffee', type: 'commodities' },
  { symbol: 'SUGAR', name: 'Sugar', type: 'commodities' },
  { symbol: 'COTTON', name: 'Cotton', type: 'commodities' },
  { symbol: 'COCOA', name: 'Cocoa', type: 'commodities' },
];

// Commodity aliases for search
export const COMMODITY_ALIASES: Record<string, string> = {
  'wti': 'USOIL',
  'oil': 'USOIL',
  'crude': 'USOIL',
  'brent': 'UKOIL',
  'gas': 'NATGAS',
};

// Market Indices
export const INDICES: Asset[] = [
  { symbol: 'SPX500', name: 'S&P 500', type: 'indices' },
  { symbol: 'NAS100', name: 'NASDAQ 100', type: 'indices' },
  { symbol: 'US30', name: 'Dow Jones', type: 'indices' },
  { symbol: 'RUT', name: 'Russell 2000', type: 'indices' },
  { symbol: 'VIX', name: 'Volatility Index', type: 'indices' },
  { symbol: 'UK100', name: 'UK FTSE 100', type: 'indices' },
  { symbol: 'GER40', name: 'Germany DAX 40', type: 'indices' },
  { symbol: 'FRA40', name: 'France CAC 40', type: 'indices' },
  { symbol: 'JPN225', name: 'Japan Nikkei 225', type: 'indices' },
  { symbol: 'HK50', name: 'Hong Kong 50', type: 'indices' },
  { symbol: 'AUS200', name: 'Australia 200', type: 'indices' },
];

// Index aliases for search
export const INDEX_ALIASES: Record<string, string> = {
  'spx': 'SPX500',
  's&p': 'SPX500',
  's&p500': 'SPX500',
  'sp500': 'SPX500',
  'nasdaq': 'NAS100',
  'ndx': 'NAS100',
  'dow': 'US30',
  'dji': 'US30',
  'dowjones': 'US30',
  'ftse': 'UK100',
  'dax': 'GER40',
  'nikkei': 'JPN225',
};

// Top 50 Cryptocurrencies by market cap
export const CRYPTO_ASSETS: Asset[] = [
  { symbol: 'BTC', name: 'Bitcoin', type: 'crypto' },
  { symbol: 'ETH', name: 'Ethereum', type: 'crypto' },
  { symbol: 'BNB', name: 'Binance Coin', type: 'crypto' },
  { symbol: 'SOL', name: 'Solana', type: 'crypto' },
  { symbol: 'XRP', name: 'Ripple', type: 'crypto' },
  { symbol: 'DOGE', name: 'Dogecoin', type: 'crypto' },
  { symbol: 'ADA', name: 'Cardano', type: 'crypto' },
  { symbol: 'AVAX', name: 'Avalanche', type: 'crypto' },
  { symbol: 'DOT', name: 'Polkadot', type: 'crypto' },
  { symbol: 'LINK', name: 'Chainlink', type: 'crypto' },
  { symbol: 'MATIC', name: 'Polygon', type: 'crypto' },
  { symbol: 'SHIB', name: 'Shiba Inu', type: 'crypto' },
  { symbol: 'LTC', name: 'Litecoin', type: 'crypto' },
  { symbol: 'TRX', name: 'TRON', type: 'crypto' },
  { symbol: 'BCH', name: 'Bitcoin Cash', type: 'crypto' },
  { symbol: 'NEAR', name: 'NEAR Protocol', type: 'crypto' },
  { symbol: 'UNI', name: 'Uniswap', type: 'crypto' },
  { symbol: 'APT', name: 'Aptos', type: 'crypto' },
  { symbol: 'ICP', name: 'Internet Computer', type: 'crypto' },
  { symbol: 'ARB', name: 'Arbitrum', type: 'crypto' },
  { symbol: 'OP', name: 'Optimism', type: 'crypto' },
  { symbol: 'INJ', name: 'Injective', type: 'crypto' },
  { symbol: 'SUI', name: 'Sui', type: 'crypto' },
  { symbol: 'ATOM', name: 'Cosmos', type: 'crypto' },
  { symbol: 'HBAR', name: 'Hedera', type: 'crypto' },
  { symbol: 'TON', name: 'Toncoin', type: 'crypto' },
  { symbol: 'FET', name: 'Fetch.ai', type: 'crypto' },
  { symbol: 'PEPE', name: 'Pepe', type: 'crypto' },
  { symbol: 'WIF', name: 'dogwifhat', type: 'crypto' },
  { symbol: 'RENDER', name: 'Render', type: 'crypto' },
  { symbol: 'TAO', name: 'Bittensor', type: 'crypto' },
  { symbol: 'JUP', name: 'Jupiter', type: 'crypto' },
  { symbol: 'SEI', name: 'Sei', type: 'crypto' },
  { symbol: 'TIA', name: 'Celestia', type: 'crypto' },
  { symbol: 'STX', name: 'Stacks', type: 'crypto' },
  { symbol: 'AAVE', name: 'Aave', type: 'crypto' },
  { symbol: 'FTM', name: 'Fantom', type: 'crypto' },
  { symbol: 'BONK', name: 'Bonk', type: 'crypto' },
  { symbol: 'FLOKI', name: 'Floki', type: 'crypto' },
  { symbol: 'FIL', name: 'Filecoin', type: 'crypto' },
  { symbol: 'VET', name: 'VeChain', type: 'crypto' },
  { symbol: 'ALGO', name: 'Algorand', type: 'crypto' },
  { symbol: 'MKR', name: 'Maker', type: 'crypto' },
  { symbol: 'ETC', name: 'Ethereum Classic', type: 'crypto' },
  { symbol: 'XLM', name: 'Stellar', type: 'crypto' },
  { symbol: 'THETA', name: 'Theta Network', type: 'crypto' },
  { symbol: 'XMR', name: 'Monero', type: 'crypto' },
  { symbol: 'EOS', name: 'EOS', type: 'crypto' },
  { symbol: 'RUNE', name: 'THORChain', type: 'crypto' },
  { symbol: 'GALA', name: 'Gala', type: 'crypto' },
];

// Combined list of all assets
export const ALL_ASSETS: Asset[] = [
  ...CRYPTO_ASSETS,
  ...STOCKS,
  ...METALS,
  ...COMMODITIES,
  ...INDICES,
];

// Asset lookup map for quick access
const assetMap = new Map<string, Asset>();
ALL_ASSETS.forEach(asset => {
  assetMap.set(asset.symbol.toUpperCase(), asset);
});

// Get asset type from symbol
export function getAssetType(symbol: string): AssetType {
  const asset = assetMap.get(symbol.toUpperCase());
  return asset?.type || 'crypto'; // Default to crypto for unknown symbols
}

// Get full name from symbol
export function getAssetFullName(symbol: string): string {
  const asset = assetMap.get(symbol.toUpperCase());
  return asset?.name || symbol;
}

// Get asset by symbol
export function getAsset(symbol: string): Asset | undefined {
  return assetMap.get(symbol.toUpperCase());
}

// Search assets with smart alias matching and priority ordering
// Priority: exact match > metals/commodities/stocks > indices > crypto
export function searchAssets(query: string, limit: number = 20): Asset[] {
  if (!query) return [];

  const q = query.toLowerCase().trim();
  const results: Asset[] = [];
  const seen = new Set<string>();

  // Check aliases first (metals, commodities, indices)
  const metalSymbol = METAL_ALIASES[q];
  const commoditySymbol = COMMODITY_ALIASES[q];
  const indexSymbol = INDEX_ALIASES[q];

  // Add exact alias matches first
  if (metalSymbol) {
    const asset = assetMap.get(metalSymbol);
    if (asset) {
      results.push(asset);
      seen.add(asset.symbol);
    }
  }
  if (commoditySymbol) {
    const asset = assetMap.get(commoditySymbol);
    if (asset && !seen.has(asset.symbol)) {
      results.push(asset);
      seen.add(asset.symbol);
    }
  }
  if (indexSymbol) {
    const asset = assetMap.get(indexSymbol);
    if (asset && !seen.has(asset.symbol)) {
      results.push(asset);
      seen.add(asset.symbol);
    }
  }

  // Define priority order for asset types
  const priorityOrder: AssetType[] = ['metals', 'commodities', 'stocks', 'indices', 'crypto'];

  // Search each asset type in priority order
  for (const assetType of priorityOrder) {
    const assetsOfType = ALL_ASSETS.filter(a => a.type === assetType);
    for (const asset of assetsOfType) {
      if (seen.has(asset.symbol)) continue;

      const symbolMatch = asset.symbol.toLowerCase().includes(q);
      const nameMatch = asset.name.toLowerCase().includes(q);

      if (symbolMatch || nameMatch) {
        results.push(asset);
        seen.add(asset.symbol);
      }

      if (results.length >= limit) break;
    }
    if (results.length >= limit) break;
  }

  return results.slice(0, limit);
}

// Get recent/favorite tokens for suggestions (placeholder - should come from user data)
export const SUGGESTION_TOKENS = ['HYPE', 'SOL', 'BTC', 'ETH', 'XRP'] as const;

// =====================================================
// CHALLENGES & GAMIFICATION TYPES
// =====================================================

export type ChallengeType = 'trading' | 'social' | 'tool_usage';
export type ChallengeCategory = 'streak' | 'rr' | 'consistency' | 'twitter' | 'trade_count' | 'signup' | 'first_trade' | 'profitable_trade';
export type ChallengeRewardType = 'xp' | 'elite_days' | 'badge';
export type RecurringPeriod = 'daily' | 'weekly' | 'monthly';

export interface Challenge {
  id: string;
  name: string;
  description: string | null;
  type: ChallengeType;
  category: ChallengeCategory | null;
  icon: string;
  rewardXp: number;
  rewardType: ChallengeRewardType;
  rewardEliteDays: number;
  rewardBadgeId: string | null;
  targetValue: number;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
  isRecurring: boolean;
  recurringPeriod: RecurringPeriod | null;
  maxParticipants: number | null;
  createdAt: string;
  updatedAt: string;
  // Computed fields (from joins)
  participantCount?: number;
  userJoined?: boolean;
  userProgress?: number;
}

export interface ChallengeFormData {
  name: string;
  description?: string | null;
  type: ChallengeType;
  category?: ChallengeCategory | null;
  icon?: string;
  rewardXp?: number;
  rewardType?: ChallengeRewardType;
  rewardEliteDays?: number;
  rewardBadgeId?: string | null;
  targetValue?: number;
  startDate?: string | null;
  endDate?: string | null;
  isActive?: boolean;
  isRecurring?: boolean;
  recurringPeriod?: RecurringPeriod | null;
  maxParticipants?: number | null;
}

export type UserChallengeStatus = 'active' | 'completed' | 'failed' | 'expired';

export interface UserChallenge {
  id: string;
  userId: string;
  challengeId: string;
  progress: number;
  targetValue: number;
  status: UserChallengeStatus;
  joinedAt: string;
  completedAt: string | null;
  rewardClaimed: boolean;
  createdAt: string;
  // From joins
  challenge?: Challenge;
}

// =====================================================
// BADGES TYPES
// =====================================================

export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Badge {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  imageUrl: string | null;
  rarity: BadgeRarity;
  xpCost: number;
  isActive: boolean;
  isClaimable: boolean;
  createdAt: string;
  updatedAt: string;
  // Computed fields
  userEarned?: boolean;
  earnedAt?: string | null;
}

export interface BadgeFormData {
  name: string;
  description?: string | null;
  icon?: string;
  imageUrl?: string | null;
  rarity?: BadgeRarity;
  xpCost?: number;
  isActive?: boolean;
  isClaimable?: boolean;
}

export interface UserBadge {
  id: string;
  userId: string;
  badgeId: string;
  earnedAt: string;
  isNftMinted: boolean;
  nftTokenId: string | null;
  nftTransactionHash: string | null;
  // From joins
  badge?: Badge;
}

// =====================================================
// XP & REWARDS TYPES
// =====================================================

export type XPSource =
  | 'signup'
  | 'trade_opened'
  | 'trade_profitable'
  | 'streak'
  | 'challenge'
  | 'referral'
  | 'badge_claim'
  | 'reward_claim'
  | 'admin'
  | 'social_twitter_follow'
  | 'social_twitter_share';

export interface XPTransaction {
  id: string;
  userId: string;
  amount: number;
  balanceAfter: number;
  source: XPSource;
  sourceId: string | null;
  description: string | null;
  createdAt: string;
  // From joins
  username?: string;
}

export type RewardType = 'elite_subscription' | 'badge' | 'custom';

export interface Reward {
  id: string;
  name: string;
  description: string | null;
  type: RewardType;
  xpCost: number;
  eliteDays: number | null;
  badgeId: string | null;
  isActive: boolean;
  maxClaims: number | null;
  totalClaimed: number;
  createdAt: string;
  // From joins
  badge?: Badge;
}

export interface RewardFormData {
  name: string;
  description?: string | null;
  type: RewardType;
  xpCost: number;
  eliteDays?: number | null;
  badgeId?: string | null;
  isActive?: boolean;
  maxClaims?: number | null;
}

export interface UserRewardClaim {
  id: string;
  userId: string;
  rewardId: string;
  xpSpent: number;
  claimedAt: string;
  // From joins
  reward?: Reward;
}

// =====================================================
// ADMIN TYPES
// =====================================================

export type AdminRole = 'admin' | 'super_admin';

export interface AdminUser {
  id: string;
  userId: string;
  role: AdminRole;
  createdAt: string;
  createdBy: string | null;
  // From joins
  username?: string;
  email?: string;
}

export interface AdminStats {
  totalUsers: number;
  activeUsersToday: number;
  activeUsersWeek: number;
  totalTrades: number;
  totalXpAwarded: number;
  activeChallenges: number;
  totalBadgesEarned: number;
  totalReferrals: number;
  newSignupsToday: number;
  newSignupsWeek: number;
  newSignupsMonth: number;
  totalNotesLogged: number;
  questsCompletedToday: number;
  profitableToday: number;
  lossToday: number;
  activeEliteCount: number;
  activeProCount: number;
  recentSignups: {
    id: string;
    username: string | null;
    created_at: string;
    xp: number;
    plan: string;
  }[];
  recentTrades: {
    id: string;
    token: string;
    direction: string;
    status: string;
    date_opened: string;
  }[];
}

export interface AdminUserView {
  id: string;
  username: string | null;
  email: string;
  xp: number;
  plan: PlanType;
  eliteExpiresAt: string | null;
  tradesCount: number;
  journalsCount: number;
  referralCount: number;
  createdAt: string;
  lastActiveAt: string | null;
  isAdmin: boolean;
}

// =====================================================
// SYSTEM TOKENS TYPES
// =====================================================

export interface SystemToken {
  id: string;
  symbol: string;
  name: string | null;
  iconUrl: string | null;
  coingeckoId: string | null;
  isActive: boolean;
  displayOrder: number;
  assetType: AssetType | null;
  createdAt: string;
  updatedAt: string;
}

export interface SystemTokenFormData {
  symbol: string;
  name?: string | null;
  iconUrl?: string | null;
  coingeckoId?: string | null;
  isActive?: boolean;
  displayOrder?: number;
  assetType?: AssetType | null;
}

// =====================================================
// CHALLENGE LEADERBOARD TYPES
// =====================================================

export interface ChallengeLeaderboardEntry {
  id: string;
  username: string;
  totalXp: number;
  challengesCompleted: number;
  badgesEarned: number;
  rank: number;
}

// Badge rarity colors for UI
export const BADGE_RARITY_COLORS: Record<BadgeRarity, { bg: string; border: string; text: string }> = {
  common: { bg: 'bg-slate-500/20', border: 'border-slate-500/30', text: 'text-slate-400' },
  rare: { bg: 'bg-blue-500/20', border: 'border-blue-500/30', text: 'text-blue-400' },
  epic: { bg: 'bg-purple-500/20', border: 'border-purple-500/30', text: 'text-purple-400' },
  legendary: { bg: 'bg-amber-500/20', border: 'border-amber-500/30', text: 'text-amber-400' },
};

// Challenge type icons
export const CHALLENGE_TYPE_ICONS: Record<ChallengeType, string> = {
  trading: '📈',
  social: '🐦',
  tool_usage: '🛠️',
};

// XP source labels
export const XP_SOURCE_LABELS: Record<XPSource, string> = {
  signup: 'Account Created',
  trade_opened: 'Trade Opened',
  trade_profitable: 'Profitable Trade',
  streak: 'Streak Bonus',
  challenge: 'Challenge Completed',
  referral: 'Referral Bonus',
  badge_claim: 'Badge Claimed',
  reward_claim: 'Reward Claimed',
  admin: 'Admin Adjustment',
  social_twitter_follow: 'Twitter Follow',
  social_twitter_share: 'Twitter Share',
};

// =====================================================
// EXCHANGE CONNECTION TYPES
// =====================================================

export type ExchangeSyncStatus = 'never' | 'success' | 'error';

export interface ExchangeConnection {
  id: string;
  userId: string;
  journalId: string;
  exchangeId: string;
  walletAddress: string | null;
  apiKey: string | null;      // encrypted in DB, decrypted in server context
  apiSecret: string | null;   // encrypted in DB, decrypted in server context
  apiPassphrase: string | null; // encrypted in DB, for KuCoin etc.
  displayName: string;
  isActive: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: ExchangeSyncStatus;
  lastSyncError: string | null;
  lastSyncTradeCount: number;
  totalSyncedTrades: number;
  syncFromTimestamp: number | null;
  lastKnownBalance: number | null;
  balanceUpdatedAt: string | null;
  previousDayBalance: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExchangeConnectionFormData {
  journalId?: string;
  exchangeId: string;
  walletAddress?: string;
  apiKey?: string;
  apiSecret?: string;
  apiPassphrase?: string;
  displayName: string;
}

export interface ExchangeConnectionResponse {
  connection: ExchangeConnection;
  journal: Journal;
  linkedToExisting: boolean;
}

export interface SyncResult {
  imported: number;
  skipped: number;
  updated: number;
  closed?: number;
  error?: string;
}

// ─── Trading Bots ─────────────────────────────────────────────────────────────
export type BotType = 'futures_grid' | 'spot_grid' | 'dca';
export type BotDirection = 'long' | 'short' | 'neutral';
export type BotGridMode = 'arithmetic' | 'geometric';
export type BotStatus = 'active' | 'closed';

export interface Bot {
  id: string;
  userId: string;
  journalId: string | null;
  name: string;
  token: string;
  botType: BotType;
  direction: BotDirection;
  priceLower: number | null;
  priceUpper: number | null;
  gridQuantity: number | null;
  gridMode: BotGridMode | null;
  investedAmount: number;
  leverage: number | null;
  tp: number | null;
  sl: number | null;
  startDate: string;
  endDate: string | null;
  status: BotStatus;
  pnl: number | null;
  notes: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BotFormData {
  journalId?: string | null;
  name: string;
  token: string;
  botType: BotType;
  direction: BotDirection;
  priceLower?: number | null;
  priceUpper?: number | null;
  gridQuantity?: number | null;
  gridMode?: BotGridMode | null;
  investedAmount: number;
  leverage?: number | null;
  tp?: number | null;
  sl?: number | null;
  startDate: string;
  endDate?: string | null;
  status: BotStatus;
  pnl?: number | null;
  notes?: string | null;
}

// =====================================================
// POLYMARKET TYPES
// =====================================================

export type PolymarketPositionStatus = 'open' | 'settled' | 'redeemable';

export interface PolymarketWallet {
  id: string;
  userId: string;
  walletAddress: string;
  label: string | null;
  isActive: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PolymarketWalletFormData {
  walletAddress: string;
  label?: string | null;
}

export interface PolymarketPosition {
  id: string;
  userId: string;
  walletId: string;
  conditionId: string;
  assetId: string | null;
  title: string;
  slug: string | null;
  icon: string | null;
  category: string | null;
  marketEndDate: string | null;
  outcome: string;
  outcomeIndex: number | null;
  size: number;
  avgPrice: number;
  currentPrice: number | null;
  initialValue: number | null;
  currentValue: number | null;
  cashPnl: number | null;
  percentPnl: number | null;
  status: PolymarketPositionStatus;
  redeemable: boolean;
  settledAt: string | null;
  userComment: string | null;
  tags: string[];
  totalFees: number;
  transactionHashes: string[];
  rawApiData: Record<string, unknown> | null;
  firstTradedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PolymarketPositionFormData {
  userComment?: string | null;
  tags?: string[];
}

export interface PolymarketAPIPosition {
  proxyWallet: string;
  asset: string;
  conditionId: string;
  size: string;
  avgPrice: string;
  initialValue: string;
  currentValue: string;
  cashPnl: string;
  percentPnl: string;
  title: string;
  slug: string;
  icon: string;
  outcome: string;
  outcomeIndex: number;
  endDate: string;
  redeemable: boolean;
  eventSlug?: string;
}

export interface PolymarketAPITrade {
  id: string;
  taker_order_id: string;
  market: string;
  asset_id: string;
  side: 'BUY' | 'SELL';
  size: string;
  fee_rate_bps: string;
  price: string;
  status: string;
  match_time: string;
  outcome: string;
  transaction_hash: string;
}

export interface PolymarketAPIMarket {
  title: string;
  description: string;
  category: string;
  endDate: string;
  outcomes: string[];
  outcomePrices: string[];
  volume: string;
  image: string;
  icon: string;
  conditionId: string;
}

// =====================================================
// FINANCE TYPES
// =====================================================

export type FinanceAccountType = "crypto" | "checking" | "savings" | "credit_card";
export type Currency = "USD" | "INR";
export type TransactionType = "income" | "expense" | "transfer";
export type InvestmentType = "stocks" | "mutual_funds" | "fixed_deposit" | "gold" | "loan";

export interface Account {
  id: string;
  name: string;
  type: FinanceAccountType | "personal" | "evaluation" | "funded"; // Merge with prop firm account types
  currency: Currency;
  balance: number;
  color: string;
  icon?: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  currency: Currency;
  type: TransactionType;
  category: string;
  account_id: string;
  date: string;
  notes?: string;
  tags?: string[];
  created_at: string;
  account?: Account;
}

export interface Budget {
  id: string;
  category: string;
  monthly_limit: number;
  icon: string;
  color: string;
  created_at: string;
}

export interface Investment {
  id: string;
  name: string;
  type: InvestmentType;
  symbol?: string;
  quantity?: number;
  buy_price: number;
  current_price: number;
  amount_invested: number;
  current_value: number;
  interest_rate?: number;
  maturity_date?: string;
  weight_grams?: number;
  borrower?: string;
  date: string;
  notes?: string;
  created_at: string;
}

export interface InvestmentPayment {
  id: string;
  investment_id: string;
  amount: number;
  date: string;
  notes?: string;
  created_at: string;
}

export interface FinanceTag {
  id: string;
  name: string;
  color: string;
}

export interface Transfer {
  id: string;
  from_account_id: string;
  to_account_id: string;
  from_amount: number;
  to_amount: number;
  exchange_rate?: number;
  date: string;
  notes?: string;
  created_at: string;
}

export type SubscriptionFrequency = "monthly" | "quarterly" | "yearly";

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  frequency: SubscriptionFrequency;
  billing_day: number;
  start_date: string;
  category: string;
  icon: string;
  icon_url?: string;
  color: string;
  active: boolean;
  notes?: string;
  created_at: string;
}

export const POPULAR_SUBSCRIPTIONS: { name: string; icon: string; color: string; amount: number; currency: Currency; category: string }[] = [
  { name: "Netflix", icon: "🎬", color: "#e50914", amount: 649, currency: "INR", category: "Entertainment" },
  { name: "Amazon Prime", icon: "📦", color: "#ff9900", amount: 1499, currency: "INR", category: "Entertainment" },
  { name: "Spotify", icon: "🎵", color: "#1db954", amount: 119, currency: "INR", category: "Entertainment" },
  { name: "YouTube Premium", icon: "▶️", color: "#ff0000", amount: 149, currency: "INR", category: "Entertainment" },
  { name: "Disney+ Hotstar", icon: "⭐", color: "#1a2c6b", amount: 299, currency: "INR", category: "Entertainment" },
  { name: "JioCinema", icon: "🎥", color: "#0a3d91", amount: 29, currency: "INR", category: "Entertainment" },
  { name: "Zee5", icon: "📺", color: "#8230c6", amount: 99, currency: "INR", category: "Entertainment" },
  { name: "Apple Music", icon: "🎶", color: "#fc3c44", amount: 99, currency: "INR", category: "Entertainment" },
  { name: "Apple One", icon: "🍎", color: "#333333", amount: 195, currency: "INR", category: "Entertainment" },
  { name: "Apple iCloud+", icon: "☁️", color: "#3693f3", amount: 75, currency: "INR", category: "Utilities" },
  { name: "Google One", icon: "🔵", color: "#4285f4", amount: 130, currency: "INR", category: "Utilities" },
  { name: "ChatGPT Plus", icon: "🤖", color: "#10a37f", amount: 2000, currency: "INR", category: "Utilities" },
  { name: "Claude Pro", icon: "🧠", color: "#d4a574", amount: 20, currency: "USD", category: "Utilities" },
  { name: "GitHub Copilot", icon: "🐙", color: "#333333", amount: 10, currency: "USD", category: "Utilities" },
  { name: "Notion", icon: "📝", color: "#000000", amount: 10, currency: "USD", category: "Utilities" },
  { name: "Figma", icon: "🎨", color: "#f24e1e", amount: 12, currency: "USD", category: "Utilities" },
  { name: "Swiggy One", icon: "🍕", color: "#fc8019", amount: 99, currency: "INR", category: "Food & Dining" },
  { name: "Zomato Gold", icon: "🍽️", color: "#e23744", amount: 60, currency: "INR", category: "Food & Dining" },
  { name: "Gym Membership", icon: "💪", color: "#ef4444", amount: 2000, currency: "INR", category: "Health" },
  { name: "Health Insurance", icon: "🏥", color: "#22c55e", amount: 15000, currency: "INR", category: "Health" },
  { name: "Car Insurance", icon: "🚗", color: "#3b82f6", amount: 12000, currency: "INR", category: "Transport" },
  { name: "Bike Insurance", icon: "🏍️", color: "#f59e0b", amount: 3000, currency: "INR", category: "Transport" },
  { name: "Life Insurance", icon: "🛡️", color: "#6366f1", amount: 25000, currency: "INR", category: "Health" },
  { name: "Domain Renewal", icon: "🌐", color: "#06b6d4", amount: 1000, currency: "INR", category: "Utilities" },
  { name: "VPN", icon: "🔒", color: "#8b5cf6", amount: 300, currency: "INR", category: "Utilities" },
  { name: "Cred Loan EMI", icon: "💳", color: "#000000", amount: 0, currency: "INR", category: "Other" },
];

export const CATEGORIES = [
  "Food & Dining",
  "Transport",
  "Shopping",
  "Entertainment",
  "Travel",
  "Utilities",
  "Gadgets & Tech",
  "Loan & EMI",
  "Gifts & Occasions",
  "Crypto & Wallet",
  "Insurance",
  "Home & Furniture",
  "Clothes",
  "Grooming",
  "Cash Withdraw",
  "Bills",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_META: Record<string, { icon: string; color: string }> = {
  "Food & Dining": { icon: "🍔", color: "#f97316" },
  Transport: { icon: "🚗", color: "#06b6d4" },
  Shopping: { icon: "🛍️", color: "#a855f7" },
  Entertainment: { icon: "🎬", color: "#ec4899" },
  Travel: { icon: "✈️", color: "#f43f5e" },
  Utilities: { icon: "💡", color: "#eab308" },
  "Gadgets & Tech": { icon: "📱", color: "#6366f1" },
  "Loan & EMI": { icon: "🏦", color: "#ef4444" },
  "Gifts & Occasions": { icon: "🎁", color: "#ec4899" },
  "Crypto & Wallet": { icon: "₿", color: "#f59e0b" },
  Insurance: { icon: "🛡️", color: "#06b6d4" },
  "Home & Furniture": { icon: "🛋️", color: "#8b5cf6" },
  Clothes: { icon: "👕", color: "#8b5cf6" },
  Grooming: { icon: "💈", color: "#0ea5e9" },
  "Cash Withdraw": { icon: "💵", color: "#22c55e" },
  Bills: { icon: "🧾", color: "#f59e0b" },
  Other: { icon: "📦", color: "#64748b" },
};

export const INVESTMENT_TYPE_META: Record<
  InvestmentType,
  { label: string; color: string; icon: string }
> = {
  stocks: { label: "Stocks", color: "#6366f1", icon: "📈" },
  mutual_funds: { label: "Mutual Funds", color: "#22c55e", icon: "📊" },
  fixed_deposit: { label: "Fixed Deposit", color: "#f59e0b", icon: "🏦" },
  gold: { label: "Gold", color: "#eab308", icon: "🪙" },
  loan: { label: "Loan", color: "#f97316", icon: "🤝" },
};
