import type { Aisle, IngredientCatalogItem, Supermarket } from '../types';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getIngredientPackPrice(
  ingredient: IngredientCatalogItem,
  supermarket: Supermarket,
  customPriceOverrides: Record<string, number> = {}
): number {
  const custom = customPriceOverrides[ingredient.id];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 0) {
    return roundMoney(custom);
  }

  const override = ingredient.supermarketOverrides?.[supermarket.id];
  const factor =
    typeof override === 'number' && Number.isFinite(override) && override > 0
      ? override
      : supermarket.aisleFactors[ingredient.aisle] ?? supermarket.priceFactor;

  return roundMoney(ingredient.basePricePerPack * (Number.isFinite(factor) && factor > 0 ? factor : 1));
}

export function computeAisleWinnerMap(
  neededIngredients: IngredientCatalogItem[],
  selectedSupermarkets: Supermarket[],
  customPriceOverrides: Record<string, number> = {}
): Partial<Record<Aisle, Supermarket>> {
  const map: Partial<Record<Aisle, Supermarket>> = {};
  if (selectedSupermarkets.length === 0) return map;

  const byAisle = new Map<Aisle, IngredientCatalogItem[]>();
  for (const item of neededIngredients) {
    const list = byAisle.get(item.aisle) ?? [];
    list.push(item);
    byAisle.set(item.aisle, list);
  }

  for (const [aisle, items] of byAisle.entries()) {
    let bestMarket = selectedSupermarkets[0];
    let bestTotal = Number.POSITIVE_INFINITY;

    for (const market of selectedSupermarkets) {
      let total = 0;
      for (const ing of items) {
        total += getIngredientPackPrice(ing, market, customPriceOverrides);
      }
      total = roundMoney(total);
      // Deterministic tie-breaking: strict '<' preserves selectedSupermarkets order
      if (total < bestTotal) {
        bestTotal = total;
        bestMarket = market;
      }
    }

    map[aisle] = bestMarket;
  }

  return map;
}

export function chooseSupermarketForIngredient(
  ingredient: IngredientCatalogItem,
  selectedSupermarkets: Supermarket[],
  strategy: 'cheapest' | 'convenient',
  aisleWinnerMap: Partial<Record<Aisle, Supermarket>>,
  customPriceOverrides: Record<string, number> = {}
): Supermarket {
  if (selectedSupermarkets.length === 0) {
    throw new Error('Debe haber al menos un supermercado seleccionado.');
  }

  if (strategy === 'convenient') {
    const winner = aisleWinnerMap[ingredient.aisle];
    if (winner && selectedSupermarkets.some((m) => m.id === winner.id)) {
      return winner;
    }
  }

  let bestMarket = selectedSupermarkets[0];
  let bestPrice = getIngredientPackPrice(ingredient, bestMarket, customPriceOverrides);

  for (let i = 1; i < selectedSupermarkets.length; i += 1) {
    const candidate = selectedSupermarkets[i];
    const price = getIngredientPackPrice(ingredient, candidate, customPriceOverrides);
    // Strict '<' preserves selectedSupermarkets order on ties
    if (price < bestPrice) {
      bestPrice = price;
      bestMarket = candidate;
    }
  }

  return bestMarket;
}
