import React from 'react';
import { Music2, Volume2, VolumeX } from 'lucide-react';
import { BGM_TRACK_LIST, type BgmTrackId } from './RoarStereoArcadeAudio';

interface StereoBgmBarProps {
  isVi: boolean;
  track: BgmTrackId;
  muted: boolean;
  onSelectTrack: (track: BgmTrackId) => void;
  onToggleMute: () => void;
}

export const StereoBgmBar: React.FC<StereoBgmBarProps> = ({
  isVi,
  track,
  muted,
  onSelectTrack,
  onToggleMute,
}) => {
  return (
    <div className="w-full flex items-center justify-between gap-2 bg-[#041C12] border border-[#C6A667]/25 rounded-xl px-2.5 py-1.5 text-white">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Music2 className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
        <span className="text-[11px] font-semibold text-white/70 whitespace-nowrap hidden sm:inline">
          {isVi ? 'Nhạc nổi Stereo:' : 'Stereo BGM:'}
        </span>
        <select
          aria-label={isVi ? 'Chọn nhạc nền stereo' : 'Select stereo soundtrack'}
          value={track}
          onChange={(e) => onSelectTrack(e.target.value as BgmTrackId)}
          className="bg-black/45 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#FDE68A] focus:outline-none focus:border-[#C6A667] cursor-pointer min-w-0 flex-1 max-w-[205px] truncate"
        >
          {BGM_TRACK_LIST.map((item) => (
            <option key={item.id} value={item.id} className="bg-[#041C12] text-white">
              {isVi ? item.labelVi : item.labelEn}
              {item.bpm > 0 ? ` (${item.bpm} BPM)` : ''}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? (isVi ? 'Bật âm thanh' : 'Unmute audio') : (isVi ? 'Tắt âm thanh' : 'Mute audio')}
        className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 border border-white/15 text-white/90 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
      >
        {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
        <span>{muted ? (isVi ? 'Tắt tiếng' : 'Muted') : 'Stereo'}</span>
      </button>
    </div>
  );
};
