import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Coffee,
  Lock,
  Moon,
  Power,
  RefreshCw,
  Shuffle,
  Sun,
  Unlock,
  Users,
} from 'lucide-react';
import {
  estimateRecipeCostForServings,
  getDefaultServingsForMealType,
  getEffectiveServings,
  getEffectiveStyles,
  normalizeMealStyles,
  RECIPE_BY_ID,
} from '../engine/plannerEngine';
import { resolveActiveSupermarkets } from '../engine/shoppingListEngine';
import type { BudgetAudit, MealSlot, MealStyle, PlannerConfig, Supermarket } from '../types';

interface MenuViewProps {
  config: PlannerConfig;
  slots: MealSlot[];
  supermarkets: Supermarket[];
  customPrices: Record<string, number>;
  audit: BudgetAudit;
  onRegenerateAll: () => void;
  onSwapSlot: (slotId: string) => void;
  onUpdateSlot: (slotId: string, updater: (slot: MealSlot) => MealSlot, autoSwapIfStyleMismatch?: boolean) => void;
  onOpenRecipe: (slotId: string) => void;
  onGoToShopping: () => void;
}

const STYLE_LABELS: Record<MealStyle, string> = {
  saludable: 'Saludable',
  rapida: 'Rápida',
  con_tiempo: 'Con tiempo',
};

const STYLE_BADGE_CLASS: Record<MealStyle, string> = {
  saludable: 'badge badge-brand',
  rapida: 'badge badge-amber',
  con_tiempo: 'badge badge-warm',
};

const MEAL_META: Record<
  'breakfast' | 'lunch' | 'dinner',
  { label: string; cardClass: string; pillClass: string; icon: typeof Coffee }
> = {
  breakfast: {
    label: 'Desayuno',
    cardClass: 'meal-card-breakfast',
    pillClass: 'meal-type-pill meal-type-breakfast',
    icon: Coffee,
  },
  lunch: {
    label: 'Comida',
    cardClass: 'meal-card-lunch',
    pillClass: 'meal-type-pill meal-type-lunch',
    icon: Sun,
  },
  dinner: {
    label: 'Cena',
    cardClass: 'meal-card-dinner',
    pillClass: 'meal-type-pill meal-type-dinner',
    icon: Moon,
  },
};

function encodeSlotStyles(styles: MealStyle[] | null): string {
  if (!styles || styles.length === 0) return 'inherit';
  return [...styles].sort().join('+');
}

function decodeSlotStyles(val: string): MealStyle[] | null {
  if (val === 'inherit') return null;
  return normalizeMealStyles(val.split('+'));
}

export function MenuView({
  config,
  slots,
  supermarkets,
  customPrices,
  audit,
  onRegenerateAll,
  onSwapSlot,
  onUpdateSlot,
  onOpenRecipe,
  onGoToShopping,
}: MenuViewProps) {
  const [selectedDayFilter, setSelectedDayFilter] = useState<number | 'all'>('all');
  const activeMarkets = resolveActiveSupermarkets(supermarkets, config.selectedSupermarketIds);

  const daysMap = new Map<number, { dayLabel: string; slots: MealSlot[] }>();
  for (const slot of slots) {
    const group = daysMap.get(slot.dayIndex) ?? { dayLabel: slot.dayLabel, slots: [] };
    group.slots.push(slot);
    daysMap.set(slot.dayIndex, group);
  }
  const days = Array.from(daysMap.entries()).sort((a, b) => a[0] - b[0]);
  const visibleDays =
    selectedDayFilter === 'all' ? days : days.filter(([idx]) => idx === selectedDayFilter);

  return (
    <section aria-label="Menú semanal planificado">
      {/* Budget & audit summary */}
      <div className="budget-panel">
        <div className="budget-strip">
          <div className="stat-box">
            <span className="stat-label">Compra estimada (envases)</span>
            <span className="stat-value">{audit.payablePackTotal.toFixed(2)} €</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Tu presupuesto</span>
            <span className="stat-value">{audit.targetBudget.toFixed(2)} €</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Consumo real en platos</span>
            <span className="stat-value">{audit.consumedTotal.toFixed(2)} €</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Ahorro despensa</span>
            <span className="stat-value">{audit.pantrySavings.toFixed(2)} €</span>
          </div>
        </div>
        <progress
          className="progress-bar"
          max={Math.max(1, audit.targetBudget)}
          value={Math.min(audit.targetBudget, audit.payablePackTotal)}
          aria-label="Uso del presupuesto"
        />
      </div>

      {audit.warnings.length > 0 ? (
        <div className="banner banner-warn" style={{ marginBottom: '1rem' }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            {audit.warnings.map((w, idx) => (
              <div key={idx}>{w}</div>
            ))}
          </div>
        </div>
      ) : (
        <div className="banner banner-ok" style={{ marginBottom: '1rem' }}>
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            Menú ajustado dentro de tu presupuesto ({audit.payablePackTotal.toFixed(2)} € de{' '}
            {audit.targetBudget.toFixed(2)} €).
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="shopping-toolbar">
        <div className="chip-group" role="tablist" aria-label="Filtrar por día">
          <button
            type="button"
            className="chip"
            aria-pressed={selectedDayFilter === 'all'}
            onClick={() => setSelectedDayFilter('all')}
          >
            Todos ({days.length} días)
          </button>
          {days.map(([dayIndex, info]) => (
            <button
              key={dayIndex}
              type="button"
              className="chip"
              aria-pressed={selectedDayFilter === dayIndex}
              onClick={() => setSelectedDayFilter(dayIndex)}
            >
              {info.dayLabel}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn-secondary" onClick={onRegenerateAll}>
            <RefreshCw size={16} />
            Regenerar no fijados
          </button>
          <button type="button" className="btn-primary" onClick={onGoToShopping}>
            Ver lista de compra
          </button>
        </div>
      </div>

      {/* Days list */}
      <div className="days-list">
        {visibleDays.map(([dayIndex, group]) => (
          <article key={dayIndex} className="day-section">
            <div className="day-header">
              <h2 className="day-title">{group.dayLabel}</h2>
              <span className="badge">
                {group.slots.filter((s) => s.enabled).length} turnos activos
              </span>
            </div>

            <div className="day-slots-grid">
              {group.slots.map((slot) => {
                const recipe = slot.recipeId ? RECIPE_BY_ID[slot.recipeId] : null;
                const custom = slot.customMeal;
                const servings = getEffectiveServings(slot, config);
                const turnDefaultServings = getDefaultServingsForMealType(slot.mealType, config);
                const effectiveStyles = getEffectiveStyles(slot, config);
                const displayStyles = recipe?.styles ?? custom?.styles ?? effectiveStyles;
                const isCustomServings =
                  slot.servingsOverride !== null && slot.servingsOverride !== turnDefaultServings;

                const estCost = recipe
                  ? estimateRecipeCostForServings(recipe, servings, activeMarkets, customPrices)
                  : custom?.estimatedCost ?? 0;
                const mealMeta = MEAL_META[slot.mealType];
                const MealIcon = mealMeta.icon;

                return (
                  <div
                    key={slot.id}
                    className={`meal-card ${mealMeta.cardClass} ${slot.enabled ? '' : 'meal-card-disabled'}`}
                  >
                    <div className="meal-card-top">
                      <span className={mealMeta.pillClass}>
                        <MealIcon size={13} />
                        {mealMeta.label}
                      </span>
                      <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        {slot.enabled && (recipe || custom) && (
                          <>
                            <span className="badge">
                              <Clock size={12} />
                              {recipe?.prepMinutes ?? custom?.prepMinutes ?? 20}m
                            </span>
                            <span className="badge badge-brand">~{estCost.toFixed(2)} €</span>
                          </>
                        )}
                      </div>
                    </div>

                    {slot.enabled ? (
                      <>
                        <div>
                          <h3 className="meal-title">
                            {recipe?.name ?? custom?.name ?? 'Sin plato asignado'}
                          </h3>
                          <p className="meal-desc">
                            {recipe?.description ??
                              custom?.description ??
                              'Pulsa "Cambiar plato" para elegir una receta.'}
                          </p>
                          <div className="chip-group" style={{ marginTop: '0.5rem' }}>
                            {displayStyles.map((st) => (
                              <span key={st} className={STYLE_BADGE_CLASS[st]}>
                                {STYLE_LABELS[st]}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Individual Servings & Style controls */}
                        <div className="meal-controls">
                          <div
                            className="stepper stepper-sm"
                            role="group"
                            aria-label={`Comensales para ${slot.dayLabel} ${mealMeta.label}`}
                          >
                            <button
                              type="button"
                              className="stepper-btn"
                              aria-label="Menos comensales en este plato"
                              onClick={() =>
                                onUpdateSlot(slot.id, (s) => ({
                                  ...s,
                                  servingsOverride: Math.max(1, servings - 1),
                                }))
                              }
                            >
                              −
                            </button>
                            <span className="stepper-val" title="Comensales en esta comida">
                              <Users size={12} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                              {servings}
                            </span>
                            <button
                              type="button"
                              className="stepper-btn"
                              aria-label="Más comensales en este plato"
                              onClick={() =>
                                onUpdateSlot(slot.id, (s) => ({
                                  ...s,
                                  servingsOverride: Math.min(20, servings + 1),
                                }))
                              }
                            >
                              +
                            </button>
                          </div>

                          {isCustomServings && (
                            <button
                              type="button"
                              className="badge badge-warm"
                              style={{ border: 0, cursor: 'pointer' }}
                              title="Volver al número por defecto de este turno"
                              onClick={() =>
                                onUpdateSlot(slot.id, (s) => ({ ...s, servingsOverride: null }))
                              }
                            >
                              {servings}p (volver a {turnDefaultServings}p)
                            </button>
                          )}

                          <select
                            aria-label={`Estilo para ${slot.dayLabel} ${mealMeta.label}`}
                            className="select"
                            style={{ width: 'auto', padding: '0.32rem 1.85rem 0.32rem 0.65rem', fontSize: '0.82rem' }}
                            value={encodeSlotStyles(slot.styleOverrides)}
                            onChange={(e) => {
                              const nextStyles = decodeSlotStyles(e.target.value);
                              onUpdateSlot(
                                slot.id,
                                (s) => ({ ...s, styleOverrides: nextStyles }),
                                true
                              );
                            }}
                          >
                            <option value="inherit">
                              Auto ({effectiveStyles.map((st) => STYLE_LABELS[st]).join(' + ')})
                            </option>
                            <option value="saludable">Saludable</option>
                            <option value="rapida">Rápida</option>
                            <option value="rapida+saludable">Rápida + Saludable</option>
                            <option value="con_tiempo">Con tiempo</option>
                            <option value="con_tiempo+saludable">Con tiempo + Saludable</option>
                          </select>
                        </div>

                        <div className="meal-actions">
                          <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                            {(recipe || custom) && (
                              <button
                                type="button"
                                className="btn-ghost btn-ghost-accent"
                                onClick={() => onOpenRecipe(slot.id)}
                              >
                                <BookOpen size={15} />
                                Ver receta
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => onSwapSlot(slot.id)}
                            >
                              <Shuffle size={15} />
                              Cambiar plato
                            </button>
                          </div>

                          <div style={{ display: 'flex', gap: '0.2rem' }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              aria-pressed={slot.locked}
                              title={slot.locked ? 'Desbloquear plato' : 'Fijar plato'}
                              onClick={() =>
                                onUpdateSlot(slot.id, (s) => ({ ...s, locked: !s.locked }))
                              }
                            >
                              {slot.locked ? <Lock size={15} /> : <Unlock size={15} />}
                              {slot.locked ? 'Fijado' : 'Fijar'}
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              title="Saltar esta comida (comemos fuera)"
                              onClick={() =>
                                onUpdateSlot(slot.id, (s) => ({ ...s, enabled: false }))
                              }
                            >
                              <Power size={15} />
                              Saltar
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                        }}
                      >
                        <span className="meal-desc">Turno desactivado (no entra en la compra).</span>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() =>
                            onUpdateSlot(slot.id, (s) => ({ ...s, enabled: true }))
                          }
                        >
                          Activar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
