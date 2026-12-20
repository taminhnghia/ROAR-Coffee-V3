import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Bell,
  Captions,
  Check,
  Circle,
  Clock,
  Copy,
  Download,
  Eraser,
  FileText,
  Hand,
  Layers,
  LayoutGrid,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Paperclip,
  PenTool,
  PhoneOff,
  Pin,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  UserX,
  Video,
  VideoOff,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import type { ErpDiscussMessage } from '../../types/erpTypes';
import { getMemberToken, memberAuthFetch } from '../../utils/memberAuth';

export interface MeetParticipant {
  peerId: string;
  userId: string;
  name: string;
  role: string;
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  breakoutRoomId?: string;
  joinedAt: string;
}

interface MeetWaitingParticipant {
  peerId: string;
  userId: string;
  name: string;
  role: string;
  requestedAt: string;
}

interface MeetBreakoutRoom {
  id: string;
  name: string;
}

interface MeetRoomMeta {
  roomId: string;
  channelName: string;
  startedAt: string;
  hostPeerId: string;
  hostName: string;
  locked: boolean;
  restricted?: boolean;
  chatDisabled?: boolean;
  waitingRoomEnabled?: boolean;
  breakoutRooms?: MeetBreakoutRoom[];
  breakoutAnnouncement?: { id: string; byName: string; text: string; ts: string } | null;
}

interface MeetChatAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  isImage: boolean;
}

interface MeetChatMessage {
  id: string;
  roomId: string;
  breakoutRoomId?: string;
  senderPeerId: string;
  senderName: string;
  senderRole: string;
  content: string;
  attachment?: MeetChatAttachment;
  createdAt: string;
}

interface MeetTranscriptEntry {
  id: string;
  roomId: string;
  peerId: string;
  speakerName: string;
  text: string;
  createdAt: string;
}

interface MeetAttendanceEntry {
  key: string;
  userId: string;
  name: string;
  role: string;
  joinedAt: string;
  lastActiveAt: string;
  leftAt?: string;
  totalDurationSec: number;
  isPresent: boolean;
}

interface MeetPollOption {
  id: string;
  label: string;
  voterIds: string[];
}

interface MeetPollItem {
  id: string;
  question: string;
  createdBy: string;
  createdAt: string;
  closed: boolean;
  options: MeetPollOption[];
}

interface MeetWhiteboardStroke {
  id: string;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
  author: string;
}

interface AiActionItemDraft {
  id: string;
  title: string;
  assigneeName: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  selected: boolean;
}

type LocalBgFilter = 'none' | 'blur' | 'roar_studio';
type SideTab = 'none' | 'chat' | 'people' | 'breakout' | 'polls' | 'whiteboard' | 'minutes' | 'devices';

interface FloatingReaction {
  id: string;
  name: string;
  emoji: string;
}

interface InternalVideoMeetingModalProps {
  roomId: string;
  roomName: string;
  initialMode: 'video' | 'audio';
  currentUserName: string;
  channelMessages: ErpDiscussMessage[];
  onSendChannelMessage: (content: string, referenceTag?: string) => Promise<boolean>;
  onRefreshMessages?: () => void;
  onLeave: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const QUICK_EMOJIS = ['👍', '👏', '❤️', '🎉'];
const WB_COLORS = ['#00552B', '#C6A667', '#DC2626', '#2563EB', '#111827'];
const WB_WIDTHS = [2, 4, 8];

const VideoStreamTile: React.FC<{
  stream: MediaStream | null;
  muted?: boolean;
  mirror?: boolean;
  name: string;
  role?: string;
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  isSpeaking?: boolean;
  isLocal?: boolean;
  isPinned?: boolean;
  bgFilter?: LocalBgFilter;
  onPin?: () => void;
}> = ({
  stream,
  muted = false,
  mirror = false,
  name,
  role,
  micOn,
  camOn,
  screenSharing,
  handRaised,
  isSpeaking = false,
  isLocal = false,
  isPinned = false,
  bgFilter = 'none',
  onPin,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const hasLiveVideo = Boolean(
    stream &&
      (camOn || screenSharing) &&
      stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)
  );

  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      if (hasLiveVideo && stream) {
        if (vid.srcObject !== stream) vid.srcObject = stream;
        vid.play().catch(() => {});
      } else {
        vid.srcObject = null;
      }
    }
    const aud = audioRef.current;
    if (!muted && aud) {
      if (stream) {
        if (aud.srcObject !== stream) aud.srcObject = stream;
        aud.play().catch(() => {});
      } else {
        aud.srcObject = null;
      }
    }
  }, [stream, hasLiveVideo, muted]);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`group relative flex h-full min-h-[200px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border bg-slate-900 transition-colors ${
        handRaised
          ? 'border-amber-400'
          : screenSharing
            ? 'border-sky-400'
            : isSpeaking
              ? 'border-emerald-400'
              : 'border-slate-800'
      }`}
    >
      {!muted && <audio ref={audioRef} autoPlay playsInline />}

      {hasLiveVideo ? (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={muted}
            className={`h-full w-full ${
              screenSharing ? 'object-contain bg-black' : 'object-cover'
            } ${mirror && !screenSharing ? '-scale-x-100' : ''} ${
              isLocal && !screenSharing && bgFilter === 'roar_studio'
                ? 'contrast-[1.06] saturate-[1.08] brightness-[1.03]'
                : ''
            }`}
          />
          {isLocal && !screenSharing && bgFilter === 'blur' && (
            <div
              className="pointer-events-none absolute inset-0 backdrop-blur-[10px]"
              style={{
                maskImage: 'radial-gradient(ellipse 46% 62% at 50% 48%, transparent 56%, black 96%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 46% 62% at 50% 48%, transparent 56%, black 96%)',
              }}
            />
          )}
          {isLocal && !screenSharing && bgFilter === 'roar_studio' && (
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_52%,rgba(0,61,37,0.58)_100%)]" />
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2.5 p-6 text-center">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full border text-lg font-bold text-slate-100 ${
              isSpeaking
                ? 'border-emerald-400 bg-emerald-950/60'
                : 'border-slate-700 bg-slate-800'
            }`}
          >
            {initials || 'KV'}
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-100">
              {name} {isLocal ? '(Bạn)' : ''}
            </div>
            {role && <div className="text-[11px] text-slate-400">{role}</div>}
          </div>
        </div>
      )}

      {/* Top indicators */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
        {handRaised && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950">
            <Hand className="h-3 w-3" />
            Đang giơ tay
          </span>
        )}
        {screenSharing && (
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2 py-0.5 text-[11px] font-semibold text-white">
            <MonitorUp className="h-3 w-3" />
            Đang chia sẻ màn hình
          </span>
        )}
      </div>

      {/* Pin action */}
      {onPin && (
        <button
          type="button"
          onClick={onPin}
          className={`absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 text-slate-200 transition-opacity hover:bg-slate-800 ${
            isPinned ? 'opacity-100 text-amber-400' : 'opacity-0 group-hover:opacity-100'
          }`}
          title={isPinned ? 'Bỏ ghim khung hình' : 'Ghim khung hình lớn'}
        >
          <Pin className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Bottom nameplate */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-md bg-slate-950/80 px-2.5 py-1 text-xs text-slate-100">
          {micOn ? (
            <Mic className={`h-3.5 w-3.5 ${isSpeaking ? 'text-emerald-300' : 'text-emerald-400'}`} />
          ) : (
            <MicOff className="h-3.5 w-3.5 text-rose-400" />
          )}
          <span className="truncate max-w-[180px] font-medium">
            {name} {isLocal ? '(Bạn)' : ''}
          </span>
        </div>
      </div>
    </div>
  );
};

export const InternalVideoMeetingModal: React.FC<InternalVideoMeetingModalProps> = ({
  roomId,
  roomName,
  initialMode,
  currentUserName,
  channelMessages,
  onSendChannelMessage,
  onRefreshMessages,
  onLeave,
}) => {
  const peerIdRef = useRef<string>(
    `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  );
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const wsRef = useRef<WebSocket | null>(null);
  const useHttpFallbackRef = useRef<boolean>(false);
  const pollTimerRef = useRef<number | null>(null);
  const cleanedUpRef = useRef<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const wbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wbDrawingRef = useRef<{
    active: boolean;
    stroke: MeetWhiteboardStroke | null;
  }>({ active: false, stroke: null });
  const shortcutHandlersRef = useRef<{
    toggleMic: () => void;
    toggleCam: () => void;
    toggleHand: () => void;
  }>({ toggleMic: () => {}, toggleCam: () => {}, toggleHand: () => {} });

  const rtcConfigRef = useRef<RTCConfiguration>(RTC_CONFIG);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [participants, setParticipants] = useState<MeetParticipant[]>([]);
  const [waitingList, setWaitingList] = useState<MeetWaitingParticipant[]>([]);
  const [inWaitingRoom, setInWaitingRoom] = useState<boolean>(false);
  const [accessDeniedMsg, setAccessDeniedMsg] = useState<string | null>(null);
  const [turnReady, setTurnReady] = useState<boolean>(false);
  const [roomMeta, setRoomMeta] = useState<MeetRoomMeta | null>(null);
  const [breakoutCountDraft, setBreakoutCountDraft] = useState<number>(2);
  const [breakoutBroadcastText, setBreakoutBroadcastText] = useState<string>('');
  const [polls, setPolls] = useState<MeetPollItem[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, string>>({});
  const [pollQuestion, setPollQuestion] = useState<string>('');
  const [pollOptionsDraft, setPollOptionsDraft] = useState<string[]>(['', '']);
  const [wbStrokes, setWbStrokes] = useState<MeetWhiteboardStroke[]>([]);
  const [wbColor, setWbColor] = useState<string>('#00552B');
  const [wbWidth, setWbWidth] = useState<number>(4);
  const [bgFilter, setBgFilter] = useState<LocalBgFilter>('none');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordSec, setRecordSec] = useState<number>(0);

  const [micOn, setMicOn] = useState<boolean>(false);
  const [camOn, setCamOn] = useState<boolean>(false);
  const [screenSharing, setScreenSharing] = useState<boolean>(false);
  const [handRaised, setHandRaised] = useState<boolean>(false);
  const [localSpeaking, setLocalSpeaking] = useState<boolean>(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [transportLabel, setTransportLabel] = useState<string>('Đang kết nối phòng họp...');
  const [minimized, setMinimized] = useState<boolean>(false);
  const [sideTab, setSideTab] = useState<SideTab>('none');
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [sendingChat, setSendingChat] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [roomChatMessages, setRoomChatMessages] = useState<MeetChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState<number>(0);
  const [pendingAttachment, setPendingAttachment] = useState<MeetChatAttachment | null>(null);
  const [chatDragOver, setChatDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const sideTabRef = useRef<SideTab>('none');

  // Transcript (vi-VN Live Captions), Attendance, Invites, Low-Bandwidth
  const [transcriptEntries, setTranscriptEntries] = useState<MeetTranscriptEntry[]>([]);
  const [captionsActive, setCaptionsActive] = useState<boolean>(false);
  const [interimCaption, setInterimCaption] = useState<string>('');
  const recognitionRef = useRef<any>(null);
  const captionsActiveRef = useRef<boolean>(false);
  const [attendanceList, setAttendanceList] = useState<MeetAttendanceEntry[]>([]);
  const [lowBandwidth, setLowBandwidth] = useState<boolean>(false);
  const [shareSystemAudio, setShareSystemAudio] = useState<boolean>(true);
  const [showInviteBar, setShowInviteBar] = useState<boolean>(false);
  const [inviteTarget, setInviteTarget] = useState<string>('Toàn bộ đội ngũ');
  const [inviteNote, setInviteNote] = useState<string>('Mời vào họp trực tuyến ngay');
  const [inviteSending, setInviteSending] = useState<boolean>(false);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [minutesDraft, setMinutesDraft] = useState<string>('');
  const [savingMinutes, setSavingMinutes] = useState<boolean>(false);
  const [minutesSavedOk, setMinutesSavedOk] = useState<boolean>(false);
  const [aiSummarizing, setAiSummarizing] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [aiDecisions, setAiDecisions] = useState<string[]>([]);
  const [aiActions, setAiActions] = useState<AiActionItemDraft[]>([]);
  const [committingActions, setCommittingActions] = useState<boolean>(false);
  const [actionsCommittedMsg, setActionsCommittedMsg] = useState<string | null>(null);

  // Device lists
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [selectedCamId, setSelectedCamId] = useState<string>('');

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const mics = devices.filter((d) => d.kind === 'audioinput');
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setAudioInputs(mics);
      setVideoInputs(cams);
      setSelectedMicId((prev) => prev || mics[0]?.deviceId || '');
      setSelectedCamId((prev) => prev || cams[0]?.deviceId || '');
    } catch {
      // ignore
    }
  }, []);

  const pushReaction = useCallback((name: string, emoji: string) => {
    const id = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setReactions((prev) => [...prev.slice(-5), { id, name, emoji }]);
    window.setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 3200);
  }, []);

  // Send WebRTC signal over WS or HTTP fallback (with explicit JSON header!)
  const sendSignal = useCallback(
    async (
      targetPeerId: string,
      kind: 'offer' | 'answer' | 'ice',
      payload: unknown
    ) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'signal',
            targetPeerId,
            kind,
            payload,
          })
        );
        return;
      }
      await memberAuthFetch(`/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/signal`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          fromPeerId: peerIdRef.current,
          targetPeerId,
          kind,
          payload,
        }),
      }).catch(() => {});
    },
    [roomId]
  );

  // Sync local mic/cam/screen/hand state to server
  const syncMyState = useCallback(
    async (
      patch: Partial<{
        micOn: boolean;
        camOn: boolean;
        screenSharing: boolean;
        handRaised: boolean;
        reaction: string;
      }>
    ) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        if (patch.reaction) {
          ws.send(JSON.stringify({ type: 'reaction', emoji: patch.reaction }));
        } else {
          ws.send(JSON.stringify({ type: 'state', ...patch }));
        }
        return;
      }
      await memberAuthFetch(`/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/state`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          peerId: peerIdRef.current,
          ...patch,
        }),
      }).catch(() => {});
    },
    [roomId]
  );

  // Send collaborative room action (host controls, polls, whiteboard) via WS or HTTP fallback
  const sendCollabAction = useCallback(
    async (
      wsType: string,
      httpAction: string,
      payload: Record<string, unknown> = {}
    ) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: wsType, ...payload }));
        return;
      }
      const res = await memberAuthFetch(
        `/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/collab`,
        {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            peerId: peerIdRef.current,
            action: httpAction,
            ...payload,
          }),
        }
      ).catch(() => null);
      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.room) setRoomMeta(data.room as MeetRoomMeta);
        if (Array.isArray(data?.polls)) setPolls(data.polls as MeetPollItem[]);
        if (Array.isArray(data?.whiteboardStrokes)) {
          setWbStrokes(data.whiteboardStrokes as MeetWhiteboardStroke[]);
        }
        if (Array.isArray(data?.participants)) {
          setParticipants(data.participants as MeetParticipant[]);
        }
        if (Array.isArray(data?.waitingList)) {
          setWaitingList(data.waitingList as MeetWaitingParticipant[]);
        }
        if (Array.isArray(data?.chatMessages)) {
          setRoomChatMessages(data.chatMessages as MeetChatMessage[]);
        }
        if (Array.isArray(data?.transcript)) {
          setTranscriptEntries(data.transcript as MeetTranscriptEntry[]);
        }
        if (Array.isArray(data?.attendance)) {
          setAttendanceList(data.attendance as MeetAttendanceEntry[]);
        }
      }
      return res;
    },
    [roomId]
  );

  const renegotiateWithPeer = useCallback(
    async (remotePeerId: string, pc: RTCPeerConnection) => {
      try {
        if (pc.signalingState !== 'stable') return;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await sendSignal(remotePeerId, 'offer', pc.localDescription);
      } catch {
        // ignore transient negotiation errors
      }
    },
    [sendSignal]
  );

  const closePeerConnection = useCallback((remotePeerId: string) => {
    const pc = pcsRef.current.get(remotePeerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      pcsRef.current.delete(remotePeerId);
    }
    remoteStreamsRef.current.delete(remotePeerId);
    pendingIceRef.current.delete(remotePeerId);
    setRemoteStreams((prev) => {
      if (!prev[remotePeerId]) return prev;
      const copy = { ...prev };
      delete copy[remotePeerId];
      return copy;
    });
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(rtcConfigRef.current);

      // Attach current active stream tracks (audio from localStream + video from screen or camera)
      const audioTrack = localStreamRef.current?.getAudioTracks()[0] || null;
      const videoTrack =
        screenStreamRef.current?.getVideoTracks()[0] ||
        localStreamRef.current?.getVideoTracks()[0] ||
        null;
      const outgoingStream = new MediaStream();
      if (audioTrack) {
        outgoingStream.addTrack(audioTrack);
        pc.addTrack(audioTrack, outgoingStream);
      }
      if (videoTrack) {
        outgoingStream.addTrack(videoTrack);
        pc.addTrack(videoTrack, outgoingStream);
      }

      pc.onicecandidate = (evt) => {
        if (evt.candidate) {
          sendSignal(remotePeerId, 'ice', evt.candidate.toJSON());
        }
      };

      // Merge audio + video tracks cleanly into a single persistent MediaStream per remote peer
      pc.ontrack = (evt) => {
        let merged = remoteStreamsRef.current.get(remotePeerId);
        if (!merged) {
          merged = new MediaStream();
          remoteStreamsRef.current.set(remotePeerId, merged);
        }
        const incomingTracks =
          evt.streams && evt.streams[0] ? evt.streams[0].getTracks() : [evt.track];
        for (const t of incomingTracks) {
          if (!merged.getTracks().some((existingT) => existingT.id === t.id)) {
            merged.addTrack(t);
          }
        }
        const snapshot = new MediaStream(merged.getTracks());
        remoteStreamsRef.current.set(remotePeerId, snapshot);
        setRemoteStreams((prev) => ({ ...prev, [remotePeerId]: snapshot }));
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeerConnection(remotePeerId);
        }
      };

      pcsRef.current.set(remotePeerId, pc);
      return pc;
    },
    [closePeerConnection, sendSignal]
  );

  const reconcilePeerConnections = useCallback(
    async (list: MeetParticipant[]) => {
      const myId = peerIdRef.current;
      const me = list.find((p) => p.peerId === myId);
      const myBreakout = me?.breakoutRoomId || '';
      const sameRoomPeers = list.filter((p) => (p.breakoutRoomId || '') === myBreakout);
      const activeIds = new Set(sameRoomPeers.map((p) => p.peerId));

      Array.from(pcsRef.current.keys()).forEach((pid) => {
        if (!activeIds.has(pid)) {
          closePeerConnection(pid);
        }
      });

      // Deterministic initiator rule prevents SDP glare
      for (const p of sameRoomPeers) {
        if (p.peerId === myId) continue;
        if (!pcsRef.current.has(p.peerId) && myId > p.peerId) {
          const pc = getOrCreatePeerConnection(p.peerId);
          await renegotiateWithPeer(p.peerId, pc);
        }
      }
    },
    [closePeerConnection, getOrCreatePeerConnection, renegotiateWithPeer]
  );

  const flushPendingIce = useCallback(async (remotePeerId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(remotePeerId);
    if (!queued || queued.length === 0) return;
    pendingIceRef.current.set(remotePeerId, []);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE
      }
    }
  }, []);

  const handleIncomingSignal = useCallback(
    async (env: {
      kind: 'offer' | 'answer' | 'ice' | 'reaction';
      fromPeerId: string;
      fromName: string;
      payload: unknown;
    }) => {
      if (env.kind === 'reaction') {
        const emoji = String((env.payload as { emoji?: string })?.emoji || '👍');
        pushReaction(env.fromName, emoji);
        return;
      }

      const pc = getOrCreatePeerConnection(env.fromPeerId);
      try {
        if (env.kind === 'offer') {
          await pc.setRemoteDescription(
            new RTCSessionDescription(env.payload as RTCSessionDescriptionInit)
          );
          await flushPendingIce(env.fromPeerId, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal(env.fromPeerId, 'answer', pc.localDescription);
        } else if (env.kind === 'answer') {
          if (pc.signalingState !== 'stable') {
            await pc.setRemoteDescription(
              new RTCSessionDescription(env.payload as RTCSessionDescriptionInit)
            );
            await flushPendingIce(env.fromPeerId, pc);
          }
        } else if (env.kind === 'ice' && env.payload) {
          const iceInit = env.payload as RTCIceCandidateInit;
          if (!pc.remoteDescription || !pc.remoteDescription.type) {
            const list = pendingIceRef.current.get(env.fromPeerId) || [];
            list.push(iceInit);
            pendingIceRef.current.set(env.fromPeerId, list);
          } else {
            await pc.addIceCandidate(new RTCIceCandidate(iceInit));
          }
        }
      } catch {
        // Ignore stale ICE / duplicate SDP
      }
    },
    [flushPendingIce, getOrCreatePeerConnection, pushReaction, sendSignal]
  );

  // Elapsed meeting timer
  useEffect(() => {
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Keep channel history synced softly in background (in-call chat is already real-time via WS/poll)
  const onRefreshMessagesRef = useRef(onRefreshMessages);
  useEffect(() => {
    onRefreshMessagesRef.current = onRefreshMessages;
  }, [onRefreshMessages]);

  useEffect(() => {
    if (!onRefreshMessages) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        onRefreshMessagesRef.current?.();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [Boolean(onRefreshMessages)]);

  // Local audio activity indicator (highlights speaking tile border)
  useEffect(() => {
    if (!localStream || !micOn || localStream.getAudioTracks().length === 0) {
      setLocalSpeaking(false);
      return;
    }
    let audioCtx: AudioContext | null = null;
    let rafId = 0;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(localStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastCheck = 0;

      const tick = (ts: number) => {
        if (ts - lastCheck > 150) {
          lastCheck = ts;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length;
          setLocalSpeaking(avg > 18);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setLocalSpeaking(false);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      audioCtx?.close().catch(() => {});
    };
  }, [localStream, micOn]);

  // Acquire local media helper (reusable for initial boot + manual retry/device switch)
  const acquireLocalMedia = useCallback(
    async (
      wantVideo: boolean,
      micDeviceId?: string,
      camDeviceId?: string
    ): Promise<{ mic: boolean; cam: boolean; stream: MediaStream | null }> => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMediaNotice(
          'Trình duyệt hiện tại không hỗ trợ truy cập Camera/Micro — bạn vẫn có thể nghe, xem và chat trực tiếp.'
        );
        return { mic: false, cam: false, stream: null };
      }

      const audioConstraint: boolean | MediaTrackConstraints = micDeviceId
        ? { deviceId: { exact: micDeviceId } }
        : true;
      const videoConstraint: boolean | MediaTrackConstraints = wantVideo
        ? camDeviceId
          ? { deviceId: { exact: camDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } }
        : false;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraint,
          video: videoConstraint,
        });
        setMediaNotice(null);
        await refreshDevices();
        return {
          mic: stream.getAudioTracks().length > 0,
          cam: stream.getVideoTracks().length > 0,
          stream,
        };
      } catch {
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              audio: audioConstraint,
              video: false,
            });
            setMediaNotice('Không tìm thấy Camera hoặc chưa cấp quyền — đã tự chuyển sang gọi thoại (Micro).');
            await refreshDevices();
            return { mic: true, cam: false, stream: audioOnly };
          } catch {
            setMediaNotice(
              'Đang tham gia ở chế độ Nghe & Xem (trình duyệt chưa cấp quyền Micro/Camera). Bấm "Thử bật lại thiết bị" sau khi cho phép.'
            );
            return { mic: false, cam: false, stream: null };
          }
        }
        setMediaNotice(
          'Đang tham gia ở chế độ Nghe & Xem (thiết bị chưa cấp quyền Micro).'
        );
        return { mic: false, cam: false, stream: null };
      }
    },
    [refreshDevices]
  );

  // Main lifecycle: acquire media -> WebSocket signaling with automatic HTTP fallback
  useEffect(() => {
    let cancelled = false;
    cleanedUpRef.current = false;
    useHttpFallbackRef.current = false;

    const startHttpFallback = async (initialMic: boolean, initialCam: boolean) => {
      if (cancelled || useHttpFallbackRef.current) return;
      useHttpFallbackRef.current = true;
      setTransportLabel('Kết nối phòng họp trực tuyến (HTTP Sync)');

      const joinRes = await memberAuthFetch(
        `/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/join`,
        {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({
            peerId: peerIdRef.current,
            channelName: roomName,
            name: currentUserName,
            micOn: initialMic,
            camOn: initialCam,
          }),
        }
      ).catch(() => null);

      if (joinRes && joinRes.ok) {
        const data = await joinRes.json();
        if (!cancelled) {
          if (data.room) setRoomMeta(data.room as MeetRoomMeta);
          if (data.waiting) {
            setInWaitingRoom(true);
            setMediaNotice(null);
          } else {
            setInWaitingRoom(false);
            if (Array.isArray(data.waitingList)) {
              setWaitingList(data.waitingList as MeetWaitingParticipant[]);
            }
            if (Array.isArray(data.polls)) setPolls(data.polls as MeetPollItem[]);
            if (Array.isArray(data.whiteboardStrokes)) {
              setWbStrokes(data.whiteboardStrokes as MeetWhiteboardStroke[]);
            }
            if (Array.isArray(data.chatMessages)) {
              setRoomChatMessages(data.chatMessages as MeetChatMessage[]);
            }
            if (Array.isArray(data.transcript)) {
              setTranscriptEntries(data.transcript as MeetTranscriptEntry[]);
            }
            if (Array.isArray(data.attendance)) {
              setAttendanceList(data.attendance as MeetAttendanceEntry[]);
            }
            if (Array.isArray(data.participants)) {
              setParticipants(data.participants);
              reconcilePeerConnections(data.participants);
            }
          }
        }
      } else if (joinRes && joinRes.status === 403) {
        const err = await joinRes.json().catch(() => ({}));
        if (!cancelled) {
          setAccessDeniedMsg(String(err?.error || 'Bạn không có quyền truy cập phòng họp này.'));
        }
        return;
      }

      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = window.setInterval(async () => {
        if (cancelled) return;
        try {
          const res = await memberAuthFetch(
            `/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/poll?peerId=${encodeURIComponent(
              peerIdRef.current
            )}`
          );
          if (!res.ok) return;
          const data = await res.json();
          if (data.room) setRoomMeta(data.room as MeetRoomMeta);
          if (data.waiting) {
            setInWaitingRoom(true);
            return;
          }
          if (data.admitted) {
            setInWaitingRoom(false);
            await memberAuthFetch(`/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/join`, {
              method: 'POST',
              headers: JSON_HEADERS,
              body: JSON.stringify({
                peerId: peerIdRef.current,
                channelName: roomName,
                name: currentUserName,
                micOn: Boolean(localStreamRef.current?.getAudioTracks()[0]?.enabled),
                camOn: Boolean(localStreamRef.current?.getVideoTracks()[0]?.enabled),
              }),
            }).catch(() => {});
          }
          setInWaitingRoom(false);
          if (Array.isArray(data.waitingList)) {
            setWaitingList(data.waitingList as MeetWaitingParticipant[]);
          }
          if (Array.isArray(data.polls)) setPolls(data.polls as MeetPollItem[]);
          if (Array.isArray(data.whiteboardStrokes)) {
            setWbStrokes(data.whiteboardStrokes as MeetWhiteboardStroke[]);
          }
          if (Array.isArray(data.chatMessages)) {
            setRoomChatMessages(data.chatMessages as MeetChatMessage[]);
          }
          if (Array.isArray(data.transcript)) {
            setTranscriptEntries(data.transcript as MeetTranscriptEntry[]);
          }
          if (Array.isArray(data.attendance)) {
            setAttendanceList(data.attendance as MeetAttendanceEntry[]);
          }
          if (Array.isArray(data.participants)) {
            setParticipants(data.participants);
            reconcilePeerConnections(data.participants);
          }
          if (Array.isArray(data.signals)) {
            for (const env of data.signals) {
              await handleIncomingSignal(env);
            }
          }
        } catch {
          // transient poll failure
        }
      }, 1500);
    };

    const boot = async () => {
      // Load server-provided STUN/TURN ICE config before peer connections are created
      try {
        const iceRes = await memberAuthFetch('/api/erp/discuss/meetings/ice-config');
        if (iceRes.ok) {
          const iceData = await iceRes.json();
          if (Array.isArray(iceData?.iceServers) && iceData.iceServers.length > 0) {
            rtcConfigRef.current = { iceServers: iceData.iceServers };
            setTurnReady(Boolean(iceData.turnConfigured));
          }
        }
      } catch {
        // Fallback cleanly to default STUN list
      }

      const acquired = await acquireLocalMedia(initialMode === 'video');
      if (cancelled) {
        acquired.stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = acquired.stream;
      setLocalStream(acquired.stream);
      setMicOn(acquired.mic);
      setCamOn(acquired.cam);

      // Always try WebSocket first — cookie-based admin sessions authenticate via same-origin roar_session cookie
      const token = getMemberToken();
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = token
        ? `${proto}//${window.location.host}/ws/kova-meet?token=${encodeURIComponent(token)}`
        : `${proto}//${window.location.host}/ws/kova-meet`;
      let opened = false;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        const connectTimeout = window.setTimeout(() => {
          if (!opened && !cancelled) {
            try {
              ws.close();
            } catch {
              // ignore
            }
            startHttpFallback(acquired.mic, acquired.cam);
          }
        }, 3000);

        ws.onopen = () => {
          opened = true;
          window.clearTimeout(connectTimeout);
          setTransportLabel('Kết nối trực tiếp thời gian thực (WebSocket)');
          ws.send(
            JSON.stringify({
              type: 'join',
              roomId,
              channelName: roomName,
              peerId: peerIdRef.current,
              name: currentUserName,
              micOn: acquired.mic,
              camOn: acquired.cam,
              screenSharing: false,
              handRaised: false,
            })
          );
        };

        ws.onmessage = (evt) => {
          let data: Record<string, unknown>;
          try {
            data = JSON.parse(String(evt.data));
          } catch {
            return;
          }
          const t = String(data.type || '');
          if (data.room && typeof data.room === 'object') {
            setRoomMeta(data.room as MeetRoomMeta);
          }
          if (Array.isArray(data.waitingList)) {
            setWaitingList(data.waitingList as MeetWaitingParticipant[]);
          }
          if (Array.isArray(data.waiting)) {
            setWaitingList(data.waiting as MeetWaitingParticipant[]);
          }
          if (t === 'room:denied' || t === 'room:locked') {
            setAccessDeniedMsg(String(data.error || 'Phòng họp hiện không thể truy cập.'));
            return;
          }
          if (t === 'waiting:status') {
            setInWaitingRoom(Boolean(data.waiting));
            return;
          }
          if (t === 'waiting:denied') {
            setInWaitingRoom(false);
            setAccessDeniedMsg(String(data.error || 'Chủ trì đã từ chối yêu cầu tham gia phòng họp.'));
            return;
          }
          if (t === 'waiting:admitted') {
            setInWaitingRoom(false);
            ws.send(
              JSON.stringify({
                type: 'join',
                roomId,
                channelName: roomName,
                peerId: peerIdRef.current,
                name: currentUserName,
                micOn: Boolean(localStreamRef.current?.getAudioTracks()[0]?.enabled),
                camOn: Boolean(localStreamRef.current?.getVideoTracks()[0]?.enabled),
                screenSharing: false,
                handRaised: false,
              })
            );
            return;
          }
          if (t === 'waiting:update') {
            return;
          }
          if (t === 'breakout:announcement' && data.announcement) {
            const ann = data.announcement as { byName: string; text: string };
            setMediaNotice(`Thông báo từ ${ann.byName}: ${ann.text}`);
            return;
          }
          if (t === 'room:state') {
            setInWaitingRoom(false);
            if (Array.isArray(data.polls)) setPolls(data.polls as MeetPollItem[]);
            if (Array.isArray(data.whiteboardStrokes)) {
              setWbStrokes(data.whiteboardStrokes as MeetWhiteboardStroke[]);
            }
            if (Array.isArray(data.chatMessages)) {
              setRoomChatMessages(data.chatMessages as MeetChatMessage[]);
            }
            if (Array.isArray(data.transcript)) {
              setTranscriptEntries(data.transcript as MeetTranscriptEntry[]);
            }
            if (Array.isArray(data.attendance)) {
              setAttendanceList(data.attendance as MeetAttendanceEntry[]);
            }
          } else if (t === 'transcript:entry' && data.entry) {
            const entry = data.entry as MeetTranscriptEntry;
            setTranscriptEntries((prev) =>
              prev.some((x) => x.id === entry.id) ? prev : [...prev.slice(-249), entry]
            );
            return;
          } else if (t === 'transcript:clear') {
            setTranscriptEntries([]);
            return;
          } else if (t === 'chat:message' && data.message) {
            const incomingMsg = data.message as MeetChatMessage;
            setRoomChatMessages((prev) =>
              prev.some((m) => m.id === incomingMsg.id)
                ? prev
                : [...prev.slice(-199), incomingMsg]
            );
            if (sideTabRef.current !== 'chat' && incomingMsg.senderPeerId !== peerIdRef.current) {
              setUnreadChat((c) => c + 1);
            }
            return;
          } else if (t === 'chat:error') {
            setChatError(String(data.error || 'Không thể gửi tin nhắn lúc này.'));
            return;
          } else if (t === 'polls:update' && Array.isArray(data.polls)) {
            setPolls(data.polls as MeetPollItem[]);
            return;
          } else if (t === 'wb:stroke' && data.stroke) {
            const incoming = data.stroke as MeetWhiteboardStroke;
            setWbStrokes((prev) =>
              prev.some((s) => s.id === incoming.id)
                ? prev
                : [...prev.slice(-249), incoming]
            );
            return;
          } else if (t === 'wb:clear') {
            setWbStrokes([]);
            return;
          } else if (t === 'host:mute-all') {
            if (data.exceptPeerId !== peerIdRef.current) {
              localStreamRef.current?.getAudioTracks().forEach((tr) => {
                tr.enabled = false;
              });
              setMicOn(false);
              setMediaNotice(`Chủ trì ${String(data.byName || '')} đã tắt micro của tất cả thành viên.`);
            }
          }

          if (
            (t === 'room:state' ||
              t === 'room:meta' ||
              t === 'peer:joined' ||
              t === 'peer:left' ||
              t === 'peer:state' ||
              t === 'host:mute-all') &&
            Array.isArray(data.participants)
          ) {
            const list = data.participants as MeetParticipant[];
            setParticipants(list);
            const me = list.find((p) => p.peerId === peerIdRef.current);
            if (me && t === 'peer:state') {
              setHandRaised(me.handRaised);
            }
            if (Array.isArray(data.attendance)) {
              setAttendanceList(data.attendance as MeetAttendanceEntry[]);
            }
            reconcilePeerConnections(list);
          } else if (t === 'signal' && data.envelope) {
            handleIncomingSignal(
              data.envelope as {
                kind: 'offer' | 'answer' | 'ice' | 'reaction';
                fromPeerId: string;
                fromName: string;
                payload: unknown;
              }
            );
          }
        };

        ws.onerror = () => {
          if (!opened) {
            window.clearTimeout(connectTimeout);
            startHttpFallback(acquired.mic, acquired.cam);
          }
        };

        ws.onclose = () => {
          if (!cancelled && !cleanedUpRef.current) {
            startHttpFallback(acquired.mic, acquired.cam);
          }
        };
      } catch {
        await startHttpFallback(acquired.mic, acquired.cam);
      }
    };

    boot();

    return () => {
      cancelled = true;
      cleanedUpRef.current = true;
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (pollTimerRef.current) {
        window.clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'leave' }));
          }
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      memberAuthFetch(`/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/leave`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ peerId: peerIdRef.current }),
      }).catch(() => {});

      pcsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {
          // ignore
        }
      });
      pcsRef.current.clear();
      remoteStreamsRef.current.clear();
      pendingIceRef.current.clear();

      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      screenStreamRef.current = null;
    };
  }, [
    acquireLocalMedia,
    currentUserName,
    handleIncomingSignal,
    initialMode,
    reconcilePeerConnections,
    roomId,
    roomName,
  ]);

  const attachTrackToAllPeers = async (track: MediaStreamTrack, stream: MediaStream) => {
    for (const [remoteId, pc] of pcsRef.current.entries()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === track.kind);
      if (sender) {
        await sender.replaceTrack(track).catch(() => {});
      } else {
        pc.addTrack(track, stream);
        await renegotiateWithPeer(remoteId, pc);
      }
    }
  };

  // Switch Mic/Cam device on the fly
  const handleSwitchDevices = async (nextMicId: string, nextCamId: string) => {
    setSelectedMicId(nextMicId);
    setSelectedCamId(nextCamId);
    const acquired = await acquireLocalMedia(camOn || initialMode === 'video', nextMicId, nextCamId);
    if (!acquired.stream) return;

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = acquired.stream;
    setLocalStream(screenSharing && screenStreamRef.current ? screenStreamRef.current : acquired.stream);
    setMicOn(acquired.mic);
    setCamOn(acquired.cam);

    const aTrack = acquired.stream.getAudioTracks()[0];
    const vTrack = acquired.stream.getVideoTracks()[0];
    if (aTrack) await attachTrackToAllPeers(aTrack, acquired.stream);
    if (vTrack && !screenSharing) await attachTrackToAllPeers(vTrack, acquired.stream);
    syncMyState({ micOn: acquired.mic, camOn: acquired.cam });
  };

  // Toggle Microphone (with proper renegotiation if track newly added)
  const handleToggleMic = async () => {
    const stream = localStreamRef.current;
    if (stream && stream.getAudioTracks().length > 0) {
      const next = !micOn;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
      setMicOn(next);
      syncMyState({ micOn: next });
      return;
    }
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
        video: false,
      });
      const [audioTrack] = audioStream.getAudioTracks();
      if (!audioTrack) return;
      if (!localStreamRef.current) {
        localStreamRef.current = audioStream;
      } else {
        localStreamRef.current.addTrack(audioTrack);
      }
      const combined = new MediaStream(localStreamRef.current.getTracks());
      localStreamRef.current = combined;
      if (!screenSharing) setLocalStream(combined);
      await attachTrackToAllPeers(audioTrack, combined);
      setMicOn(true);
      setMediaNotice(null);
      syncMyState({ micOn: true });
      refreshDevices();
    } catch {
      setMediaNotice('Không thể bật Micro — vui lòng cấp quyền truy cập Micro trên trình duyệt.');
    }
  };

  // Toggle Camera
  const handleToggleCam = async () => {
    const stream = localStreamRef.current;
    if (stream && stream.getVideoTracks().length > 0) {
      const next = !camOn;
      stream.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
      setCamOn(next);
      syncMyState({ camOn: next });
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: selectedCamId
          ? { deviceId: { exact: selectedCamId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      const [videoTrack] = camStream.getVideoTracks();
      if (!videoTrack) return;
      if (!localStreamRef.current) {
        localStreamRef.current = camStream;
      } else {
        localStreamRef.current.addTrack(videoTrack);
      }
      const combined = new MediaStream(localStreamRef.current.getTracks());
      localStreamRef.current = combined;
      if (!screenSharing) {
        setLocalStream(combined);
        await attachTrackToAllPeers(videoTrack, combined);
      }
      setCamOn(true);
      setMediaNotice(null);
      syncMyState({ camOn: true });
      refreshDevices();
    } catch {
      setMediaNotice('Không thể bật Camera — thiết bị không có camera hoặc chưa cấp quyền.');
    }
  };

  // Toggle Screen Share (getDisplayMedia)
  const stopScreenShare = useCallback(async () => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setScreenSharing(false);

    const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
    for (const pc of pcsRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(camTrack).catch(() => {});
      }
    }
    setLocalStream(
      localStreamRef.current ? new MediaStream(localStreamRef.current.getTracks()) : null
    );
    syncMyState({ screenSharing: false });
  }, [syncMyState]);

  const handleToggleScreenShare = async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaNotice('Trình duyệt hiện tại chưa hỗ trợ chia sẻ màn hình.');
      return;
    }
    try {
      let displayStream: MediaStream;
      try {
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: shareSystemAudio,
        });
      } catch {
        displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
      }
      const [screenTrack] = displayStream.getVideoTracks();
      if (!screenTrack) return;

      screenStreamRef.current = displayStream;
      screenTrack.onended = () => {
        stopScreenShare();
      };

      await attachTrackToAllPeers(screenTrack, displayStream);
      const sysAudioTrack = displayStream.getAudioTracks()[0];
      if (sysAudioTrack) {
        for (const pc of pcsRef.current.values()) {
          try {
            pc.addTrack(sysAudioTrack, displayStream);
          } catch {
            // ignore duplicate sender
          }
        }
      }

      setScreenSharing(true);
      setLocalStream(displayStream);
      setMediaNotice(
        sysAudioTrack
          ? 'Đang chia sẻ màn hình kèm âm thanh tab/hệ thống.'
          : 'Đang chia sẻ màn hình (chỉ hình ảnh).'
      );
      syncMyState({ screenSharing: true });
    } catch {
      // User cancelled screen picker
    }
  };

  const handleToggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    syncMyState({ handRaised: next });
  };

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}/?meet=${encodeURIComponent(roomId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // fallback ignore
    }
  };

  useEffect(() => {
    sideTabRef.current = sideTab;
    if (sideTab === 'chat') {
      setUnreadChat(0);
      setChatError(null);
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [sideTab]);

  const mergedChatMessages = useMemo(() => {
    const combined: Array<{
      id: string;
      senderName: string;
      content: string;
      attachment?: MeetChatAttachment;
      createdAt: string;
      ts: number;
      source: 'room' | 'channel';
    }> = [];
    const seenIds = new Set<string>();
    const roomEntries: Array<{ sender: string; content: string; ts: number }> = [];

    for (const m of roomChatMessages) {
      if (seenIds.has(m.id)) continue;
      seenIds.add(m.id);
      const ts = new Date(m.createdAt).getTime() || 0;
      roomEntries.push({
        sender: m.senderName.trim().toLowerCase(),
        content: m.content.trim(),
        ts,
      });
      combined.push({
        id: m.id,
        senderName: m.senderName,
        content: m.content,
        attachment: m.attachment,
        createdAt: m.createdAt,
        ts,
        source: 'room',
      });
    }

    for (const m of channelMessages) {
      if (seenIds.has(m.id)) continue;
      const sender = m.senderName.trim().toLowerCase();
      const content = m.content.trim();
      const ts = new Date(m.createdAt).getTime() || 0;
      const echoedInRoom = roomEntries.some(
        (r) => r.sender === sender && r.content === content && Math.abs(r.ts - ts) <= 15_000
      );
      if (echoedInRoom) continue;
      seenIds.add(m.id);
      combined.push({
        id: m.id,
        senderName: m.senderName,
        content: m.content,
        createdAt: m.createdAt,
        ts,
        source: 'channel',
      });
    }

    combined.sort((a, b) => a.ts - b.ts);
    return combined.slice(-80);
  }, [channelMessages, roomChatMessages]);

  useEffect(() => {
    if (sideTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [mergedChatMessages.length, sideTab]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      captionsActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleToggleCaptions = () => {
    if (captionsActive) {
      captionsActiveRef.current = false;
      setCaptionsActive(false);
      setInterimCaption('');
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMediaNotice('Trình duyệt hiện tại chưa hỗ trợ phụ đề giọng nói (khuyến nghị Chrome / Edge).');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = String(res?.[0]?.transcript || '').trim();
          if (!text) continue;
          if (res.isFinal) {
            const entryId = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
            setTranscriptEntries((prev) => [
              ...prev.slice(-249),
              {
                id: entryId,
                roomId,
                peerId: peerIdRef.current,
                speakerName: currentUserName,
                text,
                createdAt: new Date().toISOString(),
              },
            ]);
            sendCollabAction('transcript:append', 'transcript:append', { entryId, text });
            setInterimCaption('');
          } else {
            interim += `${text} `;
          }
        }
        if (interim) setInterimCaption(interim.trim());
      };
      rec.onerror = () => {
        // keep silent for transient no-speech
      };
      rec.onend = () => {
        if (captionsActiveRef.current) {
          try {
            rec.start();
          } catch {
            // ignore
          }
        }
      };
      recognitionRef.current = rec;
      captionsActiveRef.current = true;
      setCaptionsActive(true);
      rec.start();
    } catch {
      setMediaNotice('Không thể khởi động nhận diện giọng nói. Vui lòng kiểm tra quyền Micro.');
    }
  };

  const handleInsertTranscriptToMinutes = () => {
    if (transcriptEntries.length === 0) return;
    const text = transcriptEntries
      .map((t) => `[${new Date(t.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}] ${t.speakerName}: ${t.text}`)
      .join('\n');
    setMinutesDraft((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
  };

  const handleExportAttendanceCsv = () => {
    const rows =
      attendanceList.length > 0
        ? attendanceList
        : allTiles.map((t) => ({
            name: t.name,
            role: t.role,
            joinedAt: new Date().toISOString(),
            leftAt: undefined as string | undefined,
            totalDurationSec: elapsedSec,
            isPresent: true,
          }));
    const esc = (s: string) => `"${String(s || '').replace(/"/g, '""')}"`;
    const header = ['Họ tên', 'Vai trò', 'Giờ vào', 'Giờ rời', 'Thời lượng (phút)', 'Trạng thái'];
    const lines = [
      header.map(esc).join(','),
      ...rows.map((r) =>
        [
          r.name,
          r.role,
          new Date(r.joinedAt).toLocaleString('vi-VN'),
          r.leftAt ? new Date(r.leftAt).toLocaleString('vi-VN') : '',
          String(Math.max(1, Math.round(r.totalDurationSec / 60))),
          r.isPresent ? 'Đang họp' : 'Đã rời',
        ]
          .map(esc)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DiemDanh_${roomId}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleLowBandwidth = async () => {
    const next = !lowBandwidth;
    setLowBandwidth(next);
    if (next && camOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
      });
      setCamOn(false);
      syncMyState({ camOn: false });
    }
    for (const pc of pcsRef.current.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === 'video') {
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
            params.encodings[0].maxBitrate = next ? 150_000 : 1_200_000;
            await sender.setParameters(params);
          } catch {
            // ignore unsupported bitrate cap
          }
        }
      }
    }
    setMediaNotice(
      next
        ? 'Đã bật chế độ Tiết kiệm mạng (tắt camera đi, giới hạn băng thông video).'
        : 'Đã tắt chế độ Tiết kiệm mạng (khôi phục chất lượng đầy đủ).'
    );
  };

  const handleSendUrgentInvite = async () => {
    setInviteSending(true);
    setInviteStatus(null);
    try {
      const res = await memberAuthFetch(`/api/erp/discuss/meetings/${encodeURIComponent(roomId)}/invite`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          roomName,
          targetText: inviteTarget.trim() || 'Toàn bộ đội ngũ',
          note: inviteNote.trim() || 'Mời tham gia họp trực tuyến ngay',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setInviteStatus(String(data?.error || 'Không gửi được lời mời.'));
      } else {
        setInviteStatus('Đã phát chuông mời họp lên ERP!');
        window.setTimeout(() => {
          setInviteStatus(null);
          setShowInviteBar(false);
        }, 1800);
      }
    } catch {
      setInviteStatus('Lỗi kết nối khi gửi lời mời.');
    } finally {
      setInviteSending(false);
    }
  };

  const handlePickAttachmentFile = (file: File | null | undefined) => {
    if (!file) return;
    setChatError(null);
    const allowed = new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/msword',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]);
    const mime = (file.type || '').toLowerCase();
    if (!allowed.has(mime)) {
      setChatError('Chỉ hỗ trợ ảnh (PNG/JPG/WEBP/GIF), PDF, TXT, CSV, Word, Excel.');
      return;
    }
    if (file.size > 2_500_000) {
      setChatError('Tệp vượt quá dung lượng tối đa 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl.startsWith(`data:${mime};base64,`)) {
        setChatError('Không thể đọc tệp đính kèm.');
        return;
      }
      setPendingAttachment({
        name: file.name,
        mimeType: mime,
        sizeBytes: file.size,
        dataUrl,
        isImage: mime.startsWith('image/'),
      });
    };
    reader.onerror = () => setChatError('Không thể đọc tệp đính kèm.');
    reader.readAsDataURL(file);
  };

  const handleToggleChatLock = async () => {
    const nextDisabled = !roomMeta?.chatDisabled;
    await sendCollabAction('chat:toggle', 'chat:toggle', { disabled: nextDisabled });
  };

  const handleSendChat = async () => {
    const content = chatInput.trim();
    const attachment = pendingAttachment;
    if (!content && !attachment) return;
    if (roomMeta?.chatDisabled && !isHost) {
      setChatError('Chủ trì đang tạm khóa chat trong phòng họp.');
      return;
    }
    setSendingChat(true);
    setChatError(null);
    const clientMsgId = `mchat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    let delivered = false;

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: 'chat:send', content, attachment, clientMsgId }));
        delivered = true;
        setRoomChatMessages((prev) =>
          prev.some((m) => m.id === clientMsgId)
            ? prev
            : [
                ...prev.slice(-199),
                {
                  id: clientMsgId,
                  roomId,
                  senderPeerId: peerIdRef.current,
                  senderName: currentUserName,
                  senderRole: isHost ? 'Quản lý' : 'Nhân viên',
                  content,
                  attachment: attachment || undefined,
                  createdAt: new Date().toISOString(),
                },
              ]
        );
      } catch {
        delivered = false;
      }
    }

    if (!delivered) {
      const res = await sendCollabAction('chat:send', 'chat:send', {
        content,
        attachment,
        clientMsgId,
      });
      if (res && res.ok) {
        delivered = true;
      } else if (res && res.status === 403) {
        const err = await res.json().catch(() => ({}));
        setChatError(String(err?.error || 'Chủ trì đang tạm khóa chat trong phòng họp.'));
        setSendingChat(false);
        return;
      }
    }

    // Persist text / attachment notice to ERP Discuss history (keep JSON small for Discuss store)
    const discussText = attachment
      ? `${content ? `${content}\n` : ''}[Tệp đính kèm trong họp: ${attachment.name} (${Math.max(1, Math.round(attachment.sizeBytes / 1024))} KB)]`
      : content;
    const persisted = await onSendChannelMessage(
      discussText,
      `HOP-${roomId.slice(-6).toUpperCase()}`
    ).catch(() => false);

    if (delivered || persisted) {
      setChatInput('');
      setPendingAttachment(null);
    } else {
      setChatError('Không thể gửi tin nhắn. Vui lòng kiểm tra kết nối và thử lại.');
    }
    setSendingChat(false);
  };

  const handleSaveMinutes = async () => {
    if (!minutesDraft.trim() && !aiSummary.trim()) return;
    setSavingMinutes(true);
    const attendeeNames =
      attendanceList.length > 0
        ? attendanceList.map((a) => `${a.name} (${Math.max(1, Math.round(a.totalDurationSec / 60))}p)`).join(', ')
        : allTiles.map((t) => t.name).join(', ');
    const blocks = [
      `[BIÊN BẢN CUỘC HỌP ${roomName}] [Mã phòng: ${roomId}]`,
      `Thời lượng: ${formattedTime} · Điểm danh: ${attendeeNames}`,
      aiSummary.trim() ? `\nTóm tắt AI:\n${aiSummary.trim()}` : '',
      aiDecisions.length > 0 ? `\nQuyết định chính:\n${aiDecisions.map((d) => `- ${d}`).join('\n')}` : '',
      minutesDraft.trim() ? `\nGhi chú chi tiết:\n${minutesDraft.trim()}` : '',
    ].filter(Boolean);
    const ok = await onSendChannelMessage(blocks.join('\n'), 'BIEN-BAN-HOP');
    if (ok) {
      setMinutesDraft('');
      setMinutesSavedOk(true);
      window.setTimeout(() => setMinutesSavedOk(false), 2600);
    }
    setSavingMinutes(false);
  };

  const handleAiSummarize = async () => {
    setAiSummarizing(true);
    setAiError(null);
    setActionsCommittedMsg(null);
    try {
      const res = await memberAuthFetch('/api/erp/discuss/meetings/ai-summarize', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          roomId,
          roomName,
          notes: minutesDraft.trim(),
          transcript: transcriptEntries.slice(-80).map((t) => ({
            speakerName: t.speakerName,
            text: t.text,
          })),
          chatMessages: mergedChatMessages.slice(-30).map((m) => ({
            senderName: m.senderName,
            content: m.content,
          })),
          attendees:
            attendanceList.length > 0
              ? attendanceList.map((a) => a.name)
              : allTiles.map((t) => t.name),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(String(data?.error || 'Không thể tóm tắt biên bản bằng AI.'));
        return;
      }
      setAiSummary(String(data?.summary || ''));
      setAiDecisions(Array.isArray(data?.decisions) ? data.decisions : []);
      const list = Array.isArray(data?.actionItems) ? data.actionItems : [];
      setAiActions(
        list.map((a: { title?: string; assigneeName?: string; dueDate?: string; priority?: string }, idx: number) => ({
          id: `ai_act_${idx}_${Date.now()}`,
          title: String(a.title || ''),
          assigneeName: String(a.assigneeName || currentUserName),
          dueDate: String(a.dueDate || new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10)),
          priority: a.priority === 'high' || a.priority === 'low' ? a.priority : 'medium',
          selected: true,
        }))
      );
    } catch {
      setAiError('Không thể kết nối máy chủ để chạy tóm tắt AI.');
    } finally {
      setAiSummarizing(false);
    }
  };

  const handleCommitActionsToErp = async () => {
    const chosen = aiActions.filter((a) => a.selected && a.title.trim());
    if (chosen.length === 0) return;
    setCommittingActions(true);
    setAiError(null);
    try {
      const res = await memberAuthFetch('/api/erp/discuss/meetings/commit-actions', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          roomId,
          roomName,
          items: chosen.map((a) => ({
            title: a.title.trim(),
            assigneeName: a.assigneeName.trim() || currentUserName,
            dueDate: a.dueDate,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(String(data?.error || 'Không thể lưu đầu việc vào ERP.'));
        return;
      }
      setActionsCommittedMsg(`Đã chuyển ${data.count || chosen.length} đầu việc vào danh sách Công việc ERP!`);
      onRefreshMessages?.();
    } catch {
      setAiError('Lỗi kết nối khi lưu đầu việc vào ERP.');
    } finally {
      setCommittingActions(false);
    }
  };

  const handleDownloadMinutes = () => {
    const attendeeNames = allTiles.map((t) => t.name).join(', ');
    const body = [
      `BIÊN BẢN CUỘC HỌP: ${roomName}`,
      `Mã phòng: ${roomId}`,
      `Ngày: ${new Date().toLocaleString('vi-VN')}`,
      `Thời lượng: ${formattedTime}`,
      `Thành viên tham dự: ${attendeeNames}`,
      '--------------------------------------------------',
      aiSummary.trim() ? `TÓM TẮT AI:\n${aiSummary.trim()}\n` : '',
      aiDecisions.length > 0 ? `QUYẾT ĐỊNH CHÍNH:\n${aiDecisions.map((d) => `- ${d}`).join('\n')}\n` : '',
      minutesDraft.trim() || '(Chưa có nội dung ghi chú)',
    ]
      .filter(Boolean)
      .join('\n');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bien-ban-${roomId.toLowerCase()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- Host Controls (incl. Waiting Room & Breakout Rooms) ---
  const isHost = !roomMeta?.hostPeerId || roomMeta.hostPeerId === peerIdRef.current;

  const handleToggleLockRoom = () => {
    const next = !roomMeta?.locked;
    sendCollabAction('host:lock-room', 'lock-room', { locked: next });
  };

  const handleToggleWaitingRoom = () => {
    const next = !roomMeta?.waitingRoomEnabled;
    sendCollabAction('waiting:toggle', 'waiting:toggle', { enabled: next });
  };

  const handleAdmitWaiter = (targetPeerId: string) => {
    sendCollabAction('waiting:admit', 'waiting:admit', { targetPeerId });
  };

  const handleDenyWaiter = (targetPeerId: string) => {
    sendCollabAction('waiting:deny', 'waiting:deny', { targetPeerId });
  };

  const handleCreateBreakoutRooms = () => {
    sendCollabAction('breakout:create', 'breakout:create', {
      count: breakoutCountDraft,
      autoAssign: true,
    });
  };

  const handleMoveBreakout = (targetPeerId: string, breakoutRoomId: string) => {
    sendCollabAction('breakout:move', 'breakout:move', { targetPeerId, breakoutRoomId });
  };

  const handleBroadcastBreakout = () => {
    const txt = breakoutBroadcastText.trim();
    if (!txt) return;
    sendCollabAction('breakout:broadcast', 'breakout:broadcast', { text: txt });
    setBreakoutBroadcastText('');
  };

  const handleCloseBreakoutRooms = () => {
    sendCollabAction('breakout:close', 'breakout:close');
  };

  const handleMuteAll = () => {
    sendCollabAction('host:mute-all', 'mute-all');
  };

  const handleLowerAllHands = () => {
    setHandRaised(false);
    sendCollabAction('host:lower-all-hands', 'lower-all-hands');
  };

  // --- Local Recording (MediaRecorder -> auto download .webm) ---
  const handleToggleRecording = () => {
    if (isRecording) {
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      setMediaNotice('Trình duyệt hiện tại không hỗ trợ ghi hình cuộc họp cục bộ.');
      return;
    }

    const recStream = new MediaStream();
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    const videoTrack =
      screenStreamRef.current?.getVideoTracks()[0] ||
      localStreamRef.current?.getVideoTracks()[0];
    if (audioTrack && audioTrack.readyState === 'live') recStream.addTrack(audioTrack);
    if (videoTrack && videoTrack.readyState === 'live') recStream.addTrack(videoTrack);

    if (recStream.getTracks().length === 0) {
      setMediaNotice('Vui lòng bật Micro, Camera hoặc Chia sẻ màn hình trước khi ghi hình.');
      return;
    }

    const candidates =
      recStream.getVideoTracks().length > 0
        ? ['video/webm;codecs=vp8,opus', 'video/webm']
        : ['audio/webm;codecs=opus', 'audio/webm'];
    const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m));

    try {
      const recorder = mimeType
        ? new MediaRecorder(recStream, { mimeType })
        : new MediaRecorder(recStream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          recordedChunksRef.current.push(evt.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: mimeType || 'video/webm',
        });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `roar-meet-${roomId.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.webm`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
        recordedChunksRef.current = [];
        setRecordSec(0);
      };
      recorder.start(1000);
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      setRecordSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
      setMediaNotice(null);
    } catch {
      setMediaNotice('Không thể bắt đầu ghi hình trên trình duyệt này.');
    }
  };

  // --- Live Polls ---
  const handleCreatePoll = async () => {
    const q = pollQuestion.trim();
    const opts = pollOptionsDraft.map((o) => o.trim()).filter(Boolean);
    if (!q || opts.length < 2) return;
    await sendCollabAction('poll:create', 'poll:create', { question: q, options: opts });
    setPollQuestion('');
    setPollOptionsDraft(['', '']);
  };

  const handleVotePoll = (pollId: string, optionId: string) => {
    setMyVotes((prev) => ({ ...prev, [pollId]: optionId }));
    sendCollabAction('poll:vote', 'poll:vote', { pollId, optionId });
  };

  const handleClosePoll = (pollId: string) => {
    sendCollabAction('poll:close', 'poll:close', { pollId });
  };

  // --- Collaborative Whiteboard Canvas ---
  const redrawWhiteboard = useCallback((strokes: MeetWhiteboardStroke[]) => {
    const canvas = wbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    for (const stroke of strokes) {
      if (!stroke.points.length) continue;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * w, stroke.points[i].y * h);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x * w + 0.5, stroke.points[0].y * h + 0.5);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  useEffect(() => {
    if (sideTab === 'whiteboard') {
      redrawWhiteboard(wbStrokes);
    }
  }, [sideTab, wbStrokes, redrawWhiteboard]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = wbCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1))),
    };
  };

  const handleWbPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const stroke: MeetWhiteboardStroke = {
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      color: wbColor,
      width: wbWidth,
      points: [pt],
      author: currentUserName,
    };
    wbDrawingRef.current = { active: true, stroke };
    e.currentTarget.setPointerCapture(e.pointerId);
    redrawWhiteboard([...wbStrokes, stroke]);
  };

  const handleWbPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!wbDrawingRef.current.active || !wbDrawingRef.current.stroke) return;
    const pt = getCanvasPoint(e);
    wbDrawingRef.current.stroke.points.push(pt);
    redrawWhiteboard([...wbStrokes, wbDrawingRef.current.stroke]);
  };

  const handleWbPointerUp = () => {
    if (!wbDrawingRef.current.active || !wbDrawingRef.current.stroke) return;
    const finalStroke = wbDrawingRef.current.stroke;
    wbDrawingRef.current = { active: false, stroke: null };
    setWbStrokes((prev) =>
      prev.some((s) => s.id === finalStroke.id) ? prev : [...prev.slice(-249), finalStroke]
    );
    sendCollabAction('wb:stroke', 'wb:stroke', { stroke: finalStroke });
  };

  const handleWbClear = () => {
    setWbStrokes([]);
    sendCollabAction('wb:clear', 'wb:clear');
  };

  const handleWbExport = () => {
    const canvas = wbCanvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `bang-trang-${roomId.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // --- Keyboard shortcuts: M (mic), V (cam), H (hand) ---
  shortcutHandlersRef.current = {
    toggleMic: () => {
      void handleToggleMic();
    },
    toggleCam: () => {
      void handleToggleCam();
    },
    toggleHand: () => {
      handleToggleHand();
    },
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'm') {
        e.preventDefault();
        shortcutHandlersRef.current.toggleMic();
      } else if (k === 'v') {
        e.preventDefault();
        shortcutHandlersRef.current.toggleCam();
      } else if (k === 'h') {
        e.preventDefault();
        shortcutHandlersRef.current.toggleHand();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const formattedTime = useMemo(() => {
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [elapsedSec]);

  const formattedRecTime = useMemo(() => {
    const mm = String(Math.floor(recordSec / 60)).padStart(2, '0');
    const ss = String(recordSec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [recordSec]);

  const myBreakoutRoomId = useMemo(
    () => participants.find((p) => p.peerId === peerIdRef.current)?.breakoutRoomId || '',
    [participants]
  );

  const myBreakoutName = useMemo(() => {
    if (!myBreakoutRoomId) return 'Phòng chính';
    return roomMeta?.breakoutRooms?.find((b) => b.id === myBreakoutRoomId)?.name || 'Phòng nhóm';
  }, [myBreakoutRoomId, roomMeta?.breakoutRooms]);

  const remoteParticipants = useMemo(
    () =>
      participants.filter(
        (p) => p.peerId !== peerIdRef.current && (p.breakoutRoomId || '') === myBreakoutRoomId
      ),
    [myBreakoutRoomId, participants]
  );

  const allTiles = useMemo(
    () => [
      {
        peerId: peerIdRef.current,
        name: currentUserName,
        role: 'Đang phát từ thiết bị này',
        micOn,
        camOn,
        screenSharing,
        handRaised,
        isSpeaking: localSpeaking,
        stream: localStream,
        isLocal: true,
      },
      ...remoteParticipants.map((p) => ({
        peerId: p.peerId,
        name: p.name,
        role: p.role,
        micOn: p.micOn,
        camOn: p.camOn,
        screenSharing: p.screenSharing,
        handRaised: p.handRaised,
        isSpeaking: false,
        stream: remoteStreams[p.peerId] || null,
        isLocal: false,
      })),
    ],
    [
      camOn,
      currentUserName,
      handRaised,
      localSpeaking,
      localStream,
      micOn,
      remoteParticipants,
      remoteStreams,
      screenSharing,
    ]
  );

  const totalPeople = allTiles.length;
  const totalRoomPeople = Math.max(participants.length, totalPeople);
  const pinnedTile = pinnedPeerId ? allTiles.find((t) => t.peerId === pinnedPeerId) || null : null;

  // --- Access Denied (RBAC / Locked Room / Rejected) ---
  if (accessDeniedMsg) {
    return createPortal(
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/95 p-4 text-slate-100">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-rose-500/40 bg-slate-900 p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-white">Không thể vào phòng họp</h3>
          <p className="text-xs leading-relaxed text-slate-300">{accessDeniedMsg}</p>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-100 px-5 text-xs font-semibold text-slate-900 hover:bg-white"
          >
            Quay lại Thảo luận ERP
          </button>
        </div>
      </div>,
      document.body
    );
  }

  // --- Waiting Room Screen ---
  if (inWaitingRoom) {
    return createPortal(
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-gradient-to-br from-[#041810] via-slate-950 to-slate-900 p-4 text-slate-100">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#C6A667]/40 bg-slate-900/95 p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#00552B] text-[#C6A667]">
            <Clock className="h-6 w-6 animate-pulse" />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C6A667]">
              Phòng chờ ROAR Meet
            </div>
            <h3 className="mt-1 text-base font-bold text-white">{roomName}</h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            Yêu cầu tham gia của bạn ({currentUserName}) đã được gửi tới người chủ trì. Hệ thống sẽ tự đưa bạn vào phòng họp ngay khi được duyệt.
          </p>
          <button
            type="button"
            onClick={onLeave}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 text-xs font-semibold text-slate-100 hover:bg-slate-700"
          >
            <PhoneOff className="h-3.5 w-3.5 text-rose-400" />
            Rời phòng chờ
          </button>
        </div>
      </div>,
      document.body
    );
  }

  // --- Minimized PiP Floating Bar ---
  if (minimized) {
    return createPortal(
      <div className="fixed bottom-4 right-4 z-[120] flex w-80 items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-slate-100 shadow-2xl">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{roomName}</div>
          <div className="font-mono-num text-[11px] text-emerald-400 tabular-nums">
            {isRecording ? `REC ${formattedRecTime} · ` : ''}Đang họp · {totalPeople} người ·{' '}
            {formattedTime}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              micOn ? 'bg-slate-800 text-slate-100' : 'bg-rose-600 text-white'
            }`}
            title={micOn ? 'Tắt Micro (M)' : 'Bật Micro (M)'}
          >
            {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-100 hover:bg-slate-700"
            title="Mở rộng phòng họp"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white hover:bg-rose-700"
            title="Rời cuộc họp"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex flex-col bg-slate-950 text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label={`Phòng họp trực tuyến ${roomName}`}
    >
      {/* Top Meeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#041810] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C6A667]/40 bg-[#00552B] text-[#C6A667]">
            <Video className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-white">{roomName}</h2>
              <span className="font-mono-num text-xs text-emerald-400 tabular-nums">
                {formattedTime}
              </span>
              {isRecording && (
                <span className="inline-flex items-center gap-1 rounded-md bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  REC {formattedRecTime}
                </span>
              )}
              {roomMeta?.locked && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/70 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  <Lock className="h-2.5 w-2.5" />
                  Đã khóa phòng
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              {transportLabel} · {turnReady ? 'STUN + TURN Relay' : 'STUN'} · {totalRoomPeople} thành viên
              {roomMeta?.breakoutRooms && roomMeta.breakoutRooms.length > 0 ? ` · Đang ở: ${myBreakoutName}` : ''}
              {' · '}Phím tắt: M mic · V cam · H giơ tay
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleLowBandwidth}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
              lowBandwidth
                ? 'border-amber-500/60 bg-amber-950/70 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
            title="Chế độ tiết kiệm mạng (chỉ nghe, hạ băng thông video)"
          >
            <Wifi className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{lowBandwidth ? 'Chỉ nghe' : 'Mạng chuẩn'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInviteBar((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C6A667]/50 bg-[#003D25] px-2.5 text-xs font-medium text-[#C6A667] hover:bg-[#004D29]"
            title="Gửi chuông mời họp / @mention tới ERP"
          >
            <Bell className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mời khẩn</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={handleToggleLockRoom}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                roomMeta?.locked
                  ? 'border-amber-500/60 bg-amber-950/70 text-amber-200 hover:bg-amber-900/70'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
              title={roomMeta?.locked ? 'Mở khóa phòng họp' : 'Khóa phòng họp'}
            >
              {roomMeta?.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{roomMeta?.locked ? 'Mở khóa' : 'Khóa phòng'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Đã sao chép
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sao chép link mời</span>
              </>
            )}
          </button>

          {pinnedTile && (
            <button
              type="button"
              onClick={() => setPinnedPeerId(null)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dạng lưới</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            title="Thu nhỏ để xem nghiệp vụ khác"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showInviteBar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#C6A667]/30 bg-[#052317] px-4 py-2 text-xs">
          <Bell className="h-3.5 w-3.5 shrink-0 text-[#C6A667]" />
          <input
            type="text"
            value={inviteTarget}
            onChange={(e) => setInviteTarget(e.target.value)}
            placeholder="@tên hoặc bộ phận..."
            className="h-8 w-44 rounded-lg border border-emerald-800 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500"
          />
          <input
            type="text"
            value={inviteNote}
            onChange={(e) => setInviteNote(e.target.value)}
            placeholder="Nội dung gọi họp..."
            className="h-8 flex-1 min-w-[160px] rounded-lg border border-emerald-800 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="button"
            disabled={inviteSending}
            onClick={handleSendUrgentInvite}
            className="h-8 rounded-lg bg-[#C6A667] px-3 text-xs font-bold text-[#111111] hover:bg-[#d4b67a] disabled:opacity-50"
          >
            {inviteSending ? 'Đang gửi...' : 'Phát chuông mời'}
          </button>
          {inviteStatus && <span className="text-[11px] text-emerald-300">{inviteStatus}</span>}
          <button
            type="button"
            onClick={() => setShowInviteBar(false)}
            className="ml-auto rounded p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {(captionsActive || interimCaption) && (
        <div className="border-b border-emerald-900/60 bg-slate-950/90 px-4 py-1.5 text-center text-xs text-slate-100">
          <span className="mr-2 font-semibold text-[#C6A667]">[Phụ đề vi-VN]</span>
          <span>
            {interimCaption ||
              transcriptEntries[transcriptEntries.length - 1]?.text ||
              'Đang lắng nghe giọng nói tiếng Việt...'}
          </span>
        </div>
      )}

      {mediaNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-900/60 bg-amber-950/60 px-4 py-2 text-xs text-amber-200">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={() => handleSwitchDevices(selectedMicId, selectedCamId)}
            className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-900/50 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-900"
          >
            <RefreshCw className="h-3 w-3" />
            Thử bật lại thiết bị
          </button>
        </div>
      )}

      {/* Main Stage + Optional Side Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {reactions.length > 0 && (
          <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex flex-col gap-1.5">
            {reactions.map((rx) => (
              <div
                key={rx.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs text-white"
              >
                <span className="text-base">{rx.emoji}</span>
                <span>{rx.name}</span>
              </div>
            ))}
          </div>
        )}

        {/* Video Grid / Spotlight */}
        <div className="flex-1 overflow-y-auto p-4">
          {pinnedTile ? (
            <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-4">
              <div className="lg:col-span-3 min-h-[320px]">
                <VideoStreamTile
                  stream={pinnedTile.stream}
                  muted={pinnedTile.isLocal}
                  mirror={pinnedTile.isLocal}
                  name={pinnedTile.name}
                  role={pinnedTile.role}
                  micOn={pinnedTile.micOn}
                  camOn={pinnedTile.camOn}
                  screenSharing={pinnedTile.screenSharing}
                  handRaised={pinnedTile.handRaised}
                  isSpeaking={pinnedTile.isSpeaking}
                  isLocal={pinnedTile.isLocal}
                  bgFilter={pinnedTile.isLocal ? bgFilter : 'none'}
                  isPinned
                  onPin={() => setPinnedPeerId(null)}
                />
              </div>
              <div className="flex flex-col gap-3 overflow-y-auto">
                {allTiles
                  .filter((t) => t.peerId !== pinnedTile.peerId)
                  .map((t) => (
                    <div key={t.peerId} className="h-44 shrink-0">
                      <VideoStreamTile
                        stream={t.stream}
                        muted={t.isLocal}
                        mirror={t.isLocal}
                        name={t.name}
                        role={t.role}
                        micOn={t.micOn}
                        camOn={t.camOn}
                        screenSharing={t.screenSharing}
                        handRaised={t.handRaised}
                        isSpeaking={t.isSpeaking}
                        isLocal={t.isLocal}
                        bgFilter={t.isLocal ? bgFilter : 'none'}
                        onPin={() => setPinnedPeerId(t.peerId)}
                      />
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div
              className={`grid h-full gap-3 ${
                totalPeople === 1
                  ? 'mx-auto max-w-3xl grid-cols-1'
                  : totalPeople === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : totalPeople <= 4
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {allTiles.map((t) => (
                <VideoStreamTile
                  key={t.peerId}
                  stream={t.stream}
                  muted={t.isLocal}
                  mirror={t.isLocal}
                  name={t.name}
                  role={t.role}
                  micOn={t.micOn}
                  camOn={t.camOn}
                  screenSharing={t.screenSharing}
                  handRaised={t.handRaised}
                  isSpeaking={t.isSpeaking}
                  isLocal={t.isLocal}
                  bgFilter={t.isLocal ? bgFilter : 'none'}
                  onPin={() => setPinnedPeerId(t.peerId)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Side Panel (Chat / Participants / Polls / Whiteboard / Minutes / Devices) */}
        {sideTab !== 'none' && (
          <aside
            className={`flex shrink-0 flex-col border-l border-slate-800 bg-slate-900 ${
              sideTab === 'whiteboard' ? 'w-[420px] max-w-[92vw]' : 'w-80 max-w-[90vw]'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
              <div className="text-xs font-semibold text-white">
                {sideTab === 'chat'
                  ? `Trò chuyện kênh (${channelMessages.length})`
                  : sideTab === 'people'
                    ? `Thành viên (${totalRoomPeople})${waitingList.length > 0 ? ` · Chờ: ${waitingList.length}` : ''}`
                    : sideTab === 'breakout'
                      ? 'Chia nhóm nhỏ (Breakout)'
                      : sideTab === 'polls'
                        ? `Bình chọn trực tiếp (${polls.length})`
                        : sideTab === 'whiteboard'
                          ? 'Bảng trắng cộng tác'
                          : sideTab === 'minutes'
                            ? 'Biên bản AI & Giao việc ERP'
                            : 'Thiết bị & Hiệu ứng hình ảnh'}
              </div>
              <button
                type="button"
                onClick={() => setSideTab('none')}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {sideTab === 'chat' && (
              <div
                className={`flex flex-1 flex-col overflow-hidden ${chatDragOver ? 'ring-2 ring-inset ring-[#C6A667]' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setChatDragOver(true);
                }}
                onDragLeave={() => setChatDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setChatDragOver(false);
                  const f = e.dataTransfer?.files?.[0];
                  if (f) handlePickAttachmentFile(f);
                }}
              >
                {isHost && (
                  <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px]">
                    <span className="text-slate-400">
                      {roomMeta?.chatDisabled ? 'Đang khóa chat (chỉ chủ trì)' : 'Mọi thành viên đều chat được'}
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleChatLock}
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        roomMeta?.chatDisabled
                          ? 'border-emerald-700 bg-emerald-950 text-emerald-300 hover:bg-emerald-900'
                          : 'border-amber-700/70 bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
                      }`}
                    >
                      {roomMeta?.chatDisabled ? 'Mở chat' : 'Khóa chat'}
                    </button>
                  </div>
                )}
                <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
                  {mergedChatMessages.length === 0 ? (
                    <div className="py-8 text-center text-slate-400">
                      Tin nhắn &amp; tệp đính kèm (kéo-thả ảnh, PDF, Excel, Word ≤ 2.5MB) được đồng bộ tức thì cho mọi người trong phòng.
                    </div>
                  ) : (
                    mergedChatMessages.map((m) => (
                      <div key={m.id} className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-100">{m.senderName}</span>
                          <span className="font-mono-num text-[10px] text-slate-500">
                            {new Date(m.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        {m.content && (
                          <p className="mt-1 whitespace-pre-wrap text-slate-300">{m.content}</p>
                        )}
                        {m.attachment && (
                          <div className="mt-2">
                            {m.attachment.isImage ? (
                              <a
                                href={m.attachment.dataUrl}
                                download={m.attachment.name}
                                className="block overflow-hidden rounded border border-slate-700"
                              >
                                <img
                                  src={m.attachment.dataUrl}
                                  alt={m.attachment.name}
                                  className="max-h-40 w-full object-cover"
                                />
                              </a>
                            ) : (
                              <a
                                href={m.attachment.dataUrl}
                                download={m.attachment.name}
                                className="inline-flex max-w-full items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-emerald-300 hover:bg-slate-800"
                              >
                                <Download className="h-3 w-3 shrink-0" />
                                <span className="truncate">{m.attachment.name}</span>
                                <span className="shrink-0 text-[10px] text-slate-400">
                                  ({Math.max(1, Math.round(m.attachment.sizeBytes / 1024))} KB)
                                </span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  <div ref={chatEndRef} />
                </div>
                <div className="space-y-1.5 border-t border-slate-800 p-2.5">
                  {chatError && (
                    <div className="rounded border border-rose-800/80 bg-rose-950/70 px-2.5 py-1.5 text-[11px] text-rose-200">
                      {chatError}
                    </div>
                  )}
                  {pendingAttachment && (
                    <div className="flex items-center justify-between gap-2 rounded border border-[#C6A667]/40 bg-slate-950 px-2 py-1 text-[11px] text-[#C6A667]">
                      <span className="truncate">
                        {pendingAttachment.name} ({Math.max(1, Math.round(pendingAttachment.sizeBytes / 1024))} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  {roomMeta?.chatDisabled && !isHost ? (
                    <div className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 text-center text-[11px] text-slate-400">
                      Chủ trì đang tạm khóa tính năng chat trong phòng họp này.
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
                        className="hidden"
                        onChange={(e) => {
                          handlePickAttachmentFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                        title="Đính kèm ảnh / PDF / Excel / Word (≤ 2.5MB)"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => {
                          setChatInput(e.target.value);
                          if (chatError) setChatError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (chatInput.trim() || pendingAttachment)) {
                            e.preventDefault();
                            handleSendChat();
                          }
                        }}
                        placeholder="Nhắn tin hoặc kéo-thả tệp..."
                        className="h-8.5 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={sendingChat || (!chatInput.trim() && !pendingAttachment)}
                        onClick={handleSendChat}
                        className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-900 disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {sideTab === 'people' && (
              <div className="flex flex-1 flex-col overflow-hidden">
                {isHost && (
                  <div className="space-y-2 border-b border-slate-800 bg-slate-950/60 p-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={handleMuteAll}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <VolumeX className="h-3 w-3 text-rose-400" />
                        Tắt mic tất cả
                      </button>
                      <button
                        type="button"
                        onClick={handleLowerAllHands}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <Hand className="h-3 w-3 text-amber-400" />
                        Hạ tất cả tay
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleWaitingRoom}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium ${
                        roomMeta?.waitingRoomEnabled
                          ? 'border-[#C6A667]/60 bg-[#003D25] text-[#C6A667]'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {roomMeta?.waitingRoomEnabled ? 'Phòng chờ duyệt: ĐANG BẬT' : 'Bật phòng chờ duyệt (Waiting Room)'}
                    </button>
                  </div>
                )}

                {isHost && waitingList.length > 0 && (
                  <div className="space-y-1.5 border-b border-amber-500/30 bg-amber-950/30 p-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-amber-300">
                        Đang chờ duyệt ({waitingList.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdmitWaiter('all')}
                        className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Duyệt tất cả
                      </button>
                    </div>
                    {waitingList.map((w) => (
                      <div key={w.peerId} className="flex items-center justify-between gap-2 rounded bg-slate-900/80 px-2 py-1.5">
                        <span className="truncate text-[11px] text-white">{w.name}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleAdmitWaiter(w.peerId)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded bg-emerald-600 text-white hover:bg-emerald-500"
                            title="Cho vào phòng"
                          >
                            <UserCheck className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDenyWaiter(w.peerId)}
                            className="inline-flex h-6 w-6 items-center justify-center rounded bg-rose-600 text-white hover:bg-rose-500"
                            title="Từ chối"
                          >
                            <UserX className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex-1 divide-y divide-slate-800 overflow-y-auto p-3 text-xs">
                  {participants.map((p) => {
                    const isSelf = p.peerId === peerIdRef.current;
                    const boName = p.breakoutRoomId
                      ? roomMeta?.breakoutRooms?.find((b) => b.id === p.breakoutRoomId)?.name || 'Nhóm'
                      : '';
                    return (
                      <div key={p.peerId} className="flex items-center justify-between py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-100">
                            {p.name} {isSelf ? '(Bạn)' : ''}
                            {roomMeta?.hostPeerId === p.peerId ? ' · Chủ trì' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {boName ? `${boName} · ` : ''}
                            {p.handRaised ? 'Đang giơ tay · ' : ''}
                            {p.screenSharing ? 'Đang chia sẻ màn hình' : p.role}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          {p.micOn ? (
                            <Mic className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <MicOff className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          {p.camOn ? (
                            <Video className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <VideoOff className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {participants.length === 0 &&
                    allTiles.map((t) => (
                      <div key={t.peerId} className="flex items-center justify-between py-2.5">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-100">
                            {t.name} (Bạn)
                          </div>
                          <div className="text-[11px] text-slate-400">{t.role}</div>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          {t.micOn ? (
                            <Mic className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <MicOff className="h-3.5 w-3.5 text-rose-400" />
                          )}
                        </div>
                      </div>
                    ))}
                </div>
                <div className="border-t border-slate-800 bg-slate-950/80 p-2.5 text-xs">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#C6A667]">
                      Điểm danh tự động ({attendanceList.length || allTiles.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleExportAttendanceCsv}
                      className="inline-flex items-center gap-1 rounded border border-emerald-700 bg-emerald-950 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-900"
                    >
                      <Download className="h-3 w-3" />
                      Xuất CSV
                    </button>
                  </div>
                  {attendanceList.length > 0 && (
                    <div className="max-h-28 space-y-1 overflow-y-auto text-[10px] text-slate-300">
                      {attendanceList.map((a) => (
                        <div key={a.key} className="flex items-center justify-between gap-2 rounded bg-slate-900 px-2 py-1">
                          <span className="truncate">
                            {a.name} ·{' '}
                            <span className={a.isPresent ? 'text-emerald-400' : 'text-slate-500'}>
                              {a.isPresent ? 'Đang họp' : 'Đã rời'}
                            </span>
                          </span>
                          <span className="font-mono-num shrink-0 text-slate-400">
                            {Math.max(1, Math.round(a.totalDurationSec / 60))}p
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <label className="mt-2 flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-400">
                    <input
                      type="checkbox"
                      checked={shareSystemAudio}
                      onChange={(e) => setShareSystemAudio(e.target.checked)}
                    />
                    Chia sẻ màn hình kèm âm thanh tab/hệ thống
                  </label>
                </div>
              </div>
            )}

            {sideTab === 'breakout' && (
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 text-[11px] text-slate-300">
                  Vị trí hiện tại: <strong className="text-[#C6A667]">{myBreakoutName}</strong>
                </div>

                {(!roomMeta?.breakoutRooms || roomMeta.breakoutRooms.length === 0) ? (
                  isHost ? (
                    <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <div className="text-[11px] font-semibold text-white">
                        Chia nhóm thảo luận nhỏ (Breakout Rooms)
                      </div>
                      <label className="block text-[11px] text-slate-400">
                        Số lượng phòng nhóm (2–6)
                      </label>
                      <select
                        value={breakoutCountDraft}
                        onChange={(e) => setBreakoutCountDraft(Number(e.target.value))}
                        className="h-8.5 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-white"
                      >
                        {[2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>
                            {n} nhóm (tự chia đều thành viên)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleCreateBreakoutRooms}
                        className="inline-flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#006935]"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Mở phòng chia nhóm
                      </button>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-slate-400">
                      Chủ trì chưa mở phòng chia nhóm nhỏ nào.
                    </div>
                  )
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2">
                        <span className="font-semibold text-white">Phòng chính</span>
                        {myBreakoutRoomId !== '' && (
                          <button
                            type="button"
                            onClick={() => handleMoveBreakout(peerIdRef.current, '')}
                            className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
                          >
                            Về phòng chính
                          </button>
                        )}
                      </div>

                      {roomMeta.breakoutRooms.map((bo) => {
                        const members = participants.filter((p) => p.breakoutRoomId === bo.id);
                        const isMine = myBreakoutRoomId === bo.id;
                        return (
                          <div
                            key={bo.id}
                            className={`space-y-1.5 rounded-lg border p-2.5 ${
                              isMine
                                ? 'border-[#C6A667]/60 bg-[#003D25]/40'
                                : 'border-slate-800 bg-slate-950'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">
                                {bo.name} ({members.length})
                              </span>
                              {!isMine && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveBreakout(peerIdRef.current, bo.id)}
                                  className="rounded bg-[#00552B] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#006935]"
                                >
                                  Vào nhóm
                                </button>
                              )}
                            </div>
                            {members.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {members.map((m) => (
                                  <span
                                    key={m.peerId}
                                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200"
                                  >
                                    {m.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {isHost && (
                      <div className="space-y-2 border-t border-slate-800 pt-2.5">
                        <div className="text-[11px] font-semibold text-[#C6A667]">
                          Phát thông báo tới mọi nhóm
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={breakoutBroadcastText}
                            onChange={(e) => setBreakoutBroadcastText(e.target.value)}
                            placeholder="VD: Còn 2 phút quay lại phòng chính..."
                            className="h-8 flex-1 rounded-md border border-slate-700 bg-slate-950 px-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={!breakoutBroadcastText.trim()}
                            onClick={handleBroadcastBreakout}
                            className="rounded-md bg-amber-500 px-2.5 text-[11px] font-semibold text-slate-950 disabled:opacity-40"
                          >
                            Gửi
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={handleCloseBreakoutRooms}
                          className="inline-flex h-8.5 w-full items-center justify-center rounded-lg border border-rose-500/50 bg-rose-950/60 text-xs font-semibold text-rose-200 hover:bg-rose-900/70"
                        >
                          Đóng tất cả nhóm &amp; gom về Phòng chính
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {sideTab === 'polls' && (
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 text-xs">
                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                  <div className="text-[11px] font-semibold text-[#C6A667]">Tạo bình chọn nhanh</div>
                  <input
                    type="text"
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Câu hỏi bình chọn..."
                    className="h-8 w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-white placeholder:text-slate-500"
                  />
                  {pollOptionsDraft.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPollOptionsDraft((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        placeholder={`Lựa chọn ${idx + 1}`}
                        className="h-8 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-white placeholder:text-slate-500"
                      />
                      {pollOptionsDraft.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptionsDraft((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="flex h-8 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {pollOptionsDraft.length < 4 ? (
                      <button
                        type="button"
                        onClick={() => setPollOptionsDraft((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                      >
                        <Plus className="h-3 w-3" />
                        Thêm lựa chọn
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={handleCreatePoll}
                      disabled={
                        !pollQuestion.trim() ||
                        pollOptionsDraft.filter((o) => o.trim()).length < 2
                      }
                      className="rounded-md bg-[#00552B] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006935] disabled:opacity-40"
                    >
                      Phát hành
                    </button>
                  </div>
                </div>

                {polls.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">
                    Chưa có bình chọn nào trong cuộc họp.
                  </div>
                ) : (
                  polls.map((poll) => {
                    const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
                    return (
                      <div
                        key={poll.id}
                        className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-semibold text-slate-100">{poll.question}</div>
                          {poll.closed && (
                            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                              Đã đóng
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {poll.options.map((opt) => {
                            const count = opt.voterIds.length;
                            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                            const selected =
                              myVotes[poll.id] === opt.id ||
                              opt.voterIds.includes(peerIdRef.current);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={poll.closed}
                                onClick={() => handleVotePoll(poll.id, opt.id)}
                                className={`relative w-full overflow-hidden rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                                  selected
                                    ? 'border-emerald-500 bg-emerald-950/50'
                                    : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                                } disabled:cursor-default`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 bg-emerald-600/20"
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex items-center justify-between gap-2 text-[11px]">
                                  <span className="truncate text-slate-100">
                                    {selected ? '✓ ' : ''}
                                    {opt.label}
                                  </span>
                                  <span className="font-mono-num shrink-0 text-slate-300">
                                    {count} ({pct}%)
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between pt-0.5 text-[10px] text-slate-400">
                          <span>
                            {poll.createdBy} · {totalVotes} phiếu
                          </span>
                          {isHost && !poll.closed && (
                            <button
                              type="button"
                              onClick={() => handleClosePoll(poll.id)}
                              className="text-amber-300 hover:underline"
                            >
                              Đóng bình chọn
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {sideTab === 'whiteboard' && (
              <div className="flex flex-1 flex-col gap-2.5 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {WB_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setWbColor(hex)}
                        className={`h-5 w-5 rounded-full border-2 ${
                          wbColor === hex ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={`Màu bút ${hex}`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    {WB_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setWbWidth(w)}
                        className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                          wbWidth === w
                            ? 'bg-slate-200 text-slate-900'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative flex-1 overflow-hidden rounded-lg border border-slate-700 bg-white">
                  <canvas
                    ref={wbCanvasRef}
                    width={720}
                    height={560}
                    onPointerDown={handleWbPointerDown}
                    onPointerMove={handleWbPointerMove}
                    onPointerUp={handleWbPointerUp}
                    onPointerCancel={handleWbPointerUp}
                    className="h-full w-full cursor-crosshair touch-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    Nét vẽ đồng bộ trực tiếp ({wbStrokes.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleWbClear}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Xóa bảng
                    </button>
                    <button
                      type="button"
                      onClick={handleWbExport}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#00552B] px-2.5 text-[11px] font-semibold text-white hover:bg-[#006935]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải PNG
                    </button>
                  </div>
                </div>
              </div>
            )}

            {sideTab === 'minutes' && (
              <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3 text-xs">
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Ghi chú quyết định và đầu việc. Bấm <strong className="text-[#C6A667]">Tóm tắt AI &amp; Tách việc</strong> để tự tạo biên bản và đẩy thẳng vào danh sách Công việc ERP.
                </p>
                <textarea
                  rows={6}
                  value={minutesDraft}
                  onChange={(e) => setMinutesDraft(e.target.value)}
                  placeholder={'1. Nội dung chính đã thống nhất:\n- ...\n\n2. Đầu việc phân công & hạn chót:\n- ...'}
                  className="min-h-[120px] rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleCaptions}
                    className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium ${
                      captionsActive
                        ? 'border-emerald-500/70 bg-emerald-950 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Captions className="h-3.5 w-3.5" />
                    {captionsActive ? 'Đang bật phụ đề vi-VN' : 'Bật phụ đề nói (vi-VN)'}
                  </button>
                  {transcriptEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={handleInsertTranscriptToMinutes}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      Chèn ({transcriptEntries.length})
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={
                    aiSummarizing ||
                    (!minutesDraft.trim() &&
                      mergedChatMessages.length === 0 &&
                      transcriptEntries.length === 0)
                  }
                  onClick={handleAiSummarize}
                  className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[#C6A667] px-3 text-xs font-bold text-[#111111] hover:bg-[#d4b67a] disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {aiSummarizing ? 'Đang phân tích biên bản...' : 'Tóm tắt AI & Tách việc'}
                </button>

                {aiError && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-950/60 p-2 text-[11px] text-rose-200">
                    {aiError}
                  </div>
                )}

                {aiSummary && (
                  <div className="space-y-2 rounded-lg border border-[#C6A667]/40 bg-slate-950 p-2.5">
                    <div className="text-[11px] font-semibold text-[#C6A667]">Tóm tắt AI</div>
                    <p className="text-[11px] leading-relaxed text-slate-200">{aiSummary}</p>
                    {aiDecisions.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                        {aiDecisions.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    )}
                    {aiActions.length > 0 && (
                      <div className="space-y-1.5 border-t border-slate-800 pt-2">
                        <div className="text-[11px] font-semibold text-emerald-300">
                          Đầu việc trích xuất ({aiActions.filter((a) => a.selected).length}/{aiActions.length})
                        </div>
                        {aiActions.map((item) => (
                          <div key={item.id} className="space-y-1 rounded border border-slate-800 bg-slate-900 p-2">
                            <label className="flex items-start gap-1.5 text-[11px] text-white">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                onChange={(e) =>
                                  setAiActions((prev) =>
                                    prev.map((a) =>
                                      a.id === item.id ? { ...a, selected: e.target.checked } : a
                                    )
                                  )
                                }
                                className="mt-0.5"
                              />
                              <span className="flex-1 leading-snug">{item.title}</span>
                            </label>
                            <div className="flex gap-1 pl-4">
                              <input
                                type="text"
                                value={item.assigneeName}
                                onChange={(e) =>
                                  setAiActions((prev) =>
                                    prev.map((a) =>
                                      a.id === item.id ? { ...a, assigneeName: e.target.value } : a
                                    )
                                  )
                                }
                                placeholder="Phụ trách"
                                className="h-6 flex-1 min-w-0 rounded border border-slate-700 bg-slate-950 px-1.5 text-[10px] text-slate-200"
                              />
                              <input
                                type="date"
                                value={item.dueDate}
                                onChange={(e) =>
                                  setAiActions((prev) =>
                                    prev.map((a) =>
                                      a.id === item.id ? { ...a, dueDate: e.target.value } : a
                                    )
                                  )
                                }
                                className="h-6 rounded border border-slate-700 bg-slate-950 px-1 text-[10px] text-slate-200"
                              />
                            </div>
                          </div>
                        ))}
                        <button
                          type="button"
                          disabled={committingActions || aiActions.filter((a) => a.selected).length === 0}
                          onClick={handleCommitActionsToErp}
                          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-[#00552B] text-[11px] font-semibold text-white hover:bg-[#006935] disabled:opacity-45"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {committingActions
                            ? 'Đang chuyển...'
                            : `Chuyển ${aiActions.filter((a) => a.selected).length} việc vào ERP`}
                        </button>
                      </div>
                    )}
                    {actionsCommittedMsg && (
                      <div className="text-[11px] font-medium text-emerald-400">
                        {actionsCommittedMsg}
                      </div>
                    )}
                  </div>
                )}

                {minutesSavedOk && (
                  <div className="text-[11px] font-medium text-emerald-400">
                    Đã lưu biên bản cuộc họp vào kênh Thảo luận.
                  </div>
                )}
                <div className="mt-auto flex gap-2">
                  <button
                    type="button"
                    disabled={savingMinutes || (!minutesDraft.trim() && !aiSummary.trim())}
                    onClick={handleSaveMinutes}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {savingMinutes ? 'Đang lưu...' : 'Lưu vào Kênh'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMinutes}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-100 hover:bg-slate-700"
                    title="Tải biên bản về máy (.txt)"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .txt
                  </button>
                </div>
              </div>
            )}

            {sideTab === 'devices' && (
              <div className="flex-1 space-y-4 overflow-y-auto p-3.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Micro đầu vào
                  </label>
                  <select
                    value={selectedMicId}
                    onChange={(e) => handleSwitchDevices(e.target.value, selectedCamId)}
                    className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white"
                  >
                    {audioInputs.length === 0 ? (
                      <option value="">Micro mặc định</option>
                    ) : (
                      audioInputs.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Micro ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">
                    Camera hình ảnh
                  </label>
                  <select
                    value={selectedCamId}
                    onChange={(e) => handleSwitchDevices(selectedMicId, e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white"
                  >
                    {videoInputs.length === 0 ? (
                      <option value="">Camera mặc định</option>
                    ) : (
                      videoInputs.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Camera ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-slate-400">
                    Hiệu ứng nền & ánh sáng cục bộ
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'none', label: 'Tự nhiên' },
                        { id: 'blur', label: 'Làm mờ viền' },
                        { id: 'roar_studio', label: 'ROAR Studio' },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setBgFilter(preset.id)}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-medium ${
                          bgFilter === preset.id
                            ? 'border-[#C6A667] bg-[#003D25] text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSwitchDevices(selectedMicId, selectedCamId)}
                  className="inline-flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 text-xs font-medium text-white hover:bg-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Kiểm tra & Kết nối lại thiết bị
                </button>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Meeting Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950 px-4 py-3">
        {/* Quick reactions */}
        <div className="hidden lg:flex items-center gap-1">
          <Smile className="mr-1 h-4 w-4 text-slate-500" />
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                pushReaction(`${currentUserName} (Bạn)`, emoji);
                syncMyState({ reaction: emoji });
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-sm hover:bg-slate-800"
              title={`Gửi biểu cảm ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Center primary call controls */}
        <div className="mx-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              micOn
                ? 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-rose-600 text-white hover:bg-rose-700'
            }`}
          >
            {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            <span>{micOn ? 'Micro' : 'Đang tắt Mic'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleCam}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              camOn
                ? 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-rose-600 text-white hover:bg-rose-700'
            }`}
          >
            {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            <span>{camOn ? 'Camera' : 'Đang tắt Cam'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleScreenShare}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              screenSharing
                ? 'bg-sky-600 text-white hover:bg-sky-700'
                : 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            <MonitorUp className="h-4 w-4" />
            <span>{screenSharing ? 'Dừng chia sẻ' : 'Chia sẻ màn hình'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleHand}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              handRaised
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
            }`}
            title="Giơ tay phát biểu (H)"
          >
            <Hand className="h-4 w-4" />
            <span className="hidden md:inline">{handRaised ? 'Hạ tay' : 'Giơ tay'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRecording}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              isRecording
                ? 'bg-rose-700 text-white hover:bg-rose-800'
                : 'border border-slate-700 bg-slate-900 text-white hover:bg-slate-800'
            }`}
            title={isRecording ? 'Dừng ghi hình & tải .webm' : 'Ghi hình cuộc họp cục bộ (.webm)'}
          >
            {isRecording ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span className="hidden md:inline">
              {isRecording ? `Dừng ghi (${formattedRecTime})` : 'Ghi hình'}
            </span>
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
          >
            <PhoneOff className="h-4 w-4" />
            <span>Rời cuộc họp</span>
          </button>
        </div>

        {/* Right drawer toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleCaptions}
            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
              captionsActive
                ? 'border-emerald-500/70 bg-emerald-950 text-emerald-300'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Bật/tắt phụ đề trực tiếp tiếng Việt (Speech-to-Text)"
          >
            <Captions className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">CC</span>
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'devices' ? 'none' : 'devices'))}
            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'devices'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Chọn Micro, Camera & Hiệu ứng nền"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'whiteboard' ? 'none' : 'whiteboard'))}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'whiteboard'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Bảng trắng cộng tác thời gian thực"
          >
            <PenTool className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Bảng trắng</span>
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'polls' ? 'none' : 'polls'))}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'polls'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Bình chọn trực tiếp"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            {polls.length > 0 && <span className="font-mono-num">{polls.length}</span>}
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'minutes' ? 'none' : 'minutes'))}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'minutes'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Ghi biên bản cuộc họp"
          >
            <FileText className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Biên bản</span>
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'breakout' ? 'none' : 'breakout'))}
            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'breakout'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Chia nhóm thảo luận nhỏ (Breakout Rooms)"
          >
            <Layers className="h-3.5 w-3.5" />
            {roomMeta?.breakoutRooms && roomMeta.breakoutRooms.length > 0 && (
              <span className="font-mono-num">{roomMeta.breakoutRooms.length}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'people' ? 'none' : 'people'))}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'people'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="font-mono-num">{totalRoomPeople}</span>
            {isHost && waitingList.length > 0 && (
              <span className="rounded bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
                +{waitingList.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'chat' ? 'none' : 'chat'))}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'chat'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChat > 0 && sideTab !== 'chat' && (
              <span className="rounded bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
                {unreadChat > 99 ? '99+' : unreadChat}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default InternalVideoMeetingModal;
