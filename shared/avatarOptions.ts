export interface OptionItem {
  id: string;
  label: string;
}

export interface ColorOption {
  id: string;
  label: string;
  hex: string;
}

export const FACE_SHAPES: OptionItem[] = [
  { id: 'round', label: 'Rond' },
  { id: 'oval', label: 'Ovale' },
  { id: 'square', label: 'Carré doux' },
  { id: 'heart', label: 'Cœur' },
  { id: 'pear', label: 'Poire' },
  { id: 'diamond', label: 'Losange' },
  { id: 'chubby', label: 'Joufflu' },
  { id: 'long', label: 'Allongé' },
];

export const SKIN_TONES: ColorOption[] = [
  { id: 'porcelain', label: 'Porcelaine', hex: '#FBE5D6' },
  { id: 'ivory', label: 'Ivoire', hex: '#F5D0B5' },
  { id: 'peach', label: 'Pêche', hex: '#EBB794' },
  { id: 'honey', label: 'Miel', hex: '#DEA173' },
  { id: 'amber', label: 'Ambre', hex: '#C68652' },
  { id: 'caramel', label: 'Caramel', hex: '#A8693E' },
  { id: 'chestnut', label: 'Châtaigne', hex: '#864E2C' },
  { id: 'espresso', label: 'Ébène', hex: '#5D341E' },
  { id: 'rose', label: 'Rosé', hex: '#F2C6B8' },
  { id: 'olive', label: 'Olive', hex: '#D1A57E' },
];

export const HAIR_STYLES: OptionItem[] = [
  { id: 'short', label: 'Court classique' },
  { id: 'spiky', label: 'Hérissé' },
  { id: 'curly', label: 'Bouclé' },
  { id: 'afro', label: 'Afro' },
  { id: 'bob', label: 'Carré' },
  { id: 'long', label: 'Long fluide' },
  { id: 'ponytail', label: 'Queue de cheval' },
  { id: 'bun', label: 'Chignon' },
  { id: 'sidepart', label: 'Raie côté' },
  { id: 'wavy', label: 'Ondulé' },
  { id: 'buzz', label: 'Très court' },
  { id: 'bald', label: 'Chauve' },
];

export const HAIR_COLORS: ColorOption[] = [
  { id: 'noir', label: 'Noir', hex: '#1F1B2E' },
  { id: 'brun', label: 'Brun', hex: '#4A2E1E' },
  { id: 'chatain', label: 'Châtain', hex: '#7A4B2A' },
  { id: 'auburn', label: 'Auburn', hex: '#9A3F23' },
  { id: 'roux', label: 'Roux', hex: '#D9642B' },
  { id: 'blond', label: 'Blond doré', hex: '#E3B34C' },
  { id: 'platine', label: 'Platine', hex: '#F1E2B8' },
  { id: 'gris', label: 'Argenté', hex: '#A3A7B7' },
  { id: 'violet', label: 'Violet', hex: '#7C5CFF' },
  { id: 'turquoise', label: 'Turquoise', hex: '#24C8B5' },
  { id: 'corail', label: 'Corail', hex: '#F16B73' },
];

export const EYE_STYLES: OptionItem[] = [
  { id: 'round', label: 'Ronds' },
  { id: 'almond', label: 'Amande' },
  { id: 'happy', label: 'Rieurs' },
  { id: 'big', label: 'Grands' },
  { id: 'wink', label: 'Clin d’œil' },
  { id: 'determined', label: 'Déterminés' },
  { id: 'sparkles', label: 'Pétillants' },
  { id: 'sleepy', label: 'Malicieux' },
];

export const EYE_COLORS: ColorOption[] = [
  { id: 'brown', label: 'Marron', hex: '#54331C' },
  { id: 'hazel', label: 'Noisette', hex: '#8B622D' },
  { id: 'blue', label: 'Bleu', hex: '#2F7FE0' },
  { id: 'sky', label: 'Azur', hex: '#49B5E8' },
  { id: 'green', label: 'Vert', hex: '#2E9B64' },
  { id: 'emerald', label: 'Émeraude', hex: '#14B8A6' },
  { id: 'dark', label: 'Noir', hex: '#1D182C' },
  { id: 'violet', label: 'Améthyste', hex: '#7E57C2' },
  { id: 'amber', label: 'Ambre', hex: '#D99126' },
];

export const EYEBROW_STYLES: OptionItem[] = [
  { id: 'natural', label: 'Naturels' },
  { id: 'arched', label: 'Arqués' },
  { id: 'thick', label: 'Épais' },
  { id: 'thin', label: 'Fins' },
  { id: 'raised', label: 'Surpris' },
  { id: 'confident', label: 'Confiants' },
  { id: 'soft', label: 'Doux' },
  { id: 'flat', label: 'Droits' },
];

export const NOSE_STYLES: OptionItem[] = [
  { id: 'button', label: 'Bouton' },
  { id: 'small', label: 'Petit' },
  { id: 'round', label: 'Rond' },
  { id: 'straight', label: 'Droit' },
  { id: 'cute', label: 'Retroussé' },
  { id: 'soft', label: 'Discret' },
  { id: 'pointy', label: 'Pointu' },
  { id: 'wide', label: 'Large' },
];

export const MOUTH_STYLES: OptionItem[] = [
  { id: 'smile', label: 'Sourire' },
  { id: 'bigsmile', label: 'Grand sourire' },
  { id: 'laugh', label: 'Rire' },
  { id: 'grin', label: 'Dents' },
  { id: 'smirk', label: 'Malicieux' },
  { id: 'wow', label: 'Étonné' },
  { id: 'kiss', label: 'Bisou' },
  { id: 'calm', label: 'Serein' },
  { id: 'cheer', label: 'Enthousiaste' },
];

export const OUTFIT_STYLES: OptionItem[] = [
  { id: 'tshirt', label: 'T-shirt' },
  { id: 'hoodie', label: 'Sweat à capuche' },
  { id: 'sweater', label: 'Pull d’hiver' },
  { id: 'shirt', label: 'Chemise' },
  { id: 'jacket', label: 'Veste' },
  { id: 'blazer', label: 'Blazer TV' },
  { id: 'scarf', label: 'Écharpe Noël' },
  { id: 'polo', label: 'Polo' },
  { id: 'dress', label: 'Col rond chic' },
];

export const OUTFIT_COLORS: ColorOption[] = [
  { id: 'violet', label: 'Violet', hex: '#6C4BEF' },
  { id: 'deep', label: 'Violet nuit', hex: '#30245E' },
  { id: 'turquoise', label: 'Turquoise', hex: '#24C8B5' },
  { id: 'orange', label: 'Orange', hex: '#FFB547' },
  { id: 'corail', label: 'Corail', hex: '#F16B73' },
  { id: 'sapin', label: 'Vert sapin', hex: '#1E7A56' },
  { id: 'noel', label: 'Rouge Noël', hex: '#D64550' },
  { id: 'bleu', label: 'Bleu marine', hex: '#284B8C' },
  { id: 'creme', label: 'Crème', hex: '#F3EDE2' },
  { id: 'ardoise', label: 'Ardoise', hex: '#4B5563' },
];

export const GLASSES_STYLES: OptionItem[] = [
  { id: 'none', label: 'Aucune' },
  { id: 'round', label: 'Rondes' },
  { id: 'square', label: 'Carrées' },
  { id: 'cat', label: 'Œil de chat' },
  { id: 'sun', label: 'Soleil' },
  { id: 'visor', label: 'Sport' },
  { id: 'half', label: 'Demi-lune' },
  { id: 'star', label: 'Étoiles' },
  { id: 'heart', label: 'Cœurs' },
];

export const HEADWEAR_STYLES: OptionItem[] = [
  { id: 'none', label: 'Aucun' },
  { id: 'santa', label: 'Bonnet Noël' },
  { id: 'beanie', label: 'Bonnet laine' },
  { id: 'cap', label: 'Casquette' },
  { id: 'crown', label: 'Couronne' },
  { id: 'beret', label: 'Béret' },
  { id: 'tophat', label: 'Chapeau chic' },
  { id: 'headband', label: 'Bandeau' },
  { id: 'reindeer', label: 'Bois de renne' },
  { id: 'party', label: 'Chapeau fête' },
];

export const ACCESSORY_STYLES: OptionItem[] = [
  { id: 'none', label: 'Aucun' },
  { id: 'earrings', label: 'Boucles or' },
  { id: 'hoops', label: 'Créoles' },
  { id: 'blush', label: 'Joues roses' },
  { id: 'freckles', label: 'Taches de rousseur' },
  { id: 'bowtie', label: 'Nœud papillon' },
  { id: 'tie', label: 'Cravate' },
  { id: 'necklace', label: 'Collier perles' },
  { id: 'headphones', label: 'Casque audio' },
  { id: 'mustache', label: 'Moustache' },
];

export const DECOR_STYLES: OptionItem[] = [
  { id: 'none', label: 'Aucun' },
  { id: 'stars', label: 'Étoiles' },
  { id: 'sparkles', label: 'Étincelles' },
  { id: 'snow', label: 'Flocons' },
  { id: 'confetti', label: 'Confettis' },
  { id: 'hearts', label: 'Cœurs' },
  { id: 'music', label: 'Notes' },
  { id: 'bolts', label: 'Éclairs' },
  { id: 'holly', label: 'Houx festif' },
];

export const BACKGROUND_STYLES: ColorOption[] = [
  { id: 'violet', label: 'Studio violet', hex: '#6C4BEF' },
  { id: 'night', label: 'Nuit polaire', hex: '#30245E' },
  { id: 'turquoise', label: 'Lagon', hex: '#24C8B5' },
  { id: 'orange', label: 'Soleil', hex: '#FFB547' },
  { id: 'corail', label: 'Corail', hex: '#F16B73' },
  { id: 'sapin', label: 'Forêt', hex: '#1F6F58' },
  { id: 'ciel', label: 'Ciel clair', hex: '#3B82F6' },
  { id: 'prune', label: 'Prune', hex: '#7E22CE' },
  { id: 'creme', label: 'Crème', hex: '#EFE9DD' },
  { id: 'noel', label: 'Écarlate', hex: '#C93B4B' },
];

export const EXPRESSION_PRESETS: OptionItem[] = [
  { id: 'joyeux', label: 'Joyeux' },
  { id: 'fier', label: 'Fier' },
  { id: 'malicieux', label: 'Malicieux' },
  { id: 'surpris', label: 'Surpris' },
  { id: 'zen', label: 'Zen' },
  { id: 'concentre', label: 'Concentré' },
  { id: 'fete', label: 'Festif' },
  { id: 'champion', label: 'Champion' },
];
