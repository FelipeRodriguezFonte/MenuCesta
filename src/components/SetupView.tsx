import { useState } from 'react';
import {
  CalendarDays,
  Clock,
  Euro,
  HeartPulse,
  Plus,
  Sparkles,
  Store,
  Trash2,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import type { AIConfig, GlobalStyleTag, PlannerConfig, Supermarket } from '../types';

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

  const turnsPerDay = (config.includeLunch ? 1 : 0) + (config.includeDinner ? 1 : 0);
  const totalMeals = config.daysCount * turnsPerDay;
  const costPerPersonMeal =
    totalMeals > 0 && config.defaultServings > 0
      ? config.budgetEur / (totalMeals * config.defaultServings)
      : 0;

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
      <div className="setup-grid">
        {/* Comensales */}
        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Users size={18} />
                Comensales por defecto
              </h2>
              <p className="card-desc">
                Por defecto 4 personas en cada comida/cena. Luego puedes cambiar cada plato por separado.
              </p>
            </div>
            <div className="stepper" role="group" aria-label="Número de comensales por defecto">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Restar comensal"
                onClick={() =>
                  onUpdateConfig({ defaultServings: Math.max(1, config.defaultServings - 1) })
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
                  onUpdateConfig({ defaultServings: Math.min(20, config.defaultServings + 1) })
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
                aria-pressed={config.defaultServings === n}
                onClick={() => onUpdateConfig({ defaultServings: n })}
              >
                {n} personas
              </button>
            ))}
          </div>
        </div>

        {/* Presupuesto */}
        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">
                <Euro size={18} />
                Presupuesto total
              </h2>
              <p className="card-desc">
                Sale a ~{costPerPersonMeal.toFixed(2)} € por persona y comida ({totalMeals} turnos).
              </p>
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
            <div>
              <h2 className="card-title">
                <CalendarDays size={18} />
                Días y turnos
              </h2>
              <p className="card-desc">Elige cuántos días planificar y si incluyes comidas y cenas.</p>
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
              aria-pressed={config.includeLunch}
              onClick={() => {
                if (config.includeLunch && !config.includeDinner) return;
                onUpdateConfig({ includeLunch: !config.includeLunch });
              }}
            >
              ☀️ Comidas
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={config.includeDinner}
              onClick={() => {
                if (config.includeDinner && !config.includeLunch) return;
                onUpdateConfig({ includeDinner: !config.includeDinner });
              }}
            >
              🌙 Cenas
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
            <div>
              <h2 className="card-title">
                <HeartPulse size={18} />
                Estilo de cocina
              </h2>
              <p className="card-desc">
                Puedes combinar varios (ej. Rápida + Saludable o Rápida + Equilibrado) y ajustar cada plato luego.
              </p>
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
            <div>
              <h2 className="card-title">
                <Store size={18} />
                Supermercados donde vas a comprar
              </h2>
              <p className="card-desc">
                Selecciona uno o varios. Compararemos precios de cada sección y agruparemos la lista.
              </p>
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
