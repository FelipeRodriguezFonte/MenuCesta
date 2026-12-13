import type { IngredientCatalogItem } from '../types';

export const INGREDIENTS: IngredientCatalogItem[] = [
  // Frutería
  { id: 'patata', name: 'Patatas', aisle: 'Frutería', unit: 'g', packSize: 2000, packLabel: 'Malla 2 kg', basePricePerPack: 2.75 },
  { id: 'cebolla', name: 'Cebollas', aisle: 'Frutería', unit: 'g', packSize: 1000, packLabel: 'Malla 1 kg', basePricePerPack: 1.45 },
  { id: 'ajo', name: 'Ajo', aisle: 'Frutería', unit: 'g', packSize: 250, packLabel: 'Malla 250 g', basePricePerPack: 1.35 },
  { id: 'tomate_pera', name: 'Tomates de ensalada/pera', aisle: 'Frutería', unit: 'g', packSize: 1000, packLabel: 'Bandeja 1 kg', basePricePerPack: 2.15 },
  { id: 'tomate_cherry', name: 'Tomates cherry', aisle: 'Frutería', unit: 'g', packSize: 250, packLabel: 'Tarrina 250 g', basePricePerPack: 1.45 },
  { id: 'zanahoria', name: 'Zanahorias', aisle: 'Frutería', unit: 'g', packSize: 1000, packLabel: 'Bolsa 1 kg', basePricePerPack: 1.15 },
  { id: 'calabacin', name: 'Calabacín', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Pack 500 g', basePricePerPack: 1.15 },
  { id: 'berenjena', name: 'Berenjena', aisle: 'Frutería', unit: 'g', packSize: 600, packLabel: '2 uds (~600 g)', basePricePerPack: 1.45 },
  { id: 'pimiento_rojo', name: 'Pimiento rojo', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Pack 500 g', basePricePerPack: 1.49 },
  { id: 'pimiento_verde', name: 'Pimiento verde', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Pack 500 g', basePricePerPack: 1.35 },
  { id: 'brocoli', name: 'Brócoli', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Pieza 500 g', basePricePerPack: 1.39 },
  { id: 'espinacas', name: 'Espinacas frescas', aisle: 'Frutería', unit: 'g', packSize: 300, packLabel: 'Bolsa 300 g', basePricePerPack: 1.35 },
  { id: 'lechuga', name: 'Brotes / lechuga romana', aisle: 'Frutería', unit: 'g', packSize: 250, packLabel: 'Bolsa 250 g', basePricePerPack: 1.19 },
  { id: 'pepino', name: 'Pepino', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: '2 uds (~500 g)', basePricePerPack: 1.10 },
  { id: 'aguacate', name: 'Aguacate', aisle: 'Frutería', unit: 'ud', packSize: 2, packLabel: 'Bandeja 2 uds', basePricePerPack: 2.35 },
  { id: 'champinon', name: 'Champiñones laminados', aisle: 'Frutería', unit: 'g', packSize: 300, packLabel: 'Bandeja 300 g', basePricePerPack: 1.55 },
  { id: 'puerro', name: 'Puerros', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Manojo 500 g', basePricePerPack: 1.59 },
  { id: 'calabaza', name: 'Calabaza troceada', aisle: 'Frutería', unit: 'g', packSize: 600, packLabel: 'Bandeja 600 g', basePricePerPack: 1.75 },
  { id: 'judia_verde', name: 'Judías verdes', aisle: 'Frutería', unit: 'g', packSize: 500, packLabel: 'Bolsa 500 g', basePricePerPack: 1.85 },
  { id: 'limon', name: 'Limones', aisle: 'Frutería', unit: 'ud', packSize: 4, packLabel: 'Malla 4 uds', basePricePerPack: 1.15 },
  { id: 'perejil', name: 'Perejil / cilantro fresco', aisle: 'Frutería', unit: 'g', packSize: 40, packLabel: 'Manojo 40 g', basePricePerPack: 0.89 },

  // Carnicería
  { id: 'pechuga_pollo', name: 'Pechuga de pollo', aisle: 'Carnicería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 3.95 },
  { id: 'muslo_pollo', name: 'Contramuslos de pollo', aisle: 'Carnicería', unit: 'g', packSize: 800, packLabel: 'Bandeja 800 g', basePricePerPack: 3.65 },
  { id: 'pechuga_pavo', name: 'Pechuga de pavo', aisle: 'Carnicería', unit: 'g', packSize: 450, packLabel: 'Bandeja 450 g', basePricePerPack: 3.60 },
  { id: 'carne_picada_mixta', name: 'Carne picada vacuno/cerdo', aisle: 'Carnicería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 4.15 },
  { id: 'lomo_cerdo', name: 'Cinta de lomo de cerdo', aisle: 'Carnicería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 3.45 },
  { id: 'magro_cerdo', name: 'Magro de cerdo en dados', aisle: 'Carnicería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 3.55 },
  { id: 'ternera_guisar', name: 'Ternera para guisar', aisle: 'Carnicería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 5.95 },
  { id: 'jamon_serrano', name: 'Taquitos de jamón serrano', aisle: 'Carnicería', unit: 'g', packSize: 150, packLabel: 'Pack 150 g', basePricePerPack: 2.15 },
  { id: 'chorizo', name: 'Chorizo dulce / sarta', aisle: 'Carnicería', unit: 'g', packSize: 225, packLabel: 'Pieza 225 g', basePricePerPack: 2.35 },
  { id: 'jamon_york', name: 'Jamón cocido en lonchas', aisle: 'Carnicería', unit: 'g', packSize: 200, packLabel: 'Pack 200 g', basePricePerPack: 1.95 },

  // Pescadería
  { id: 'salmon', name: 'Lomos de salmón fresco', aisle: 'Pescadería', unit: 'g', packSize: 400, packLabel: 'Bandeja 400 g', basePricePerPack: 6.45 },
  { id: 'merluza_fresca', name: 'Filetes / rodajas de merluza', aisle: 'Pescadería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 5.20 },
  { id: 'bacalao', name: 'Lomos de bacalao desalado', aisle: 'Pescadería', unit: 'g', packSize: 400, packLabel: 'Bandeja 400 g', basePricePerPack: 5.45 },
  { id: 'dorada', name: 'Filetes de dorada / lubina', aisle: 'Pescadería', unit: 'g', packSize: 400, packLabel: 'Bandeja 400 g', basePricePerPack: 5.10 },
  { id: 'calamares', name: 'Anillas de calamar / pota', aisle: 'Pescadería', unit: 'g', packSize: 400, packLabel: 'Bandeja 400 g', basePricePerPack: 3.85 },

  // Congelados
  { id: 'merluza_congelada', name: 'Lomos de merluza congelados', aisle: 'Congelados', unit: 'g', packSize: 400, packLabel: 'Bolsa 400 g', basePricePerPack: 3.75 },
  { id: 'gambas_peladas', name: 'Gambas peladas congeladas', aisle: 'Congelados', unit: 'g', packSize: 250, packLabel: 'Bolsa 250 g', basePricePerPack: 2.95 },
  { id: 'guisantes_congelados', name: 'Guisantes finos congelados', aisle: 'Congelados', unit: 'g', packSize: 500, packLabel: 'Bolsa 500 g', basePricePerPack: 1.25 },
  { id: 'menestra_congelada', name: 'Menestra de verduras congelada', aisle: 'Congelados', unit: 'g', packSize: 600, packLabel: 'Bolsa 600 g', basePricePerPack: 1.55 },
  { id: 'edamame', name: 'Edamame / soja verde congelada', aisle: 'Congelados', unit: 'g', packSize: 400, packLabel: 'Bolsa 400 g', basePricePerPack: 1.85 },

  // Lácteos y huevos
  { id: 'huevos', name: 'Huevos frescos tamaño L', aisle: 'Lácteos y huevos', unit: 'ud', packSize: 12, packLabel: 'Docena (12 uds)', basePricePerPack: 2.45 },
  { id: 'leche', name: 'Leche semidesnatada', aisle: 'Lácteos y huevos', unit: 'ml', packSize: 1000, packLabel: 'Brik 1 L', basePricePerPack: 0.99 },
  { id: 'queso_rallado', name: 'Queso rallado mozzarella / emmental', aisle: 'Lácteos y huevos', unit: 'g', packSize: 200, packLabel: 'Bolsa 200 g', basePricePerPack: 1.75 },
  { id: 'queso_fresco', name: 'Queso fresco / Burgos', aisle: 'Lácteos y huevos', unit: 'g', packSize: 250, packLabel: 'Pack 250 g', basePricePerPack: 1.65 },
  { id: 'queso_feta', name: 'Queso feta / salad', aisle: 'Lácteos y huevos', unit: 'g', packSize: 200, packLabel: 'Tarrina 200 g', basePricePerPack: 1.95 },
  { id: 'parmesano', name: 'Queso curado / Grana Padano rallado', aisle: 'Lácteos y huevos', unit: 'g', packSize: 150, packLabel: 'Bolsa 150 g', basePricePerPack: 2.25 },
  { id: 'yogur_natural', name: 'Yogur natural sin azúcar', aisle: 'Lácteos y huevos', unit: 'g', packSize: 500, packLabel: 'Pack 4x125 g', basePricePerPack: 1.29 },
  { id: 'nata_cocinar', name: 'Nata líquida para cocinar', aisle: 'Lácteos y huevos', unit: 'ml', packSize: 200, packLabel: 'Brik 200 ml', basePricePerPack: 0.95 },
  { id: 'mantequilla', name: 'Mantequilla', aisle: 'Lácteos y huevos', unit: 'g', packSize: 250, packLabel: 'Pastilla 250 g', basePricePerPack: 2.15 },
  { id: 'queso_lonchas', name: 'Queso en lonchas Edam / Gouda', aisle: 'Lácteos y huevos', unit: 'g', packSize: 200, packLabel: 'Pack 200 g', basePricePerPack: 1.85 },

  // Despensa
  { id: 'arroz_redondo', name: 'Arroz redondo', aisle: 'Despensa', unit: 'g', packSize: 1000, packLabel: 'Paquete 1 kg', basePricePerPack: 1.35 },
  { id: 'arroz_basmati', name: 'Arroz basmati / integral', aisle: 'Despensa', unit: 'g', packSize: 1000, packLabel: 'Paquete 1 kg', basePricePerPack: 1.95 },
  { id: 'pasta_espirales', name: 'Pasta (macarrones / espirales)', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 0.95 },
  { id: 'espaguetis', name: 'Espaguetis / tallarines', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 0.95 },
  { id: 'fideos_fideua', name: 'Fideos para fideuá / sopa', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 1.05 },
  { id: 'quinoa', name: 'Quinoa / cuscús', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 2.15 },
  { id: 'lentejas_secas', name: 'Lentejas pardinas secas', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 1.25 },
  { id: 'lentejas_cocidas', name: 'Lentejas cocidas en bote', aisle: 'Despensa', unit: 'g', packSize: 400, packLabel: 'Frasco 400 g', basePricePerPack: 0.89 },
  { id: 'garbanzos_cocidos', name: 'Garbanzos cocidos en bote', aisle: 'Despensa', unit: 'g', packSize: 400, packLabel: 'Frasco 400 g', basePricePerPack: 0.89 },
  { id: 'alubias_cocidas', name: 'Alubias blancas cocidas', aisle: 'Despensa', unit: 'g', packSize: 400, packLabel: 'Frasco 400 g', basePricePerPack: 0.95 },
  { id: 'tomate_triturado', name: 'Tomate natural triturado', aisle: 'Despensa', unit: 'g', packSize: 400, packLabel: 'Lata 400 g', basePricePerPack: 0.85 },
  { id: 'tomate_frito', name: 'Tomate frito estilo casero', aisle: 'Despensa', unit: 'g', packSize: 350, packLabel: 'Brik 350 g', basePricePerPack: 0.99 },
  { id: 'atun_lata', name: 'Atún claro en aceite/natural', aisle: 'Despensa', unit: 'g', packSize: 240, packLabel: 'Pack 3x80 g', basePricePerPack: 2.65 },
  { id: 'maiz_dulce', name: 'Maíz dulce en lata', aisle: 'Despensa', unit: 'g', packSize: 300, packLabel: 'Pack 2x150 g', basePricePerPack: 1.35 },
  { id: 'aceitunas', name: 'Aceitunas sin hueso', aisle: 'Despensa', unit: 'g', packSize: 150, packLabel: 'Bote 150 g', basePricePerPack: 1.15 },
  { id: 'aceite_oliva', name: 'Aceite de oliva virgen extra', aisle: 'Despensa', unit: 'ml', packSize: 1000, packLabel: 'Botella 1 L', basePricePerPack: 6.95 },
  { id: 'caldo_pollo', name: 'Caldo casero de pollo / verduras', aisle: 'Despensa', unit: 'ml', packSize: 1000, packLabel: 'Brik 1 L', basePricePerPack: 1.25 },
  { id: 'salsa_soja', name: 'Salsa de soja', aisle: 'Despensa', unit: 'ml', packSize: 250, packLabel: 'Botella 250 ml', basePricePerPack: 1.75 },
  { id: 'harina_trigo', name: 'Harina de trigo', aisle: 'Despensa', unit: 'g', packSize: 1000, packLabel: 'Paquete 1 kg', basePricePerPack: 0.85 },
  { id: 'pan_rallado', name: 'Pan rallado', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Paquete 500 g', basePricePerPack: 0.95 },
  { id: 'especias_mix', name: 'Sal, pimienta, pimentón y orégano', aisle: 'Despensa', unit: 'g', packSize: 100, packLabel: 'Bote surtido', basePricePerPack: 1.20 },
  { id: 'tortillas_trigo', name: 'Tortillas de trigo para fajitas/wraps', aisle: 'Despensa', unit: 'ud', packSize: 8, packLabel: 'Paquete 8 uds', basePricePerPack: 1.45 },
  { id: 'hummus', name: 'Hummus clásico', aisle: 'Despensa', unit: 'g', packSize: 200, packLabel: 'Tarrina 200 g', basePricePerPack: 1.55 },
  { id: 'nueces_semillas', name: 'Nueces / pipas peladas', aisle: 'Despensa', unit: 'g', packSize: 150, packLabel: 'Bolsa 150 g', basePricePerPack: 2.15 },
  { id: 'vinagre', name: 'Vinagre de manzana / módena', aisle: 'Despensa', unit: 'ml', packSize: 500, packLabel: 'Botella 500 ml', basePricePerPack: 1.15 },
  { id: 'vino_blanco', name: 'Vino blanco para cocinar', aisle: 'Despensa', unit: 'ml', packSize: 750, packLabel: 'Botella 750 ml', basePricePerPack: 1.95 },

  // Panadería
  { id: 'pan_molde_integral', name: 'Pan de molde integral', aisle: 'Panadería', unit: 'g', packSize: 450, packLabel: 'Bolsa 450 g', basePricePerPack: 1.35 },
  { id: 'pan_barra', name: 'Pan de barra / rústico', aisle: 'Panadería', unit: 'ud', packSize: 2, packLabel: '2 barras', basePricePerPack: 1.40 },
  { id: 'pan_hamburguesa', name: 'Panecillos brioche / burger', aisle: 'Panadería', unit: 'ud', packSize: 4, packLabel: 'Bolsa 4 uds', basePricePerPack: 1.45 },
  { id: 'masa_pizza', name: 'Masa fresca de pizza / hojaldre', aisle: 'Panadería', unit: 'g', packSize: 380, packLabel: 'Rollo 380 g', basePricePerPack: 1.55 },

  // Desayunos y variedad extra
  { id: 'copos_avena', name: 'Copos de avena suaves', aisle: 'Despensa', unit: 'g', packSize: 500, packLabel: 'Bolsa 500 g', basePricePerPack: 1.15 },
  { id: 'platano', name: 'Plátanos', aisle: 'Frutería', unit: 'ud', packSize: 6, packLabel: 'Manojo 6 uds', basePricePerPack: 1.65 },
  { id: 'manzana', name: 'Manzanas', aisle: 'Frutería', unit: 'ud', packSize: 6, packLabel: 'Bolsa 6 uds', basePricePerPack: 1.85 },
  { id: 'naranja', name: 'Naranjas de mesa', aisle: 'Frutería', unit: 'ud', packSize: 6, packLabel: 'Malla 6 uds', basePricePerPack: 2.15 },
  { id: 'frutos_rojos', name: 'Arándanos / frutos rojos', aisle: 'Frutería', unit: 'g', packSize: 150, packLabel: 'Tarrina 150 g', basePricePerPack: 1.95 },
  { id: 'miel', name: 'Miel natural', aisle: 'Despensa', unit: 'g', packSize: 350, packLabel: 'Bote 350 g', basePricePerPack: 2.45 },
  { id: 'cacao_canela', name: 'Cacao puro y canela', aisle: 'Despensa', unit: 'g', packSize: 150, packLabel: 'Bote 150 g', basePricePerPack: 1.85 },
  { id: 'queso_crema', name: 'Queso crema ligero', aisle: 'Lácteos y huevos', unit: 'g', packSize: 200, packLabel: 'Tarrina 200 g', basePricePerPack: 1.45 },
  { id: 'pavo_lonchas', name: 'Pechuga de pavo en lonchas', aisle: 'Carnicería', unit: 'g', packSize: 200, packLabel: 'Pack 200 g', basePricePerPack: 1.95 },
  { id: 'cafe_molido', name: 'Café molido natural', aisle: 'Despensa', unit: 'g', packSize: 250, packLabel: 'Paquete 250 g', basePricePerPack: 2.35 },
  { id: 'trucha_fresca', name: 'Filetes / truchas limpias', aisle: 'Pescadería', unit: 'g', packSize: 500, packLabel: 'Bandeja 500 g', basePricePerPack: 4.35 },
  { id: 'caballa_lata', name: 'Filetes de caballa / sardinillas', aisle: 'Despensa', unit: 'g', packSize: 240, packLabel: 'Pack 2x120 g', basePricePerPack: 2.15 },
];

export const INGREDIENT_BY_ID: Record<string, IngredientCatalogItem> = Object.fromEntries(
  INGREDIENTS.map((item) => [item.id, item])
);
