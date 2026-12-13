import { INGREDIENT_BY_ID } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import type {
  Aisle,
  BudgetAudit,
  IngredientCatalogItem,
  ItemStateOverride,
  ManualShoppingItemInput,
  MealSlot,
  MealType,
  PlannerConfig,
  Recipe,
  ShoppingItem,
  Supermarket,
} from '../types';
import {
  chooseSupermarketForIngredient,
  computeAisleWinnerMap,
  getIngredientPackPrice,
  roundMoney,
} from './pricing';

const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export const AISLE_ORDER: Aisle[] = [
  'Frutería',
  'Carnicería',
  'Pescadería',
  'Lácteos y huevos',
  'Panadería',
  'Despensa',
  'Congelados',
  'Varios',
];

export function clampServings(value: number | null | undefined, fallback = 4): number {
  const base = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  if (!Number.isFinite(base) || base < 1) return 1;
  return Math.min(20, Math.max(1, base));
}

export function getDefaultServingsForMealType(
  mealType: MealType,
  config: PlannerConfig
): number {
  const defaultServings = clampServings(config.defaultServings, 4);
  const byType = config.servingsByMealType?.[mealType];
  if (typeof byType === 'number' && Number.isFinite(byType) && byType >= 1) {
    return clampServings(byType, defaultServings);
  }
  return defaultServings;
}

export function getEffectiveServingsForSlot(slot: MealSlot, config: PlannerConfig): number {
  const turnDefault = getDefaultServingsForMealType(slot.mealType, config);
  if (slot.servingsOverride === null || slot.servingsOverride === undefined) {
    return turnDefault;
  }
  return clampServings(slot.servingsOverride, turnDefault);
}

export function formatDefaultServingsSummary(config: PlannerConfig): string {
  const active: Array<{ type: MealType; icon: string; count: number }> = [];
  if (config.includeBreakfast) {
    active.push({
      type: 'breakfast',
      icon: '☕',
      count: getDefaultServingsForMealType('breakfast', config),
    });
  }
  if (config.includeLunch) {
    active.push({
      type: 'lunch',
      icon: '☀️',
      count: getDefaultServingsForMealType('lunch', config),
    });
  }
  if (config.includeDinner) {
    active.push({
      type: 'dinner',
      icon: '🌙',
      count: getDefaultServingsForMealType('dinner', config),
    });
  }

  if (active.length === 0) {
    return `${clampServings(config.defaultServings, 4)} pers.`;
  }

  const first = active[0].count;
  if (active.every((a) => a.count === first)) {
    return `${first} pers.`;
  }

  return active.map((a) => `${a.icon}${a.count}`).join(' · ');
}

export function resolveActiveSupermarkets(
  allSupermarkets: Supermarket[],
  selectedIds: string[]
): Supermarket[] {
  const byId = new Map(allSupermarkets.map((s) => [s.id, s]));
  const selected = selectedIds
    .map((id) => byId.get(id))
    .filter((s): s is Supermarket => Boolean(s));

  if (selected.length > 0) return selected;
  return allSupermarkets.length > 0 ? [allSupermarkets[0]] : [];
}

export interface ShoppingListResult {
  items: ShoppingItem[];
  audit: BudgetAudit;
}

export function buildShoppingList(params: {
  slots: MealSlot[];
  config: PlannerConfig;
  supermarkets: Supermarket[];
  customPrices?: Record<string, number>;
  itemStates?: Record<string, ItemStateOverride>;
  manualItems?: ManualShoppingItemInput[];
  aiShoppingItems?: ShoppingItem[] | null;
}): ShoppingListResult {
  const {
    slots,
    config,
    supermarkets,
    customPrices = {},
    itemStates = {},
    manualItems = [],
    aiShoppingItems = null,
  } = params;

  const activeMarkets = resolveActiveSupermarkets(supermarkets, config.selectedSupermarketIds);
  const fallbackMarket = activeMarkets[0];
  const activeMarketIds = new Set(activeMarkets.map((m) => m.id));

  const targetBudget =
    typeof config.budgetEur === 'number' && Number.isFinite(config.budgetEur) && config.budgetEur >= 0
      ? roundMoney(config.budgetEur)
      : 0;

  let unscheduledSlots = 0;

  // Step 1 (Rule #1): Aggregate & deduplicate all ingredients FIRST by ingredientId
  // Sort slots chronologically first so usedInMeals order is deterministic regardless of input slot order.
  const mealRank: Record<string, number> = { breakfast: 0, lunch: 1, dinner: 2 };
  const orderedSlots = [...slots].sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    return (mealRank[a.mealType] ?? 9) - (mealRank[b.mealType] ?? 9);
  });

  const aggregated = new Map<
    string,
    {
      ingredient: IngredientCatalogItem;
      neededAmount: number;
      usedInMeals: string[];
    }
  >();

  for (const slot of orderedSlots) {
    if (!slot.enabled) continue;
    const servings = getEffectiveServingsForSlot(slot, config);

    if (slot.recipeId && RECIPE_BY_ID[slot.recipeId]) {
      const recipe = RECIPE_BY_ID[slot.recipeId];
      const mealTypeText =
        slot.mealType === 'breakfast'
          ? 'Desayuno'
          : slot.mealType === 'lunch'
          ? 'Comida'
          : 'Cena';
      const mealTag = `${slot.dayLabel} (${mealTypeText} · ${servings}p): ${recipe.name}`;

      for (const line of recipe.ingredients) {
        const ingredient = INGREDIENT_BY_ID[line.ingredientId];
        if (!ingredient) continue;
        const qty = Math.max(0, line.amountPerServing) * servings;
        const existing = aggregated.get(ingredient.id);
        if (existing) {
          existing.neededAmount += qty;
          if (!existing.usedInMeals.includes(mealTag)) {
            existing.usedInMeals.push(mealTag);
          }
        } else {
          aggregated.set(ingredient.id, {
            ingredient,
            neededAmount: qty,
            usedInMeals: [mealTag],
          });
        }
      }
    } else if (!slot.customMeal) {
      unscheduledSlots += 1;
    }
  }

  // Step 2: Determine supermarket assignment (cheapest vs convenient) deterministically
  const items: ShoppingItem[] = [];

  if (aiShoppingItems && aiShoppingItems.length > 0 && aggregated.size === 0) {
    // When using AI-generated custom meals, normalize supermarketId & persistent state
    for (const rawItem of aiShoppingItems) {
      const stateKey = rawItem.ingredientId || rawItem.id;
      const saved = itemStates[stateKey];
      const resolvedMarketId =
        fallbackMarket && !activeMarketIds.has(rawItem.supermarketId)
          ? fallbackMarket.id
          : rawItem.supermarketId;

      items.push({
        ...rawItem,
        supermarketId: resolvedMarketId,
        checked: saved?.checked ?? rawItem.checked,
        inPantry: saved?.inPantry ?? rawItem.inPantry,
      });
    }
  } else {
    const neededIngredientItems = Array.from(aggregated.values()).map((entry) => entry.ingredient);
    const aisleWinnerMap =
      activeMarkets.length > 0
        ? computeAisleWinnerMap(neededIngredientItems, activeMarkets, customPrices)
        : {};

    // Step 3: Compute packsToBuy, prices, and merge user state
    for (const entry of aggregated.values()) {
      const { ingredient, neededAmount, usedInMeals } = entry;
      const chosenMarket = fallbackMarket
        ? chooseSupermarketForIngredient(
            ingredient,
            activeMarkets,
            config.strategy,
            aisleWinnerMap,
            customPrices
          )
        : {
            id: 'general',
            name: 'Supermercado',
            color: '#1b6b45',
            priceFactor: 1,
            aisleFactors: {},
          };

      const unitPackPrice = fallbackMarket
        ? getIngredientPackPrice(ingredient, chosenMarket, customPrices)
        : roundMoney(ingredient.basePricePerPack);

      const safeNeeded = Math.round(neededAmount * 10) / 10;
      const packsToBuy = Math.max(1, Math.ceil(safeNeeded / ingredient.packSize));
      const estimatedPackCost = roundMoney(packsToBuy * unitPackPrice);
      const proportionalRatio = safeNeeded / ingredient.packSize;
      const estimatedUsedCost = roundMoney(proportionalRatio * unitPackPrice);

      const saved = itemStates[ingredient.id];
      items.push({
        id: `ing_${ingredient.id}`,
        ingredientId: ingredient.id,
        name: ingredient.name,
        aisle: ingredient.aisle,
        supermarketId: chosenMarket.id,
        neededAmount: safeNeeded,
        unit: ingredient.unit,
        packsToBuy,
        packLabel: ingredient.packLabel,
        unitPackPrice,
        estimatedPackCost,
        estimatedUsedCost,
        usedInMeals,
        checked: Boolean(saved?.checked),
        inPantry: Boolean(saved?.inPantry),
      });
    }

    // If there are AI custom items alongside catalog recipes (hybrid), append AI-only items
    if (aiShoppingItems && aiShoppingItems.length > 0) {
      for (const rawItem of aiShoppingItems) {
        const stateKey = rawItem.ingredientId || rawItem.id;
        const saved = itemStates[stateKey];
        const resolvedMarketId =
          fallbackMarket && !activeMarketIds.has(rawItem.supermarketId)
            ? fallbackMarket.id
            : rawItem.supermarketId;
        items.push({
          ...rawItem,
          supermarketId: resolvedMarketId,
          checked: saved?.checked ?? rawItem.checked,
          inPantry: saved?.inPantry ?? rawItem.inPantry,
        });
      }
    }
  }

  // Step 4: Append manual items, reassigning orphaned supermarketId to active fallback (Rule #2)
  for (const manual of manualItems) {
    const safePacks = Math.max(1, Math.round(Number.isFinite(manual.packsToBuy) ? manual.packsToBuy : 1));
    const safePrice =
      Number.isFinite(manual.unitPackPrice) && manual.unitPackPrice >= 0
        ? roundMoney(manual.unitPackPrice)
        : 0;
    const resolvedMarketId =
      fallbackMarket && !activeMarketIds.has(manual.supermarketId)
        ? fallbackMarket.id
        : manual.supermarketId || fallbackMarket?.id || 'general';

    const packCost = roundMoney(safePacks * safePrice);
    items.push({
      id: manual.id,
      name: manual.name.trim() || 'Artículo extra',
      aisle: manual.aisle || 'Varios',
      supermarketId: resolvedMarketId,
      neededAmount: safePacks,
      unit: 'pack',
      packsToBuy: safePacks,
      packLabel: `${safePacks} ud`,
      unitPackPrice: safePrice,
      estimatedPackCost: packCost,
      estimatedUsedCost: packCost,
      usedInMeals: ['Añadido manualmente'],
      checked: Boolean(manual.checked),
      inPantry: Boolean(manual.inPantry),
      isManual: true,
    });
  }

  // Deterministic sort: by aisle order, then by name
  const aisleRank = new Map(AISLE_ORDER.map((a, idx) => [a, idx]));
  items.sort((a, b) => {
    const rankDiff = (aisleRank.get(a.aisle) ?? 99) - (aisleRank.get(b.aisle) ?? 99);
    if (rankDiff !== 0) return rankDiff;
    return a.name.localeCompare(b.name, 'es');
  });

  // Step 5: Compute BudgetAudit with full transparency
  let packTotal = 0;
  let pantrySavings = 0;
  let payablePackTotal = 0;
  let consumedTotal = 0;

  for (const item of items) {
    packTotal = roundMoney(packTotal + item.estimatedPackCost);
    consumedTotal = roundMoney(consumedTotal + (item.inPantry ? 0 : item.estimatedUsedCost));
    if (item.inPantry) {
      pantrySavings = roundMoney(pantrySavings + item.estimatedPackCost);
    } else {
      payablePackTotal = roundMoney(payablePackTotal + item.estimatedPackCost);
    }
  }

  const overBudgetBy = roundMoney(Math.max(0, payablePackTotal - targetBudget));
  const warnings: string[] = [];

  if (overBudgetBy > 0) {
    warnings.push(
      `La cesta estimada (${payablePackTotal.toFixed(2)} €) supera tu presupuesto de ${targetBudget.toFixed(2)} € en ${overBudgetBy.toFixed(2)} €. Marca como "Ya tengo" los básicos de despensa (aceite, especias) o cambia algún plato por una opción económica.`
    );
  }
  if (unscheduledSlots > 0) {
    warnings.push(
      `Hay ${unscheduledSlots} comida${unscheduledSlots === 1 ? '' : 's'} sin plato asignado.`
    );
  }

  return {
    items,
    audit: {
      targetBudget,
      packTotal,
      pantrySavings,
      payablePackTotal,
      consumedTotal,
      overBudgetBy,
      unscheduledSlots,
      warnings,
    },
  };
}

export function formatShoppingAmount(item: ShoppingItem): string {
  if (item.unit === 'pack') return `${item.packsToBuy} × ${item.packLabel}`;
  if (item.unit === 'ud') {
    const rounded = Math.ceil(item.neededAmount * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} ud`;
  }
  if (item.neededAmount >= 1000 && (item.unit === 'g' || item.unit === 'ml')) {
    const converted = (item.neededAmount / 1000).toFixed(2).replace(/\.?0+$/, '');
    return `${converted} ${item.unit === 'g' ? 'kg' : 'L'}`;
  }
  return `${Math.ceil(item.neededAmount)} ${item.unit}`;
}

export function formatShoppingListForShare(
  items: ShoppingItem[],
  supermarkets: Supermarket[],
  audit: BudgetAudit
): string {
  const marketNameById = new Map(supermarkets.map((m) => [m.id, m.name]));
  const pending = items.filter((i) => !i.inPantry);

  const grouped = new Map<string, ShoppingItem[]>();
  for (const item of pending) {
    const marketName = marketNameById.get(item.supermarketId) ?? 'Supermercado';
    const list = grouped.get(marketName) ?? [];
    list.push(item);
    grouped.set(marketName, list);
  }

  const lines: string[] = [
    `🛒 Lista MenuCesta · Total estimado: ${audit.payablePackTotal.toFixed(2)} € (Presupuesto: ${audit.targetBudget.toFixed(2)} €)`,
    '',
  ];

  for (const [marketName, marketItems] of grouped.entries()) {
    const subtotal = marketItems.reduce((acc, i) => acc + i.estimatedPackCost, 0);
    lines.push(`🏬 ${marketName} (~${subtotal.toFixed(2)} €)`);
    for (const item of marketItems) {
      const box = item.checked ? '✅' : '⬜';
      lines.push(
        `  ${box} ${item.name}: ${item.packsToBuy} × ${item.packLabel} (necesitas ${formatShoppingAmount(item)}) — ${item.estimatedPackCost.toFixed(2)} €`
      );
    }
    lines.push('');
  }

  if (audit.pantrySavings > 0) {
    lines.push(`🏠 Descontado de despensa: -${audit.pantrySavings.toFixed(2)} €`);
  }

  return lines.join('\n').trim();
}
