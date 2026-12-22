import React from 'react';
import {
  Atom,
  Film,
  Globe,
  Landmark,
  Lightbulb,
  Music,
  PawPrint,
  Sparkles,
  Trophy,
  Utensils,
} from 'lucide-react';

export const ThemeIcon: React.FC<{ icon: string; className?: string }> = ({
  icon,
  className = 'w-5 h-5',
}) => {
  switch (icon) {
    case 'globe':
      return <Globe className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'atom':
      return <Atom className={className} />;
    case 'paw':
      return <PawPrint className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'film':
      return <Film className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'lightbulb':
      return <Lightbulb className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
