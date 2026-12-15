import {
  ensureLoudspeakerAudioSession,
  registerLoudspeakerContext,
} from '../lib/mobileLoudspeakerAudio';

// Web Audio API multi-genre generative soundscape engine for ROAR Café Chill
// Synthesizes diverse cafe playlists across Jazz, Pop, Ballad, Lo-Fi Chill, Bossa Nova & Acoustic,
// plus Highland rain texture and cozy Phin coffee bar ambiance.

export type CafeGenreId = 'all' | 'upbeat' | 'vpop' | 'jazz' | 'pop' | 'ballad' | 'lofi' | 'bossa';

export type CafeTrackId =
  | 'saigon_nu_disco'
  | 'highland_tropical_house'
  | 'roar_morning_energy'
  | 'dalat_funk_groove'
  | 'cafe_future_bounce'
  | 'saigon_euro_pop'
  | 'vpop_mot_nha_upbeat'
  | 'vpop_sac_mau_tay_nguyen'
  | 'vpop_nang_tho'
  | 'vpop_em_gai_mua'
  | 'vpop_saigon_dau_long'
  | 'vpop_thang_tu'
  | 'vpop_chang_trai'
  | 'vpop_di_ve_nha'
  | 'vpop_huong_dem'
  | 'highland_dawn'
  | 'dalat_rain'
  | 'reserve_night'
  | 'midnight_vinyl'
  | 'saigon_jazz_lounge'
  | 'autumn_jazz_waltz'
  | 'espresso_pop_morning'
  | 'city_pop_1988'
  | 'highland_sun_pop'
  | 'rainy_piano_ballad'
  | 'central_highlands_ballad'
  | 'twilight_strings_ballad'
  | 'bossa_cafe_breeze'
  | 'acoustic_phin_session';

export interface CafeTrackMeta {
  id: CafeTrackId;
  genre: Exclude<CafeGenreId, 'all'>;
  labelVi: string;
  labelEn: string;
  moodVi: string;
  moodEn: string;
  bpm: number;
}

export interface CafeAudioState {
  playing: boolean;
  trackId: CafeTrackId;
  lofi: number;
  rain: number;
  cafe: number;
}

type VoiceTimbre = 'rhodes' | 'piano' | 'guitar' | 'synthpop' | 'jazz_keys' | 'bossa_nylon' | 'marimba_pluck' | 'funk_brass';
type RhythmStyle =
  | 'lofi'
  | 'jazz_swing'
  | 'pop_groove'
  | 'ballad_soft'
  | 'bossa_clave'
  | 'acoustic_folk'
  | 'nu_disco'
  | 'tropical_house'
  | 'house_bounce';

interface TrackConfig extends CafeTrackMeta {
  timbre: VoiceTimbre;
  rhythm: RhythmStyle;
  chords: number[][];
  bass: number[];
  melody: number[];
}

export const CAFE_GENRES: Array<{ id: CafeGenreId; labelVi: string; labelEn: string }> = [
  { id: 'all', labelVi: 'Tất cả (29)', labelEn: 'All (29)' },
  { id: 'upbeat', labelVi: 'Sôi Động (8)', labelEn: 'Upbeat Groove (8)' },
  { id: 'vpop', labelVi: 'Hit Việt Nam (7)', labelEn: 'V-Pop Hits (7)' },
  { id: 'jazz', labelVi: 'Jazz', labelEn: 'Jazz' },
  { id: 'pop', labelVi: 'Pop', labelEn: 'Pop' },
  { id: 'ballad', labelVi: 'Ballad', labelEn: 'Ballad' },
  { id: 'lofi', labelVi: 'Lo-Fi Chill', labelEn: 'Lo-Fi Chill' },
  { id: 'bossa', labelVi: 'Bossa & Mộc', labelEn: 'Bossa & Acoustic' },
];

const TRACKS: Record<CafeTrackId, TrackConfig> = {
  // --- NHẠC SÔI ĐỘNG & CUỐN HÚT (UPBEAT GROOVE · HOUSE · NU-DISCO · TROPICAL) ---
  roar_morning_energy: {
    id: 'roar_morning_energy',
    genre: 'upbeat',
    labelVi: 'ROAR Morning Espresso Boost',
    labelEn: 'ROAR Morning Espresso Boost',
    moodVi: 'Sôi Động · Piano House · 124 BPM',
    moodEn: 'Upbeat · Piano House · 124 BPM',
    bpm: 124,
    timbre: 'piano',
    rhythm: 'house_bounce',
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G
    ],
    bass: [130.81, 110.0, 87.31, 98.0],
    melody: [659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 783.99],
  },
  saigon_nu_disco: {
    id: 'saigon_nu_disco',
    genre: 'upbeat',
    labelVi: 'Sài Gòn Nu-Disco Sáng Rực',
    labelEn: 'Saigon Nu-Disco Sunshine',
    moodVi: 'Sôi Động · Nu-Disco Funk · 118 BPM',
    moodEn: 'Upbeat · Nu-Disco Funk · 118 BPM',
    bpm: 118,
    timbre: 'funk_brass',
    rhythm: 'nu_disco',
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [146.83, 185.0, 220.0, 261.63], // D7
    ],
    bass: [98.0, 82.41, 110.0, 73.42],
    melody: [587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 739.99],
  },
  highland_tropical_house: {
    id: 'highland_tropical_house',
    genre: 'upbeat',
    labelVi: 'Cao Nguyên Tropical Sunset',
    labelEn: 'Highland Tropical Sunset',
    moodVi: 'Sôi Động · Tropical Marimba · 116 BPM',
    moodEn: 'Upbeat · Tropical House · 116 BPM',
    bpm: 116,
    timbre: 'marimba_pluck',
    rhythm: 'tropical_house',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G
      [220.0, 261.63, 329.63, 392.0], // Am7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
    ],
    bass: [87.31, 98.0, 110.0, 130.81],
    melody: [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33],
  },
  cafe_future_bounce: {
    id: 'cafe_future_bounce',
    genre: 'upbeat',
    labelVi: 'Phố Đêm Future Bounce',
    labelEn: 'Nightlife Future Bounce',
    moodVi: 'Sôi Động · Melodic Bounce · 126 BPM',
    moodEn: 'Upbeat · Future Bounce · 126 BPM',
    bpm: 126,
    timbre: 'synthpop',
    rhythm: 'house_bounce',
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 164.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
    ],
    bass: [110.0, 87.31, 65.41, 98.0],
    melody: [659.25, 783.99, 880.0, 783.99, 1046.5, 880.0, 783.99, 659.25],
  },
  dalat_funk_groove: {
    id: 'dalat_funk_groove',
    genre: 'upbeat',
    labelVi: 'Đà Lạt Funky Slap Groove',
    labelEn: 'Da Lat Funky Slap Groove',
    moodVi: 'Sôi Động · Funky Brass · 114 BPM',
    moodEn: 'Upbeat · Funky Brass · 114 BPM',
    bpm: 114,
    timbre: 'funk_brass',
    rhythm: 'nu_disco',
    chords: [
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
    ],
    bass: [82.41, 73.42, 65.41, 98.0],
    melody: [659.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33],
  },
  saigon_euro_pop: {
    id: 'saigon_euro_pop',
    genre: 'upbeat',
    labelVi: 'Nhịp Đập Thành Phố Pop',
    labelEn: 'City Pulse Upbeat Pop',
    moodVi: 'Sôi Động · Electro Pop · 122 BPM',
    moodEn: 'Upbeat · Electro Pop · 122 BPM',
    bpm: 122,
    timbre: 'synthpop',
    rhythm: 'nu_disco',
    chords: [
      [146.83, 185.0, 220.0, 293.66], // D
      [196.0, 246.94, 293.66, 392.0], // G
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [220.0, 277.18, 329.63, 440.0], // A
    ],
    bass: [73.42, 98.0, 123.47, 110.0],
    melody: [587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 880.0, 987.77],
  },
  vpop_mot_nha_upbeat: {
    id: 'vpop_mot_nha_upbeat',
    genre: 'upbeat',
    labelVi: 'Một Nhà · Acoustic Dance Mix',
    labelEn: 'One Home · Acoustic Dance',
    moodVi: 'Hit Việt Sôi Động · Tropical · 116 BPM',
    moodEn: 'Upbeat V-Pop · Tropical · 116 BPM',
    bpm: 116,
    timbre: 'guitar',
    rhythm: 'tropical_house',
    chords: [
      [130.81, 164.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
    ],
    bass: [65.41, 98.0, 110.0, 87.31],
    melody: [523.25, 659.25, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25],
  },
  vpop_sac_mau_tay_nguyen: {
    id: 'vpop_sac_mau_tay_nguyen',
    genre: 'upbeat',
    labelVi: 'Sắc Màu Tây Nguyên · Festival Pop',
    labelEn: 'Highland Colors · Festival Pop',
    moodVi: 'Sôi Động · Ngũ Cung House · 124 BPM',
    moodEn: 'Upbeat · Highland House · 124 BPM',
    bpm: 124,
    timbre: 'marimba_pluck',
    rhythm: 'house_bounce',
    chords: [
      [146.83, 196.0, 220.0, 293.66], // Dsus4
      [196.0, 246.94, 293.66, 392.0], // G
      [164.81, 196.0, 246.94, 329.63], // Em
      [220.0, 261.63, 329.63, 440.0], // Am
    ],
    bass: [73.42, 98.0, 82.41, 110.0],
    melody: [587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 440.0],
  },

  // --- NHẠC HIT VIỆT NAM (V-POP CAFÉ CHILL) ---
  vpop_nang_tho: {
    id: 'vpop_nang_tho',
    genre: 'vpop',
    labelVi: 'Nàng Thơ · Acoustic Quán Quen',
    labelEn: 'Nang Tho · Acoustic Cafe',
    moodVi: 'Hit Việt · Guitar Mộc · 74 BPM',
    moodEn: 'V-Pop Hit · Acoustic · 74 BPM',
    bpm: 74,
    timbre: 'guitar',
    rhythm: 'acoustic_folk',
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 185.0, 220.0, 293.66], // Dmaj
    ],
    bass: [98.0, 82.41, 65.41, 73.42],
    melody: [587.33, 659.25, 739.99, 659.25, 587.33, 493.88, 523.25, 493.88],
  },
  vpop_em_gai_mua: {
    id: 'vpop_em_gai_mua',
    genre: 'vpop',
    labelVi: 'Em Gái Mưa · Piano Chiều Mưa',
    labelEn: 'Em Gai Mua · Rainy Piano',
    moodVi: 'Hit Việt · Ballad Piano · 66 BPM',
    moodEn: 'V-Pop Hit · Piano Ballad · 66 BPM',
    bpm: 66,
    timbre: 'piano',
    rhythm: 'ballad_soft',
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [196.0, 246.94, 293.66, 349.23], // G7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    bass: [110.0, 73.42, 98.0, 65.41],
    melody: [659.25, 587.33, 523.25, 440.0, 523.25, 587.33, 659.25, 523.25],
  },
  vpop_saigon_dau_long: {
    id: 'vpop_saigon_dau_long',
    genre: 'vpop',
    labelVi: 'Sài Gòn Đau Lòng Quá · Lo-Fi Chill',
    labelEn: 'Saigon Rain · V-Pop Lo-Fi',
    moodVi: 'Hit Việt · Lo-Fi Rhodes · 78 BPM',
    moodEn: 'V-Pop Hit · Lo-Fi · 78 BPM',
    bpm: 78,
    timbre: 'rhodes',
    rhythm: 'lofi',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0], // Am7
    ],
    bass: [87.31, 98.0, 82.41, 110.0],
    melody: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0],
  },
  vpop_thang_tu: {
    id: 'vpop_thang_tu',
    genre: 'vpop',
    labelVi: 'Tháng Tư Là Lời Nói Dối · Piano',
    labelEn: 'April Lie · Piano Lounge',
    moodVi: 'Hit Việt · Piano Êm · 68 BPM',
    moodEn: 'V-Pop Hit · Warm Piano · 68 BPM',
    bpm: 68,
    timbre: 'piano',
    rhythm: 'ballad_soft',
    chords: [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ],
    bass: [65.41, 82.41, 87.31, 98.0],
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 523.25],
  },
  vpop_chang_trai: {
    id: 'vpop_chang_trai',
    genre: 'vpop',
    labelVi: 'Có Chàng Trai Viết Lên Cây · Mộc',
    labelEn: 'Carved On The Tree · Folk',
    moodVi: 'Hit Việt · Fingerstyle · 72 BPM',
    moodEn: 'V-Pop Hit · Fingerstyle · 72 BPM',
    bpm: 72,
    timbre: 'guitar',
    rhythm: 'acoustic_folk',
    chords: [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 164.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
    ],
    bass: [73.42, 87.31, 65.41, 98.0],
    melody: [587.33, 523.25, 440.0, 523.25, 587.33, 659.25, 523.25, 440.0],
  },
  vpop_di_ve_nha: {
    id: 'vpop_di_ve_nha',
    genre: 'vpop',
    labelVi: 'Đi Về Nhà · Cafe Chill Groove',
    labelEn: 'Going Home · Cafe Chill',
    moodVi: 'Hit Việt · Chill Pop · 90 BPM',
    moodEn: 'V-Pop Hit · Chill Pop · 90 BPM',
    bpm: 90,
    timbre: 'rhodes',
    rhythm: 'pop_groove',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    bass: [87.31, 82.41, 73.42, 65.41],
    melody: [659.25, 659.25, 587.33, 523.25, 440.0, 523.25, 587.33, 523.25],
  },
  vpop_huong_dem: {
    id: 'vpop_huong_dem',
    genre: 'vpop',
    labelVi: 'Hương Đêm Bay Xa · Bossa Lounge',
    labelEn: 'Night Aroma · V-Pop Bossa',
    moodVi: 'Hit Việt · Bossa Chill · 98 BPM',
    moodEn: 'V-Pop Hit · Bossa Chill · 98 BPM',
    bpm: 98,
    timbre: 'bossa_nylon',
    rhythm: 'bossa_clave',
    chords: [
      [164.81, 196.0, 246.94, 293.66], // Em7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [146.83, 185.0, 220.0, 261.63], // D7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
    ],
    bass: [82.41, 110.0, 73.42, 98.0],
    melody: [587.33, 659.25, 739.99, 783.99, 659.25, 587.33, 493.88, 587.33],
  },

  // --- LO-FI CHILL ---
  highland_dawn: {
    id: 'highland_dawn',
    genre: 'lofi',
    labelVi: 'Bình Minh Cao Nguyên',
    labelEn: 'Highland Dawn',
    moodVi: 'Lo-Fi Rhodes · 72 BPM',
    moodEn: 'Lo-Fi Rhodes · 72 BPM',
    bpm: 72,
    timbre: 'rhodes',
    rhythm: 'lofi',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
    ],
    bass: [87.31, 82.41, 73.42, 65.41],
    melody: [523.25, 659.25, 587.33, 440.0, 523.25, 392.0, 440.0, 329.63],
  },
  dalat_rain: {
    id: 'dalat_rain',
    genre: 'lofi',
    labelVi: 'Mưa Đà Lạt',
    labelEn: 'Da Lat Rain',
    moodVi: 'Dusty Lo-Fi · 68 BPM',
    moodEn: 'Dusty Lo-Fi · 68 BPM',
    bpm: 68,
    timbre: 'rhodes',
    rhythm: 'lofi',
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [196.0, 246.94, 293.66, 329.63], // G6
    ],
    bass: [110.0, 87.31, 65.41, 98.0],
    melody: [659.25, 587.33, 523.25, 440.0, 392.0, 440.0, 523.25, 493.88],
  },
  midnight_vinyl: {
    id: 'midnight_vinyl',
    genre: 'lofi',
    labelVi: 'Đĩa Than Đêm Khuya',
    labelEn: 'Midnight Vinyl',
    moodVi: 'Warm Vinyl · 62 BPM',
    moodEn: 'Warm Vinyl · 62 BPM',
    bpm: 62,
    timbre: 'rhodes',
    rhythm: 'lofi',
    chords: [
      [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
      [110.0, 164.81, 196.0, 246.94, 261.63], // Am9
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 293.66, 349.23], // G13
    ],
    bass: [65.41, 55.0, 73.42, 98.0],
    melody: [392.0, 440.0, 493.88, 523.25, 440.0, 392.0, 329.63, 293.66],
  },

  // --- JAZZ ---
  reserve_night: {
    id: 'reserve_night',
    genre: 'jazz',
    labelVi: 'Đêm Reserve Jazz',
    labelEn: 'Reserve Night Jazz',
    moodVi: 'Smooth Jazz · 66 BPM',
    moodEn: 'Smooth Jazz · 66 BPM',
    bpm: 66,
    timbre: 'jazz_keys',
    rhythm: 'jazz_swing',
    chords: [
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [196.0, 246.94, 293.66, 349.23, 440.0], // G13
      [130.81, 164.81, 196.0, 246.94, 293.66], // Cmaj9
      [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
    ],
    bass: [73.42, 98.0, 65.41, 110.0],
    melody: [440.0, 523.25, 493.88, 392.0, 349.23, 329.63, 293.66, 329.63],
  },
  saigon_jazz_lounge: {
    id: 'saigon_jazz_lounge',
    genre: 'jazz',
    labelVi: 'Saigon Jazz Lounge',
    labelEn: 'Saigon Jazz Lounge',
    moodVi: 'Swing Quartet · 88 BPM',
    moodEn: 'Swing Quartet · 88 BPM',
    bpm: 88,
    timbre: 'jazz_keys',
    rhythm: 'jazz_swing',
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [146.83, 185.0, 220.0, 261.63, 329.63], // D9
      [196.0, 233.08, 293.66, 349.23, 440.0], // Gm9
      [130.81, 164.81, 233.08, 293.66, 349.23], // C13
    ],
    bass: [87.31, 73.42, 98.0, 65.41],
    melody: [523.25, 587.33, 659.25, 587.33, 466.16, 440.0, 392.0, 523.25],
  },
  autumn_jazz_waltz: {
    id: 'autumn_jazz_waltz',
    genre: 'jazz',
    labelVi: 'Thu Hà Nội Piano Jazz',
    labelEn: 'Autumn Piano Jazz',
    moodVi: 'Nocturne Jazz · 76 BPM',
    moodEn: 'Nocturne Jazz · 76 BPM',
    bpm: 76,
    timbre: 'piano',
    rhythm: 'jazz_swing',
    chords: [
      [164.81, 196.0, 246.94, 293.66, 369.99], // Em9
      [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
      [146.83, 185.0, 220.0, 261.63, 329.63], // D9
      [196.0, 246.94, 293.66, 369.99, 440.0], // Gmaj9
    ],
    bass: [82.41, 110.0, 73.42, 98.0],
    melody: [587.33, 659.25, 739.99, 659.25, 587.33, 493.88, 440.0, 493.88],
  },

  // --- POP ---
  espresso_pop_morning: {
    id: 'espresso_pop_morning',
    genre: 'pop',
    labelVi: 'Sáng Phố Lên Đèn',
    labelEn: 'Morning Espresso Pop',
    moodVi: 'Indie Cafe Pop · 96 BPM',
    moodEn: 'Indie Cafe Pop · 96 BPM',
    bpm: 96,
    timbre: 'synthpop',
    rhythm: 'pop_groove',
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [146.83, 185.0, 220.0, 293.66], // Dmaj
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    bass: [98.0, 73.42, 82.41, 65.41],
    melody: [587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 523.25, 587.33],
  },
  city_pop_1988: {
    id: 'city_pop_1988',
    genre: 'pop',
    labelVi: 'City Pop 1988 Chill',
    labelEn: 'City Pop 1988 Groove',
    moodVi: 'Retro City Pop · 104 BPM',
    moodEn: 'Retro City Pop · 104 BPM',
    bpm: 104,
    timbre: 'synthpop',
    rhythm: 'pop_groove',
    chords: [
      [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
      [164.81, 196.0, 246.94, 293.66, 392.0], // Em7(11)
      [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
      [196.0, 261.63, 293.66, 349.23, 440.0], // G9sus4
    ],
    bass: [87.31, 82.41, 73.42, 98.0],
    melody: [659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25],
  },
  highland_sun_pop: {
    id: 'highland_sun_pop',
    genre: 'pop',
    labelVi: 'Nắng Cao Nguyên Pop',
    labelEn: 'Sunlit Coffee Pop',
    moodVi: 'Acoustic Pop · 92 BPM',
    moodEn: 'Acoustic Pop · 92 BPM',
    bpm: 92,
    timbre: 'guitar',
    rhythm: 'pop_groove',
    chords: [
      [130.81, 164.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
    ],
    bass: [65.41, 98.0, 110.0, 87.31],
    melody: [523.25, 587.33, 659.25, 523.25, 440.0, 523.25, 392.0, 440.0],
  },

  // --- BALLAD ---
  rainy_piano_ballad: {
    id: 'rainy_piano_ballad',
    genre: 'ballad',
    labelVi: 'Ballad Cà Phê Mưa',
    labelEn: 'Rainy Piano Ballad',
    moodVi: 'Piano Ballad · 64 BPM',
    moodEn: 'Piano Ballad · 64 BPM',
    bpm: 64,
    timbre: 'piano',
    rhythm: 'ballad_soft',
    chords: [
      [220.0, 261.63, 329.63, 440.0], // Am
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 164.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66, 392.0], // G
    ],
    bass: [110.0, 87.31, 65.41, 98.0],
    melody: [523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 587.33, 523.25],
  },
  central_highlands_ballad: {
    id: 'central_highlands_ballad',
    genre: 'ballad',
    labelVi: 'Chiều Tây Nguyên',
    labelEn: 'Highlands Dusk Ballad',
    moodVi: 'Soft Guitar Ballad · 68 BPM',
    moodEn: 'Soft Guitar Ballad · 68 BPM',
    bpm: 68,
    timbre: 'guitar',
    rhythm: 'ballad_soft',
    chords: [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 164.81, 196.0, 261.63], // C
    ],
    bass: [73.42, 58.27, 87.31, 65.41],
    melody: [440.0, 523.25, 587.33, 523.25, 466.16, 440.0, 392.0, 349.23],
  },
  twilight_strings_ballad: {
    id: 'twilight_strings_ballad',
    genre: 'ballad',
    labelVi: 'Lời Hẹn Phố Núi',
    labelEn: 'Mountain Town Ballad',
    moodVi: 'Warm Ballad · 60 BPM',
    moodEn: 'Warm Ballad · 60 BPM',
    bpm: 60,
    timbre: 'piano',
    rhythm: 'ballad_soft',
    chords: [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [164.81, 196.0, 246.94, 329.63], // Em
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
    ],
    bass: [65.41, 82.41, 87.31, 98.0],
    melody: [659.25, 587.33, 523.25, 493.88, 440.0, 392.0, 440.0, 493.88],
  },

  // --- BOSSA & ACOUSTIC ---
  bossa_cafe_breeze: {
    id: 'bossa_cafe_breeze',
    genre: 'bossa',
    labelVi: 'Bossa Nova Quán Quen',
    labelEn: 'Cafe Bossa Nova',
    moodVi: 'Rio Bossa · 108 BPM',
    moodEn: 'Rio Bossa · 108 BPM',
    bpm: 108,
    timbre: 'bossa_nylon',
    rhythm: 'bossa_clave',
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [130.81, 164.81, 233.08, 293.66], // C9
    ],
    bass: [87.31, 98.0, 98.0, 65.41],
    melody: [523.25, 587.33, 659.25, 587.33, 523.25, 466.16, 440.0, 392.0],
  },
  acoustic_phin_session: {
    id: 'acoustic_phin_session',
    genre: 'bossa',
    labelVi: 'Mộc Phin Chiều Tà',
    labelEn: 'Acoustic Phin Session',
    moodVi: 'Fingerstyle · 78 BPM',
    moodEn: 'Fingerstyle · 78 BPM',
    bpm: 78,
    timbre: 'guitar',
    rhythm: 'acoustic_folk',
    chords: [
      [196.0, 246.94, 293.66, 392.0], // G
      [164.81, 196.0, 246.94, 329.63], // Em
      [130.81, 164.81, 196.0, 261.63], // C
      [146.83, 185.0, 220.0, 293.66], // D
    ],
    bass: [98.0, 82.41, 65.41, 73.42],
    melody: [587.33, 493.88, 523.25, 587.33, 659.25, 587.33, 493.88, 440.0],
  },
};

export const CAFE_TRACK_LIST: CafeTrackMeta[] = Object.values(TRACKS).map(
  ({ id, genre, labelVi, labelEn, moodVi, moodEn, bpm }) => ({
    id,
    genre,
    labelVi,
    labelEn,
    moodVi,
    moodEn,
    bpm,
  })
);

class RoarCafeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lofiGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private cafeGain: GainNode | null = null;

  private rainNode: AudioBufferSourceNode | null = null;
  private cafeNode: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private chordTimer: number | null = null;
  private dripTimer: number | null = null;

  private playing = false;
  private trackId: CafeTrackId = 'roar_morning_energy';
  private stepIdx = 0;

  private lofiLevel = 0.65;
  private rainLevel = 0.35;
  private cafeLevel = 0.25;

  private listeners = new Set<(state: CafeAudioState) => void>();

  public getState(): CafeAudioState {
    return {
      playing: this.playing,
      trackId: this.trackId,
      lofi: Math.round(this.lofiLevel * 100),
      rain: Math.round(this.rainLevel * 100),
      cafe: Math.round(this.cafeLevel * 100),
    };
  }

  public subscribe(listener: (state: CafeAudioState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const snap = this.getState();
    this.listeners.forEach((cb) => {
      try {
        cb(snap);
      } catch {
        // ignore listener errors
      }
    });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    ensureLoudspeakerAudioSession();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      this.lofiGain = this.ctx.createGain();
      this.lofiGain.gain.value = this.lofiLevel * 0.28;
      this.lofiGain.connect(this.masterGain);

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = this.rainLevel * 0.16;
      this.rainGain.connect(this.masterGain);

      this.cafeGain = this.ctx.createGain();
      this.cafeGain.gain.value = this.cafeLevel * 0.14;
      this.cafeGain.connect(this.masterGain);

      this.noiseBuffer = this.createPinkNoiseBuffer(this.ctx, 2);
      registerLoudspeakerContext(this.ctx);
    }
    const state = this.ctx.state as AudioContextState | 'interrupted';
    if (state === 'suspended' || state === 'interrupted') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private startAmbientLoops() {
    const ctx = this.ensureContext();
    if (!ctx || !this.rainGain || !this.cafeGain) return;

    if (!this.rainNode) {
      const noiseBuf = this.createPinkNoiseBuffer(ctx, 4);
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1050;
      rainFilter.Q.value = 0.55;

      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      rainSrc.start();
      this.rainNode = rainSrc;
    }

    if (!this.cafeNode) {
      const noiseBuf = this.createPinkNoiseBuffer(ctx, 3);
      const cafeSrc = ctx.createBufferSource();
      cafeSrc.buffer = noiseBuf;
      cafeSrc.loop = true;

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 420;

      cafeSrc.connect(warmFilter);
      warmFilter.connect(this.cafeGain);
      cafeSrc.start();
      this.cafeNode = cafeSrc;
    }
  }

  private playTimbreNote(
    timbre: VoiceTimbre,
    freq: number,
    startTime: number,
    duration: number,
    volume: number
  ) {
    if (!this.ctx || !this.lofiGain) return;
    const osc = this.ctx.createOscillator();
    const subOsc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const noteGain = this.ctx.createGain();
    const harmonicGain = this.ctx.createGain();

    let attack = 0.04;
    let startCutoff = 1100;
    let endCutoff = 380;

    switch (timbre) {
      case 'piano':
        osc.type = 'triangle';
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(freq * 2, startTime);
        harmonicGain.gain.value = 0.24;
        attack = 0.012;
        startCutoff = 2200;
        endCutoff = 480;
        break;
      case 'guitar':
      case 'bossa_nylon':
        osc.type = 'triangle';
        subOsc.type = 'sawtooth';
        subOsc.frequency.setValueAtTime(freq, startTime);
        harmonicGain.gain.value = timbre === 'bossa_nylon' ? 0.1 : 0.16;
        attack = 0.008;
        startCutoff = timbre === 'bossa_nylon' ? 1450 : 1850;
        endCutoff = 320;
        break;
      case 'synthpop':
        osc.type = 'sawtooth';
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(freq * 1.003, startTime); // subtle chorus detune
        harmonicGain.gain.value = 0.32;
        attack = 0.025;
        startCutoff = 1600;
        endCutoff = 620;
        break;
      case 'jazz_keys':
        osc.type = 'sine';
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(freq * 2, startTime);
        harmonicGain.gain.value = 0.18;
        attack = 0.02;
        startCutoff = 1300;
        endCutoff = 450;
        break;
      case 'marimba_pluck':
        osc.type = 'sine';
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(freq * 4, startTime);
        harmonicGain.gain.value = 0.22;
        attack = 0.006;
        startCutoff = 2800;
        endCutoff = 680;
        break;
      case 'funk_brass':
        osc.type = 'sawtooth';
        subOsc.type = 'square';
        subOsc.frequency.setValueAtTime(freq * 1.004, startTime);
        harmonicGain.gain.value = 0.28;
        attack = 0.014;
        startCutoff = 2400;
        endCutoff = 760;
        break;
      case 'rhodes':
      default:
        osc.type = 'triangle';
        subOsc.type = 'sine';
        subOsc.frequency.setValueAtTime(freq * 2, startTime);
        harmonicGain.gain.value = 0.14;
        attack = 0.045;
        startCutoff = 920;
        endCutoff = 340;
        break;
    }

    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(startCutoff, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, endCutoff), startTime + duration);

    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(volume, startTime + attack);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    subOsc.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.lofiGain);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + duration + 0.05);
    subOsc.stop(startTime + duration + 0.05);
  }

  private playBassNote(freq: number, startTime: number, duration: number, volume = 0.22) {
    if (!this.ctx || !this.lofiGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, startTime);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.lofiGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  private playSoftKick(startTime: number, volume = 0.24) {
    if (!this.ctx || !this.lofiGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.12);
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);
    osc.connect(g);
    g.connect(this.lofiGain);
    osc.start(startTime);
    osc.stop(startTime + 0.18);
  }

  private playBrushHit(startTime: number, duration = 0.07, cutoff = 3200, volume = 0.09) {
    if (!this.ctx || !this.lofiGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.lofiGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private schedulePercussion(style: RhythmStyle, now: number, beatSec: number) {
    if (style === 'lofi') {
      this.playSoftKick(now, 0.2);
      this.playSoftKick(now + beatSec * 2.5, 0.14);
      this.playBrushHit(now + beatSec, 0.09, 1800, 0.08);
      this.playBrushHit(now + beatSec * 3, 0.09, 1800, 0.08);
    } else if (style === 'jazz_swing') {
      // Classic swing ride shimmer
      for (let b = 0; b < 4; b++) {
        this.playBrushHit(now + beatSec * b, 0.08, 4200, 0.065);
        if (b === 1 || b === 3) {
          this.playBrushHit(now + beatSec * (b + 0.67), 0.05, 4800, 0.05);
        }
      }
    } else if (style === 'pop_groove') {
      this.playSoftKick(now, 0.22);
      this.playSoftKick(now + beatSec * 2, 0.2);
      this.playBrushHit(now + beatSec, 0.08, 2200, 0.095);
      this.playBrushHit(now + beatSec * 3, 0.08, 2200, 0.095);
      for (let i = 0; i < 8; i++) {
        this.playBrushHit(now + beatSec * (i * 0.5), 0.035, 5600, 0.035);
      }
    } else if (style === 'bossa_clave') {
      // Syncopated Bossa Nova rim/shaker pulse
      [0, 1.5, 2, 3.5].forEach((pos) => this.playSoftKick(now + beatSec * pos, 0.17));
      [0, 0.75, 1.5, 2.5, 3.25].forEach((pos) =>
        this.playBrushHit(now + beatSec * pos, 0.045, 3800, 0.065)
      );
    } else if (style === 'acoustic_folk') {
      this.playSoftKick(now, 0.13);
      this.playBrushHit(now + beatSec * 1, 0.05, 3600, 0.045);
      this.playBrushHit(now + beatSec * 3, 0.05, 3600, 0.045);
    } else if (style === 'nu_disco' || style === 'house_bounce') {
      // Energetic 4-on-the-floor disco/house kick + crisp claps on 2 & 4 + sparkling offbeat hats
      for (let b = 0; b < 4; b++) {
        this.playSoftKick(now + beatSec * b, style === 'house_bounce' ? 0.3 : 0.26);
        this.playBrushHit(now + beatSec * (b + 0.5), 0.065, 5400, 0.08);
      }
      this.playBrushHit(now + beatSec * 1, 0.11, 2100, 0.13);
      this.playBrushHit(now + beatSec * 3, 0.11, 2100, 0.13);
      this.playBrushHit(now + beatSec * 3.75, 0.045, 3200, 0.07);
    } else if (style === 'tropical_house') {
      // Sunny 4-on-the-floor tropical pulse + rim/snap offbeat
      for (let b = 0; b < 4; b++) {
        this.playSoftKick(now + beatSec * b, 0.25);
      }
      this.playBrushHit(now + beatSec * 1, 0.085, 2900, 0.11);
      this.playBrushHit(now + beatSec * 3, 0.085, 2900, 0.11);
      [0.5, 1.25, 1.5, 2.5, 3.25, 3.5].forEach((pos) => {
        this.playBrushHit(now + beatSec * pos, 0.04, 4800, 0.065);
      });
    }
    // ballad_soft intentionally stays clean & spacious with zero percussion
  }

  private playPhinDrip() {
    if (!this.playing || !this.ctx || !this.cafeGain || this.cafeLevel <= 0.03) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const baseFreq = 720 + Math.random() * 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.48, now + 0.065);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(g);
    g.connect(this.cafeGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private scheduleChordBeat = () => {
    if (!this.playing || !this.ctx) return;
    const track = TRACKS[this.trackId] || TRACKS.roar_morning_energy;
    const beatSec = 60 / track.bpm;
    const barDurationSec = beatSec * 4;
    const now = this.ctx.currentTime + 0.04;
    const chordIdx = this.stepIdx % track.chords.length;
    const chord = track.chords[chordIdx];
    const bassRoot = track.bass[chordIdx % track.bass.length];

    // Rhythmic & chord articulation tailored per genre
    if (track.rhythm === 'nu_disco' || track.rhythm === 'house_bounce') {
      // Catchy syncopated chord stabs + bouncy octave-jumping bassline
      const stabOffsets = track.rhythm === 'house_bounce' ? [0, 0.75, 1.5, 2.5, 3.25] : [0, 1.5, 2.5, 3.5];
      stabOffsets.forEach((off) => {
        chord.forEach((freq, idx) => {
          this.playTimbreNote(track.timbre, freq, now + beatSec * off + idx * 0.008, beatSec * 0.55, 0.135);
        });
      });
      // Octave disco/house pumping bass
      [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].forEach((pos, idx) => {
        const oct = idx % 2 === 1 ? 2 : 1;
        this.playBassNote(bassRoot * oct, now + beatSec * pos, beatSec * 0.42, idx % 2 === 0 ? 0.27 : 0.19);
      });
    } else if (track.rhythm === 'tropical_house') {
      // Uplifting tropical marimba chord bounce
      [0, 0.75, 1.5, 2.25, 3.0].forEach((off) => {
        chord.forEach((freq, idx) => {
          this.playTimbreNote(track.timbre, freq, now + beatSec * off + idx * 0.015, beatSec * 0.68, 0.14);
        });
      });
      this.playBassNote(bassRoot, now, beatSec * 1.4, 0.26);
      this.playBassNote(bassRoot * 1.5, now + beatSec * 1.5, beatSec * 1.2, 0.22);
      this.playBassNote(bassRoot * 2, now + beatSec * 3.0, beatSec * 0.9, 0.18);
    } else if (track.rhythm === 'bossa_clave') {
      const hits = [0, 0.75, 1.5, 2.5, 3.25];
      hits.forEach((h, hIdx) => {
        chord.forEach((freq, idx) => {
          this.playTimbreNote(
            track.timbre,
            freq,
            now + beatSec * h + idx * 0.012,
            beatSec * (hIdx % 2 === 0 ? 0.62 : 0.45),
            0.13
          );
        });
      });
      this.playBassNote(bassRoot, now, beatSec * 1.4, 0.24);
      this.playBassNote(bassRoot * 1.5, now + beatSec * 2, beatSec * 1.4, 0.2);
    } else if (track.rhythm === 'ballad_soft' || track.rhythm === 'acoustic_folk') {
      // Arpeggiated warm accompaniment
      chord.forEach((freq, idx) => {
        this.playTimbreNote(
          track.timbre,
          freq,
          now + idx * (beatSec * 0.42),
          barDurationSec * 0.88,
          0.16
        );
      });
      this.playBassNote(bassRoot, now, barDurationSec * 0.92, 0.24);
    } else if (track.rhythm === 'pop_groove') {
      // Energetic 2-hit comping per bar
      [0, 2].forEach((offset) => {
        chord.forEach((freq, idx) => {
          this.playTimbreNote(
            track.timbre,
            freq,
            now + beatSec * offset + idx * 0.018,
            beatSec * 1.7,
            0.13
          );
        });
      });
      this.playBassNote(bassRoot, now, beatSec * 1.6, 0.24);
      this.playBassNote(bassRoot * 1.25, now + beatSec * 2, beatSec * 1.6, 0.19);
    } else if (track.rhythm === 'jazz_swing') {
      // Walking bassline + syncopated jazz comping
      chord.forEach((freq, idx) => {
        this.playTimbreNote(track.timbre, freq, now + idx * 0.025, beatSec * 2.1, 0.15);
        this.playTimbreNote(
          track.timbre,
          freq,
          now + beatSec * 2.66 + idx * 0.02,
          beatSec * 1.15,
          0.11
        );
      });
      const walkMultipliers = [1, 1.122, 1.25, 1.498];
      walkMultipliers.forEach((mult, b) => {
        this.playBassNote(bassRoot * mult, now + beatSec * b, beatSec * 0.85, 0.21);
      });
    } else {
      // Warm Lo-Fi pad chords
      chord.forEach((freq, idx) => {
        this.playTimbreNote(track.timbre, freq, now + idx * 0.03, barDurationSec * 0.92, 0.17);
      });
      this.playBassNote(bassRoot, now, barDurationSec * 0.88, 0.22);
    }

    // Percussion groove
    this.schedulePercussion(track.rhythm, now, beatSec);

    // Expressive melody phrase (richer 4-note hook for upbeat dance/pop tracks)
    const m1 = track.melody[(this.stepIdx * 2) % track.melody.length];
    const m2 = track.melody[(this.stepIdx * 2 + 1) % track.melody.length];
    const m3 = track.melody[(this.stepIdx * 2 + 2) % track.melody.length];
    const m4 = track.melody[(this.stepIdx * 2 + 3) % track.melody.length];
    const isEnergetic =
      track.rhythm === 'nu_disco' || track.rhythm === 'house_bounce' || track.rhythm === 'tropical_house';

    if (isEnergetic) {
      this.playTimbreNote(track.timbre, m1, now + beatSec * 0.0, beatSec * 0.85, 0.155);
      this.playTimbreNote(track.timbre, m2, now + beatSec * 1.0, beatSec * 0.72, 0.145);
      this.playTimbreNote(track.timbre, m3, now + beatSec * 1.75, beatSec * 0.95, 0.15);
      this.playTimbreNote(track.timbre, m4, now + beatSec * 3.0, beatSec * 0.85, 0.135);
      // Sparkling octave harmonic shimmer on chorus bars
      if (this.stepIdx % 2 === 1) {
        this.playTimbreNote('marimba_pluck', m1 * 2, now + beatSec * 0.5, beatSec * 0.45, 0.075);
        this.playTimbreNote('marimba_pluck', m3 * 2, now + beatSec * 2.5, beatSec * 0.45, 0.075);
      }
    } else {
      this.playTimbreNote(track.timbre, m1, now + beatSec * 0.5, beatSec * 1.35, 0.13);
      this.playTimbreNote(track.timbre, m2, now + beatSec * 2.0, beatSec * 1.15, 0.115);
      if (this.stepIdx % 2 === 0 || track.rhythm === 'pop_groove') {
        this.playTimbreNote(track.timbre, m3, now + beatSec * 3.15, beatSec * 0.85, 0.095);
      }
    }

    this.stepIdx += 1;
    this.chordTimer = window.setTimeout(this.scheduleChordBeat, barDurationSec * 1000);
  };

  private scheduleNextDrip = () => {
    if (!this.playing) return;
    this.playPhinDrip();
    const delayMs = 950 + Math.random() * 1900;
    this.dripTimer = window.setTimeout(this.scheduleNextDrip, delayMs);
  };

  public start() {
    if (this.playing) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playing = true;
    this.startAmbientLoops();
    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(1, ctx.currentTime, 0.18);
    this.scheduleChordBeat();
    this.scheduleNextDrip();
    this.notify();
  }

  public stop() {
    this.playing = false;
    if (this.chordTimer !== null) {
      window.clearTimeout(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.dripTimer !== null) {
      window.clearTimeout(this.dripTimer);
      this.dripTimer = null;
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
    }
    this.notify();
  }

  public setTrack(id: CafeTrackId) {
    this.trackId = id;
    this.stepIdx = 0;
    if (this.playing) {
      if (this.chordTimer !== null) {
        window.clearTimeout(this.chordTimer);
        this.chordTimer = null;
      }
      this.scheduleChordBeat();
    }
    this.notify();
  }

  public nextTrack(genreFilter: CafeGenreId = 'all') {
    const pool =
      genreFilter === 'all'
        ? CAFE_TRACK_LIST
        : CAFE_TRACK_LIST.filter((tr) => tr.genre === genreFilter);
    if (!pool.length) return;
    const idx = pool.findIndex((tr) => tr.id === this.trackId);
    const next = pool[(idx + 1) % pool.length];
    this.setTrack(next.id);
    if (!this.playing) this.start();
  }

  public prevTrack(genreFilter: CafeGenreId = 'all') {
    const pool =
      genreFilter === 'all'
        ? CAFE_TRACK_LIST
        : CAFE_TRACK_LIST.filter((tr) => tr.genre === genreFilter);
    if (!pool.length) return;
    const idx = pool.findIndex((tr) => tr.id === this.trackId);
    const prev = pool[(idx - 1 + pool.length) % pool.length];
    this.setTrack(prev.id);
    if (!this.playing) this.start();
  }

  public randomTrack(genreFilter: CafeGenreId = 'all') {
    const pool =
      genreFilter === 'all'
        ? CAFE_TRACK_LIST
        : CAFE_TRACK_LIST.filter((tr) => tr.genre === genreFilter);
    if (!pool.length) return;
    const candidates = pool.filter((tr) => tr.id !== this.trackId);
    const pick = (candidates.length ? candidates : pool)[
      Math.floor(Math.random() * (candidates.length || pool.length))
    ];
    this.setTrack(pick.id);
    if (!this.playing) this.start();
  }

  public setLevels(levels: { lofi?: number; rain?: number; cafe?: number }) {
    const ctx = this.ctx;
    if (levels.lofi !== undefined) {
      this.lofiLevel = Math.max(0, Math.min(1, levels.lofi));
      if (ctx && this.lofiGain) {
        this.lofiGain.gain.setTargetAtTime(this.lofiLevel * 0.28, ctx.currentTime, 0.08);
      }
    }
    if (levels.rain !== undefined) {
      this.rainLevel = Math.max(0, Math.min(1, levels.rain));
      if (ctx && this.rainGain) {
        this.rainGain.gain.setTargetAtTime(this.rainLevel * 0.16, ctx.currentTime, 0.08);
      }
    }
    if (levels.cafe !== undefined) {
      this.cafeLevel = Math.max(0, Math.min(1, levels.cafe));
      if (ctx && this.cafeGain) {
        this.cafeGain.gain.setTargetAtTime(this.cafeLevel * 0.14, ctx.currentTime, 0.08);
      }
    }
    this.notify();
  }
}

export const roarCafeAudio = new RoarCafeAudioEngine();
