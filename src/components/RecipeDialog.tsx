import { Clock, Flame, Users } from 'lucide-react';
import { INGREDIENT_BY_ID } from '../data/ingredients';
import type { CustomMeal, MealSlot, MealStyle, Recipe } from '../types';
import { ModalDialog } from './ModalDialog';

interface RecipeDialogProps {
  open: boolean;
  slot: MealSlot | null;
  recipe: Recipe | null;
  servings: number;
  styles: MealStyle[];
  estimatedCost: number;
  onClose: () => void;
}

const STYLE_TEXT: Record<MealStyle, string> = {
  saludable: 'Saludable',
  rapida: 'Rápida',
  con_tiempo: 'Con tiempo',
};

function formatQty(amount: number, unit: 'g' | 'ml' | 'ud'): string {
  if (unit === 'ud') {
    const rounded = Math.round(amount * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} ud`;
  }
  return `${Math.round(amount)} ${unit}`;
}

export function RecipeDialog({
  open,
  slot,
  recipe,
  servings,
  styles,
  estimatedCost,
  onClose,
}: RecipeDialogProps) {
  const custom: CustomMeal | undefined = slot?.customMeal;
  const title = recipe?.name ?? custom?.name ?? 'Detalle del plato';
  const badgeStyles = recipe?.styles ?? custom?.styles ?? styles;

  return (
    <ModalDialog open={open} title={title} onClose={onClose}>
      {(recipe || custom) && slot ? (
        <>
          <div className="chip-group">
            <span className="badge badge-brand">
              <Users size={13} />
              {servings} {servings === 1 ? 'persona' : 'personas'}
            </span>
            <span className="badge">
              <Clock size={13} />
              {recipe?.prepMinutes ?? custom?.prepMinutes ?? 20} min
            </span>
            {badgeStyles.map((st) => (
              <span key={st} className="badge">
                {STYLE_TEXT[st]}
              </span>
            ))}
            {recipe && (
              <span className="badge">
                <Flame size={13} />
                ~{recipe.caloriesPerServing} kcal/ración
              </span>
            )}
            <span className="badge badge-warm">~{estimatedCost.toFixed(2)} € plato</span>
          </div>

          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            {recipe?.description ?? custom?.description}
          </p>

          <div>
            <h2 style={{ fontSize: '0.96rem', margin: '0 0 0.5rem' }}>
              Ingredientes escalados para {servings} {servings === 1 ? 'persona' : 'personas'}
            </h2>
            <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'grid', gap: '0.3rem' }}>
              {recipe
                ? recipe.ingredients.map((line) => {
                    const ing = INGREDIENT_BY_ID[line.ingredientId];
                    if (!ing) return null;
                    return (
                      <li key={line.ingredientId}>
                        <strong>{formatQty(line.amountPerServing * servings, ing.unit)}</strong> de{' '}
                        {ing.name}
                      </li>
                    );
                  })
                : custom?.ingredientsText.map((txt, idx) => <li key={idx}>{txt}</li>)}
            </ul>
          </div>

          <div>
            <h2 style={{ fontSize: '0.96rem', margin: '0 0 0.5rem' }}>Preparación paso a paso</h2>
            <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.45rem' }}>
              {(recipe?.steps ?? custom?.steps ?? []).map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        </>
      ) : (
        <p>No hay receta seleccionada para este turno.</p>
      )}
    </ModalDialog>
  );
}
