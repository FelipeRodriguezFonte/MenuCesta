import { DEFAULT_SELECTED_SUPERMARKET_IDS, DEFAULT_SUPERMARKETS } from '../data/supermarkets';
import type {
  AIConfig,
  AppState,
  ManualShoppingItemInput,
  MealSlot,
  PlannerConfig,
  Supermarket,
} from '../types';
import { createDefaultSlots, generateMealPlan, normalizeConfig } from './plannerEngine';

export const STORAGE_KEY = 'menucesta_state_v1';
export const CURRENT_VERSION = 1;

export function createInitialState(): AppState {
  const config: PlannerConfig = {
    defaultServings: 4,
    servingsByMealType: {},
    budgetEur: 85,
    daysCount: 7,
    includeBreakfast: false,
    includeLunch: true,
    includeDinner: true,
    defaultStyles: ['equilibrado'],
    selectedSupermarketIds: [...DEFAULT_SELECTED_SUPERMARKET_IDS],
    strategy: 'cheapest',
    notes: '',
  };

  const supermarkets = DEFAULT_SUPERMARKETS.map((m) => ({ ...m }));
  const generated = generateMealPlan({
    config,
    currentSlots: createDefaultSlots(config),
    supermarkets,
    seed: 7,
  });

  return {
    version: CURRENT_VERSION,
    config,
    supermarkets,
    slots: generated.slots,
    customPrices: {},
    itemStates: {},
    manualItems: [],
    aiShoppingItems: null,
    aiConfig: {
      provider: 'local',
      apiKey: '',
      model: 'gemini-2.5-flash',
    },
    lastGeneratedAt: new Date().toISOString(),
  };
}

function sanitizeSupermarkets(raw: unknown): Supermarket[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SUPERMARKETS.map((m) => ({ ...m }));
  }

  const seen = new Set<string>();
  const valid: Supermarket[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<Supermarket>;
    if (typeof s.id !== 'string' || !s.id.trim() || seen.has(s.id)) continue;
    if (typeof s.name !== 'string' || !s.name.trim()) continue;
    seen.add(s.id);
    valid.push({
      id: s.id.trim(),
      name: s.name.trim().slice(0, 40),
      color: typeof s.color === 'string' && s.color.trim() ? s.color : '#1b6b45',
      priceFactor:
        typeof s.priceFactor === 'number' && Number.isFinite(s.priceFactor) && s.priceFactor > 0
          ? s.priceFactor
          : 1,
      aisleFactors:
        s.aisleFactors && typeof s.aisleFactors === 'object' ? s.aisleFactors : {},
      isCustom: Boolean(s.isCustom),
    });
  }

  return valid.length > 0 ? valid : DEFAULT_SUPERMARKETS.map((m) => ({ ...m }));
}

function sanitizeCustomPrices(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      result[k] = Math.round(v * 100) / 100;
    }
  }
  return result;
}

function sanitizeManualItems(raw: unknown, fallbackMarketId: string): ManualShoppingItemInput[] {
  if (!Array.isArray(raw)) return [];
  const items: ManualShoppingItemInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const m = entry as Partial<ManualShoppingItemInput>;
    if (typeof m.id !== 'string' || typeof m.name !== 'string' || !m.name.trim()) continue;
    items.push({
      id: m.id,
      name: m.name.trim().slice(0, 80),
      aisle: m.aisle ?? 'Varios',
      supermarketId: typeof m.supermarketId === 'string' ? m.supermarketId : fallbackMarketId,
      packsToBuy:
        typeof m.packsToBuy === 'number' && Number.isFinite(m.packsToBuy) && m.packsToBuy >= 1
          ? Math.round(m.packsToBuy)
          : 1,
      unitPackPrice:
        typeof m.unitPackPrice === 'number' && Number.isFinite(m.unitPackPrice) && m.unitPackPrice >= 0
          ? Math.round(m.unitPackPrice * 100) / 100
          : 0,
      checked: Boolean(m.checked),
      inPantry: Boolean(m.inPantry),
    });
  }
  return items;
}

function sanitizeAIConfig(raw: unknown): AIConfig {
  if (!raw || typeof raw !== 'object') {
    return { provider: 'local', apiKey: '', model: 'gemini-2.5-flash' };
  }
  const c = raw as Partial<AIConfig>;
  const provider =
    c.provider === 'gemini' || c.provider === 'openai' || c.provider === 'local'
      ? c.provider
      : 'local';
  return {
    provider,
    apiKey: typeof c.apiKey === 'string' ? c.apiKey : '',
    model: typeof c.model === 'string' && c.model.trim() ? c.model.trim() : 'gemini-2.5-flash',
  };
}

export function hydrateStateFromRaw(rawJson: string | null): AppState {
  if (!rawJson) return createInitialState();

  try {
    const parsed = JSON.parse(rawJson) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') {
      return createInitialState();
    }

    const supermarkets = sanitizeSupermarkets(parsed.supermarkets);
    const validMarketIds = new Set(supermarkets.map((m) => m.id));
    const normalizedConfig = normalizeConfig(parsed.config);

    // Ensure at least one valid selected supermarket
    const validSelected = normalizedConfig.selectedSupermarketIds.filter((id) =>
      validMarketIds.has(id)
    );
    normalizedConfig.selectedSupermarketIds =
      validSelected.length > 0
        ? validSelected
        : [
            supermarkets.find((m) => m.id === 'mercadona')?.id ?? supermarkets[0].id,
          ];

    const rawSlots = Array.isArray(parsed.slots) ? (parsed.slots as MealSlot[]) : [];
    const slots = createDefaultSlots(normalizedConfig, rawSlots);

    return {
      version: CURRENT_VERSION,
      config: normalizedConfig,
      supermarkets,
      slots,
      customPrices: sanitizeCustomPrices(parsed.customPrices),
      itemStates:
        parsed.itemStates && typeof parsed.itemStates === 'object' ? parsed.itemStates : {},
      manualItems: sanitizeManualItems(
        parsed.manualItems,
        normalizedConfig.selectedSupermarketIds[0]
      ),
      aiShoppingItems: Array.isArray(parsed.aiShoppingItems) ? parsed.aiShoppingItems : null,
      aiConfig: sanitizeAIConfig(parsed.aiConfig),
      lastGeneratedAt: typeof parsed.lastGeneratedAt === 'string' ? parsed.lastGeneratedAt : null,
    };
  } catch {
    return createInitialState();
  }
}

export function loadAppState(): AppState {
  try {
    return hydrateStateFromRaw(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
