import React, { useRef, useState } from 'react';
import { Camera, Check, Upload, X } from 'lucide-react';
import { PRESET_AVATARS, StudentAvatar } from './StudentAvatar';

interface AvatarPickerModalProps {
  currentName: string;
  currentAvatar?: string | null;
  onSave: (nextAvatarUrl: string) => Promise<void> | void;
  onClose: () => void;
}

/** Compress uploaded photo to crisp 160x160 JPEG data URL for fast sync & localStorage storage. */
async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  currentName,
  currentAvatar,
  onSave,
  onClose,
}) => {
  const [selected, setSelected] = useState<string>(currentAvatar || 'preset:dna');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFile(file);
      setSelected(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load photo.');
    }
  };

  const handleConfirm = async () => {
    setSaving(true);
    await onSave(selected);
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-5 rounded-xl border border-[#262934] bg-[#13151B] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-100">
            <Camera className="h-5 w-5 text-[#8E9BFF]" /> Profile Picture &amp; Avatar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar picker"
            className="rounded-lg border border-[#262934] p-1.5 text-zinc-400 hover:bg-[#1F2330] hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Preview + Upload Button */}
        <div className="flex items-center gap-4 rounded-xl border border-[#262934] bg-[#181B24] p-4">
          <StudentAvatar name={currentName} avatarUrl={selected} size="xl" />
          <div className="flex-1 space-y-2">
            <div className="text-sm font-bold text-zinc-100">{currentName}</div>
            <p className="text-xs text-zinc-400">
              Shown to real opponents during 1v1 Arena matches &amp; on Leaderboards.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262934] bg-[#13151B] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-[#1F2330]"
            >
              <Upload className="h-3.5 w-3.5 text-[#8E9BFF]" /> Upload Your Photo
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Preset Scholar Avatars */}
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
            Or Pick a Quick Scholar Badge
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {PRESET_AVATARS.map((preset) => {
              const active = selected === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelected(preset.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition ${
                    active
                      ? 'border-[#6D7BFF] bg-[#1D2136] text-zinc-100'
                      : 'border-[#262934] bg-[#181B24] text-zinc-400 hover:border-[#3A4050] hover:text-zinc-100'
                  }`}
                >
                  <StudentAvatar name={preset.label} avatarUrl={preset.id} size="md" />
                  <span className="text-[10px] font-semibold leading-tight">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#262934] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-[#1C202B]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleConfirm()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D7BFF] px-5 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Picture'}
          </button>
        </div>
      </div>
    </div>
  );
};
