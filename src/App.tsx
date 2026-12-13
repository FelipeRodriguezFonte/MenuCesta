import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Settings,
  ShoppingBasket,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react';
import { MenuView } from './components/MenuView';
import { RecipeDialog } from './components/RecipeDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { SetupView } from './components/SetupView';
import { ShoppingListView } from './components/ShoppingListView';
import { generatePlanWithAI } from './engine/aiService';
import {
  createDefaultSlots,
  estimateRecipeCostForServings,
  generateMealPlan,
  getEffectiveServings,
  getEffectiveStyles,
  normalizeConfig,
  normalizeGlobalStyleTags,
  RECIPE_BY_ID,
  swapSlotRecipe,
} from './engine/plannerEngine';
import {
  buildShoppingList,
  formatDefaultServingsSummary,
  resolveActiveSupermarkets,
} from './engine/shoppingListEngine';
import { createInitialState, loadAppState, saveAppState } from './engine/storage';
import type {
  AIConfig,
  AppState,
  GlobalStyleTag,
  ManualShoppingItemInput,
  MealSlot,
  PlannerConfig,
  ShoppingItem,
} from './types';

type ActiveTab = 'setup' | 'menu' | 'shopping';

const CUSTOM_MARKET_COLORS = ['#8a4fff', '#d97706', '#0d9488', '#db2777', '#2563eb'];

export function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('setup');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [recipeSlotId, setRecipeSlotId] = useState<string | null>(null);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [seedCounter, setSeedCounter] = useState(11);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const shoppingResult = useMemo(
    () =>
      buildShoppingList({
        slots: state.slots,
        config: state.config,
        supermarkets: state.supermarkets,
        customPrices: state.customPrices,
        itemStates: state.itemStates,
        manualItems: state.manualItems,
        aiShoppingItems: state.aiShoppingItems,
      }),
    [
      state.slots,
      state.config,
      state.supermarkets,
      state.customPrices,
      state.itemStates,
      state.manualItems,
      state.aiShoppingItems,
    ]
  );

  const handleUpdateConfig = useCallback((partial: Partial<PlannerConfig>) => {
    setState((prev) => {
      const nextConfig = normalizeConfig({ ...prev.config, ...partial });
      const nextSlots = createDefaultSlots(nextConfig, prev.slots);
      return {
        ...prev,
        config: nextConfig,
        slots: nextSlots,
      };
    });
  }, []);

  const handleToggleStyleTag = useCallback(
    (tag: GlobalStyleTag) => {
      setState((prev) => {
        const current = prev.config.defaultStyles;
        const exists = current.includes(tag);
        if (exists && current.length <= 1) {
          showToast('Selecciona al menos un estilo de cocina');
          return prev;
        }
        const nextRaw = exists ? current.filter((t) => t !== tag) : [...current, tag];
        const nextStyles = normalizeGlobalStyleTags(nextRaw);
        return {
          ...prev,
          config: { ...prev.config, defaultStyles: nextStyles },
        };
      });
    },
    [showToast]
  );

  const handleToggleSupermarket = useCallback(
    (marketId: string) => {
      setState((prev) => {
        const exists = prev.config.selectedSupermarketIds.includes(marketId);
        if (exists && prev.config.selectedSupermarketIds.length <= 1) {
          showToast('Debe quedar al menos 1 supermercado seleccionado');
          return prev;
        }
        const nextIds = exists
          ? prev.config.selectedSupermarketIds.filter((id) => id !== marketId)
          : [...prev.config.selectedSupermarketIds, marketId];
        return {
          ...prev,
          config: { ...prev.config, selectedSupermarketIds: nextIds },
        };
      });
    },
    [showToast]
  );

  const handleAddCustomSupermarket = useCallback(
    (name: string) => {
      const clean = name.trim().slice(0, 40);
      if (!clean) return;
      const slug = `custom_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`;
      setState((prev) => {
        const color = CUSTOM_MARKET_COLORS[prev.supermarkets.length % CUSTOM_MARKET_COLORS.length];
        return {
          ...prev,
          supermarkets: [
            ...prev.supermarkets,
            {
              id: slug,
              name: clean,
              color,
              priceFactor: 1.0,
              aisleFactors: {},
              isCustom: true,
            },
          ],
          config: {
            ...prev.config,
            selectedSupermarketIds: [...prev.config.selectedSupermarketIds, slug],
          },
        };
      });
      showToast(`Supermercado "${clean}" añadido`);
    },
    [showToast]
  );

  const handleRemoveCustomSupermarket = useCallback(
    (marketId: string) => {
      setState((prev) => {
        const remainingMarkets = prev.supermarkets.filter((m) => m.id !== marketId);
        if (remainingMarkets.length === 0) return prev;
        let nextSelected = prev.config.selectedSupermarketIds.filter((id) => id !== marketId);
        if (nextSelected.length === 0) {
          nextSelected = [remainingMarkets[0].id];
        }
        const fallbackMarketId = nextSelected[0];
        // Clean up manualItems referencing removed supermarketId
        const nextManualItems = prev.manualItems.map((m) =>
          m.supermarketId === marketId ? { ...m, supermarketId: fallbackMarketId } : m
        );
        return {
          ...prev,
          supermarkets: remainingMarkets,
          config: { ...prev.config, selectedSupermarketIds: nextSelected },
          manualItems: nextManualItems,
        };
      });
    },
    []
  );

  const handleGenerateLocal = useCallback(() => {
    const nextSeed = seedCounter + 1;
    setSeedCounter(nextSeed);
    setState((prev) => {
      const result = generateMealPlan({
        config: prev.config,
        currentSlots: prev.slots,
        supermarkets: prev.supermarkets,
        customPrices: prev.customPrices,
        itemStates: prev.itemStates,
        manualItems: prev.manualItems,
        seed: nextSeed,
      });
      return {
        ...prev,
        slots: result.slots,
        aiShoppingItems: null,
        lastGeneratedAt: new Date().toISOString(),
      };
    });
    setActiveTab('menu');
    showToast('Menú semanal y lista actualizados');
  }, [seedCounter, showToast]);

  const handleGenerateAI = useCallback(async () => {
    setIsGeneratingAI(true);
    try {
      const baseSlots = createDefaultSlots(state.config, state.slots);
      const res = await generatePlanWithAI({
        aiConfig: state.aiConfig,
        slots: baseSlots,
        config: state.config,
        supermarkets: state.supermarkets,
      });
      setState((prev) => ({
        ...prev,
        slots: res.slots,
        aiShoppingItems: res.shoppingItems,
        lastGeneratedAt: new Date().toISOString(),
      }));
      setActiveTab('menu');
      showToast('Menú generado con IA correctamente');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al conectar con la IA';
      showToast(msg);
    } finally {
      setIsGeneratingAI(false);
    }
  }, [state.aiConfig, state.config, state.slots, state.supermarkets, showToast]);

  const handleSwapSlot = useCallback((slotId: string) => {
    setState((prev) => ({
      ...prev,
      slots: swapSlotRecipe({
        slotId,
        slots: prev.slots,
        config: prev.config,
        supermarkets: prev.supermarkets,
        customPrices: prev.customPrices,
      }),
      aiShoppingItems: null,
    }));
  }, []);

  const handleUpdateSlot = useCallback(
    (
      slotId: string,
      updater: (slot: MealSlot) => MealSlot,
      autoSwapIfStyleMismatch = false
    ) => {
      setState((prev) => {
        let nextSlots = prev.slots.map((s) => (s.id === slotId ? updater(s) : s));
        if (autoSwapIfStyleMismatch) {
          const updated = nextSlots.find((s) => s.id === slotId);
          if (updated && updated.enabled && !updated.locked) {
            const targetStyles = getEffectiveStyles(updated, prev.config);
            const currentRecipe = updated.recipeId ? RECIPE_BY_ID[updated.recipeId] : null;
            if (!currentRecipe || !targetStyles.every((st) => currentRecipe.styles.includes(st))) {
              nextSlots = swapSlotRecipe({
                slotId,
                slots: nextSlots,
                config: prev.config,
                supermarkets: prev.supermarkets,
                customPrices: prev.customPrices,
              });
            }
          }
        }
        return {
          ...prev,
          slots: nextSlots,
        };
      });
    },
    []
  );

  const handleToggleChecked = useCallback((item: ShoppingItem) => {
    setState((prev) => {
      if (item.isManual) {
        return {
          ...prev,
          manualItems: prev.manualItems.map((m) =>
            m.id === item.id ? { ...m, checked: !m.checked } : m
          ),
        };
      }
      const key = item.ingredientId || item.id;
      const cur = prev.itemStates[key] ?? {};
      return {
        ...prev,
        itemStates: {
          ...prev.itemStates,
          [key]: { ...cur, checked: !item.checked },
        },
      };
    });
  }, []);

  const handleTogglePantry = useCallback((item: ShoppingItem) => {
    setState((prev) => {
      if (item.isManual) {
        return {
          ...prev,
          manualItems: prev.manualItems.map((m) =>
            m.id === item.id ? { ...m, inPantry: !m.inPantry } : m
          ),
        };
      }
      const key = item.ingredientId || item.id;
      const cur = prev.itemStates[key] ?? {};
      return {
        ...prev,
        itemStates: {
          ...prev.itemStates,
          [key]: { ...cur, inPantry: !item.inPantry },
        },
      };
    });
  }, []);

  const handleUpdateIngredientPrice = useCallback((ingredientId: string, price: number) => {
    setState((prev) => ({
      ...prev,
      customPrices: {
        ...prev.customPrices,
        [ingredientId]: Math.round(price * 100) / 100,
      },
    }));
  }, []);

  const handleAddManualItem = useCallback(
    (input: Omit<ManualShoppingItemInput, 'id'>) => {
      setState((prev) => ({
        ...prev,
        manualItems: [
          ...prev.manualItems,
          { ...input, id: `manual_${Date.now().toString(36)}` },
        ],
      }));
      showToast(`Añadido "${input.name}"`);
    },
    [showToast]
  );

  const handleRemoveManualItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      manualItems: prev.manualItems.filter((m) => m.id !== id),
    }));
  }, []);

  const handleUpdateAIConfig = useCallback((partial: Partial<AIConfig>) => {
    setState((prev) => ({
      ...prev,
      aiConfig: { ...prev.aiConfig, ...partial },
    }));
  }, []);

  const recipeDialogSlot = useMemo(
    () => state.slots.find((s) => s.id === recipeSlotId) ?? null,
    [state.slots, recipeSlotId]
  );

  const recipeDialogRecipe = recipeDialogSlot?.recipeId
    ? RECIPE_BY_ID[recipeDialogSlot.recipeId] ?? null
    : null;

  const activeMarkets = resolveActiveSupermarkets(
    state.supermarkets,
    state.config.selectedSupermarketIds
  );

  const pendingBuyCount = shoppingResult.items.filter((i) => !i.inPantry && !i.checked).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-lockup">
            <div className="brand-badge" aria-hidden="true">
              <UtensilsCrossed size={20} />
            </div>
            <div>
              <h1 className="brand-name">MenuCesta</h1>
              <p className="brand-sub">
                {formatDefaultServingsSummary(state.config)} ·{' '}
                {shoppingResult.audit.payablePackTotal.toFixed(2)} € /{' '}
                {state.config.budgetEur.toFixed(0)} €
              </p>
            </div>
          </div>

          <nav className="desktop-tabs" aria-label="Secciones principales">
            <button
              type="button"
              className="tab-btn"
              aria-selected={activeTab === 'setup'}
              onClick={() => setActiveTab('setup')}
            >
              <SlidersHorizontal size={16} />
              Planificar
            </button>
            <button
              type="button"
              className="tab-btn"
              aria-selected={activeTab === 'menu'}
              onClick={() => setActiveTab('menu')}
            >
              <CalendarCheck size={16} />
              Menú ({state.slots.filter((s) => s.enabled).length})
            </button>
            <button
              type="button"
              className="tab-btn"
              aria-selected={activeTab === 'shopping'}
              onClick={() => setActiveTab('shopping')}
            >
              <ShoppingBasket size={16} />
              Compra ({pendingBuyCount})
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Abrir ajustes, IA e instalación iPhone"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={17} />
              <span style={{ display: 'inline' }}>Ajustes</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'setup' && (
          <SetupView
            config={state.config}
            supermarkets={state.supermarkets}
            aiConfig={state.aiConfig}
            isGeneratingAI={isGeneratingAI}
            onUpdateConfig={handleUpdateConfig}
            onToggleStyleTag={handleToggleStyleTag}
            onToggleSupermarket={handleToggleSupermarket}
            onAddCustomSupermarket={handleAddCustomSupermarket}
            onRemoveCustomSupermarket={handleRemoveCustomSupermarket}
            onGenerateLocal={handleGenerateLocal}
            onGenerateAI={handleGenerateAI}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'menu' && (
          <MenuView
            config={state.config}
            slots={state.slots}
            supermarkets={state.supermarkets}
            customPrices={state.customPrices}
            audit={shoppingResult.audit}
            onRegenerateAll={handleGenerateLocal}
            onSwapSlot={handleSwapSlot}
            onUpdateSlot={handleUpdateSlot}
            onOpenRecipe={(id) => setRecipeSlotId(id)}
            onGoToShopping={() => setActiveTab('shopping')}
          />
        )}

        {activeTab === 'shopping' && (
          <ShoppingListView
            config={state.config}
            supermarkets={state.supermarkets}
            items={shoppingResult.items}
            audit={shoppingResult.audit}
            onUpdateConfig={handleUpdateConfig}
            onToggleChecked={handleToggleChecked}
            onTogglePantry={handleTogglePantry}
            onUpdateIngredientPrice={handleUpdateIngredientPrice}
            onAddManualItem={handleAddManualItem}
            onRemoveManualItem={handleRemoveManualItem}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Mobile iOS-style Bottom Navigation */}
      <nav className="mobile-tabbar" aria-label="Navegación inferior">
        <button
          type="button"
          className="mobile-tab-btn"
          aria-selected={activeTab === 'setup'}
          onClick={() => setActiveTab('setup')}
        >
          <SlidersHorizontal size={20} />
          Planificar
        </button>
        <button
          type="button"
          className="mobile-tab-btn"
          aria-selected={activeTab === 'menu'}
          onClick={() => setActiveTab('menu')}
        >
          <CalendarCheck size={20} />
          Menú
        </button>
        <button
          type="button"
          className="mobile-tab-btn"
          aria-selected={activeTab === 'shopping'}
          onClick={() => setActiveTab('shopping')}
        >
          <ShoppingBasket size={20} />
          Compra ({pendingBuyCount})
        </button>
      </nav>

      {/* Native <dialog> Modals */}
      <RecipeDialog
        open={recipeSlotId !== null}
        slot={recipeDialogSlot}
        recipe={recipeDialogRecipe}
        servings={
          recipeDialogSlot ? getEffectiveServings(recipeDialogSlot, state.config) : 4
        }
        styles={
          recipeDialogSlot ? getEffectiveStyles(recipeDialogSlot, state.config) : ['saludable']
        }
        estimatedCost={
          recipeDialogSlot && recipeDialogRecipe
            ? estimateRecipeCostForServings(
                recipeDialogRecipe,
                getEffectiveServings(recipeDialogSlot, state.config),
                activeMarkets,
                state.customPrices
              )
            : recipeDialogSlot?.customMeal?.estimatedCost ?? 0
        }
        onClose={() => setRecipeSlotId(null)}
      />

      <SettingsDialog
        open={settingsOpen}
        aiConfig={state.aiConfig}
        customPricesCount={Object.keys(state.customPrices).length}
        onClose={() => setSettingsOpen(false)}
        onUpdateAIConfig={handleUpdateAIConfig}
        onResetCustomPrices={() => {
          setState((prev) => ({ ...prev, customPrices: {} }));
          showToast('Precios personalizados restablecidos');
        }}
        onResetAllData={() => {
          setState(createInitialState());
          setSettingsOpen(false);
          setActiveTab('setup');
          showToast('Aplicación restablecida (4 personas por defecto)');
        }}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
