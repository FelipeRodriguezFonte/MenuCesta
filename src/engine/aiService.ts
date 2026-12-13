import type {
  AIConfig,
  Aisle,
  BudgetAudit,
  MealSlot,
  MealStyle,
  PlannerConfig,
  ShoppingItem,
  Supermarket,
} from '../types';
import {
  getEffectiveServings,
  getEffectiveStyles,
  normalizeConfig,
  normalizeMealStyles,
} from './plannerEngine';
import { roundMoney } from './pricing';
import { resolveActiveSupermarkets } from './shoppingListEngine';

const VALID_AISLES: Set<Aisle> = new Set([
  'Frutería',
  'Carnicería',
  'Pescadería',
  'Lácteos y huevos',
  'Despensa',
  'Panadería',
  'Congelados',
  'Varios',
]);

const VALID_STYLES: Set<MealStyle> = new Set(['saludable', 'rapida', 'con_tiempo']);

/**
 * Single-pass text sanitization (Rule #3):
 * Decodes at most one pass of known basic HTML entities (case-insensitive hex/decimal),
 * rejects null/surrogate/out-of-range code points, and strips angle brackets so no HTML
 * injection or double-decoding (`&#38;lt;` -> `&lt;` -> `<`) can ever occur.
 */
export function sanitizeTextSinglePass(raw: unknown, maxLen = 200): string {
  if (typeof raw !== 'string') return '';

  const entityMap: Record<string, string> = {
    '&amp;': '&',
    '&quot;': '"',
    '&apos;': "'",
    '&#39;': "'",
    '&nbsp;': ' ',
  };

  const singlePass = raw.replace(
    /&(?:amp|quot|apos|nbsp|#0*[1-9][0-9]{0,5}|#[xX]0*[1-9a-fA-F][0-9a-fA-F]{0,4}|#0+|#[xX]0+);/g,
    (match) => {
      const lower = match.toLowerCase();
      if (entityMap[lower]) return entityMap[lower];
      if (lower.startsWith('&#x')) {
        const cp = Number.parseInt(lower.slice(3, -1), 16);
        if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
          return '';
        }
        // Never decode '<' (60) or '>' (62) from numeric entities
        if (cp === 60 || cp === 62) return '';
        return String.fromCodePoint(cp);
      }
      if (lower.startsWith('&#')) {
        const cp = Number.parseInt(lower.slice(2, -1), 10);
        if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
          return '';
        }
        if (cp === 60 || cp === 62) return '';
        return String.fromCodePoint(cp);
      }
      return match;
    }
  );

  return singlePass
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeIngredientKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractJsonObjectText(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('La respuesta de la IA no contiene un objeto JSON válido.');
  }
  return candidate.slice(firstBrace, lastBrace + 1);
}

function safePositiveNumber(val: unknown, fallback: number, min = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return val < min ? fallback : val;
}

export interface AIPlanParseResult {
  slots: MealSlot[];
  shoppingItems: ShoppingItem[];
  audit: BudgetAudit;
}

export function parseAIPlanResponse(params: {
  rawResponse: string;
  baseSlots: MealSlot[];
  config: PlannerConfig;
  supermarkets: Supermarket[];
}): AIPlanParseResult {
  const config = normalizeConfig(params.config);
  const activeMarkets = resolveActiveSupermarkets(
    params.supermarkets,
    config.selectedSupermarketIds
  );
  const fallbackMarket = activeMarkets[0];
  const marketById = new Map(activeMarkets.map((m) => [m.id, m]));
  const marketByName = new Map(activeMarkets.map((m) => [m.name.toLowerCase(), m]));

  const jsonText = extractJsonObjectText(params.rawResponse);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('No se pudo interpretar el JSON devuelto por la IA.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El formato de respuesta de la IA no es válido.');
  }

  const record = parsed as Record<string, unknown>;
  const rawMeals = Array.isArray(record.meals) ? record.meals : [];
  const rawList = Array.isArray(record.shoppingList) ? record.shoppingList : [];

  const mealBySlotId = new Map<string, Record<string, unknown>>();
  for (const m of rawMeals) {
    if (m && typeof m === 'object') {
      const mRec = m as Record<string, unknown>;
      const slotId = typeof mRec.slotId === 'string' ? mRec.slotId.trim() : '';
      if (slotId && !mealBySlotId.has(slotId)) {
        mealBySlotId.set(slotId, mRec);
      }
    }
  }

  let unscheduledSlots = 0;
  const updatedSlots: MealSlot[] = params.baseSlots.map((slot) => {
    if (!slot.enabled || slot.locked) return slot;
    const aiMeal = mealBySlotId.get(slot.id);
    if (!aiMeal) {
      unscheduledSlots += 1;
      return { ...slot, recipeId: null, customMeal: undefined };
    }

    const name = sanitizeTextSinglePass(aiMeal.name, 90);
    if (!name) {
      unscheduledSlots += 1;
      return { ...slot, recipeId: null, customMeal: undefined };
    }

    const description = sanitizeTextSinglePass(aiMeal.description, 180) || 'Plato generado por IA.';
    const prepMinutes = Math.max(5, Math.min(180, Math.round(safePositiveNumber(aiMeal.prepMinutes, 25, 5))));
    const rawStylesArr = normalizeMealStyles(aiMeal.styles);
    const rawStyle = typeof aiMeal.style === 'string' ? aiMeal.style.trim() : '';
    const styles: MealStyle[] = rawStylesArr
      ? rawStylesArr
      : VALID_STYLES.has(rawStyle as MealStyle)
      ? [rawStyle as MealStyle]
      : getEffectiveStyles(slot, config);

    const steps = Array.isArray(aiMeal.steps)
      ? aiMeal.steps
          .map((s) => sanitizeTextSinglePass(s, 220))
          .filter((s) => s.length > 0)
          .slice(0, 8)
      : ['Preparar y cocinar los ingredientes según indicaciones habituales.'];

    const ingredientsText = Array.isArray(aiMeal.ingredients)
      ? aiMeal.ingredients
          .map((s) => sanitizeTextSinglePass(s, 100))
          .filter((s) => s.length > 0)
          .slice(0, 15)
      : [];

    const estimatedCost = roundMoney(safePositiveNumber(aiMeal.estimatedCostEur, 0, 0));

    return {
      ...slot,
      recipeId: null,
      customMeal: {
        name,
        description,
        prepMinutes,
        styles,
        steps: steps.length > 0 ? steps : ['Cocinar al gusto y servir caliente.'],
        estimatedCost,
        ingredientsText,
      },
    };
  });

  // Deduplicate ingredients by normalized name BEFORE constructing ShoppingItem[] (Rule #1 & #3)
  const deduped = new Map<
    string,
    {
      name: string;
      aisle: Aisle;
      supermarketId: string;
      neededAmount: number;
      unit: 'g' | 'ml' | 'ud' | 'pack';
      packsToBuy: number;
      packLabel: string;
      unitPackPrice: number;
      usedInMeals: string[];
    }
  >();

  for (const rawEntry of rawList) {
    if (!rawEntry || typeof rawEntry !== 'object') continue;
    const entry = rawEntry as Record<string, unknown>;
    const cleanName = sanitizeTextSinglePass(entry.name, 80);
    if (!cleanName) continue;

    const key = normalizeIngredientKey(cleanName);
    if (!key) continue;

    const rawAisle = sanitizeTextSinglePass(entry.aisle, 30) as Aisle;
    const aisle: Aisle = VALID_AISLES.has(rawAisle) ? rawAisle : 'Varios';

    const rawMarket = sanitizeTextSinglePass(entry.supermarketId ?? entry.supermarket, 40);
    const resolvedMarket =
      marketById.get(rawMarket) ??
      marketByName.get(rawMarket.toLowerCase()) ??
      fallbackMarket;
    const supermarketId = resolvedMarket?.id ?? 'mercadona';

    const rawUnit = typeof entry.unit === 'string' ? entry.unit.trim() : 'ud';
    const unit: 'g' | 'ml' | 'ud' | 'pack' =
      rawUnit === 'g' || rawUnit === 'ml' || rawUnit === 'ud' || rawUnit === 'pack'
        ? rawUnit
        : 'ud';

    const neededAmount = safePositiveNumber(entry.neededAmount, 1, 0.1);
    const packsToBuy = Math.max(1, Math.round(safePositiveNumber(entry.packsToBuy, 1, 1)));
    const unitPackPrice = roundMoney(safePositiveNumber(entry.unitPackPrice ?? entry.estimatedCostEur, 1.5, 0));
    const packLabel = sanitizeTextSinglePass(entry.packLabel, 40) || `${packsToBuy} ud`;
    const usedInMeals = Array.isArray(entry.usedInMeals)
      ? entry.usedInMeals
          .map((u) => sanitizeTextSinglePass(u, 80))
          .filter((u) => u.length > 0)
      : [];

    const existing = deduped.get(key);
    if (existing) {
      existing.neededAmount = Math.round((existing.neededAmount + neededAmount) * 10) / 10;
      existing.packsToBuy += packsToBuy;
      if (unitPackPrice > 0 && existing.unitPackPrice === 0) {
        existing.unitPackPrice = unitPackPrice;
      }
      for (const meal of usedInMeals) {
        if (!existing.usedInMeals.includes(meal)) {
          existing.usedInMeals.push(meal);
        }
      }
    } else {
      deduped.set(key, {
        name: cleanName,
        aisle,
        supermarketId,
        neededAmount,
        unit,
        packsToBuy,
        packLabel,
        unitPackPrice,
        usedInMeals,
      });
    }
  }

  const shoppingItems: ShoppingItem[] = [];
  let idx = 0;
  for (const [key, item] of deduped.entries()) {
    idx += 1;
    const packCost = roundMoney(item.packsToBuy * item.unitPackPrice);
    shoppingItems.push({
      id: `ai_${idx}_${key.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
      ingredientId: `ai_${key.replace(/[^a-z0-9]/g, '_')}`,
      name: item.name,
      aisle: item.aisle,
      supermarketId: item.supermarketId,
      neededAmount: item.neededAmount,
      unit: item.unit,
      packsToBuy: item.packsToBuy,
      packLabel: item.packLabel,
      unitPackPrice: item.unitPackPrice,
      estimatedPackCost: packCost,
      estimatedUsedCost: packCost,
      usedInMeals: item.usedInMeals,
      checked: false,
      inPantry: false,
    });
  }

  const packTotal = roundMoney(
    shoppingItems.reduce((acc, i) => acc + i.estimatedPackCost, 0)
  );
  const overBudgetBy = roundMoney(Math.max(0, packTotal - config.budgetEur));
  const warnings: string[] = [];

  if (unscheduledSlots > 0) {
    warnings.push(
      `La IA dejó ${unscheduledSlots} comida${unscheduledSlots === 1 ? '' : 's'} sin asignar; puedes completarlas manualmente o regenerar.`
    );
  }
  if (overBudgetBy > 0) {
    warnings.push(
      `La lista generada por la IA (${packTotal.toFixed(2)} €) supera tu presupuesto de ${config.budgetEur.toFixed(2)} € en ${overBudgetBy.toFixed(2)} €.`
    );
  }

  return {
    slots: updatedSlots,
    shoppingItems,
    audit: {
      targetBudget: config.budgetEur,
      packTotal,
      pantrySavings: 0,
      payablePackTotal: packTotal,
      consumedTotal: packTotal,
      overBudgetBy,
      unscheduledSlots,
      warnings,
    },
  };
}

export function buildAIPrompt(params: {
  slots: MealSlot[];
  config: PlannerConfig;
  supermarkets: Supermarket[];
}): string {
  const config = normalizeConfig(params.config);
  const activeMarkets = resolveActiveSupermarkets(
    params.supermarkets,
    config.selectedSupermarketIds
  );

  const slotsToPlan = params.slots
    .filter((s) => s.enabled && !s.locked)
    .map((s) => ({
      slotId: s.id,
      day: s.dayLabel,
      mealType:
        s.mealType === 'breakfast'
          ? 'desayuno'
          : s.mealType === 'lunch'
          ? 'comida'
          : 'cena',
      servings: getEffectiveServings(s, config),
      styles: getEffectiveStyles(s, config),
    }));

  return [
    'Eres un chef y experto en ahorro en supermercados españoles.',
    `Presupuesto máximo total para la compra: ${config.budgetEur.toFixed(2)} EUR.`,
    `Supermercados disponibles (usa sus IDs): ${activeMarkets.map((m) => `${m.id} (${m.name})`).join(', ')}.`,
    config.notes ? `Preferencias/notas del usuario: ${config.notes}` : '',
    'Planifica TODOS estos turnos respetando el número exacto de comensales (servings) y TODOS los estilos indicados en "styles" (saludable, rapida <=20min, con_tiempo >=35min):',
    JSON.stringify(slotsToPlan),
    '',
    'Devuelve ÚNICAMENTE un JSON válido con esta estructura exacta (sin texto adicional):',
    '{"meals":[{"slotId":"0_lunch","name":"...","description":"...","prepMinutes":20,"styles":["saludable","rapida"],"estimatedCostEur":8.5,"ingredients":["600g pechuga pollo"],"steps":["Paso 1..."]}],"shoppingList":[{"name":"Pechuga de pollo","aisle":"Carnicería","supermarketId":"mercadona","neededAmount":600,"unit":"g","packsToBuy":2,"packLabel":"Bandeja 500 g","unitPackPrice":3.95,"usedInMeals":["Lunes Comida"]}]}',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function generatePlanWithAI(params: {
  aiConfig: AIConfig;
  slots: MealSlot[];
  config: PlannerConfig;
  supermarkets: Supermarket[];
}): Promise<AIPlanParseResult> {
  const { aiConfig, slots, config, supermarkets } = params;
  const apiKey = aiConfig.apiKey.trim();
  if (!apiKey) {
    throw new Error('Introduce tu API Key en Ajustes para generar con IA.');
  }

  const prompt = buildAIPrompt({ slots, config, supermarkets });

  if (aiConfig.provider === 'gemini') {
    const model = aiConfig.model.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Error de Gemini (${res.status}). Verifica tu API Key y modelo.`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return parseAIPlanResponse({
      rawResponse: text,
      baseSlots: slots,
      config,
      supermarkets,
    });
  }

  if (aiConfig.provider === 'openai') {
    const model = aiConfig.model.trim() || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.5,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Responde únicamente con JSON válido en español.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`Error de OpenAI (${res.status}). Verifica tu API Key y modelo.`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? '';
    return parseAIPlanResponse({
      rawResponse: text,
      baseSlots: slots,
      config,
      supermarkets,
    });
  }

  throw new Error('Selecciona Gemini u OpenAI en Ajustes para usar el modo IA.');
}
