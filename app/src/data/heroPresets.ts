import catReachImg from '../assets/presets/cat-reach.png';
import catBoxImg from '../assets/presets/cat-box.jpg';
import catPaperImg from '../assets/presets/cat-paper.jpg';
import catCoffeeImg from '../assets/presets/cat-coffee.jpg';
import catLaptopImg from '../assets/presets/cat-laptop.jpg';

export interface HeroPreset {
  id: string;
  label: string;
  src: string;
}

export const DEFAULT_HERO_PRESET_ID = 'cat-reach';

export const HERO_PRESETS: HeroPreset[] = [
  { id: 'cat-reach', label: 'Kucing Menggapai', src: catReachImg },
  { id: 'cat-laptop', label: 'Kucing Builder', src: catLaptopImg },
  { id: 'cat-box', label: 'Kucing Kardus', src: catBoxImg },
  { id: 'cat-paper', label: 'Kucing Kaget', src: catPaperImg },
  { id: 'cat-coffee', label: 'Kucing Kopi', src: catCoffeeImg },
];

export function resolveHeroPresetSrc(presetId: string): string {
  return HERO_PRESETS.find((p) => p.id === presetId)?.src || HERO_PRESETS[0].src;
}
