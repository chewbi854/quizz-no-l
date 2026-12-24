import React from 'react';
import {
  Crown,
  Diamond,
  Flame,
  Heart,
  Moon,
  Shield,
  Star,
  TreePine,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  BACKGROUND_STYLES,
  EYE_COLORS,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
} from '../../../../shared/avatarOptions.ts';
import type { AvatarConfig, ClanConfig } from '../../../../shared/types.ts';
import { isSafeAvatarPhotoDataUrl } from '../../utils/photoAvatar.ts';

function lookupColor(list: Array<{ id: string; hex: string }>, id: string, fallback: string): string {
  return list.find((item) => item.id === id)?.hex ?? fallback;
}

function darkenHex(hex: string, ratio = 0.2): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - ratio)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - ratio)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - ratio)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function lightenHex(hex: string, ratio = 0.22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * ratio));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * ratio));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * ratio));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function ClanEmblemIcon({
  emblem,
  className = 'w-4 h-4',
}: {
  emblem: string;
  className?: string;
}) {
  switch (emblem) {
    case 'crown':
      return <Crown className={className} />;
    case 'bolt':
      return <Zap className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'diamond':
      return <Diamond className={className} />;
    case 'leaf':
      return <TreePine className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'moon':
      return <Moon className={className} />;
    default:
      return <Star className={className} />;
  }
}

interface AvatarSvgProps {
  avatar: AvatarConfig;
  clan?: ClanConfig;
  size?: number;
  className?: string;
  showClanBadge?: boolean;
  label?: string;
}

function getFacePath(shape: string): string {
  switch (shape) {
    case 'oval':
      return 'M100 44 C132 44 148 68 148 102 C148 136 128 160 100 160 C72 160 52 136 52 102 C52 68 68 44 100 44 Z';
    case 'square':
      return 'M100 48 C134 48 148 58 148 92 L148 124 C148 148 132 158 100 158 C68 158 52 148 52 124 L52 92 C52 58 66 48 100 48 Z';
    case 'heart':
      return 'M100 46 C138 46 152 72 148 102 C144 134 120 156 100 162 C80 156 56 134 52 102 C48 72 62 46 100 46 Z';
    case 'pear':
      return 'M100 48 C124 48 140 66 144 96 C150 128 140 158 100 158 C60 158 50 128 56 96 C60 66 76 48 100 48 Z';
    case 'diamond':
      return 'M100 44 C124 44 148 72 150 100 C152 128 124 160 100 160 C76 160 48 128 50 100 C52 72 76 44 100 44 Z';
    case 'chubby':
      return 'M100 52 C142 52 156 76 156 108 C156 140 134 158 100 158 C66 158 44 140 44 108 C44 76 58 52 100 52 Z';
    case 'long':
      return 'M100 38 C128 38 144 62 144 102 C144 140 126 164 100 164 C74 164 56 140 56 102 C56 62 72 38 100 38 Z';
    default: // round
      return 'M100 46 C134 46 152 70 152 104 C152 138 130 158 100 158 C70 158 48 138 48 104 C48 70 66 46 100 46 Z';
  }
}

export const AvatarSvg: React.FC<AvatarSvgProps> = ({
  avatar,
  clan,
  size = 96,
  className = '',
  showClanBadge = false,
  label = 'Avatar',
}) => {
  const safePhoto = isSafeAvatarPhotoDataUrl(avatar.photoDataUrl) ? avatar.photoDataUrl : null;
  if (safePhoto) {
    const borderColor = clan?.primaryColor ?? '#F5B82E';
    const radius = Math.max(10, Math.round(size * 0.24));
    const borderWidth = Math.max(2, Math.round(size * 0.045));
    return (
      <div
        className={`relative inline-flex shrink-0 select-none ${className}`}
        style={{ width: size, height: size }}
        aria-label={label}
      >
        <div
          className="w-full h-full overflow-hidden bg-[#0F1E3A] shadow-[0_6px_18px_rgba(6,12,28,0.38)]"
          style={{
            borderRadius: radius,
            border: `${borderWidth}px solid ${borderColor}`,
          }}
        >
          <img
            src={safePhoto}
            alt={label}
            className="w-full h-full object-cover block"
            draggable={false}
            decoding="async"
          />
        </div>
        {showClanBadge && clan && (
          <span
            className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-[#0F1E3A] text-white shadow-md"
            style={{
              backgroundColor: clan.secondaryColor,
              width: Math.max(20, Math.round(size * 0.3)),
              height: Math.max(20, Math.round(size * 0.3)),
            }}
          >
            <ClanEmblemIcon emblem={clan.emblem} className="w-[58%] h-[58%]" />
          </span>
        )}
      </div>
    );
  }

  const skin = lookupColor(SKIN_TONES, avatar.skinTone, '#EBB794');
  const skinShadow = darkenHex(skin, 0.14);
  const hair = lookupColor(HAIR_COLORS, avatar.hairColor, '#4A2E1E');
  const hairDark = darkenHex(hair, 0.22);
  const hairLight = lightenHex(hair, 0.2);
  const eyeColor = lookupColor(EYE_COLORS, avatar.eyeColor, '#54331C');
  const outfit = lookupColor(OUTFIT_COLORS, avatar.outfitColor, '#2563EB');
  const outfitDark = darkenHex(outfit, 0.22);
  const outfitLight = lightenHex(outfit, 0.22);
  const bg = lookupColor(BACKGROUND_STYLES, avatar.backgroundStyle, '#0F1E3A');
  const bgLight = lightenHex(bg, 0.18);

  const gradId = React.useId().replace(/:/g, '');
  const clipId = `clip-${gradId}`;

  // Subtle expression overrides for brows/mouth only when matching defaults
  const browLift = avatar.expression === 'surpris' ? -5 : avatar.expression === 'fete' ? -2 : 0;
  const cheekVisible =
    avatar.accessoryStyle === 'blush' || avatar.expression === 'joyeux' || avatar.expression === 'fete';

  const eyeY = 102;
  const leftEyeX = 80;
  const rightEyeX = 120;

  return (
    <div
      className={`relative inline-flex shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        role="img"
        aria-label={label}
        className="w-full h-full rounded-full"
        style={
          clan
            ? {
                boxShadow: `0 0 0 ${Math.max(2, Math.round(size * 0.045))}px ${clan.primaryColor}`,
              }
            : undefined
        }
      >
        <defs>
          <radialGradient id={`bg-${gradId}`} cx="35%" cy="25%" r="80%">
            <stop offset="0%" stopColor={bgLight} />
            <stop offset="100%" stopColor={bg} />
          </radialGradient>
          <clipPath id={clipId}>
            <circle cx="100" cy="100" r="98" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Layer 1: Background */}
          <circle cx="100" cy="100" r="100" fill={`url(#bg-${gradId})`} />
          <circle cx="100" cy="100" r="82" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />

          {/* Layer 2: Background decor */}
          {avatar.decorStyle === 'stars' && (
            <g fill="#FFB547" opacity="0.9">
              <path d="M30 48 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 z" />
              <path d="M166 56 l2.5 6 6 1 -4.5 4 1 6 -5 -3 -5 3 1 -6 -4.5 -4 6 -1 z" />
              <circle cx="42" cy="128" r="3" />
              <circle cx="164" cy="118" r="3.5" />
            </g>
          )}
          {avatar.decorStyle === 'sparkles' && (
            <g fill="#FFFFFF" opacity="0.85">
              <path d="M34 44 L37 54 L47 57 L37 60 L34 70 L31 60 L21 57 L31 54 Z" />
              <path d="M166 42 L168 49 L175 51 L168 53 L166 60 L164 53 L157 51 L164 49 Z" fill="#FFB547" />
              <path d="M158 118 L160 123 L165 125 L160 127 L158 132 L156 127 L151 125 L156 123 Z" fill="#24C8B5" />
            </g>
          )}
          {avatar.decorStyle === 'snow' && (
            <g fill="#FFFFFF" opacity="0.8">
              <circle cx="32" cy="48" r="4" />
              <circle cx="166" cy="44" r="3.5" />
              <circle cx="28" cy="118" r="3" />
              <circle cx="172" cy="112" r="4" />
              <circle cx="52" cy="28" r="2.5" />
              <circle cx="148" cy="30" r="2.5" />
              <circle cx="178" cy="78" r="2" />
              <circle cx="22" cy="82" r="2.5" />
            </g>
          )}
          {avatar.decorStyle === 'confetti' && (
            <g>
              <rect x="26" y="42" width="10" height="5" rx="2" fill="#FFB547" transform="rotate(-25 31 44)" />
              <rect x="160" y="48" width="10" height="5" rx="2" fill="#24C8B5" transform="rotate(30 165 50)" />
              <rect x="34" y="120" width="9" height="4" rx="2" fill="#F16B73" transform="rotate(40 38 122)" />
              <rect x="158" y="114" width="9" height="4" rx="2" fill="#FFFFFF" transform="rotate(-35 162 116)" />
              <circle cx="48" cy="30" r="3.5" fill="#F16B73" />
              <circle cx="152" cy="28" r="3.5" fill="#FFB547" />
            </g>
          )}
          {avatar.decorStyle === 'hearts' && (
            <g fill="#F16B73" opacity="0.9">
              <path d="M36 58 C26 48 28 38 36 44 C44 38 46 48 36 58 Z" />
              <path d="M164 62 C154 52 156 42 164 48 C172 42 174 52 164 62 Z" fill="#FFB547" />
              <path d="M32 122 C25 115 27 108 32 112 C37 108 39 115 32 122 Z" />
            </g>
          )}
          {avatar.decorStyle === 'music' && (
            <g fill="#FFFFFF" opacity="0.88">
              <circle cx="30" cy="64" r="5" />
              <rect x="33" y="42" width="3" height="22" />
              <path d="M33 42 L45 38 L45 44 L33 48 Z" />
              <circle cx="164" cy="56" r="4.5" fill="#FFB547" />
              <rect x="167" y="38" width="2.5" height="18" fill="#FFB547" />
            </g>
          )}
          {avatar.decorStyle === 'bolts' && (
            <g fill="#FFB547">
              <path d="M36 38 L24 58 L33 58 L28 74 L44 52 L34 52 Z" />
              <path d="M168 42 L156 60 L165 60 L160 76 L176 54 L166 54 Z" fill="#24C8B5" />
            </g>
          )}
          {avatar.decorStyle === 'holly' && (
            <g>
              <path d="M24 52 Q36 36 44 52 Q30 58 24 52 Z" fill="#1E9E6B" />
              <path d="M176 52 Q164 36 156 52 Q170 58 176 52 Z" fill="#1E9E6B" />
              <circle cx="34" cy="52" r="4" fill="#F16B73" />
              <circle cx="40" cy="55" r="3.5" fill="#E0434E" />
              <circle cx="166" cy="52" r="4" fill="#F16B73" />
              <circle cx="160" cy="55" r="3.5" fill="#E0434E" />
            </g>
          )}

          {/* Layer 3: Back hair */}
          {avatar.hairStyle === 'long' && (
            <path
              d="M42 96 C40 46 66 28 100 28 C134 28 160 46 158 96 L166 174 C148 182 52 182 34 174 Z"
              fill={hairDark}
            />
          )}
          {avatar.hairStyle === 'bob' && (
            <path
              d="M42 96 C42 46 66 30 100 30 C134 30 158 46 158 96 L160 150 C140 156 60 156 40 150 Z"
              fill={hairDark}
            />
          )}
          {avatar.hairStyle === 'wavy' && (
            <path
              d="M40 94 C40 44 68 26 100 26 C132 26 160 44 160 94 Q170 116 158 136 Q168 158 150 170 L50 170 Q32 158 42 136 Q30 116 40 94 Z"
              fill={hairDark}
            />
          )}
          {avatar.hairStyle === 'afro' && (
            <g fill={hair}>
              <circle cx="100" cy="68" r="52" />
              <circle cx="54" cy="86" r="30" />
              <circle cx="146" cy="86" r="30" />
              <circle cx="62" cy="54" r="28" />
              <circle cx="138" cy="54" r="28" />
            </g>
          )}
          {avatar.hairStyle === 'curly' && (
            <g fill={hairDark}>
              <circle cx="52" cy="82" r="18" />
              <circle cx="148" cy="82" r="18" />
              <circle cx="50" cy="108" r="16" />
              <circle cx="150" cy="108" r="16" />
              <circle cx="62" cy="56" r="20" />
              <circle cx="138" cy="56" r="20" />
            </g>
          )}
          {avatar.hairStyle === 'ponytail' && (
            <g fill={hairDark}>
              <ellipse cx="154" cy="96" rx="18" ry="34" transform="rotate(-18 154 96)" />
              <circle cx="146" cy="70" r="8" fill="#FFB547" />
            </g>
          )}
          {avatar.hairStyle === 'bun' && (
            <g>
              <circle cx="100" cy="28" r="22" fill={hairDark} />
              <circle cx="94" cy="22" r="7" fill={hairLight} opacity="0.35" />
            </g>
          )}

          {/* Layer 4: Neck & Shoulders / Outfit */}
          <rect x="86" y="144" width="28" height="32" rx="8" fill={skinShadow} />
          <path
            d="M28 206 C30 172 56 158 84 156 L116 156 C144 158 170 172 172 206 Z"
            fill={outfit}
          />
          {avatar.outfitStyle === 'hoodie' && (
            <g>
              <path d="M68 158 Q100 182 132 158" fill="none" stroke={outfitDark} strokeWidth="6" strokeLinecap="round" />
              <line x1="88" y1="168" x2="88" y2="196" stroke="#F8F7FC" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="112" y1="168" x2="112" y2="196" stroke="#F8F7FC" strokeWidth="3.5" strokeLinecap="round" />
            </g>
          )}
          {avatar.outfitStyle === 'sweater' && (
            <g>
              <path d="M72 158 Q100 174 128 158" fill="none" stroke={outfitLight} strokeWidth="8" strokeLinecap="round" />
              <path d="M40 188 Q100 174 160 188" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="8 8" opacity="0.65" />
            </g>
          )}
          {avatar.outfitStyle === 'shirt' && (
            <g>
              <path d="M84 156 L100 178 L116 156" fill="#FFFFFF" />
              <path d="M80 156 L92 174 L84 180 L74 160 Z" fill="#F1EEF9" />
              <path d="M120 156 L108 174 L116 180 L126 160 Z" fill="#F1EEF9" />
              <circle cx="100" cy="186" r="2.5" fill={outfitDark} />
            </g>
          )}
          {avatar.outfitStyle === 'jacket' && (
            <g>
              <path d="M84 156 L100 198 L116 156 Z" fill="#F8F7FC" />
              <path d="M76 158 L92 200" stroke={outfitDark} strokeWidth="4" />
              <path d="M124 158 L108 200" stroke={outfitDark} strokeWidth="4" />
            </g>
          )}
          {avatar.outfitStyle === 'blazer' && (
            <g>
              <path d="M82 156 L100 202 L118 156 Z" fill="#FFFFFF" />
              <path d="M70 160 L92 198 L78 198 L62 164 Z" fill={outfitDark} />
              <path d="M130 160 L108 198 L122 198 L138 164 Z" fill={outfitDark} />
              <circle cx="128" cy="178" r="3" fill="#FFB547" />
            </g>
          )}
          {avatar.outfitStyle === 'scarf' && (
            <g>
              <rect x="64" y="154" width="72" height="18" rx="9" fill="#F16B73" />
              <rect x="114" y="164" width="18" height="36" rx="5" fill="#F16B73" />
              <line x1="70" y1="163" x2="130" y2="163" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="6 6" opacity="0.7" />
            </g>
          )}
          {avatar.outfitStyle === 'polo' && (
            <g>
              <path d="M78 156 L100 172 L122 156" fill="none" stroke={outfitDark} strokeWidth="5" />
              <line x1="100" y1="170" x2="100" y2="196" stroke={outfitDark} strokeWidth="4" />
              <circle cx="100" cy="179" r="2.5" fill="#FFFFFF" />
            </g>
          )}
          {(avatar.outfitStyle === 'tshirt' || avatar.outfitStyle === 'dress') && (
            <path d="M80 156 Q100 176 120 156" fill={skinShadow} />
          )}

          {/* Neck accessories */}
          {avatar.accessoryStyle === 'bowtie' && (
            <g fill="#F16B73">
              <path d="M100 168 L84 160 L84 176 Z" />
              <path d="M100 168 L116 160 L116 176 Z" />
              <circle cx="100" cy="168" r="4.5" fill="#D94A54" />
            </g>
          )}
          {avatar.accessoryStyle === 'tie' && (
            <g fill="#FFB547">
              <polygon points="95,162 105,162 103,170 97,170" />
              <polygon points="97,170 103,170 108,198 100,206 92,198" />
            </g>
          )}
          {avatar.accessoryStyle === 'necklace' && (
            <g fill="#FFFFFF">
              <circle cx="78" cy="164" r="3.5" />
              <circle cx="86" cy="170" r="3.5" />
              <circle cx="95" cy="174" r="3.5" />
              <circle cx="105" cy="174" r="3.5" />
              <circle cx="114" cy="170" r="3.5" />
              <circle cx="122" cy="164" r="3.5" />
            </g>
          )}

          {/* Layer 5: Ears */}
          <circle cx="48" cy="108" r="11" fill={skin} />
          <circle cx="48" cy="108" r="5" fill={skinShadow} opacity="0.5" />
          <circle cx="152" cy="108" r="11" fill={skin} />
          <circle cx="152" cy="108" r="5" fill={skinShadow} opacity="0.5" />

          {avatar.accessoryStyle === 'earrings' && (
            <g fill="#FFB547">
              <circle cx="46" cy="121" r="4.5" />
              <circle cx="154" cy="121" r="4.5" />
            </g>
          )}
          {avatar.accessoryStyle === 'hoops' && (
            <g fill="none" stroke="#FFB547" strokeWidth="3">
              <circle cx="46" cy="123" r="6" />
              <circle cx="154" cy="123" r="6" />
            </g>
          )}

          {/* Layer 6: Face shape */}
          <path d={getFacePath(avatar.faceShape)} fill={skin} />

          {/* Cheek blush & freckles */}
          {cheekVisible && (
            <g fill="#F16B73" opacity="0.32">
              <ellipse cx="68" cy="120" rx="10" ry="6" />
              <ellipse cx="132" cy="120" rx="10" ry="6" />
            </g>
          )}
          {avatar.accessoryStyle === 'freckles' && (
            <g fill={darkenHex(skin, 0.32)} opacity="0.65">
              <circle cx="68" cy="118" r="1.8" />
              <circle cx="74" cy="121" r="1.6" />
              <circle cx="64" cy="123" r="1.5" />
              <circle cx="132" cy="118" r="1.8" />
              <circle cx="126" cy="121" r="1.6" />
              <circle cx="136" cy="123" r="1.5" />
            </g>
          )}

          {/* Layer 7: Eyes */}
          {avatar.eyeStyle === 'happy' ? (
            <g fill="none" stroke="#1F1B2E" strokeWidth="4.5" strokeLinecap="round">
              <path d={`M${leftEyeX - 10} ${eyeY + 2} Q${leftEyeX} ${eyeY - 10} ${leftEyeX + 10} ${eyeY + 2}`} />
              <path d={`M${rightEyeX - 10} ${eyeY + 2} Q${rightEyeX} ${eyeY - 10} ${rightEyeX + 10} ${eyeY + 2}`} />
            </g>
          ) : avatar.eyeStyle === 'wink' ? (
            <g>
              <circle cx={leftEyeX} cy={eyeY} r="10.5" fill="#FFFFFF" />
              <circle cx={leftEyeX} cy={eyeY + 1} r="6" fill={eyeColor} />
              <circle cx={leftEyeX} cy={eyeY + 1} r="3" fill="#1A1526" />
              <circle cx={leftEyeX - 2.5} cy={eyeY - 2} r="2.2" fill="#FFFFFF" />
              <path
                d={`M${rightEyeX - 10} ${eyeY + 2} Q${rightEyeX} ${eyeY - 8} ${rightEyeX + 10} ${eyeY + 2}`}
                fill="none"
                stroke="#1F1B2E"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </g>
          ) : (
            <g>
              {[leftEyeX, rightEyeX].map((ex) => {
                const ry =
                  avatar.eyeStyle === 'big'
                    ? 13
                    : avatar.eyeStyle === 'almond'
                      ? 8.5
                      : avatar.eyeStyle === 'sleepy'
                        ? 8
                        : 10.5;
                const rx = avatar.eyeStyle === 'almond' ? 12 : avatar.eyeStyle === 'big' ? 12 : 10.5;
                return (
                  <g key={ex}>
                    <ellipse cx={ex} cy={eyeY} rx={rx} ry={ry} fill="#FFFFFF" />
                    <circle cx={ex} cy={eyeY + 0.5} r={avatar.eyeStyle === 'big' ? 7 : 5.8} fill={eyeColor} />
                    <circle cx={ex} cy={eyeY + 0.5} r="2.8" fill="#1A1526" />
                    <circle cx={ex - 2.4} cy={eyeY - 2.4} r="2.2" fill="#FFFFFF" />
                    {avatar.eyeStyle === 'sparkles' && (
                      <circle cx={ex + 3} cy={eyeY + 3} r="1.4" fill="#FFFFFF" />
                    )}
                    {avatar.eyeStyle === 'determined' && (
                      <path d={`M${ex - 11} ${eyeY - 5} L${ex + 11} ${eyeY - 5}`} stroke={skin} strokeWidth="5" />
                    )}
                    {avatar.eyeStyle === 'sleepy' && (
                      <path d={`M${ex - 11} ${eyeY - 4} Q${ex} ${eyeY + 1} ${ex + 11} ${eyeY - 4}`} fill={skin} />
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Eyebrows */}
          <g fill="none" stroke={hairDark} strokeLinecap="round" transform={`translate(0, ${browLift})`}>
            {avatar.eyebrowStyle === 'arched' && (
              <>
                <path d="M67 87 Q80 77 92 86" strokeWidth="4" />
                <path d="M108 86 Q120 77 133 87" strokeWidth="4" />
              </>
            )}
            {avatar.eyebrowStyle === 'thick' && (
              <>
                <path d="M66 86 Q80 81 93 86" strokeWidth="6" />
                <path d="M107 86 Q120 81 134 86" strokeWidth="6" />
              </>
            )}
            {avatar.eyebrowStyle === 'thin' && (
              <>
                <path d="M68 86 Q80 82 91 86" strokeWidth="2.5" />
                <path d="M109 86 Q120 82 132 86" strokeWidth="2.5" />
              </>
            )}
            {avatar.eyebrowStyle === 'raised' && (
              <>
                <path d="M67 83 Q80 74 92 82" strokeWidth="3.8" />
                <path d="M108 82 Q120 74 133 83" strokeWidth="3.8" />
              </>
            )}
            {avatar.eyebrowStyle === 'confident' && (
              <>
                <path d="M66 83 L92 88" strokeWidth="4.2" />
                <path d="M108 88 L134 83" strokeWidth="4.2" />
              </>
            )}
            {avatar.eyebrowStyle === 'flat' && (
              <>
                <path d="M67 85 L92 85" strokeWidth="4" />
                <path d="M108 85 L133 85" strokeWidth="4" />
              </>
            )}
            {avatar.eyebrowStyle === 'soft' && (
              <>
                <path d="M68 87 Q80 83 91 85" strokeWidth="3.5" />
                <path d="M109 85 Q120 83 132 87" strokeWidth="3.5" />
              </>
            )}
            {avatar.eyebrowStyle === 'natural' && (
              <>
                <path d="M67 86 Q80 80 92 85" strokeWidth="4" />
                <path d="M108 85 Q120 80 133 86" strokeWidth="4" />
              </>
            )}
          </g>

          {/* Nose */}
          <g fill="none" stroke={skinShadow} strokeWidth="3" strokeLinecap="round">
            {avatar.noseStyle === 'button' && <circle cx="100" cy="116" r="3" fill={skinShadow} stroke="none" />}
            {avatar.noseStyle === 'small' && <path d="M98 114 Q100 119 104 116" />}
            {avatar.noseStyle === 'round' && <circle cx="100" cy="115" r="4.5" fill={darkenHex(skin, 0.08)} stroke={skinShadow} strokeWidth="1.5" />}
            {avatar.noseStyle === 'straight' && <path d="M100 106 L98 118 L104 118" />}
            {avatar.noseStyle === 'cute' && <path d="M96 116 Q100 112 104 116" />}
            {avatar.noseStyle === 'soft' && <path d="M96 118 Q100 120 104 118" strokeWidth="2.4" />}
            {avatar.noseStyle === 'pointy' && <path d="M100 105 L105 117 L97 118" />}
            {avatar.noseStyle === 'wide' && <path d="M94 116 Q100 121 106 116" strokeWidth="3.5" />}
          </g>

          {/* Optional mustache */}
          {avatar.accessoryStyle === 'mustache' && (
            <path
              d="M100 126 C94 121 82 122 76 130 C84 132 95 131 100 128 C105 131 116 132 124 130 C118 122 106 121 100 126 Z"
              fill={hairDark}
            />
          )}

          {/* Mouth */}
          <g>
            {avatar.mouthStyle === 'smile' && (
              <path d="M84 132 Q100 146 116 132" fill="none" stroke="#3B1D2A" strokeWidth="3.8" strokeLinecap="round" />
            )}
            {avatar.mouthStyle === 'bigsmile' && (
              <g>
                <path d="M80 130 Q100 152 120 130 Z" fill="#9E2A3A" stroke="#3B1D2A" strokeWidth="2.5" />
                <path d="M84 132 L116 132 Q100 140 84 132 Z" fill="#FFFFFF" />
              </g>
            )}
            {avatar.mouthStyle === 'laugh' && (
              <g>
                <path d="M78 128 Q100 156 122 128 Z" fill="#9E2A3A" stroke="#3B1D2A" strokeWidth="2.5" />
                <path d="M82 130 L118 130 L116 136 L84 136 Z" fill="#FFFFFF" />
                <ellipse cx="100" cy="142" rx="9" ry="4.5" fill="#F16B73" />
              </g>
            )}
            {avatar.mouthStyle === 'grin' && (
              <g>
                <rect x="83" y="130" width="34" height="12" rx="6" fill="#FFFFFF" stroke="#3B1D2A" strokeWidth="2.5" />
                <line x1="84" y1="136" x2="116" y2="136" stroke="#3B1D2A" strokeWidth="1.5" />
              </g>
            )}
            {avatar.mouthStyle === 'smirk' && (
              <path d="M86 136 Q104 140 116 129" fill="none" stroke="#3B1D2A" strokeWidth="3.8" strokeLinecap="round" />
            )}
            {avatar.mouthStyle === 'wow' && (
              <ellipse cx="100" cy="136" rx="8" ry="10" fill="#9E2A3A" stroke="#3B1D2A" strokeWidth="2.5" />
            )}
            {avatar.mouthStyle === 'kiss' && (
              <path d="M93 132 Q100 128 103 133 Q97 137 103 139 Q97 142 93 137" fill="none" stroke="#C94A5A" strokeWidth="3.2" strokeLinecap="round" />
            )}
            {avatar.mouthStyle === 'calm' && (
              <path d="M88 135 Q100 138 112 135" fill="none" stroke="#3B1D2A" strokeWidth="3.2" strokeLinecap="round" />
            )}
            {avatar.mouthStyle === 'cheer' && (
              <path d="M82 128 Q100 150 118 128" fill="#F16B73" stroke="#3B1D2A" strokeWidth="3" strokeLinecap="round" />
            )}
          </g>

          {/* Layer 8: Front hair */}
          {avatar.hairStyle !== 'bald' && avatar.hairStyle !== 'buzz' && (
            <g fill={hair}>
              {avatar.hairStyle === 'short' && (
                <path d="M46 92 C44 50 68 34 100 34 C132 34 156 50 154 92 C148 70 134 62 114 60 C92 58 72 64 56 76 C51 81 48 87 46 92 Z" />
              )}
              {avatar.hairStyle === 'spiky' && (
                <path d="M46 90 L44 62 L62 66 L68 34 L86 52 L100 22 L114 52 L134 32 L138 64 L158 58 L152 90 C142 66 122 58 100 58 C78 58 58 66 46 90 Z" />
              )}
              {avatar.hairStyle === 'curly' && (
                <g>
                  <circle cx="64" cy="56" r="18" />
                  <circle cx="88" cy="46" r="20" />
                  <circle cx="114" cy="46" r="20" />
                  <circle cx="136" cy="56" r="18" />
                  <circle cx="52" cy="74" r="14" />
                  <circle cx="148" cy="74" r="14" />
                </g>
              )}
              {avatar.hairStyle === 'afro' && (
                <path d="M48 82 C54 48 146 48 152 82 C136 62 64 62 48 82 Z" />
              )}
              {avatar.hairStyle === 'bob' && (
                <path d="M44 96 C44 46 70 32 100 32 C130 32 156 46 156 96 C150 68 134 58 104 56 C76 54 54 66 44 96 Z" />
              )}
              {avatar.hairStyle === 'long' && (
                <path d="M44 94 C44 46 68 32 100 32 C132 32 156 46 156 94 C146 68 124 58 102 64 C80 58 56 68 44 94 Z" />
              )}
              {avatar.hairStyle === 'ponytail' && (
                <path d="M46 94 C46 46 68 34 100 34 C132 34 154 46 154 94 C144 68 124 58 100 58 C76 58 56 68 46 94 Z" />
              )}
              {avatar.hairStyle === 'bun' && (
                <path d="M46 94 C46 46 68 34 100 34 C132 34 154 46 154 94 C144 68 124 58 100 58 C76 58 56 68 46 94 Z" />
              )}
              {avatar.hairStyle === 'sidepart' && (
                <path d="M46 92 C46 48 70 34 104 34 C136 34 154 50 154 92 C142 66 118 52 84 62 C68 67 54 78 46 92 Z" />
              )}
              {avatar.hairStyle === 'wavy' && (
                <path d="M44 94 C44 46 68 32 100 32 C132 32 156 46 156 94 Q138 62 114 68 Q94 58 72 68 Q56 66 44 94 Z" />
              )}
            </g>
          )}
          {avatar.hairStyle === 'buzz' && (
            <path d="M50 84 C52 46 72 38 100 38 C128 38 148 46 150 84 C138 64 62 64 50 84 Z" fill={hair} opacity="0.5" />
          )}

          {/* Layer 9: Glasses */}
          {avatar.glassesStyle === 'round' && (
            <g fill="rgba(255,255,255,0.16)" stroke="#23194A" strokeWidth="3.5">
              <circle cx={leftEyeX} cy={eyeY} r="16" />
              <circle cx={rightEyeX} cy={eyeY} r="16" />
              <line x1={leftEyeX + 16} y1={eyeY} x2={rightEyeX - 16} y2={eyeY} />
            </g>
          )}
          {avatar.glassesStyle === 'square' && (
            <g fill="rgba(255,255,255,0.14)" stroke="#23194A" strokeWidth="3.5">
              <rect x={leftEyeX - 17} y={eyeY - 12} width="34" height="24" rx="5" />
              <rect x={rightEyeX - 17} y={eyeY - 12} width="34" height="24" rx="5" />
              <line x1={leftEyeX + 17} y1={eyeY} x2={rightEyeX - 17} y2={eyeY} />
            </g>
          )}
          {avatar.glassesStyle === 'cat' && (
            <g fill="rgba(255,255,255,0.14)" stroke="#F16B73" strokeWidth="3.5">
              <path d={`M${leftEyeX - 18} ${eyeY - 10} L${leftEyeX + 16} ${eyeY - 8} L${leftEyeX + 14} ${eyeY + 11} L${leftEyeX - 14} ${eyeY + 11} Z`} />
              <path d={`M${rightEyeX - 16} ${eyeY - 8} L${rightEyeX + 18} ${eyeY - 10} L${rightEyeX + 14} ${eyeY + 11} L${rightEyeX - 14} ${eyeY + 11} Z`} />
              <line x1={leftEyeX + 16} y1={eyeY - 2} x2={rightEyeX - 16} y2={eyeY - 2} />
            </g>
          )}
          {avatar.glassesStyle === 'sun' && (
            <g stroke="#1F1B2E" strokeWidth="3">
              <rect x={leftEyeX - 19} y={eyeY - 11} width="38" height="24" rx="8" fill="#1F1B2E" />
              <rect x={rightEyeX - 19} y={eyeY - 11} width="38" height="24" rx="8" fill="#1F1B2E" />
              <line x1={leftEyeX + 19} y1={eyeY - 2} x2={rightEyeX - 19} y2={eyeY - 2} />
              <line x1={leftEyeX - 12} y1={eyeY - 5} x2={leftEyeX - 3} y2={eyeY + 5} stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" />
              <line x1={rightEyeX - 12} y1={eyeY - 5} x2={rightEyeX - 3} y2={eyeY + 5} stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" />
            </g>
          )}
          {avatar.glassesStyle === 'visor' && (
            <g>
              <path d="M56 91 L144 91 L140 110 Q100 118 60 110 Z" fill="#24C8B5" opacity="0.82" stroke="#1F1B2E" strokeWidth="3" />
              <line x1="68" y1="96" x2="104" y2="96" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
            </g>
          )}
          {avatar.glassesStyle === 'half' && (
            <g fill="none" stroke="#FFB547" strokeWidth="3.5">
              <path d={`M${leftEyeX - 15} ${eyeY + 2} A15 12 0 0 0 ${leftEyeX + 15} ${eyeY + 2}`} />
              <path d={`M${rightEyeX - 15} ${eyeY + 2} A15 12 0 0 0 ${rightEyeX + 15} ${eyeY + 2}`} />
              <line x1={leftEyeX + 15} y1={eyeY + 2} x2={rightEyeX - 15} y2={eyeY + 2} />
            </g>
          )}
          {avatar.glassesStyle === 'star' && (
            <g fill="rgba(255,181,71,0.35)" stroke="#FFB547" strokeWidth="2.5">
              <path d={`M${leftEyeX} ${eyeY - 17} l5 11 12 1 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -1 z`} />
              <path d={`M${rightEyeX} ${eyeY - 17} l5 11 12 1 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -1 z`} />
            </g>
          )}
          {avatar.glassesStyle === 'heart' && (
            <g fill="rgba(241,107,115,0.4)" stroke="#F16B73" strokeWidth="2.8">
              <path d={`M${leftEyeX} ${eyeY + 14} C${leftEyeX - 18} ${eyeY + 2} ${leftEyeX - 16} ${eyeY - 14} ${leftEyeX} ${eyeY - 5} C${leftEyeX + 16} ${eyeY - 14} ${leftEyeX + 18} ${eyeY + 2} ${leftEyeX} ${eyeY + 14} Z`} />
              <path d={`M${rightEyeX} ${eyeY + 14} C${rightEyeX - 18} ${eyeY + 2} ${rightEyeX - 16} ${eyeY - 14} ${rightEyeX} ${eyeY - 5} C${rightEyeX + 16} ${eyeY - 14} ${rightEyeX + 18} ${eyeY + 2} ${rightEyeX} ${eyeY + 14} Z`} />
            </g>
          )}

          {/* Headphones */}
          {avatar.accessoryStyle === 'headphones' && (
            <g>
              <path d="M40 100 C40 42 160 42 160 100" fill="none" stroke="#24C8B5" strokeWidth="9" />
              <rect x="31" y="88" width="16" height="36" rx="8" fill="#1F1B2E" stroke="#24C8B5" strokeWidth="3" />
              <rect x="153" y="88" width="16" height="36" rx="8" fill="#1F1B2E" stroke="#24C8B5" strokeWidth="3" />
            </g>
          )}

          {/* Layer 10: Headwear */}
          {avatar.headwearStyle === 'santa' && (
            <g>
              <path d="M48 64 C52 24 102 10 144 42 L152 64 Z" fill="#D64550" />
              <rect x="44" y="54" width="112" height="18" rx="9" fill="#FFFFFF" />
              <circle cx="152" cy="52" r="11" fill="#FFFFFF" />
            </g>
          )}
          {avatar.headwearStyle === 'beanie' && (
            <g>
              <path d="M48 66 C48 26 152 26 152 66 Z" fill="#24C8B5" />
              <rect x="44" y="56" width="112" height="16" rx="8" fill="#199B8C" />
              <circle cx="100" cy="24" r="10" fill="#FFB547" />
            </g>
          )}
          {avatar.headwearStyle === 'cap' && (
            <g>
              <path d="M48 64 C48 28 152 28 152 64 Z" fill="#6C4BEF" />
              <path d="M46 60 L164 60 Q172 68 152 72 L48 68 Z" fill="#30245E" />
              <circle cx="100" cy="30" r="4" fill="#FFB547" />
            </g>
          )}
          {avatar.headwearStyle === 'crown' && (
            <g>
              <path d="M62 60 L66 28 L86 44 L100 18 L114 44 L134 28 L138 60 Z" fill="#FFB547" stroke="#D98B1B" strokeWidth="2.5" />
              <circle cx="100" cy="48" r="4.5" fill="#F16B73" />
              <circle cx="78" cy="50" r="3.5" fill="#24C8B5" />
              <circle cx="122" cy="50" r="3.5" fill="#24C8B5" />
            </g>
          )}
          {avatar.headwearStyle === 'beret' && (
            <g>
              <ellipse cx="96" cy="48" rx="54" ry="20" fill="#F16B73" transform="rotate(-10 96 48)" />
              <line x1="94" y1="22" x2="96" y2="32" stroke="#C94A5A" strokeWidth="4" strokeLinecap="round" />
            </g>
          )}
          {avatar.headwearStyle === 'tophat' && (
            <g>
              <rect x="64" y="16" width="72" height="44" rx="5" fill="#1F1B2E" />
              <rect x="64" y="46" width="72" height="10" fill="#6C4BEF" />
              <rect x="46" y="56" width="108" height="11" rx="5.5" fill="#1F1B2E" />
            </g>
          )}
          {avatar.headwearStyle === 'headband' && (
            <g>
              <path d="M46 66 Q100 46 154 66" fill="none" stroke="#FFB547" strokeWidth="10" strokeLinecap="round" />
              <circle cx="140" cy="58" r="7" fill="#F16B73" />
            </g>
          )}
          {avatar.headwearStyle === 'reindeer' && (
            <g stroke="#7A4B2A" strokeWidth="7" strokeLinecap="round" fill="none">
              <path d="M74 52 L60 22 M66 36 L52 32 M64 28 L72 18" />
              <path d="M126 52 L140 22 M134 36 L148 32 M136 28 L128 18" />
            </g>
          )}
          {avatar.headwearStyle === 'party' && (
            <g>
              <polygon points="100,12 68,62 132,62" fill="#FFB547" />
              <path d="M84 38 L116 38 M76 50 L124 50" stroke="#F16B73" strokeWidth="5" />
              <circle cx="100" cy="12" r="8" fill="#24C8B5" />
            </g>
          )}
        </g>
      </svg>

      {showClanBadge && clan && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-[#0F1E3A] text-white shadow-md"
          style={{
            backgroundColor: clan.secondaryColor,
            width: Math.max(20, Math.round(size * 0.3)),
            height: Math.max(20, Math.round(size * 0.3)),
          }}
        >
          <ClanEmblemIcon
            emblem={clan.emblem}
            className="w-[58%] h-[58%]"
          />
        </span>
      )}
    </div>
  );
};
