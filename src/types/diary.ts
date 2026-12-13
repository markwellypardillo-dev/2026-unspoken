export type MoodTag =
  | 'Grateful'
  | 'Letting Go'
  | 'Heartbreak'
  | 'Quiet Hope'
  | 'Growth'
  | 'Unsent';

export const MOOD_TAGS: readonly MoodTag[] = [
  'Grateful',
  'Letting Go',
  'Heartbreak',
  'Quiet Hope',
  'Growth',
  'Unsent',
] as const;

export type CoverMaterial = 'leather' | 'linen' | 'kraft';

export const COVER_MATERIALS: readonly {
  id: CoverMaterial;
  label: string;
  description: string;
}[] = [
  { id: 'leather', label: 'Pebbled Leather', description: 'Full-grain hide with warm patina' },
  { id: 'linen', label: 'Woven Linen', description: 'Slubbed archival flax bookcloth' },
  { id: 'kraft', label: 'Matte Kraft', description: 'Unbleached raw cotton-pulp board' },
] as const;

export interface CoverColorOption {
  id: string;
  label: string;
  hex: string;
  foilHex: string;
}

export const COVER_COLORS: readonly CoverColorOption[] = [
  { id: 'forest', label: 'Deep Pine', hex: '#2B3A31', foilHex: '#DECBA8' },
  { id: 'umber', label: 'Saddle Umber', hex: '#5A3A2B', foilHex: '#E5D2B4' },
  { id: 'slate', label: 'Dusk Slate', hex: '#2C3845', foilHex: '#DBD3C5' },
  { id: 'linen', label: 'Raw Oatmeal', hex: '#C2B6A1', foilHex: '#3A322A' },
  { id: 'wine', label: 'Oxblood Plum', hex: '#51282F', foilHex: '#E2CCB4' },
  { id: 'ink', label: 'Charcoal Ink', hex: '#262524', foilHex: '#D8C9B2' },
] as const;

export type PaperStyle = 'ruled' | 'blank';

export interface PolaroidPhoto {
  id: string;
  /** Sanitized clean image data URL (image/webp or image/jpeg) or procedural preset key */
  dataUrl: string;
  caption: string;
  /** Normalized position within page canvas (0..1) */
  x: number;
  y: number;
  /** Tilt angle in degrees (-10 to +10) */
  rotation: number;
}

export interface DiaryPage {
  id: string;
  heading: string;
  body: string;
  date: string;
  mood: MoodTag;
  paperStyle: PaperStyle;
  photos: PolaroidPhoto[];
}

export interface DiarySpread {
  id: string;
  left: DiaryPage;
  right: DiaryPage;
}

export type DiaryVisibility = 'private' | 'public';

export type AmbientSoundscape = 'none' | 'rain' | 'fireplace' | 'vinyl';

export const AMBIENT_SOUNDSCAPES: readonly {
  id: AmbientSoundscape;
  label: string;
  description: string;
}[] = [
  { id: 'none', label: 'Quiet Room', description: 'Paper rustle only' },
  { id: 'rain', label: 'Rain on Glass', description: 'Soft window rainfall' },
  { id: 'fireplace', label: 'Warm Hearth', description: 'Gentle cedar crackle' },
  { id: 'vinyl', label: 'Midnight Vinyl', description: 'Subtle analog room tone' },
] as const;

export interface DiarySoundtrack {
  videoId: string;
  title: string;
  startSeconds: number;
}

export interface DiaryBook {
  id: string;
  ownerId: string;
  penName: string;
  title: string;
  subtitle: string;
  coverMaterial: CoverMaterial;
  coverColor: string;
  foilColor: string;
  primaryMood: MoodTag;
  visibility: DiaryVisibility;
  isSeeded?: boolean;
  soundtrack?: DiarySoundtrack | null;
  ambientSoundscape?: AmbientSoundscape;
  resonanceBase?: number;
  spreads: DiarySpread[];
  createdAt: string;
  updatedAt: string;
}

export interface GuestIdentity {
  guestId: string;
  fingerprintHash: string;
  penName: string;
  createdAt: string;
}

export type AppMode = 'wall' | 'reading' | 'mine';

export type MobilePageFocus = 'left' | 'right' | 'spread';

export type ThemePreference = 'system' | 'light' | 'dark';
