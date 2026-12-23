/**
 * ROAR DOS 4.0 RC2 — Canonical Brand Master (B01)
 *
 * Single source of truth for ROAR Coffee CIP, official taglines, the 8 mascots,
 * and approved mascot/packaging associations for the 4 flagship roasted-ground lines.
 *
 * Integrity rules:
 * - Never auto-assign mascots to product families without explicit approval.
 * - Never declare unapproved HEX values as official packaging brand colors;
 *   mark them `needs_confirmation` until design sign-off.
 */

export const ROAR_BRAND_MASTER = {
  brandName: 'ROAR Coffee',
  taglineVi: 'Khơi bản lĩnh. Đậm chất riêng.',
  taglineEn: 'Igniting Courage. Defining Character.',
  website: 'https://roarcoffee.vn/',
  repository: 'https://github.com/taminhnghia/ROAR-Coffee-V3.git',
} as const;

export type RoarMascotCode =
  | 'TIGER'
  | 'LION'
  | 'FOX'
  | 'EAGLE'
  | 'OWL'
  | 'WOLF'
  | 'BLACK_PANTHER'
  | 'DRAGON';

export interface RoarMascotRecord {
  code: RoarMascotCode;
  nameEn: string;
  nameVi: string;
  personaSlug: string;
}

export const ROAR_OFFICIAL_MASCOTS: readonly RoarMascotRecord[] = [
  { code: 'TIGER', nameEn: 'Tiger', nameVi: 'Hổ', personaSlug: 'tiger' },
  { code: 'LION', nameEn: 'Lion', nameVi: 'Sư tử', personaSlug: 'lion' },
  { code: 'FOX', nameEn: 'Fox', nameVi: 'Cáo', personaSlug: 'fox' },
  { code: 'EAGLE', nameEn: 'Eagle', nameVi: 'Đại bàng', personaSlug: 'eagle' },
  { code: 'OWL', nameEn: 'Owl', nameVi: 'Cú mèo', personaSlug: 'owl' },
  { code: 'WOLF', nameEn: 'Wolf', nameVi: 'Sói', personaSlug: 'wolf' },
  { code: 'BLACK_PANTHER', nameEn: 'Black Panther', nameVi: 'Báo đen', personaSlug: 'black-panther' },
  { code: 'DRAGON', nameEn: 'Dragon', nameVi: 'Rồng', personaSlug: 'dragon' },
];

export interface FlagshipBrandMapping {
  familyKey: 'dam' | 'phin' | 'espresso' | 'espresso_gold';
  labelVi: string;
  labelEn: string;
  mascotCode: RoarMascotCode;
  mascotVi: string;
  packagingColorDirectionVi: string;
  /** Only populated when verified from Brand Master approval; otherwise null. */
  approvedBrandHex: string | null;
  hexStatus: 'verified_ui_token' | 'needs_confirmation';
  approvalStatus: 'verified';
}

/**
 * Approved mascot mapping for the 4 flagship roasted-ground lines (Master Prompt 08 B01):
 * - Đậm / Bold      -> Tiger (Hổ), định hướng bao bì trắng
 * - Phin / Heritage -> Lion (Sư tử), xanh lá
 * - Espresso        -> Fox (Cáo), nâu đỏ
 * - Espresso Gold   -> Eagle (Đại bàng), xanh navy
 */
export const ROAR_FLAGSHIP_MAPPINGS: readonly FlagshipBrandMapping[] = [
  {
    familyKey: 'dam',
    labelVi: 'Đậm',
    labelEn: 'Bold (Đậm)',
    mascotCode: 'TIGER',
    mascotVi: 'Hổ',
    packagingColorDirectionVi: 'Định hướng bao bì trắng',
    approvedBrandHex: null,
    hexStatus: 'needs_confirmation',
    approvalStatus: 'verified',
  },
  {
    familyKey: 'phin',
    labelVi: 'Phin',
    labelEn: 'Phin (Heritage)',
    mascotCode: 'LION',
    mascotVi: 'Sư tử',
    packagingColorDirectionVi: 'Xanh lá',
    approvedBrandHex: '#00552B',
    hexStatus: 'verified_ui_token',
    approvalStatus: 'verified',
  },
  {
    familyKey: 'espresso',
    labelVi: 'Espresso',
    labelEn: 'Espresso',
    mascotCode: 'FOX',
    mascotVi: 'Cáo',
    packagingColorDirectionVi: 'Nâu đỏ',
    approvedBrandHex: null,
    hexStatus: 'needs_confirmation',
    approvalStatus: 'verified',
  },
  {
    familyKey: 'espresso_gold',
    labelVi: 'Espresso Gold',
    labelEn: 'Espresso Gold',
    mascotCode: 'EAGLE',
    mascotVi: 'Đại bàng',
    packagingColorDirectionVi: 'Xanh navy',
    approvedBrandHex: null,
    hexStatus: 'needs_confirmation',
    approvalStatus: 'verified',
  },
];

export function getFlagshipBrandMapping(familyKey: string): FlagshipBrandMapping | null {
  return ROAR_FLAGSHIP_MAPPINGS.find((m) => m.familyKey === familyKey) || null;
}

export function getMascotByCode(code: RoarMascotCode | null): RoarMascotRecord | null {
  if (!code) return null;
  return ROAR_OFFICIAL_MASCOTS.find((m) => m.code === code) || null;
}
