import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Volume2, VolumeX, Smartphone, X } from 'lucide-react';
import type { WallpaperConfig, WallpaperPresetId } from '../types/chess';

export const WALLPAPER_PRESETS: {
  id: Exclude<WallpaperPresetId, 'custom'>;
  name: string;
  subtitle: string;
  previewStyle: React.CSSProperties;
}[] = [
  {
    id: 'carbon-mate',
    name: 'Carbón Mate',
    subtitle: 'Gris profundo antirreflejo',
    previewStyle: {
      background: 'radial-gradient(circle at 30% 20%, #1C2029 0%, #0F1115 70%)',
    },
  },
  {
    id: 'pizarra-oscura',
    name: 'Pizarra Oscura',
    subtitle: 'Mineral azulado sobrio',
    previewStyle: {
      background:
        'linear-gradient(145deg, #161D29 0%, #10141C 52%, #0B0D12 100%)',
    },
  },
  {
    id: 'madera-ebano',
    name: 'Madera Ébano',
    subtitle: 'Veta oscura de torneo',
    previewStyle: {
      background:
        'repeating-linear-gradient(92deg, #14100E 0px, #1B1512 18px, #110D0B 34px, #1F1814 52px)',
    },
  },
];

interface WallpaperModalProps {
  open: boolean;
  onClose: () => void;
  config: WallpaperConfig;
  onChangeConfig: (next: WallpaperConfig) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
}

export const WallpaperModal: React.FC<WallpaperModalProps> = ({
  open,
  onClose,
  config,
  onChangeConfig,
  soundEnabled,
  onToggleSound,
  hapticsEnabled,
  onToggleHaptics,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!open) return null;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      setUploadError('Selecciona un archivo de imagen válido.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        onChangeConfig({
          ...config,
          preset: 'custom',
          customUrl: result,
        });
      }
    };
    reader.onerror = () => {
      const objectUrl = URL.createObjectURL(file);
      onChangeConfig({
        ...config,
        preset: 'custom',
        customUrl: objectUrl,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-surface-elevated w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 pb-7 sm:pb-5 shadow-2xl max-h-[88vh] overflow-y-auto thin-scrollbar"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Configuración de fondo y audio"
      >
        {/* Mobile Sheet Grab Handle */}
        <div className="sm:hidden w-10 h-1 bg-[#2A2F3D] rounded-full mx-auto mb-4" />

        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Apariencia y Respuesta
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Personaliza el fondo de pantalla y retroalimentación táctil
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors"
            aria-label="Cerrar configuración"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Presets */}
        <div className="mb-4">
          <p className="text-xs font-medium text-[#CBD5E1] mb-2">
            Fondos oscuros predefinidos
          </p>
          <div className="grid grid-cols-3 gap-2">
            {WALLPAPER_PRESETS.map((preset) => {
              const active = config.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      preset: preset.id,
                    })
                  }
                  className={`rounded-xl p-2 text-left border transition-colors flex flex-col gap-2 ${
                    active
                      ? 'border-[#10B981] bg-[#10B981]/10'
                      : 'border-[#2A2F3D] bg-[#0F1115]/60 hover:border-[#3B4254]'
                  }`}
                >
                  <div
                    className="w-full h-12 rounded-lg border border-white/10"
                    style={preset.previewStyle}
                  />
                  <div>
                    <p className="text-xs font-semibold text-white leading-tight">
                      {preset.name}
                    </p>
                    <p className="text-[10px] text-[#94A3B8] leading-tight mt-0.5 line-clamp-1">
                      {preset.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Gallery Image Picker */}
        <div className="mb-5">
          <p className="text-xs font-medium text-[#CBD5E1] mb-2">
            Imagen desde tu galería
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`flex-1 min-h-[44px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
                config.preset === 'custom' && config.customUrl
                  ? 'border-[#D4AF37]/70 bg-[#D4AF37]/10 text-[#D4AF37]'
                  : 'border-[#2A2F3D] bg-[#0F1115]/70 text-[#E2E8F0] hover:border-[#10B981]/60'
              }`}
            >
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>
                {config.customUrl ? 'Cambiar foto de galería' : 'Seleccionar de galería'}
              </span>
            </button>

            {config.customUrl && (
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    preset: 'carbon-mate',
                    customUrl: null,
                  })
                }
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#2A2F3D] bg-[#0F1115]/70 text-[#94A3B8] hover:text-red-400 hover:border-red-500/40 flex items-center justify-center transition-colors"
                aria-label="Eliminar fondo personalizado"
                title="Quitar imagen"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {uploadError && <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>}
        </div>

        {/* Overlay Scrim Opacity */}
        <div className="mb-5 pb-4 border-b border-[#2A2F3D]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-[#CBD5E1]">Capa oscura de contraste</span>
            <span className="font-mono-tabular text-[#94A3B8]">
              {Math.round(config.overlayOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.5}
            max={0.92}
            step={0.02}
            value={config.overlayOpacity}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                overlayOpacity: parseFloat(e.target.value),
              })
            }
            className="w-full accent-[#10B981] cursor-pointer"
          />
        </div>

        {/* Audio & Haptics Switches */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className={`min-h-[44px] px-3 rounded-xl border flex items-center justify-between text-xs font-medium transition-colors ${
              soundEnabled
                ? 'border-[#10B981]/60 bg-[#10B981]/10 text-white'
                : 'border-[#2A2F3D] bg-[#0F1115]/60 text-[#94A3B8]'
            }`}
          >
            <span className="flex items-center gap-2">
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#10B981]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
              Sonidos
            </span>
            <span className="font-mono-tabular text-[11px]">
              {soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleHaptics}
            className={`min-h-[44px] px-3 rounded-xl border flex items-center justify-between text-xs font-medium transition-colors ${
              hapticsEnabled
                ? 'border-[#10B981]/60 bg-[#10B981]/10 text-white'
                : 'border-[#2A2F3D] bg-[#0F1115]/60 text-[#94A3B8]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Smartphone
                className={`w-4 h-4 ${hapticsEnabled ? 'text-[#10B981]' : ''}`}
              />
              Vibración
            </span>
            <span className="font-mono-tabular text-[11px]">
              {hapticsEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
