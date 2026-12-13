import { describe, expect, it } from 'vitest';
import { DEFAULT_SUPERMARKETS } from '../../data/supermarkets';
import type { PlannerConfig } from '../../types';
import { parseAIPlanResponse, sanitizeTextSinglePass } from '../aiService';
import { createDefaultSlots } from '../plannerEngine';

const config: PlannerConfig = {
  defaultServings: 4,
  budgetEur: 20,
  daysCount: 1,
  includeBreakfast: false,
  includeLunch: true,
  includeDinner: true,
  defaultStyles: ['equilibrado'],
  selectedSupermarketIds: ['mercadona', 'lidl'],
  strategy: 'cheapest',
  notes: '',
};

describe('aiService', () => {
  it('ADVERSA (Regla #3): sanitización en una sola pasada evita doble decodificación y rechaza valores límite', () => {
    // Double-encoded payload must NOT turn into '<script>'
    const doubleEncoded = sanitizeTextSinglePass('&#38;lt;script&#38;gt;alert(1)&#38;lt;/script&#38;gt;');
    expect(doubleEncoded).not.toContain('<script>');
    expect(doubleEncoded).toContain('&lt;script&gt;');

    // Null & surrogate entities and uppercase hex must be neutralized safely
    const nasty = sanitizeTextSinglePass('Pollo &#0; &#X3C;img&#x3E; &#XD800; rico &amp; sano');
    expect(nasty).not.toContain('<');
    expect(nasty).not.toContain('>');
    expect(nasty).toContain('Pollo');
    expect(nasty).toContain('rico & sano');
  });

  it('ADVERSA (Regla #1, #3, #4): parsea markdown fences, deduplica ingredientes antes de sumar, sanea NaN/negativos y expone slots faltantes y exceso', () => {
    const baseSlots = createDefaultSlots(config); // 2 slots: 0_lunch and 0_dinner
    const raw = `
Aquí tienes tu menú:
\`\`\`json
{
  "meals": [
    {
      "slotId": "0_lunch",
      "name": "<b>Pollo asado</b> con arroz",
      "description": "Rico plato",
      "prepMinutes": -10,
      "style": "saludable",
      "estimatedCostEur": 12.5,
      "ingredients": ["600g pollo", "300g arroz"],
      "steps": ["Asar el pollo"]
    }
  ],
  "shoppingList": [
    {
      "name": "Tomate frito",
      "aisle": "Despensa",
      "supermarketId": "mercadona",
      "neededAmount": 300,
      "unit": "g",
      "packsToBuy": 1,
      "packLabel": "Brik 350g",
      "unitPackPrice": 1.1,
      "usedInMeals": ["Lunes Comida"]
    },
    {
      "name": " tomate   frito ",
      "aisle": "Despensa",
      "supermarketId": "lidl",
      "neededAmount": 200,
      "unit": "g",
      "packsToBuy": 1,
      "packLabel": "Brik 350g",
      "unitPackPrice": 1.1,
      "usedInMeals": ["Lunes Cena"]
    },
    {
      "name": "Salmón",
      "aisle": "Pescadería",
      "supermarketId": "desconocido",
      "neededAmount": -50,
      "unit": "g",
      "packsToBuy": 2,
      "packLabel": "400g",
      "unitPackPrice": 12.0,
      "usedInMeals": ["Lunes Comida"]
    }
  ]
}
\`\`\`
    `;

    const res = parseAIPlanResponse({
      rawResponse: raw,
      baseSlots,
      config,
      supermarkets: DEFAULT_SUPERMARKETS,
    });

    // Sanitized dish name has no '<' or '>'
    expect(res.slots[0].customMeal?.name).toBe('bPollo asado/b con arroz');
    // Negative prepMinutes clamped safely to >= 5
    expect(res.slots[0].customMeal?.prepMinutes).toBe(25);

    // 0_dinner was missing -> explicitly reported in unscheduledSlots & warnings
    expect(res.audit.unscheduledSlots).toBe(1);
    expect(res.audit.warnings.some((w) => w.includes('sin asignar'))).toBe(true);

    // Deduplicated Tomate frito -> 1 item with packsToBuy = 2 and neededAmount = 500
    const tomate = res.shoppingItems.filter((i) => i.name.toLowerCase().includes('tomate'));
    expect(tomate).toHaveLength(1);
    expect(tomate[0].packsToBuy).toBe(2);
    expect(tomate[0].neededAmount).toBe(500);
    expect(tomate[0].usedInMeals).toEqual(['Lunes Comida', 'Lunes Cena']);

    // Unknown supermarket fell back to first active supermarket ('mercadona')
    const salmon = res.shoppingItems.find((i) => i.name === 'Salmón');
    expect(salmon?.supermarketId).toBe('mercadona');
    expect(salmon?.neededAmount).toBeGreaterThan(0);

    // Over budget (2 * 1.1 + 2 * 12 = 26.2 > 20) explicitly reported
    expect(res.audit.overBudgetBy).toBeCloseTo(6.2, 2);
  });
});
