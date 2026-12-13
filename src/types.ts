export type MealStyle = 'saludable' | 'rapida' | 'con_tiempo';

export type GlobalStyleTag = 'equilibrado' | MealStyle;

export type MealType = 'breakfast' | 'lunch' | 'dinner';

export type Aisle =
  | 'Frutería'
  | 'Carnicería'
  | 'Pescadería'
  | 'Lácteos y huevos'
  | 'Despensa'
  | 'Panadería'
  | 'Congelados'
  | 'Varios';

export type ProteinGroup =
  | 'pollo'
  | 'cerdo'
  | 'ternera'
  | 'pescado'
  | 'huevo'
  | 'legumbre'
  | 'vegetal'
  | 'lacteo';

export interface Supermarket {
  id: string;
  name: string;
  color: string;
  priceFactor: number;
  aisleFactors: Partial<Record<Aisle, number>>;
  isCustom?: boolean;
}

export interface IngredientCatalogItem {
  id: string;
  name: string;
  aisle: Aisle;
  unit: 'g' | 'ml' | 'ud';
  packSize: number;
  packLabel: string;
  basePricePerPack: number;
  supermarketOverrides?: Record<string, number>;
}

export interface RecipeIngredient {
  ingredientId: string;
  amountPerServing: number;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  mealTypes: MealType[];
  styles: MealStyle[];
  prepMinutes: number;
  proteinGroup: ProteinGroup;
  caloriesPerServing: number;
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface CustomMeal {
  name: string;
  description: string;
  prepMinutes: number;
  styles: MealStyle[];
  steps: string[];
  estimatedCost: number;
  ingredientsText: string[];
}

export interface MealSlot {
  id: string;
  dayIndex: number;
  dayLabel: string;
  mealType: MealType;
  enabled: boolean;
  servingsOverride: number | null;
  styleOverrides: MealStyle[] | null;
  locked: boolean;
  recipeId: string | null;
  customMeal?: CustomMeal;
}

export interface PlannerConfig {
  defaultServings: number;
  servingsByMealType?: Partial<Record<MealType, number>>;
  budgetEur: number;
  daysCount: number;
  includeBreakfast: boolean;
  includeLunch: boolean;
  includeDinner: boolean;
  defaultStyles: GlobalStyleTag[];
  selectedSupermarketIds: string[];
  strategy: 'cheapest' | 'convenient';
  notes: string;
}

export interface ShoppingItem {
  id: string;
  ingredientId?: string;
  name: string;
  aisle: Aisle;
  supermarketId: string;
  neededAmount: number;
  unit: 'g' | 'ml' | 'ud' | 'pack';
  packsToBuy: number;
  packLabel: string;
  unitPackPrice: number;
  estimatedPackCost: number;
  estimatedUsedCost: number;
  usedInMeals: string[];
  checked: boolean;
  inPantry: boolean;
  isManual?: boolean;
}

export interface BudgetAudit {
  targetBudget: number;
  packTotal: number;
  pantrySavings: number;
  payablePackTotal: number;
  consumedTotal: number;
  overBudgetBy: number;
  unscheduledSlots: number;
  warnings: string[];
}

export interface AIConfig {
  provider: 'local' | 'gemini' | 'openai';
  apiKey: string;
  model: string;
}

export interface ItemStateOverride {
  checked?: boolean;
  inPantry?: boolean;
}

export interface ManualShoppingItemInput {
  id: string;
  name: string;
  aisle: Aisle;
  supermarketId: string;
  packsToBuy: number;
  unitPackPrice: number;
  checked: boolean;
  inPantry: boolean;
}

export interface AppState {
  version: number;
  config: PlannerConfig;
  supermarkets: Supermarket[];
  slots: MealSlot[];
  customPrices: Record<string, number>;
  itemStates: Record<string, ItemStateOverride>;
  manualItems: ManualShoppingItemInput[];
  aiShoppingItems: ShoppingItem[] | null;
  aiConfig: AIConfig;
  lastGeneratedAt: string | null;
}

declare global {
  interface Window {
    webkit?: {
      messageHandlers?: {
        share?: {
          postMessage: (message: { title?: string; text: string }) => void;
        };
      };
    };
  }
}
