import { RotateCcw, Smartphone, Sparkles, Trash2 } from 'lucide-react';
import type { AIConfig } from '../types';
import { ModalDialog } from './ModalDialog';

interface SettingsDialogProps {
  open: boolean;
  aiConfig: AIConfig;
  customPricesCount: number;
  onClose: () => void;
  onUpdateAIConfig: (partial: Partial<AIConfig>) => void;
  onResetCustomPrices: () => void;
  onResetAllData: () => void;
}

export function SettingsDialog({
  open,
  aiConfig,
  customPricesCount,
  onClose,
  onUpdateAIConfig,
  onResetCustomPrices,
  onResetAllData,
}: SettingsDialogProps) {
  return (
    <ModalDialog open={open} title="Ajustes, IA e instalación iPhone" onClose={onClose}>
      {/* AI Configuration */}
      <div className="card" style={{ padding: '0.9rem' }}>
        <h2 className="card-title" style={{ marginBottom: '0.35rem' }}>
          <Sparkles size={17} />
          Motor de generación e IA opcional
        </h2>
        <p className="card-desc" style={{ marginBottom: '0.75rem' }}>
          Por defecto funciona 100% local, gratis y sin internet con 56 platos españoles. Si quieres
          recetas nuevas generadas a medida, puedes conectar tu propia API Key de Gemini u OpenAI.
        </p>

        <div style={{ display: 'grid', gap: '0.65rem' }}>
          <div>
            <label className="stat-label" htmlFor="ai-provider">
              Proveedor
            </label>
            <select
              id="ai-provider"
              className="select"
              value={aiConfig.provider}
              onChange={(e) => {
                const provider = e.target.value as AIConfig['provider'];
                const defaultModel =
                  provider === 'openai'
                    ? 'gpt-4o-mini'
                    : provider === 'gemini'
                    ? 'gemini-2.5-flash'
                    : aiConfig.model;
                onUpdateAIConfig({ provider, model: defaultModel });
              }}
            >
              <option value="local">Motor local inteligente (recomendado, gratis)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI API</option>
            </select>
          </div>

          {aiConfig.provider !== 'local' && (
            <>
              <div>
                <label className="stat-label" htmlFor="ai-model">
                  Modelo
                </label>
                <input
                  id="ai-model"
                  type="text"
                  className="input"
                  value={aiConfig.model}
                  onChange={(e) => onUpdateAIConfig({ model: e.target.value })}
                  placeholder={aiConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
                />
              </div>

              <div>
                <label className="stat-label" htmlFor="ai-key">
                  API Key (se guarda solo en este dispositivo)
                </label>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <input
                    id="ai-key"
                    type="password"
                    autoComplete="off"
                    className="input"
                    value={aiConfig.apiKey}
                    onChange={(e) => onUpdateAIConfig({ apiKey: e.target.value })}
                    placeholder="Pega aquí tu clave API..."
                  />
                  {aiConfig.apiKey && (
                    <button
                      type="button"
                      className="btn-secondary"
                      aria-label="Borrar API Key"
                      onClick={() => onUpdateAIConfig({ apiKey: '' })}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* iPhone PWA GitHub Pages guide */}
      <div className="card" style={{ padding: '0.9rem' }}>
        <h2 className="card-title" style={{ marginBottom: '0.35rem' }}>
          <Smartphone size={17} />
          Instalar MenuCesta en tu iPhone (sin servidor ni caducidad)
        </h2>
        <ol style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem', display: 'grid', gap: '0.35rem', fontSize: '0.88rem' }}>
          <li>
            Abre la web en <strong>Safari</strong> desde tu iPhone (<code>https://feliperodriguezfonte.github.io/MenuCesta/</code>).
          </li>
          <li>
            Pulsa el botón <strong>Compartir</strong> (cuadrado con flecha arriba) y elige{' '}
            <strong>&quot;Añadir a pantalla de inicio&quot;</strong>.
          </li>
          <li>
            Se abrirá como app independiente con su icono, funcionará <strong>sin cobertura dentro del súper</strong> y no caduca cada 7 días ni ocupa cupo de apps firmadas.
          </li>
        </ol>
      </div>

      {/* Maintenance & Reset */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between' }}>
        {customPricesCount > 0 && (
          <button type="button" className="btn-secondary" onClick={onResetCustomPrices}>
            <RotateCcw size={15} />
            Restaurar precios ({customPricesCount})
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={onResetAllData}>
          <RotateCcw size={15} />
          Restablecer todo (4 personas por defecto)
        </button>
      </div>
    </ModalDialog>
  );
}
