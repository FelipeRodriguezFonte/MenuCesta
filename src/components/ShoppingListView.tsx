import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Home,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  AISLE_ORDER,
  formatShoppingAmount,
  formatShoppingListForShare,
  resolveActiveSupermarkets,
} from '../engine/shoppingListEngine';
import type {
  Aisle,
  BudgetAudit,
  ManualShoppingItemInput,
  PlannerConfig,
  ShoppingItem,
  Supermarket,
} from '../types';

interface ShoppingListViewProps {
  config: PlannerConfig;
  supermarkets: Supermarket[];
  items: ShoppingItem[];
  audit: BudgetAudit;
  onUpdateConfig: (partial: Partial<PlannerConfig>) => void;
  onToggleChecked: (item: ShoppingItem) => void;
  onTogglePantry: (item: ShoppingItem) => void;
  onUpdateIngredientPrice: (ingredientId: string, price: number) => void;
  onAddManualItem: (item: Omit<ManualShoppingItemInput, 'id'>) => void;
  onRemoveManualItem: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function ShoppingListView({
  config,
  supermarkets,
  items,
  audit,
  onUpdateConfig,
  onToggleChecked,
  onTogglePantry,
  onUpdateIngredientPrice,
  onAddManualItem,
  onRemoveManualItem,
  onNotify,
}: ShoppingListViewProps) {
  const [groupBy, setGroupBy] = useState<'supermarket' | 'aisle'>('supermarket');
  const [hidePantry, setHidePantry] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  // Manual item form state
  const activeMarkets = resolveActiveSupermarkets(supermarkets, config.selectedSupermarketIds);
  const [manualName, setManualName] = useState('');
  const [manualAisle, setManualAisle] = useState<Aisle>('Varios');
  const [manualMarketId, setManualMarketId] = useState(activeMarkets[0]?.id ?? 'mercadona');
  const [manualPrice, setManualPrice] = useState('2.00');

  const marketById = new Map(supermarkets.map((m) => [m.id, m]));

  const visibleItems = hidePantry ? items.filter((i) => !i.inPantry) : items;
  const toBuyItems = items.filter((i) => !i.inPantry);
  const checkedCount = toBuyItems.filter((i) => i.checked).length;

  // Group items
  const groups = new Map<string, { title: string; color?: string; items: ShoppingItem[] }>();
  for (const item of visibleItems) {
    if (groupBy === 'supermarket') {
      const m = marketById.get(item.supermarketId);
      const key = item.supermarketId;
      const entry = groups.get(key) ?? {
        title: m?.name ?? 'Supermercado',
        color: m?.color,
        items: [],
      };
      entry.items.push(item);
      groups.set(key, entry);
    } else {
      const key = item.aisle;
      const entry = groups.get(key) ?? {
        title: item.aisle,
        items: [],
      };
      entry.items.push(item);
      groups.set(key, entry);
    }
  }

  const handleShare = async () => {
    const text = formatShoppingListForShare(items, supermarkets, audit);
    if (window.webkit?.messageHandlers?.share) {
      window.webkit.messageHandlers.share.postMessage({
        title: 'Lista de compra MenuCesta',
        text,
      });
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Lista de compra MenuCesta', text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Lista copiada al portapapeles');
    } catch {
      onNotify('No se pudo copiar automáticamente');
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = manualName.trim();
    if (!trimmed) return;
    const parsedPrice = Number.parseFloat(manualPrice.replace(',', '.'));
    const safePrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;
    const safeMarketId = activeMarkets.some((m) => m.id === manualMarketId)
      ? manualMarketId
      : activeMarkets[0]?.id ?? 'mercadona';

    onAddManualItem({
      name: trimmed,
      aisle: manualAisle,
      supermarketId: safeMarketId,
      packsToBuy: 1,
      unitPackPrice: safePrice,
      checked: false,
      inPantry: false,
    });
    setManualName('');
    setManualPrice('2.00');
  };

  return (
    <section aria-label="Lista de la compra">
      {/* Top Budget & Progress Summary */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-head" style={{ marginBottom: '0.5rem' }}>
          <div>
            <h2 className="card-title">Resumen de compra</h2>
            <p className="card-desc">
              {checkedCount} de {toBuyItems.length} productos en el carro · Presupuesto:{' '}
              {audit.targetBudget.toFixed(2)} €
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>
              {audit.payablePackTotal.toFixed(2)} €
            </div>
            <span
              className={`badge ${audit.overBudgetBy > 0 ? 'badge-warm' : 'badge-brand'}`}
            >
              {audit.overBudgetBy > 0
                ? `+${audit.overBudgetBy.toFixed(2)} € sobre límite`
                : `${(audit.targetBudget - audit.payablePackTotal).toFixed(2)} € disponibles`}
            </span>
          </div>
        </div>
        <progress
          className="progress-bar"
          max={Math.max(1, toBuyItems.length)}
          value={checkedCount}
          aria-label="Progreso de productos comprados"
        />
      </div>

      {audit.overBudgetBy > 0 && (
        <div className="banner banner-warn" style={{ marginBottom: '1rem' }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            Superas el presupuesto en <strong>{audit.overBudgetBy.toFixed(2)} €</strong>. Usa el
            botón <strong>Ya tengo</strong> en aceite, sal o básicos que tengas en casa para
            descontarlos al instante.
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="shopping-toolbar">
        <div className="chip-group">
          <button
            type="button"
            className="chip"
            aria-pressed={groupBy === 'supermarket'}
            onClick={() => setGroupBy('supermarket')}
          >
            Por supermercado
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={groupBy === 'aisle'}
            onClick={() => setGroupBy('aisle')}
          >
            Por pasillo
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={config.strategy === 'cheapest'}
            onClick={() =>
              onUpdateConfig({
                strategy: config.strategy === 'cheapest' ? 'convenient' : 'cheapest',
              })
            }
          >
            {config.strategy === 'cheapest' ? 'Modo ahorro máximo' : 'Modo pasillo cómodo'}
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={hidePantry}
            onClick={() => setHidePantry((v) => !v)}
          >
            Ocultar despensa ({items.filter((i) => i.inPantry).length})
          </button>
        </div>

        <button type="button" className="btn-secondary" onClick={handleShare}>
          {typeof navigator !== 'undefined' && 'share' in navigator ? (
            <Share2 size={16} />
          ) : (
            <Copy size={16} />
          )}
          Compartir / Copiar
        </button>
      </div>

      {/* Grouped Shopping Items */}
      {Array.from(groups.entries()).map(([key, group]) => {
        const groupTotal = group.items
          .filter((i) => !i.inPantry)
          .reduce((acc, i) => acc + i.estimatedPackCost, 0);

        return (
          <div key={key} className="shopping-group">
            <div className="shopping-group-header">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                {group.color && (
                  <span className="chip-dot" style={{ backgroundColor: group.color }} />
                )}
                {group.title} ({group.items.length})
              </span>
              <span>{groupTotal.toFixed(2)} €</span>
            </div>

            {group.items.map((item) => {
              const market = marketById.get(item.supermarketId);
              const isEditing = editingPriceId === item.id;

              return (
                <div
                  key={item.id}
                  className={`shopping-item ${
                    item.checked || item.inPantry ? 'shopping-item-checked' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    className="brand-check"
                    style={{ width: '20px', height: '20px', marginTop: '3px' }}
                    checked={item.checked}
                    aria-label={`Marcar ${item.name} como comprado`}
                    onChange={() => onToggleChecked(item)}
                  />

                  <div>
                    <div className="shopping-item-name">
                      {item.name}{' '}
                      <span className="badge" style={{ marginLeft: '0.25rem' }}>
                        {item.packsToBuy} × {item.packLabel}
                      </span>
                    </div>
                    <div className="shopping-item-meta">
                      Necesitas {formatShoppingAmount(item)} · {item.aisle}
                      {groupBy === 'aisle' && market ? ` · ${market.name}` : ''}
                    </div>
                    {item.usedInMeals.length > 0 && (
                      <div className="shopping-item-meta" title={item.usedInMeals.join('\n')}>
                        Para: {item.usedInMeals.slice(0, 2).join(', ')}
                        {item.usedInMeals.length > 2
                          ? ` y ${item.usedInMeals.length - 2} más`
                          : ''}
                      </div>
                    )}
                  </div>

                  <div className="shopping-item-right">
                    {isEditing && item.ingredientId ? (
                      <form
                        style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = Number.parseFloat(priceDraft.replace(',', '.'));
                          if (Number.isFinite(val) && val >= 0 && item.ingredientId) {
                            onUpdateIngredientPrice(item.ingredientId, val);
                          }
                          setEditingPriceId(null);
                        }}
                      >
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          aria-label={`Precio de envase para ${item.name}`}
                          className="input"
                          style={{ width: '74px', padding: '0.25rem 0.4rem', fontSize: '0.84rem' }}
                          value={priceDraft}
                          autoFocus
                          onChange={(e) => setPriceDraft(e.target.value)}
                        />
                        <button type="submit" className="icon-btn" style={{ minWidth: 32, minHeight: 32, padding: 4 }} aria-label="Guardar precio">
                          <Check size={14} />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="price-pill"
                        title={item.ingredientId ? 'Pulsa para ajustar el precio por envase' : undefined}
                        onClick={() => {
                          if (!item.ingredientId) return;
                          setEditingPriceId(item.id);
                          setPriceDraft(item.unitPackPrice.toFixed(2));
                        }}
                      >
                        {item.inPantry ? '0.00 €' : `${item.estimatedPackCost.toFixed(2)} €`}
                      </button>
                    )}

                    <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                      <button
                        type="button"
                        className={`badge ${item.inPantry ? 'badge-brand' : ''}`}
                        style={{ border: 0, cursor: 'pointer' }}
                        aria-pressed={item.inPantry}
                        onClick={() => onTogglePantry(item)}
                      >
                        <Home size={11} />
                        {item.inPantry ? 'En casa' : 'Ya tengo'}
                      </button>
                      {item.isManual && (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '0.2rem' }}
                          aria-label={`Eliminar ${item.name}`}
                          onClick={() => onRemoveManualItem(item.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}

      {/* Add Manual Item */}
      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '0.65rem' }}>
          <Plus size={17} />
          Añadir artículo extra a la lista (fruta, café, limpieza...)
        </h2>
        <form className="add-manual-form" onSubmit={handleAddManual}>
          <div>
            <label className="stat-label" htmlFor="manual-name">
              Producto
            </label>
            <input
              id="manual-name"
              type="text"
              className="input"
              placeholder="Ej. Plátanos de Canarias"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
            />
          </div>
          <div>
            <label className="stat-label" htmlFor="manual-aisle">
              Pasillo
            </label>
            <select
              id="manual-aisle"
              className="select"
              value={manualAisle}
              onChange={(e) => setManualAisle(e.target.value as Aisle)}
            >
              {AISLE_ORDER.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="stat-label" htmlFor="manual-market">
              Súper
            </label>
            <select
              id="manual-market"
              className="select"
              value={manualMarketId}
              onChange={(e) => setManualMarketId(e.target.value)}
            >
              {activeMarkets.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="stat-label" htmlFor="manual-price">
              Precio (€)
            </label>
            <input
              id="manual-price"
              type="number"
              min="0"
              step="0.05"
              className="input"
              value={manualPrice}
              onChange={(e) => setManualPrice(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary">
            <Plus size={16} />
            Añadir
          </button>
        </form>
      </div>
    </section>
  );
}
