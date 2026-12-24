import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Dices,
  FlipHorizontal2,
  ImagePlus,
  RefreshCw,
  RotateCw,
  Trash2,
  VideoOff,
} from 'lucide-react';
import { CLAN_COLORS, createRandomAvatar } from '../../../../shared/index.ts';
import type { AvatarConfig, ClanConfig } from '../../../../shared/types.ts';
import {
  captureVideoFrameToAvatar,
  isSafeAvatarPhotoDataUrl,
  processImageFileToAvatar,
  transformAvatarDataUrl,
} from '../../utils/photoAvatar.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface AvatarEditorProps {
  avatar: AvatarConfig;
  clan: ClanConfig;
  onChangeAvatar: (next: AvatarConfig) => void;
  onChangeClan: (next: ClanConfig) => void;
  teamName?: string;
}

const FRAME_COLORS = [
  { bgId: 'orange', clanHex: CLAN_COLORS[0].hex, label: 'Or studio' },
  { bgId: 'corail', clanHex: CLAN_COLORS[1].hex, label: 'Corail' },
  { bgId: 'ciel', clanHex: CLAN_COLORS[2].hex, label: 'Cobalt' },
  { bgId: 'sapin', clanHex: CLAN_COLORS[3].hex, label: 'Émeraude' },
  { bgId: 'prune', clanHex: CLAN_COLORS[4].hex, label: 'Rubis' },
  { bgId: 'night', clanHex: CLAN_COLORS[5].hex, label: 'Ambre' },
  { bgId: 'turquoise', clanHex: CLAN_COLORS[6].hex, label: 'Océan' },
  { bgId: 'noel', clanHex: CLAN_COLORS[7].hex, label: 'Mandarine' },
];

export const AvatarEditor: React.FC<AvatarEditorProps> = ({
  avatar,
  clan,
  onChangeAvatar,
  onChangeClan,
  teamName,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showFallbackAvatar, setShowFallbackAvatar] = useState(false);

  const hasPhoto = isSafeAvatarPhotoDataUrl(avatar.photoDataUrl);
  const canUseGetUserMedia =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');

  const stopCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(
    async (mode: 'user' | 'environment') => {
      setLocalError(null);
      if (!canUseGetUserMedia) {
        cameraInputRef.current?.click();
        return;
      }

      stopCamera();
      setCameraActive(true);
      setCameraReady(false);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 640 },
            height: { ideal: 640 },
          },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        stopCamera();
        setLocalError(
          'Accès caméra refusé ou indisponible. Utilisez « Appareil photo » ou « Galerie » juste en dessous.'
        );
      }
    },
    [canUseGetUserMedia, stopCamera]
  );

  const handleCaptureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    setLocalError(null);
    setProcessing(true);
    try {
      const dataUrl = captureVideoFrameToAvatar(video, {
        mirror: facingMode === 'user',
      });
      setShowFallbackAvatar(false);
      onChangeAvatar({ ...avatar, photoDataUrl: dataUrl });
      stopCamera();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Impossible de prendre la photo.');
    } finally {
      setProcessing(false);
    }
  };

  const handleFlipCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (cameraActive) {
      void startCamera(nextMode);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so selecting the exact same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setLocalError(null);
    setProcessing(true);
    stopCamera();
    try {
      const dataUrl = await processImageFileToAvatar(file);
      setShowFallbackAvatar(false);
      onChangeAvatar({ ...avatar, photoDataUrl: dataUrl });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Impossible de charger cette photo.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRotatePhoto = async () => {
    if (!avatar.photoDataUrl || processing) return;
    setLocalError(null);
    setProcessing(true);
    try {
      const rotated = await transformAvatarDataUrl(avatar.photoDataUrl, { rotationDeg: 90 });
      onChangeAvatar({ ...avatar, photoDataUrl: rotated });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Rotation impossible.');
    } finally {
      setProcessing(false);
    }
  };

  const handleMirrorPhoto = async () => {
    if (!avatar.photoDataUrl || processing) return;
    setLocalError(null);
    setProcessing(true);
    try {
      const mirrored = await transformAvatarDataUrl(avatar.photoDataUrl, { mirror: true });
      onChangeAvatar({ ...avatar, photoDataUrl: mirrored });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Inversion impossible.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRemovePhoto = () => {
    const next = { ...avatar };
    delete next.photoDataUrl;
    onChangeAvatar(next);
  };

  const handleQuickColor = (bgId: string, hex: string) => {
    onChangeAvatar({ ...avatar, backgroundStyle: bgId });
    onChangeClan({ ...clan, primaryColor: hex });
  };

  const handleRandomFallback = () => {
    stopCamera();
    const randColor = FRAME_COLORS[Math.floor(Math.random() * FRAME_COLORS.length)];
    const next = { ...createRandomAvatar(), backgroundStyle: randColor.bgId };
    delete next.photoDataUrl;
    setShowFallbackAvatar(true);
    onChangeAvatar(next);
    onChangeClan({ ...clan, primaryColor: randColor.clanHex });
  };

  return (
    <div className="space-y-3.5">
      {/* Hidden native inputs for universal mobile camera & gallery support */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Prendre une photo avec l’appareil photo"
        data-testid="avatar-camera-file-input"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Choisir une photo depuis la galerie"
        data-testid="avatar-gallery-file-input"
      />

      <div className="rounded-2xl bg-[#0F1E3A] p-4 sm:p-5 border border-[#F8FAFC]/12 space-y-4">
        {/* Main square booth viewfinder / preview */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div
            className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-3xl overflow-hidden bg-[#16294F] flex items-center justify-center shadow-[0_14px_34px_rgba(6,12,28,0.45)]"
            style={{ border: `4px solid ${clan.primaryColor}` }}
          >
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={facingMode === 'user' ? { transform: 'scaleX(-1)' } : undefined}
                />
                {!cameraReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F1E3A]/85 text-[#B8C7E0] gap-2 px-4">
                    <Camera className="w-7 h-7 text-[#F5B82E]" />
                    <span className="text-xs font-semibold">Ouverture de la caméra…</span>
                  </div>
                )}
              </>
            ) : hasPhoto ? (
              <img
                src={avatar.photoDataUrl}
                alt={teamName || 'Photo de votre équipe'}
                className="w-full h-full object-cover block"
                draggable={false}
              />
            ) : showFallbackAvatar ? (
              <AvatarSvg
                avatar={avatar}
                clan={clan}
                size={196}
                label={teamName || 'Avatar de votre équipe'}
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2.5 p-4 text-[#B8C7E0]">
                <div className="w-16 h-16 rounded-2xl bg-[#1E3563] border border-[#F5B82E]/35 flex items-center justify-center text-[#F5B82E]">
                  <Camera className="w-8 h-8" />
                </div>
                <div className="space-y-0.5">
                  <p className="font-display text-base font-bold text-[#F8FAFC]">
                    Une grimace, un sourire !
                  </p>
                  <p className="text-xs text-[#B8C7E0]">
                    Votre photo s’affichera en grand sur la télé.
                  </p>
                </div>
              </div>
            )}
          </div>

          <p className="font-display text-xl font-bold text-[#F8FAFC] truncate max-w-full">
            {teamName?.trim() || 'Votre équipe'}
          </p>
        </div>

        {localError && (
          <div
            role="alert"
            className="rounded-xl bg-[#3A1926] border border-[#E1495E] p-3 text-xs font-semibold text-[#F8FAFC] text-center"
          >
            {localError}
          </div>
        )}

        {/* Primary camera actions */}
        {cameraActive ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleCaptureFromCamera}
              disabled={!cameraReady || processing}
              className="w-full min-h-[54px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition"
            >
              <Camera className="w-5 h-5" />
              {processing ? 'Enregistrement…' : 'Prendre la photo !'}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleFlipCamera}
                className="min-h-[44px] rounded-xl bg-[#1E3563] border border-[#F8FAFC]/12 text-[#F8FAFC] text-sm font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              >
                <RefreshCw className="w-4 h-4" />
                Inverser
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[44px] rounded-xl bg-[#16294F] border border-[#F8FAFC]/12 text-[#B8C7E0] text-sm font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              >
                <VideoOff className="w-4 h-4" />
                Fermer
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              disabled={processing}
              className="w-full min-h-[54px] rounded-xl bg-[#F5B82E] text-[#0F1E3A] font-display font-extrabold text-lg inline-flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition"
            >
              <Camera className="w-5 h-5" />
              {hasPhoto ? 'Reprendre une photo' : 'Prendre une photo'}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={processing}
                className="min-h-[46px] px-3 rounded-xl bg-[#1E3563] border border-[#F8FAFC]/14 text-[#F8FAFC] text-sm font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 transition"
              >
                <Camera className="w-4 h-4 shrink-0" />
                Appareil tel
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={processing}
                className="min-h-[46px] px-3 rounded-xl bg-[#1E3563] border border-[#F8FAFC]/14 text-[#F8FAFC] text-sm font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-50 transition"
              >
                <ImagePlus className="w-4 h-4 shrink-0" />
                Galerie
              </button>
            </div>

            {hasPhoto ? (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleRotatePhoto()}
                  disabled={processing}
                  className="min-h-[40px] rounded-xl bg-[#16294F] border border-[#F8FAFC]/10 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Pivoter
                </button>
                <button
                  type="button"
                  onClick={() => void handleMirrorPhoto()}
                  disabled={processing}
                  className="min-h-[40px] rounded-xl bg-[#16294F] border border-[#F8FAFC]/10 text-[#F8FAFC] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  Miroir
                </button>
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  disabled={processing}
                  className="min-h-[40px] rounded-xl bg-[#16294F] border border-[#E1495E]/40 text-[#FB7185] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Retirer
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRandomFallback}
                className="w-full min-h-[38px] text-xs font-semibold text-[#B8C7E0] hover:text-[#F8FAFC] inline-flex items-center justify-center gap-1.5 transition"
              >
                <Dices className="w-3.5 h-3.5" />
                Sans photo ? Utiliser un avatar rigolo au hasard
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick frame color picker so every team pops on the TV screen */}
      <div className="rounded-2xl bg-[#0F1E3A] p-3.5 border border-[#F8FAFC]/12 space-y-2">
        <p className="text-xs font-semibold text-[#B8C7E0]">Couleur du cadre</p>
        <div className="grid grid-cols-8 gap-1.5 sm:gap-2 justify-items-center">
          {FRAME_COLORS.map((c) => {
            const active = clan.primaryColor.toUpperCase() === c.clanHex.toUpperCase();
            return (
              <button
                key={c.bgId}
                type="button"
                onClick={() => handleQuickColor(c.bgId, c.clanHex)}
                aria-label={`Couleur ${c.label}`}
                title={c.label}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-transform active:scale-95 ${
                  active
                    ? 'ring-2 ring-[#F8FAFC] ring-offset-2 ring-offset-[#0F1E3A] scale-105'
                    : 'ring-1 ring-[#F8FAFC]/25 hover:scale-105'
                }`}
                style={{ backgroundColor: c.clanHex }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
