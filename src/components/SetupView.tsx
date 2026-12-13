import { useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Coffee,
  Euro,
  HeartPulse,
  Moon,
  Plus,
  Sparkles,
  Store,
  Sun,
  Trash2,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import type { AIConfig, GlobalStyleTag, MealType, PlannerConfig, Supermarket } from '../types';
import {
  formatDefaultServingsSummary,
  getDefaultServingsForMealType,
} from '../engine/shoppingListEngine';

interface SetupViewProps {
  config: PlannerConfig;
  supermarkets: Supermarket[];
  aiConfig: AIConfig;
  isGeneratingAI: boolean;
  onUpdateConfig: (partial: Partial<PlannerConfig>) => void;
  onToggleStyleTag: (tag: GlobalStyleTag) => void;
  onToggleSupermarket: (marketId: string) => void;
  onAddCustomSupermarket: (name: string) => void;
  onRemoveCustomSupermarket: (marketId: string) => void;
  onGenerateLocal: () => void;
  onGenerateAI: () => void;
  onOpenSettings: () => void;
}

const STYLE_OPTIONS: Array<{
  value: GlobalStyleTag;
  label: string;
  sub: string;
  icon: typeof HeartPulse;
}> = [
  { value: 'equilibrado', label: 'Equilibrado', sub: 'Variedad semanal entre comidas sanas, cenas rápidas y finde con tiempo', icon: Utensils },
  { value: 'saludable', label: 'Saludable', sub: 'Verduras, pescado, legumbres y plancha', icon: HeartPulse },
  { value: 'rapida', label: 'Rápida', sub: 'Platos listos en 10-20 minutos', icon: Zap },
  { value: 'con_tiempo', label: 'Con tiempo', sub: 'Guisos, horno y cocina reposada', icon: Clock },
];

function describeStyleCombo(tags: GlobalStyleTag[]): string {
  const hasEq = tags.includes('equilibrado');
  const hasSal = tags.includes('saludable');
  const hasRap = tags.includes('rapida');
  const hasTmp = tags.includes('con_tiempo');

  if (hasRap && hasSal && hasEq) {
    return 'Rápida + Saludable + Equilibrado: platos sanos listos en ≤ 20 min.';
  }
  if (hasRap && hasSal) {
    return 'Rápida + Saludable: solo recetas sanas y ligeras en ≤ 20 minutos.';
  }
  if (hasRap && hasEq) {
    return 'Rápida + Equilibrado: siempre platos rápidos (≤ 20 min) alternando opciones saludables y variadas.';
  }
  if (hasSal && hasEq) {
    return 'Saludable + Equilibrado: siempre cocina sana combinando cenas rápidas y finde más elaborado.';
  }
  if (hasTmp && hasSal) {
    return 'Con tiempo + Saludable: guisos suaves, horno y cocina reposada y nutritiva.';
  }
  if (hasTmp && hasEq) {
    return 'Con tiempo + Equilibrado: cocina reposada alternando opciones saludables y tradicionales.';
  }
  if (hasRap && hasTmp) {
    return 'Rápida + Con tiempo: rápido entre semana y cocina con calma las comidas del fin de semana.';
  }
  return STYLE_OPTIONS.find((o) => o.value === tags[0])?.sub ?? '';
}

export function SetupView({
  config,
  supermarkets,
  aiConfig,
  isGeneratingAI,
  onUpdateConfig,
  onToggleStyleTag,
  onToggleSupermarket,
  onAddCustomSupermarket,
  onRemoveCustomSupermarket,
  onGenerateLocal,
  onGenerateAI,
  onOpenSettings,
}: SetupViewProps) {
  const [newMarketName, setNewMarketName] = useState('');

  const breakfastServings = getDefaultServingsForMealType('breakfast', config);
  const lunchServings = getDefaultServingsForMealType('lunch', config);
  const dinnerServings = getDefaultServingsForMealType('dinner', config);

  const turnsPerDay =
    (config.includeBreakfast ? 1 : 0) +
    (config.includeLunch ? 1 : 0) +
    (config.includeDinner ? 1 : 0);
  const totalMeals = config.daysCount * turnsPerDay;
  const dailyPortions =
    (config.includeBreakfast ? breakfastServings : 0) +
    (config.includeLunch ? lunchServings : 0) +
    (config.includeDinner ? dinnerServings : 0);
  const totalPortions = config.daysCount * dailyPortions;
  const costPerPersonMeal = totalPortions > 0 ? config.budgetEur / totalPortions : 0;

  const hasPerTurnOverride =
    breakfastServings !== config.defaultServings ||
    lunchServings !== config.defaultServings ||
    dinnerServings !== config.defaultServings;

  const handleSetTurnServings = (type: MealType, nextVal: number) => {
    const clamped = Math.min(20, Math.max(1, nextVal));
    onUpdateConfig({
      servingsByMealType: {
        ...config.servingsByMealType,
        [type]: clamped,
      },
    });
  };

  const selectedMarkets = supermarkets.filter((m) =>
    config.selectedSupermarketIds.includes(m.id)
  );
  const hasAIReady = aiConfig.provider !== 'local' && aiConfig.apiKey.trim().length > 0;

  const handleAddMarket = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMarketName.trim();
    if (!trimmed) return;
    onAddCustomSupermarket(trimmed);
    setNewMarketName('');
  };

  return (
    <section aria-label="Configuración del menú y presupuesto">
      <div className="setup-hero">
        <div>
          <h2 className="setup-hero-title">Tu semana, a tu presupuesto y sin improvisar</h2>
          <p className="setup-hero-sub">
            Elige comensales, presupuesto, turnos (desayuno, comida o cena) y tus supermercados.
          </p>
        </div>
        <div className="hero-pills">
          <span className="hero-pill">
            <Users size={14} /> {formatDefaultServingsSummary(config)}
          </span>
          <span className="hero-pill">
            <Euro size={14} /> {config.budgetEur.toFixed(0)} €
          </span>
          <span className="hero-pill">
            <CalendarDays size={14} /> {config.daysCount} días · {totalMeals} turnos
          </span>
          <span className="hero-pill">
            <Store size={14} />{' '}
            {selectedMarkets.map((m) => m.name).slice(0, 2).join(', ')}
            {selectedMarkets.length > 2 ? ` +${selectedMarkets.length - 2}` : ''}
          </span>
        </div>
      </div>

      <div className="setup-grid">
        {/* Comensales */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <div className="card-icon" aria-hidden="true">
                <Users size={18} />
              </div>
              <div>
                <h2 className="card-title">Comensales por defecto</h2>
                <p className="card-desc">
                  4 por defecto para todo, o distinto según sea desayuno, comida o cena.
                </p>
              </div>
            </div>
            <div className="stepper" role="group" aria-label="Número de comensales por defecto">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Restar comensal"
                onClick={() =>
                  onUpdateConfig({
                    defaultServings: Math.max(1, config.defaultServings - 1),
                    servingsByMealType: {},
                  })
                }
              >
                −
              </button>
              <span className="stepper-val">{config.defaultServings}</span>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Sumar comensal"
                onClick={() =>
                  onUpdateConfig({
                    defaultServings: Math.min(20, config.defaultServings + 1),
                    servingsByMealType: {},
                  })
                }
              >
                +
              </button>
            </div>
          </div>

          <div className="chip-group">
            {[2, 4, 6, 8].map((n) => (
              <button
                key={n}
                type="button"
                className="chip"
                aria-pressed={!hasPerTurnOverride && config.defaultServings === n}
                onClick={() =>
                  onUpdateConfig({ defaultServings: n, servingsByMealType: {} })
                }
              >
                {n} personas
              </button>
            ))}
            {hasPerTurnOverride && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onUpdateConfig({ servingsByMealType: {} })}
              >
                Igualar todos a {config.defaultServings}
              </button>
            )}
          </div>

          <div className="meal-servings-section">
            <span className="meal-servings-heading">O ajusta por turno:</span>
            <div className="meal-servings-grid">
              {(
                [
                  {
                    type: 'breakfast' as const,
                    label: 'Desayuno',
                    active: config.includeBreakfast,
                    value: breakfastServings,
                    icon: Coffee,
                  },
                  {
                    type: 'lunch' as const,
                    label: 'Comida',
                    active: config.includeLunch,
                    value: lunchServings,
                    icon: Sun,
                  },
                  {
                    type: 'dinner' as const,
                    label: 'Cena',
                    active: config.includeDinner,
                    value: dinnerServings,
                    icon: Moon,
                  },
                ] as const
              ).map((row) => {
                const Icon = row.icon;
                const toggleKey =
                  row.type === 'breakfast'
                    ? 'includeBreakfast'
                    : row.type === 'lunch'
                    ? 'includeLunch'
                    : 'includeDinner';
                return (
                  <div
                    key={row.type}
                    className={`meal-serving-row ${row.active ? '' : 'meal-serving-inactive'}`}
                  >
                    <span className="meal-serving-label">
                      <Icon size={14} />
                      {row.label}
                    </span>
                    <div
                      className="stepper stepper-sm"
                      role="group"
                      aria-label={`Comensales por defecto en ${row.label}`}
                    >
                      <button
                        type="button"
                        className="stepper-btn"
                        aria-label={`Restar comensal en ${row.label}`}
                        onClick={() => handleSetTurnServings(row.type, row.value - 1)}
                      >
                        −
                      </button>
                      <span className="stepper-val">{row.value}</span>
                      <button
                        type="button"
                        className="stepper-btn"
                        aria-label={`Sumar comensal en ${row.label}`}
                        onClick={() => handleSetTurnServings(row.type, row.value + 1)}
                      >
                        +
                      </button>
                    </div>
                    {!row.active && (
                      <button
                        type="button"
                        className="meal-activate-pill"
                        onClick={() => onUpdateConfig({ [toggleKey]: true })}
                      >
                        No incluido · Activar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Presupuesto */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <div className="card-icon card-icon-warm" aria-hidden="true">
                <Euro size={18} />
              </div>
              <div>
                <h2 className="card-title">Presupuesto total</h2>
                <p className="card-desc">
                  Sale a ~{costPerPersonMeal.toFixed(2)} € por ración ({totalPortions} raciones).
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <input
                type="number"
                min={10}
                max={2000}
                step={5}
                aria-label="Presupuesto en euros"
                className="input input-inline"
                value={config.budgetEur}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateConfig({ budgetEur: Number.isFinite(val) ? Math.max(0, val) : 0 });
                }}
              />
              <span style={{ fontWeight: 700 }}>€</span>
            </div>
          </div>
          <div className="range-row">
            <span className="badge">25 €</span>
            <input
              type="range"
              min={25}
              max={250}
              step={5}
              aria-label="Ajustar presupuesto"
              value={Math.min(250, Math.max(25, config.budgetEur))}
              onChange={(e) => onUpdateConfig({ budgetEur: Number(e.target.value) })}
            />
            <span className="badge">250 €</span>
          </div>
        </div>

        {/* Días y turnos */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <div className="card-icon card-icon-amber" aria-hidden="true">
                <CalendarDays size={18} />
              </div>
              <div>
                <h2 className="card-title">Días y turnos</h2>
                <p className="card-desc">
                  Elige los días y si quieres desayunos, comidas o cenas.
                </p>
              </div>
            </div>
            <div className="stepper" role="group" aria-label="Días a planificar">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Menos días"
                onClick={() => onUpdateConfig({ daysCount: Math.max(1, config.daysCount - 1) })}
              >
                −
              </button>
              <span className="stepper-val">{config.daysCount}d</span>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Más días"
                onClick={() => onUpdateConfig({ daysCount: Math.min(14, config.daysCount + 1) })}
              >
                +
              </button>
            </div>
          </div>
          <div className="chip-group">
            <button
              type="button"
              className="chip"
              aria-pressed={config.includeBreakfast}
              onClick={() => {
                if (config.includeBreakfast && turnsPerDay <= 1) return;
                onUpdateConfig({ includeBreakfast: !config.includeBreakfast });
              }}
            >
              <Coffee size={15} />
              Desayunos
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={config.includeLunch}
              onClick={() => {
                if (config.includeLunch && turnsPerDay <= 1) return;
                onUpdateConfig({ includeLunch: !config.includeLunch });
              }}
            >
              <Sun size={15} />
              Comidas
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={config.includeDinner}
              onClick={() => {
                if (config.includeDinner && turnsPerDay <= 1) return;
                onUpdateConfig({ includeDinner: !config.includeDinner });
              }}
            >
              <Moon size={15} />
              Cenas
            </button>
            {[5, 7, 14].map((d) => (
              <button
                key={d}
                type="button"
                className="chip"
                aria-pressed={config.daysCount === d}
                onClick={() => onUpdateConfig({ daysCount: d })}
              >
                {d} días
              </button>
            ))}
          </div>
        </div>

        {/* Estilo de cocina */}
        <div className="card">
          <div className="card-head">
            <div className="card-title-row">
              <div className="card-icon" aria-hidden="true">
                <HeartPulse size={18} />
              </div>
              <div>
                <h2 className="card-title">Estilo de cocina</h2>
                <p className="card-desc">
                  Combina varios (ej. Rápida + Saludable o Rápida + Equilibrado).
                </p>
              </div>
            </div>
          </div>
          <div className="chip-group">
            {STYLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const pressed = config.defaultStyles.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  className="chip"
                  title={opt.sub}
                  aria-pressed={pressed}
                  onClick={() => onToggleStyleTag(opt.value)}
                >
                  <Icon size={15} />
                  {opt.label}
                  {pressed && <Check size={14} />}
                </button>
              );
            })}
          </div>
          <p className="card-desc" style={{ marginTop: '0.6rem' }}>
            {describeStyleCombo(config.defaultStyles)}
          </p>
        </div>

        {/* Supermercados */}
        <div className="card card-full">
          <div className="card-head">
            <div className="card-title-row">
              <div className="card-icon" aria-hidden="true">
                <Store size={18} />
              </div>
              <div>
                <h2 className="card-title">Supermercados donde vas a comprar</h2>
                <p className="card-desc">
                  Selecciona uno o varios. Compararemos precios de cada sección y agruparemos la lista.
                </p>
              </div>
            </div>
            <div className="chip-group">
              <button
                type="button"
                className="chip"
                aria-pressed={config.strategy === 'cheapest'}
                onClick={() => onUpdateConfig({ strategy: 'cheapest' })}
              >
                Máximo ahorro
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={config.strategy === 'convenient'}
                onClick={() => onUpdateConfig({ strategy: 'convenient' })}
              >
                Cómodo por pasillo
              </button>
            </div>
          </div>

          <div className="chip-group" style={{ marginBottom: '0.85rem' }}>
            {supermarkets.map((market) => {
              const selected = config.selectedSupermarketIds.includes(market.id);
              return (
                <div key={market.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={selected}
                    onClick={() => onToggleSupermarket(market.id)}
                  >
                    <span className="chip-dot" style={{ backgroundColor: market.color }} />
                    {market.name}
                  </button>
                  {market.isCustom && (
                    <button
                      type="button"
                      className="btn-ghost"
                      aria-label={`Eliminar supermercado ${market.name}`}
                      onClick={() => onRemoveCustomSupermarket(market.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddMarket}
            style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}
          >
            <input
              type="text"
              className="input"
              style={{ maxWidth: '280px' }}
              placeholder="Añadir otro súper (ej. Ahorramas, Consum...)"
              value={newMarketName}
              onChange={(e) => setNewMarketName(e.target.value)}
            />
            <button type="submit" className="btn-secondary">
              <Plus size={16} />
              Añadir súper
            </button>
          </form>
        </div>

        {/* Notas opcionales */}
        <div className="card card-full">
          <div className="card-head">
            <div>
              <h2 className="card-title">Preferencias o notas (opcional)</h2>
              <p className="card-desc">
                Ej: &quot;Sin marisco&quot;, &quot;Más platos de cuchara&quot;, &quot;Cena ligera entre semana&quot;.
              </p>
            </div>
          </div>
          <input
            type="text"
            className="input"
            placeholder="Escribe cualquier preferencia o restricción..."
            value={config.notes}
            onChange={(e) => onUpdateConfig({ notes: e.target.value })}
          />

          <div className="cta-bar">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <button type="button" className="btn-primary" onClick={onGenerateLocal}>
                <Utensils size={18} />
                Generar menú y lista
              </button>

              {hasAIReady ? (
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={isGeneratingAI}
                  onClick={onGenerateAI}
                >
                  <Sparkles size={17} />
                  {isGeneratingAI ? 'Generando con IA...' : 'Generar con IA'}
                </button>
              ) : (
                <button type="button" className="btn-secondary" onClick={onOpenSettings}>
                  <Sparkles size={17} />
                  Conectar IA opcional
                </button>
              )}
            </div>
            <span className="card-desc">
              Motor local instantáneo y gratis · Funciona sin conexión en tu iPhone
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
