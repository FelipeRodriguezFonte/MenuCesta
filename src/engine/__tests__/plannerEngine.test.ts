import { describe, expect, it } from 'vitest';
import { DEFAULT_SUPERMARKETS } from '../../data/supermarkets';
import type { PlannerConfig } from '../../types';
import {
  createDefaultSlots,
  generateMealPlan,
  getEffectiveServings,
  getEffectiveStyles,
  getPrimaryIngredientFamily,
  RECIPE_BY_ID,
} from '../plannerEngine';

const baseConfig: PlannerConfig = {
  defaultServings: 4,
  budgetEur: 95,
  daysCount: 7,
  includeBreakfast: false,
  includeLunch: true,
  includeDinner: true,
  defaultStyles: ['equilibrado'],
  selectedSupermarketIds: ['mercadona', 'lidl'],
  strategy: 'cheapest',
  notes: '',
};

describe('plannerEngine', () => {
  it('usa 4 comensales por defecto y respeta overrides individuales de personas y estilo', () => {
    const slots = createDefaultSlots(baseConfig);
    expect(slots).toHaveLength(14);
    for (const slot of slots) {
      expect(getEffectiveServings(slot, baseConfig)).toBe(4);
    }

    slots[0] = { ...slots[0], servingsOverride: 7, styleOverrides: ['con_tiempo'] };
    slots[1] = { ...slots[1], servingsOverride: 2, styleOverrides: ['rapida', 'saludable'] };

    const updatedConfig: PlannerConfig = { ...baseConfig, defaultServings: 5 };
    const syncedSlots = createDefaultSlots(updatedConfig, slots);

    // Override preserved despite changing defaultServings
    expect(getEffectiveServings(syncedSlots[0], updatedConfig)).toBe(7);
    expect(getEffectiveServings(syncedSlots[1], updatedConfig)).toBe(2);
    expect(getEffectiveServings(syncedSlots[2], updatedConfig)).toBe(5);
    expect(getEffectiveStyles(syncedSlots[0], updatedConfig)).toEqual(['con_tiempo']);
    expect(getEffectiveStyles(syncedSlots[1], updatedConfig)).toEqual(['saludable', 'rapida']);
  });

  it('respeta los turnos fijados (locked) y desactivados (disabled) al regenerar', () => {
    const first = generateMealPlan({
      config: baseConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 1,
    });

    const lockedSlot = { ...first.slots[0], locked: true };
    const disabledSlot = { ...first.slots[1], enabled: false, recipeId: null };
    const modifiedSlots = [lockedSlot, disabledSlot, ...first.slots.slice(2)];

    const second = generateMealPlan({
      config: baseConfig,
      currentSlots: modifiedSlots,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 999,
    });

    expect(second.slots[0].recipeId).toBe(lockedSlot.recipeId);
    expect(second.slots[0].locked).toBe(true);
    expect(second.slots[1].enabled).toBe(false);
    expect(second.slots[1].recipeId).toBeNull();
  });

  it('ADVERSA: con presupuesto imposible (5 €) y estilo explícito no viola el estilo y reporta overBudgetBy y warnings', () => {
    const strictConfig: PlannerConfig = {
      ...baseConfig,
      budgetEur: 5,
      defaultStyles: ['saludable'],
    };

    const res = generateMealPlan({
      config: strictConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 3,
    });

    expect(res.audit.overBudgetBy).toBeGreaterThan(0);
    expect(res.audit.warnings.length).toBeGreaterThan(0);

    for (const slot of res.slots) {
      if (slot.enabled && slot.recipeId) {
        const recipe = RECIPE_BY_ID[slot.recipeId];
        expect(recipe.styles).toContain('saludable');
      }
    }
  });

  it('combina Rápida + Saludable cumpliendo ambos estilos simultáneamente incluso bajo presupuesto estricto', () => {
    const fastHealthyConfig: PlannerConfig = {
      ...baseConfig,
      budgetEur: 35,
      defaultStyles: ['rapida', 'saludable'],
    };

    const res = generateMealPlan({
      config: fastHealthyConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 12,
    });

    for (const slot of res.slots) {
      if (slot.enabled && slot.recipeId) {
        const recipe = RECIPE_BY_ID[slot.recipeId];
        expect(recipe.styles).toContain('rapida');
        expect(recipe.styles).toContain('saludable');
      }
    }
  });

  it('combina Rápida + Equilibrado garantizando 100% platos rápidos y variedad saludable', () => {
    const fastBalancedConfig: PlannerConfig = {
      ...baseConfig,
      budgetEur: 85,
      defaultStyles: ['equilibrado', 'rapida'],
    };

    const res = generateMealPlan({
      config: fastBalancedConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 5,
    });

    let healthyCount = 0;
    for (const slot of res.slots) {
      if (slot.enabled && slot.recipeId) {
        const recipe = RECIPE_BY_ID[slot.recipeId];
        expect(recipe.styles).toContain('rapida');
        if (recipe.styles.includes('saludable')) healthyCount += 1;
      }
    }
    expect(healthyCount).toBeGreaterThanOrEqual(7);
  });

  it('ADVERSA: combinación contradictoria (rapida + con_tiempo) y Saludable + Equilibrado no fallan ni dejan turnos vacíos', () => {
    const contradictory = generateMealPlan({
      config: { ...baseConfig, defaultStyles: ['rapida', 'con_tiempo'] },
      supermarkets: DEFAULT_SUPERMARKETS,
    });
    expect(contradictory.slots.every((s) => s.recipeId !== null)).toBe(true);

    const healthyBalanced = generateMealPlan({
      config: { ...baseConfig, defaultStyles: ['equilibrado', 'saludable'] },
      supermarkets: DEFAULT_SUPERMARKETS,
    });
    expect(
      healthyBalanced.slots.every(
        (s) => s.recipeId !== null && RECIPE_BY_ID[s.recipeId].styles.includes('saludable')
      )
    ).toBe(true);
  });

  it('incluye desayunos cuando includeBreakfast=true ordenados breakfast -> lunch -> dinner', () => {
    const res = generateMealPlan({
      config: { ...baseConfig, includeBreakfast: true },
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 4,
    });

    expect(res.slots).toHaveLength(21);
    expect(res.slots[0].mealType).toBe('breakfast');
    expect(res.slots[1].mealType).toBe('lunch');
    expect(res.slots[2].mealType).toBe('dinner');
    expect(res.slots.every((s) => s.recipeId !== null)).toBe(true);
    expect(res.items.length).toBeGreaterThan(0);
  });

  it('ADVERSA: la merluza (fresca+congelada) ni ningún pescado concreto se repite más de 1 vez en 7 días con presupuestos ajustados', () => {
    const budgets = [55, 70, 85];
    const stylePresets: PlannerConfig['defaultStyles'][] = [
      ['equilibrado'],
      ['saludable'],
      ['saludable', 'rapida'],
    ];

    for (const budgetEur of budgets) {
      for (const defaultStyles of stylePresets) {
        for (let seed = 1; seed <= 5; seed += 1) {
          const res = generateMealPlan({
            config: { ...baseConfig, budgetEur, defaultStyles },
            supermarkets: DEFAULT_SUPERMARKETS,
            seed,
          });

          const fishCounts = new Map<string, number>();
          for (const slot of res.slots) {
            if (!slot.enabled || slot.mealType === 'breakfast' || !slot.recipeId) continue;
            const recipe = RECIPE_BY_ID[slot.recipeId];
            const fam = getPrimaryIngredientFamily(recipe);
            if (
              ['merluza', 'salmon', 'bacalao', 'dorada', 'trucha', 'calamares', 'gambas', 'caballa'].includes(
                fam
              )
            ) {
              fishCounts.set(fam, (fishCounts.get(fam) ?? 0) + 1);
            }
          }

          for (const [fam, count] of fishCounts.entries()) {
            expect(
              count,
              `Pescado repetido (${fam}: ${count}x) con budget=${budgetEur}, styles=${defaultStyles.join('+')}, seed=${seed}`
            ).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it('ADVERSA: entradas límite (0, negativos, NaN, sin supermercados, estilos vacíos) sanean sin NaN ni excepciones', () => {
    const corruptedConfig = {
      defaultServings: Number.NaN,
      budgetEur: -20,
      daysCount: 99,
      includeBreakfast: false,
      includeLunch: false,
      includeDinner: false,
      defaultStyles: [] as PlannerConfig['defaultStyles'],
      selectedSupermarketIds: [],
      strategy: 'cheapest' as const,
      notes: '',
    };

    const res = generateMealPlan({
      config: corruptedConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
    });

    expect(res.slots.length).toBe(14); // clamped to 14 days, includeLunch restored
    expect(Number.isFinite(res.audit.payablePackTotal)).toBe(true);
    expect(Number.isNaN(res.audit.payablePackTotal)).toBe(false);
    expect(res.items.length).toBeGreaterThan(0);
  });

  it('permite definir comensales por defecto distintos en desayuno (2), comida (1) y cena (4) más override puntual (6)', () => {
    const perTurnConfig: PlannerConfig = {
      ...baseConfig,
      includeBreakfast: true,
      servingsByMealType: {
        breakfast: 2,
        lunch: 1,
        dinner: 4,
      },
    };

    const res = generateMealPlan({
      config: perTurnConfig,
      supermarkets: DEFAULT_SUPERMARKETS,
      seed: 2,
    });

    // Override Saturday dinner (dayIndex 5, dinner) to 6 people
    const satDinnerIdx = res.slots.findIndex(
      (s) => s.dayIndex === 5 && s.mealType === 'dinner'
    );
    expect(satDinnerIdx).toBeGreaterThan(-1);
    res.slots[satDinnerIdx] = { ...res.slots[satDinnerIdx], servingsOverride: 6 };

    for (const slot of res.slots) {
      if (slot.dayIndex === 5 && slot.mealType === 'dinner') {
        expect(getEffectiveServings(slot, perTurnConfig)).toBe(6);
      } else if (slot.mealType === 'breakfast') {
        expect(getEffectiveServings(slot, perTurnConfig)).toBe(2);
      } else if (slot.mealType === 'lunch') {
        expect(getEffectiveServings(slot, perTurnConfig)).toBe(1);
      } else {
        expect(getEffectiveServings(slot, perTurnConfig)).toBe(4);
      }
    }
  });
});
