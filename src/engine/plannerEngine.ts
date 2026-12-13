import { INGREDIENT_BY_ID } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import type {
  BudgetAudit,
  GlobalStyleTag,
  ItemStateOverride,
  ManualShoppingItemInput,
  MealSlot,
  MealStyle,
  MealType,
  PlannerConfig,
  Recipe,
  ShoppingItem,
  Supermarket,
} from '../types';
import { getIngredientPackPrice, roundMoney } from './pricing';
import {
  buildShoppingList,
  clampServings,
  getEffectiveServingsForSlot,
  resolveActiveSupermarkets,
} from './shoppingListEngine';

const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(
  RECIPES.map((r) => [r.id, r])
);

export function getDayLabel(dayIndex: number): string {
  const base = DAY_NAMES[dayIndex % 7];
  const week = Math.floor(dayIndex / 7) + 1;
  return week === 1 ? base : `${base} (S${week})`;
}

export function clampDaysCount(days: number | null | undefined): number {
  if (typeof days !== 'number' || !Number.isFinite(days)) return 7;
  return Math.min(14, Math.max(1, Math.round(days)));
}

const CANONICAL_GLOBAL_TAGS: GlobalStyleTag[] = [
  'equilibrado',
  'saludable',
  'rapida',
  'con_tiempo',
];
const CANONICAL_MEAL_STYLES: MealStyle[] = ['saludable', 'rapida', 'con_tiempo'];

export function normalizeMealStyles(raw: unknown): MealStyle[] | null {
  if (!Array.isArray(raw)) return null;
  const set = new Set<MealStyle>();
  for (const item of raw) {
    if (item === 'saludable' || item === 'rapida' || item === 'con_tiempo') {
      set.add(item);
    }
  }
  if (set.size === 0) return null;
  return CANONICAL_MEAL_STYLES.filter((s) => set.has(s));
}

export function normalizeGlobalStyleTags(
  rawStyles: unknown,
  legacyStyle?: unknown
): GlobalStyleTag[] {
  const set = new Set<GlobalStyleTag>();

  if (Array.isArray(rawStyles)) {
    for (const item of rawStyles) {
      if (
        item === 'equilibrado' ||
        item === 'saludable' ||
        item === 'rapida' ||
        item === 'con_tiempo'
      ) {
        set.add(item);
      } else if (item === 'mixto') {
        set.add('equilibrado');
      }
    }
  }

  if (set.size === 0 && typeof legacyStyle === 'string') {
    if (legacyStyle === 'mixto' || legacyStyle === 'equilibrado') {
      set.add('equilibrado');
    } else if (
      legacyStyle === 'saludable' ||
      legacyStyle === 'rapida' ||
      legacyStyle === 'con_tiempo'
    ) {
      set.add(legacyStyle);
    }
  }

  if (set.size === 0) {
    return ['equilibrado'];
  }

  return CANONICAL_GLOBAL_TAGS.filter((t) => set.has(t));
}

export function normalizeConfig(
  raw: (Partial<PlannerConfig> & { defaultStyle?: unknown }) | undefined
): PlannerConfig {
  const defaultServings = clampServings(raw?.defaultServings, 4);
  const budgetEur =
    typeof raw?.budgetEur === 'number' && Number.isFinite(raw.budgetEur) && raw.budgetEur >= 0
      ? roundMoney(Math.min(2000, raw.budgetEur))
      : 85;
  const daysCount = clampDaysCount(raw?.daysCount);
  let includeLunch = raw?.includeLunch ?? true;
  let includeDinner = raw?.includeDinner ?? true;
  if (!includeLunch && !includeDinner) {
    includeLunch = true;
  }

  const defaultStyles = normalizeGlobalStyleTags(raw?.defaultStyles, raw?.defaultStyle);

  const strategy = raw?.strategy === 'convenient' ? 'convenient' : 'cheapest';
  const selectedSupermarketIds = Array.isArray(raw?.selectedSupermarketIds)
    ? raw.selectedSupermarketIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : ['mercadona', 'lidl'];

  return {
    defaultServings,
    budgetEur,
    daysCount,
    includeLunch,
    includeDinner,
    defaultStyles,
    selectedSupermarketIds,
    strategy,
    notes: typeof raw?.notes === 'string' ? raw.notes.slice(0, 300) : '',
  };
}

export function createDefaultSlots(
  rawConfig: PlannerConfig,
  existingSlots: MealSlot[] = []
): MealSlot[] {
  const config = normalizeConfig(rawConfig);
  const existingByKey = new Map<string, MealSlot & { styleOverride?: unknown }>();
  for (const s of existingSlots) {
    existingByKey.set(`${s.dayIndex}_${s.mealType}`, s as MealSlot & { styleOverride?: unknown });
  }

  const mealTypes: MealType[] = [];
  if (config.includeLunch) mealTypes.push('lunch');
  if (config.includeDinner) mealTypes.push('dinner');

  const slots: MealSlot[] = [];
  for (let dayIndex = 0; dayIndex < config.daysCount; dayIndex += 1) {
    const dayLabel = getDayLabel(dayIndex);
    for (const mealType of mealTypes) {
      const key = `${dayIndex}_${mealType}`;
      const prev = existingByKey.get(key);
      if (prev) {
        const migratedOverrides =
          normalizeMealStyles(prev.styleOverrides) ??
          (typeof prev.styleOverride === 'string'
            ? normalizeMealStyles([prev.styleOverride])
            : null);

        const { styleOverride: _legacy, ...rest } = prev;
        slots.push({
          ...rest,
          id: `${dayIndex}_${mealType}`,
          dayIndex,
          dayLabel,
          mealType,
          styleOverrides: migratedOverrides,
        });
      } else {
        slots.push({
          id: `${dayIndex}_${mealType}`,
          dayIndex,
          dayLabel,
          mealType,
          enabled: true,
          servingsOverride: null,
          styleOverrides: null,
          locked: false,
          recipeId: null,
        });
      }
    }
  }

  return slots;
}

export function getEffectiveServings(slot: MealSlot, config: PlannerConfig): number {
  return getEffectiveServingsForSlot(slot, config);
}

export function getEffectiveStyles(slot: MealSlot, config: PlannerConfig): MealStyle[] {
  const override = normalizeMealStyles(slot.styleOverrides);
  if (override && override.length > 0) {
    return override;
  }

  const tags = normalizeGlobalStyleTags(config.defaultStyles);
  const hasEquilibrado = tags.includes('equilibrado');
  const hasSaludable = tags.includes('saludable');
  const hasRapida = tags.includes('rapida');
  const hasConTiempo = tags.includes('con_tiempo');
  const isWeekend = slot.dayIndex % 7 >= 5;

  if (tags.length === 1 && hasEquilibrado) {
    if (isWeekend) {
      return [slot.mealType === 'lunch' ? 'con_tiempo' : 'saludable'];
    }
    return [slot.mealType === 'lunch' ? 'saludable' : 'rapida'];
  }

  // Contradictory rapida + con_tiempo combined: weekend lunch gets con_tiempo, rest rapida
  if (hasRapida && hasConTiempo) {
    const base: MealStyle = isWeekend && slot.mealType === 'lunch' ? 'con_tiempo' : 'rapida';
    return hasSaludable ? ['saludable', base] : [base];
  }

  if (hasEquilibrado && hasRapida) {
    if (hasSaludable) return ['saludable', 'rapida'];
    const addHealthy = slot.mealType === 'lunch' || slot.dayIndex % 2 === 0;
    return addHealthy ? ['saludable', 'rapida'] : ['rapida'];
  }

  if (hasEquilibrado && hasSaludable) {
    if (!isWeekend && slot.mealType === 'dinner') return ['saludable', 'rapida'];
    if (isWeekend && slot.mealType === 'lunch') return ['saludable', 'con_tiempo'];
    return ['saludable'];
  }

  if (hasEquilibrado && hasConTiempo) {
    if (hasSaludable) return ['saludable', 'con_tiempo'];
    const addHealthy = slot.dayIndex % 2 === 0 || slot.mealType === 'dinner';
    return addHealthy ? ['saludable', 'con_tiempo'] : ['con_tiempo'];
  }

  const explicit = CANONICAL_MEAL_STYLES.filter((s) => tags.includes(s));
  return explicit.length > 0 ? explicit : ['saludable'];
}

export function getEffectiveStyle(slot: MealSlot, config: PlannerConfig): MealStyle {
  return getEffectiveStyles(slot, config)[0];
}

export function estimateRecipeCostForServings(
  recipe: Recipe,
  servings: number,
  activeMarkets: Supermarket[],
  customPrices: Record<string, number> = {}
): number {
  const safeServings = clampServings(servings, 4);
  let total = 0;

  for (const line of recipe.ingredients) {
    const ing = INGREDIENT_BY_ID[line.ingredientId];
    if (!ing) continue;

    let minPackPrice = ing.basePricePerPack;
    if (activeMarkets.length > 0) {
      minPackPrice = Math.min(
        ...activeMarkets.map((m) => getIngredientPackPrice(ing, m, customPrices))
      );
    } else if (typeof customPrices[ing.id] === 'number' && customPrices[ing.id] >= 0) {
      minPackPrice = customPrices[ing.id];
    }

    const needed = Math.max(0, line.amountPerServing) * safeServings;
    total += (needed / ing.packSize) * minPackPrice;
  }

  return roundMoney(total);
}

function deterministicHash(input: string, seed: number): number {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export interface GeneratedPlanResult {
  slots: MealSlot[];
  items: ShoppingItem[];
  audit: BudgetAudit;
}

export function generateMealPlan(params: {
  config: PlannerConfig;
  currentSlots?: MealSlot[];
  supermarkets: Supermarket[];
  customPrices?: Record<string, number>;
  itemStates?: Record<string, ItemStateOverride>;
  manualItems?: ManualShoppingItemInput[];
  seed?: number;
}): GeneratedPlanResult {
  const config = normalizeConfig(params.config);
  const baseSlots = createDefaultSlots(config, params.currentSlots ?? []);
  const activeMarkets = resolveActiveSupermarkets(
    params.supermarkets,
    config.selectedSupermarketIds
  );
  const customPrices = params.customPrices ?? {};
  const itemStates = params.itemStates ?? {};
  const manualItems = params.manualItems ?? [];
  const seed = params.seed ?? 1;

  const usedRecipeIds = new Set<string>();
  const proteinGroupsByDay = new Map<number, Set<string>>();

  // Pre-register locked slots so we don't duplicate their recipes or proteins unnecessarily
  for (const slot of baseSlots) {
    if (slot.enabled && slot.locked && slot.recipeId && RECIPE_BY_ID[slot.recipeId]) {
      usedRecipeIds.add(slot.recipeId);
      const set = proteinGroupsByDay.get(slot.dayIndex) ?? new Set<string>();
      set.add(RECIPE_BY_ID[slot.recipeId].proteinGroup);
      proteinGroupsByDay.set(slot.dayIndex, set);
    }
  }

  const ingredientUsageCount = new Map<string, number>();
  for (const slot of baseSlots) {
    if (slot.enabled && slot.locked && slot.recipeId && RECIPE_BY_ID[slot.recipeId]) {
      for (const ing of RECIPE_BY_ID[slot.recipeId].ingredients) {
        ingredientUsageCount.set(
          ing.ingredientId,
          (ingredientUsageCount.get(ing.ingredientId) ?? 0) + 1
        );
      }
    }
  }

  const assignedSlots: MealSlot[] = baseSlots.map((slot) => {
    if (!slot.enabled || slot.locked) {
      return slot;
    }

    const requiredStyles = getEffectiveStyles(slot, config);
    const effectiveServings = getEffectiveServings(slot, config);

    let candidates = RECIPES.filter(
      (r) =>
        r.mealTypes.includes(slot.mealType) &&
        requiredStyles.every((st) => r.styles.includes(st))
    );
    if (candidates.length === 0) {
      candidates = RECIPES.filter(
        (r) =>
          r.mealTypes.includes(slot.mealType) &&
          requiredStyles.some((st) => r.styles.includes(st))
      );
    }
    if (candidates.length === 0) {
      candidates = RECIPES.filter((r) => r.mealTypes.includes(slot.mealType));
    }

    const dayProteins = proteinGroupsByDay.get(slot.dayIndex) ?? new Set<string>();

    // Prefer unused recipes; allow reuse only if daysCount > catalog size
    const freshCandidates = candidates.filter((r) => !usedRecipeIds.has(r.id));
    const pool = freshCandidates.length > 0 ? freshCandidates : candidates;

    const scored = pool.map((recipe) => {
      const estCost = estimateRecipeCostForServings(
        recipe,
        effectiveServings,
        activeMarkets,
        customPrices
      );
      const proteinPenalty = dayProteins.has(recipe.proteinGroup) ? 35 : 0;
      const sharedBonus = recipe.ingredients.reduce(
        (acc, line) => acc + Math.min(3, ingredientUsageCount.get(line.ingredientId) ?? 0) * 1.4,
        0
      );
      const jitter = (deterministicHash(`${slot.id}:${recipe.id}`, seed) % 100) / 25;
      // Lower score is better
      const score = estCost * 0.7 + proteinPenalty - sharedBonus + jitter;
      return { recipe, score };
    });

    scored.sort((a, b) => a.score - b.score);
    const chosen = scored[0]?.recipe ?? null;

    if (chosen) {
      usedRecipeIds.add(chosen.id);
      dayProteins.add(chosen.proteinGroup);
      proteinGroupsByDay.set(slot.dayIndex, dayProteins);
      for (const line of chosen.ingredients) {
        ingredientUsageCount.set(
          line.ingredientId,
          (ingredientUsageCount.get(line.ingredientId) ?? 0) + 1
        );
      }
    }

    return {
      ...slot,
      recipeId: chosen ? chosen.id : null,
      customMeal: undefined,
    };
  });

  // Budget optimization loop (up to 20 iterations)
  let currentList = buildShoppingList({
    slots: assignedSlots,
    config,
    supermarkets: params.supermarkets,
    customPrices,
    itemStates,
    manualItems,
  });

  const workingSlots = [...assignedSlots];
  const maxIterations = 20;

  for (let iter = 0; iter < maxIterations; iter += 1) {
    if (currentList.audit.payablePackTotal <= config.budgetEur) {
      break;
    }

    // Find unlocked enabled slots ordered by estimated recipe cost descending
    const unlockedIndices = workingSlots
      .map((s, idx) => ({ slot: s, idx }))
      .filter(({ slot }) => slot.enabled && !slot.locked && slot.recipeId && RECIPE_BY_ID[slot.recipeId])
      .map(({ slot, idx }) => {
        const recipe = RECIPE_BY_ID[slot.recipeId!]!;
        const cost = estimateRecipeCostForServings(
          recipe,
          getEffectiveServings(slot, config),
          activeMarkets,
          customPrices
        );
        return { slot, idx, cost };
      })
      .sort((a, b) => b.cost - a.cost);

    let improved = false;

    for (const target of unlockedIndices.slice(0, 6)) {
      const slot = target.slot;
      const requiredStyles = getEffectiveStyles(slot, config);
      const allowFlexibleStyle =
        (!slot.styleOverrides || slot.styleOverrides.length === 0) &&
        config.defaultStyles.length === 1 &&
        config.defaultStyles[0] === 'equilibrado';

      const currentIds = new Set(
        workingSlots
          .filter((s) => s.id !== slot.id && s.enabled && s.recipeId)
          .map((s) => s.recipeId as string)
      );

      let substitutes = RECIPES.filter(
        (r) =>
          r.id !== slot.recipeId &&
          r.mealTypes.includes(slot.mealType) &&
          requiredStyles.every((st) => r.styles.includes(st)) &&
          !currentIds.has(r.id)
      );

      if (substitutes.length === 0 && allowFlexibleStyle) {
        substitutes = RECIPES.filter(
          (r) =>
            r.id !== slot.recipeId &&
            r.mealTypes.includes(slot.mealType) &&
            !currentIds.has(r.id)
        );
      }

      // Sort substitutes by cheapest estimated cost first
      const servings = getEffectiveServings(slot, config);
      substitutes.sort(
        (a, b) =>
          estimateRecipeCostForServings(a, servings, activeMarkets, customPrices) -
          estimateRecipeCostForServings(b, servings, activeMarkets, customPrices)
      );

      let bestSub: Recipe | null = null;
      let bestList = currentList;

      for (const candidate of substitutes.slice(0, 8)) {
        const candidateSlots = [...workingSlots];
        candidateSlots[target.idx] = { ...slot, recipeId: candidate.id };
        const candidateList = buildShoppingList({
          slots: candidateSlots,
          config,
          supermarkets: params.supermarkets,
          customPrices,
          itemStates,
          manualItems,
        });

        if (candidateList.audit.payablePackTotal < bestList.audit.payablePackTotal - 0.05) {
          bestList = candidateList;
          bestSub = candidate;
        }
      }

      if (bestSub) {
        workingSlots[target.idx] = { ...slot, recipeId: bestSub.id };
        currentList = bestList;
        improved = true;
        break;
      }
    }

    if (!improved) {
      break;
    }
  }

  return {
    slots: workingSlots,
    items: currentList.items,
    audit: currentList.audit,
  };
}

export function swapSlotRecipe(params: {
  slotId: string;
  slots: MealSlot[];
  config: PlannerConfig;
  supermarkets: Supermarket[];
  customPrices?: Record<string, number>;
}): MealSlot[] {
  const config = normalizeConfig(params.config);
  const { slotId, slots, supermarkets, customPrices = {} } = params;
  const targetIdx = slots.findIndex((s) => s.id === slotId);
  if (targetIdx === -1) return slots;

  const target = slots[targetIdx];
  const requiredStyles = getEffectiveStyles(target, config);
  const activeMarkets = resolveActiveSupermarkets(supermarkets, config.selectedSupermarketIds);

  const usedOtherIds = new Set(
    slots
      .filter((s) => s.id !== slotId && s.enabled && s.recipeId)
      .map((s) => s.recipeId as string)
  );

  let pool = RECIPES.filter(
    (r) =>
      r.id !== target.recipeId &&
      r.mealTypes.includes(target.mealType) &&
      requiredStyles.every((st) => r.styles.includes(st)) &&
      !usedOtherIds.has(r.id)
  );

  if (pool.length === 0) {
    pool = RECIPES.filter(
      (r) =>
        r.id !== target.recipeId &&
        r.mealTypes.includes(target.mealType) &&
        requiredStyles.every((st) => r.styles.includes(st))
    );
  }

  if (pool.length === 0) {
    pool = RECIPES.filter(
      (r) =>
        r.id !== target.recipeId &&
        r.mealTypes.includes(target.mealType) &&
        requiredStyles.some((st) => r.styles.includes(st))
    );
  }

  if (pool.length === 0) {
    pool = RECIPES.filter((r) => r.id !== target.recipeId && r.mealTypes.includes(target.mealType));
  }

  if (pool.length === 0) return slots;

  const servings = getEffectiveServings(target, config);
  // Rotate deterministically based on current recipeId so repeated clicks cycle cleanly
  const currentPos = Math.max(
    0,
    pool.findIndex((r) => r.id > (target.recipeId ?? ''))
  );
  const rotated = [...pool.slice(currentPos), ...pool.slice(0, currentPos)];
  // Prefer affordable options if close to budget
  const chosen =
    rotated.find(
      (r) =>
        estimateRecipeCostForServings(r, servings, activeMarkets, customPrices) <=
        Math.max(4, config.budgetEur / Math.max(1, slots.filter((s) => s.enabled).length) * 1.4)
    ) ?? rotated[0];

  const next = [...slots];
  next[targetIdx] = {
    ...target,
    recipeId: chosen.id,
    customMeal: undefined,
  };
  return next;
}
