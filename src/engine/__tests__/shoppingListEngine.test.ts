import { describe, expect, it } from 'vitest';
import { DEFAULT_SUPERMARKETS } from '../../data/supermarkets';
import type { ManualShoppingItemInput, MealSlot, PlannerConfig } from '../../types';
import { buildShoppingList } from '../shoppingListEngine';

const baseConfig: PlannerConfig = {
  defaultServings: 4,
  budgetEur: 80,
  daysCount: 2,
  includeBreakfast: false,
  includeLunch: true,
  includeDinner: false,
  defaultStyles: ['equilibrado'],
  selectedSupermarketIds: ['mercadona', 'lidl'],
  strategy: 'cheapest',
  notes: '',
};

describe('shoppingListEngine', () => {
  it('ADVERSA (Regla #1): orden invertido de slots produce exactamente la misma agregación y costes', () => {
    const slotsAsc: MealSlot[] = [
      {
        id: '0_lunch',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'lunch',
        enabled: true,
        servingsOverride: 4,
        styleOverrides: null,
        locked: false,
        recipeId: 'pasta_atun_tomate',
      },
      {
        id: '1_lunch',
        dayIndex: 1,
        dayLabel: 'Martes',
        mealType: 'lunch',
        enabled: true,
        servingsOverride: 4,
        styleOverrides: null,
        locked: false,
        recipeId: 'arroz_cubana_rapido',
      },
    ];

    const slotsDesc = [slotsAsc[1], slotsAsc[0]];

    const resA = buildShoppingList({
      slots: slotsAsc,
      config: baseConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
    });
    const resB = buildShoppingList({
      slots: slotsDesc,
      config: baseConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
    });

    expect(resA.items).toEqual(resB.items);
    expect(resA.audit).toEqual(resB.audit);
  });

  it('ADVERSA (Regla #1): empates de precio entre supermercados resuelven de forma determinista según orden seleccionado', () => {
    const tieMarketA = {
      id: 'm_a',
      name: 'Super A',
      color: '#111',
      priceFactor: 1.0,
      aisleFactors: {},
    };
    const tieMarketB = {
      id: 'm_b',
      name: 'Super B',
      color: '#222',
      priceFactor: 1.0,
      aisleFactors: {},
    };

    const slots: MealSlot[] = [
      {
        id: '0_lunch',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'lunch',
        enabled: true,
        servingsOverride: 4,
        styleOverrides: null,
        locked: false,
        recipeId: 'arroz_cubana_rapido',
      },
    ];

    const resAB = buildShoppingList({
      slots,
      config: { ...baseConfig, selectedSupermarketIds: ['m_a', 'm_b'] },
      supermarkets: [tieMarketA, tieMarketB],
    });
    expect(resAB.items.every((i) => i.supermarketId === 'm_a')).toBe(true);

    const resBA = buildShoppingList({
      slots,
      config: { ...baseConfig, selectedSupermarketIds: ['m_b', 'm_a'] },
      supermarkets: [tieMarketA, tieMarketB],
    });
    expect(resBA.items.every((i) => i.supermarketId === 'm_b')).toBe(true);
  });

  it('ADVERSA (Regla #2): deseleccionar o eliminar el súper de ítems manuales los reasigna al súper activo', () => {
    const manualItems: ManualShoppingItemInput[] = [
      {
        id: 'manual_1',
        name: 'Café molido',
        aisle: 'Despensa',
        supermarketId: 'carrefour_borrado',
        packsToBuy: 1,
        unitPackPrice: 3.5,
        checked: false,
        inPantry: false,
      },
    ];

    const res = buildShoppingList({
      slots: [],
      config: { ...baseConfig, selectedSupermarketIds: ['lidl'] },
      supermarkets: DEFAULT_SUPERMARKETS,
      manualItems,
    });

    const cafe = res.items.find((i) => i.id === 'manual_1');
    expect(cafe).toBeDefined();
    expect(cafe?.supermarketId).toBe('lidl');
  });

  it('descuenta exactamente de payablePackTotal y suma a pantrySavings al marcar "Ya tengo"', () => {
    const slots: MealSlot[] = [
      {
        id: '0_lunch',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'lunch',
        enabled: true,
        servingsOverride: 4,
        styleOverrides: null,
        locked: false,
        recipeId: 'arroz_cubana_rapido',
      },
    ];

    const withoutPantry = buildShoppingList({
      slots,
      config: baseConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
    });

    const oilItem = withoutPantry.items.find((i) => i.ingredientId === 'aceite_oliva');
    expect(oilItem).toBeDefined();

    const withPantry = buildShoppingList({
      slots,
      config: baseConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      itemStates: {
        aceite_oliva: { inPantry: true, checked: false },
      },
    });

    expect(withPantry.audit.pantrySavings).toBe(oilItem!.estimatedPackCost);
    expect(withPantry.audit.payablePackTotal).toBeCloseTo(
      withoutPantry.audit.payablePackTotal - oilItem!.estimatedPackCost,
      2
    );
  });

  it('escala cantidades exactamente según servingsByMealType (2 desayuno, 1 comida, 4 cena)', () => {
    const multiConfig: PlannerConfig = {
      ...baseConfig,
      daysCount: 1,
      includeBreakfast: true,
      includeLunch: true,
      includeDinner: true,
      defaultServings: 4,
      servingsByMealType: {
        breakfast: 2,
        lunch: 1,
        dinner: 4,
      },
    };

    const slots: MealSlot[] = [
      {
        id: '0_breakfast',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'breakfast',
        enabled: true,
        servingsOverride: null,
        styleOverrides: null,
        locked: false,
        recipeId: 'tostada_integral_aguacate_huevo', // 1 huevo/p * 2 = 2
      },
      {
        id: '0_lunch',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'lunch',
        enabled: true,
        servingsOverride: null,
        styleOverrides: null,
        locked: false,
        recipeId: 'arroz_cubana_rapido', // 2 huevos/p * 1 = 2
      },
      {
        id: '0_dinner',
        dayIndex: 0,
        dayLabel: 'Lunes',
        mealType: 'dinner',
        enabled: true,
        servingsOverride: null,
        styleOverrides: null,
        locked: false,
        recipeId: 'tortilla_calabacin_cebolla', // 2 huevos/p * 4 = 8
      },
    ];

    const res = buildShoppingList({
      slots,
      config: multiConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
    });

    const huevos = res.items.find((i) => i.ingredientId === 'huevos');
    expect(huevos).toBeDefined();
    expect(huevos?.neededAmount).toBe(12); // 2 + 2 + 8
  });
});
