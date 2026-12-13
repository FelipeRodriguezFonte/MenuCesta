import { describe, expect, it } from 'vitest';
import { createInitialState, hydrateStateFromRaw } from '../storage';

describe('storage', () => {
  it('inicia con 4 personas por defecto y supermercados españoles válidos', () => {
    const initial = createInitialState();
    expect(initial.config.defaultServings).toBe(4);
    expect(initial.config.selectedSupermarketIds.length).toBeGreaterThanOrEqual(1);
    expect(initial.slots.length).toBe(14);
  });

  it('ADVERSA: recupera estado seguro ante JSON corrupto, versión vieja o supermercados vacíos', () => {
    const fromBroken = hydrateStateFromRaw('{not-valid-json');
    expect(fromBroken.config.defaultServings).toBe(4);
    expect(fromBroken.config.selectedSupermarketIds.length).toBeGreaterThanOrEqual(1);

    const fromEmptyMarkets = hydrateStateFromRaw(
      JSON.stringify({
        version: 0,
        config: {
          defaultServings: 0,
          budgetEur: -50,
          selectedSupermarketIds: ['no_existe'],
        },
      })
    );
    expect(fromEmptyMarkets.config.defaultServings).toBe(1); // clamped >= 1
    expect(fromEmptyMarkets.config.selectedSupermarketIds).toEqual(['mercadona']);
    expect(fromEmptyMarkets.config.defaultStyles).toEqual(['equilibrado']);
  });

  it('ADVERSA: migra automáticamente el formato antiguo (defaultStyle y styleOverride)', () => {
    const legacyState = hydrateStateFromRaw(
      JSON.stringify({
        version: 1,
        config: {
          defaultServings: 4,
          budgetEur: 90,
          daysCount: 1,
          includeLunch: true,
          includeDinner: true,
          defaultStyle: 'mixto',
          selectedSupermarketIds: ['lidl'],
        },
        slots: [
          {
            id: '0_lunch',
            dayIndex: 0,
            dayLabel: 'Lunes',
            mealType: 'lunch',
            enabled: true,
            servingsOverride: null,
            styleOverride: 'rapida',
            locked: false,
            recipeId: 'pasta_atun_tomate',
          },
        ],
      })
    );

    expect(legacyState.config.defaultStyles).toEqual(['equilibrado']);
    expect(legacyState.config.includeBreakfast).toBe(false);
    expect(legacyState.config.servingsByMealType).toEqual({});
    expect(legacyState.slots[0].styleOverrides).toEqual(['rapida']);
  });

  it('ADVERSA: sanea servingsByMealType con NaN, 0, negativos, 999 o claves inválidas', () => {
    const dirtyState = hydrateStateFromRaw(
      JSON.stringify({
        version: 1,
        config: {
          defaultServings: 4,
          servingsByMealType: {
            breakfast: 0,
            lunch: -3,
            dinner: 999,
            snack: 5,
            extra: null,
          },
          selectedSupermarketIds: ['mercadona'],
        },
      })
    );

    expect(dirtyState.config.servingsByMealType).toEqual({
      dinner: 20, // clamped to max 20; 0 and -3 dropped cleanly
    });
  });
});
