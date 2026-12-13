import { describe, expect, it } from 'vitest';
import { INGREDIENT_BY_ID, INGREDIENTS } from '../../data/ingredients';
import { RECIPES } from '../../data/recipes';
import type { MealStyle, MealType } from '../../types';

describe('Catálogo de ingredientes y recetas', () => {
  it('todos los ingredientes tienen precios, envases y unidades válidas', () => {
    const ids = new Set<string>();
    for (const ing of INGREDIENTS) {
      expect(ids.has(ing.id)).toBe(false);
      ids.add(ing.id);
      expect(ing.basePricePerPack).toBeGreaterThan(0);
      expect(ing.packSize).toBeGreaterThan(0);
      expect(ing.name.trim().length).toBeGreaterThan(0);
    }
  });

  it('todas las recetas tienen ingredientes existentes, pasos y estilos válidos', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(45);
    const recipeIds = new Set<string>();

    for (const recipe of RECIPES) {
      expect(recipeIds.has(recipe.id)).toBe(false);
      recipeIds.add(recipe.id);
      expect(recipe.mealTypes.length).toBeGreaterThanOrEqual(1);
      expect(recipe.styles.length).toBeGreaterThanOrEqual(1);
      expect(recipe.steps.length).toBeGreaterThanOrEqual(1);
      expect(recipe.ingredients.length).toBeGreaterThanOrEqual(1);
      expect(recipe.prepMinutes).toBeGreaterThan(0);

      for (const line of recipe.ingredients) {
        expect(INGREDIENT_BY_ID[line.ingredientId]).toBeDefined();
        expect(line.amountPerServing).toBeGreaterThan(0);
      }
    }
  });

  it('tiene cobertura amplia en saludable, rapida y con_tiempo para comidas y cenas', () => {
    const styles: MealStyle[] = ['saludable', 'rapida', 'con_tiempo'];
    const mealTypes: MealType[] = ['lunch', 'dinner'];

    for (const style of styles) {
      for (const mealType of mealTypes) {
        const matches = RECIPES.filter(
          (r) => r.styles.includes(style) && r.mealTypes.includes(mealType)
        );
        expect(matches.length).toBeGreaterThanOrEqual(6);
      }
    }
  });
});
