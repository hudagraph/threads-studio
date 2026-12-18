import { useEffect, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, Settings, Upload, X, ZoomIn } from 'lucide-react';
import type { StudioSettings } from '../types/threads';
import { HERO_PRESETS } from '../data/heroPresets';

interface SettingsModalProps {
  demoMode: boolean;
  accountLabel: string;
  settings: StudioSettings;
  customHeroUrl: string | null;
  onSelectPreset: (presetId: string) => Promise<void> | void;
  onSelectCustom: () => Promise<void> | void;
  onUploadCustom: (dataUrl: string) => Promise<void>;
  onClose: () => void;
}

const CROP_VIEW_W = 240;
const CROP_VIEW_H = 300;
const EXPORT_SCALE = 2; // Outputs crisp 480x600 (4:5) matching 300px hero slot

export function SettingsModal({
  demoMode,
  accountLabel,
  settings,
  customHeroUrl,
  onSelectPreset,
  onSelectCustom,
  onUploadCustom,
  onClose,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    return () => {
      if (cropSrc && cropSrc.startsWith('blob:')) {
        URL.revokeObjectURL(cropSrc);
      }
    };
  }, [cropSrc]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setErrorMsg('Pilih file gambar PNG, JPG, atau WEBP.');
      return;
    }
    setErrorMsg('');
    if (cropSrc && cropSrc.startsWith('blob:')) {
      URL.revokeObjectURL(cropSrc);
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropSrc(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg('Gagal membaca file gambar.');
    };
    img.src = url;
  }

  const baseScale =
    imgSize.w > 0 && imgSize.h > 0
      ? Math.max(CROP_VIEW_W / imgSize.w, CROP_VIEW_H / imgSize.h)
      : 1;
  const drawW = imgSize.w * baseScale * zoom;
  const drawH = imgSize.h * baseScale * zoom;

  function clampOffset(nextX: number, nextY: number, currentDrawW: number, currentDrawH: number) {
    const maxOffsetX = Math.max(60, Math.abs(currentDrawW - CROP_VIEW_W) / 2 + 40);
    const maxOffsetY = Math.max(60, Math.abs(currentDrawH - CROP_VIEW_H) / 2 + 40);
    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStateRef.current.active) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setOffset(clampOffset(dragStateRef.current.origX + dx, dragStateRef.current.origY + dy, drawW, drawH));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  async function handleSaveCropped() {
    const img = loadedImageRef.current;
    if (!img || imgSize.w === 0) return;

    setSaving(true);
    setErrorMsg('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = CROP_VIEW_W * EXPORT_SCALE;
      canvas.height = CROP_VIEW_H * EXPORT_SCALE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas tidak tersedia di browser.');
      }

      const dx = (CROP_VIEW_W / 2 + offset.x - drawW / 2) * EXPORT_SCALE;
      const dy = (CROP_VIEW_H / 2 + offset.y - drawH / 2) * EXPORT_SCALE;
      ctx.drawImage(img, dx, dy, drawW * EXPORT_SCALE, drawH * EXPORT_SCALE);

      const dataUrl = canvas.toDataURL('image/png');
      await onUploadCustom(dataUrl);
      setCropSrc(null);
      loadedImageRef.current = null;
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal menyimpan hasil crop.');
    } finally {
      setSaving(false);
    }
  }

  async function handleChoosePreset(presetId: string) {
    if (saving) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await onSelectPreset(presetId);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal menyimpan pilihan ilustrasi.');
    } finally {
      setSaving(false);
    }
  }

  async function handleChooseCustom() {
    if (saving) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await onSelectCustom();
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal mengaktifkan ilustrasi custom.');
    } finally {
      setSaving(false);
    }
  }

  function cancelCrop() {
    setCropSrc(null);
    loadedImageRef.current = null;
    setErrorMsg('');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[26px] border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#111111]" />
            <div>
              <h2 className="text-base font-extrabold text-[#111111]">Pengaturan Ilustrasi Hero</h2>
              <p className="text-[11px] text-zinc-500">
                {demoMode
                  ? 'Mode Preview / Demo — perubahan tersimpan sementara di browser tanpa menyentuh akun aslimu.'
                  : `Akun Lokal (${accountLabel}) — tersimpan otomatis di folder project.`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-[#f5f5f7] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {cropSrc ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#111111]">
                <Crop className="h-4 w-4" />
                <span>Crop Ilustrasi (Rasio 4:5 · 480×600 px)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#f5f5f7] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-200"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>

            <div className="flex flex-col items-center gap-4 rounded-2xl bg-[#f5f5f7] p-5 sm:flex-row sm:items-center sm:justify-center sm:gap-7">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{ width: CROP_VIEW_W, height: CROP_VIEW_H }}
                className="relative shrink-0 cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-[#111111] bg-white shadow-sm active:cursor-grabbing"
              >
                <img
                  src={cropSrc}
                  alt="Preview crop"
                  draggable={false}
                  style={{
                    width: drawW,
                    height: drawH,
                    left: CROP_VIEW_W / 2 + offset.x - drawW / 2,
                    top: CROP_VIEW_H / 2 + offset.y - drawH / 2,
                  }}
                  className="pointer-events-none absolute max-w-none select-none"
                />
                {/* Subtle rule-of-thirds crop guide */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-black/8" />
                  ))}
                </div>
              </div>

              <div className="w-full max-w-xs space-y-4 text-xs">
                <div>
                  <div className="mb-1.5 flex items-center justify-between font-bold text-[#111111]">
                    <span className="inline-flex items-center gap-1.5">
                      <ZoomIn className="h-3.5 w-3.5" /> Zoom
                    </span>
                    <span>{Math.round(zoom * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full accent-[#111111]"
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                    Geser gambar di dalam kotak untuk memposisikan subjek. Untuk ilustrasi latar
                    putih, latar otomatis menyatu di kartu Hero.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={cancelCrop}
                    disabled={saving}
                    className="flex-1 rounded-xl border border-zinc-200 bg-white py-2 font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveCropped()}
                    disabled={saving}
                    className="flex-1 rounded-xl bg-[#111111] py-2 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan & Pakai'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Preset Picker */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-extrabold tracking-tight text-[#111111]">
                  Pilih Ilustrasi Jadi
                </h3>
                <span className="text-[11px] text-zinc-500">
                  {saving ? 'Menyimpan...' : 'Tinggi Hero 300px · Monokrom'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {customHeroUrl && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleChooseCustom()}
                    className={`group relative flex flex-col items-center rounded-2xl border p-3 text-center transition disabled:opacity-60 ${
                      settings.heroType === 'custom'
                        ? 'border-[#111111] bg-[#f5f5f7] ring-1 ring-[#111111]'
                        : 'border-zinc-200 bg-white hover:bg-[#f5f5f7]/70'
                    }`}
                  >
                    {settings.heroType === 'custom' && (
                      <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#111111] text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-[#f5f5f7]">
                      <img
                        src={customHeroUrl}
                        alt="Ilustrasi Custom"
                        className="h-full w-auto object-contain mix-blend-multiply"
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-bold text-[#111111]">
                      Upload Custom
                    </span>
                  </button>
                )}

                {HERO_PRESETS.map((preset) => {
                  const active =
                    settings.heroType === 'preset' && settings.heroPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={saving}
                      onClick={() => void handleChoosePreset(preset.id)}
                      className={`group relative flex flex-col items-center rounded-2xl border p-3 text-center transition disabled:opacity-60 ${
                        active
                          ? 'border-[#111111] bg-[#f5f5f7] ring-1 ring-[#111111]'
                          : 'border-zinc-200 bg-white hover:bg-[#f5f5f7]/70'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#111111] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-[#f5f5f7]">
                        <img
                          src={preset.src}
                          alt={preset.label}
                          className="h-full w-auto object-contain mix-blend-multiply"
                        />
                      </div>
                      <span className="mt-2 text-[11px] font-bold text-[#111111]">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Upload + Crop Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f5f5f7] p-4">
              <div className="text-xs">
                <div className="font-extrabold text-[#111111]">Unggah Gambar Sendiri</div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  PNG / JPG / WEBP — dilengkapi fitur crop otomatis rasio 4:5 (480×600 px).
                </p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Pilih &amp; Crop Gambar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
