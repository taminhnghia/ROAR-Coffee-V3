import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Hand,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PhoneOff,
  Pin,
  RefreshCw,
  Send,
  Settings,
  Smile,
  Users,
  Video,
  VideoOff,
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
  joinedAt: string;
}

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
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className={`h-full w-full ${
            screenSharing ? 'object-contain bg-black' : 'object-cover'
          } ${mirror && !screenSharing ? '-scale-x-100' : ''}`}
        />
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

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [participants, setParticipants] = useState<MeetParticipant[]>([]);
  const [micOn, setMicOn] = useState<boolean>(false);
  const [camOn, setCamOn] = useState<boolean>(false);
  const [screenSharing, setScreenSharing] = useState<boolean>(false);
  const [handRaised, setHandRaised] = useState<boolean>(false);
  const [localSpeaking, setLocalSpeaking] = useState<boolean>(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [transportLabel, setTransportLabel] = useState<string>('Đang kết nối phòng họp...');
  const [minimized, setMinimized] = useState<boolean>(false);
  const [sideTab, setSideTab] = useState<'none' | 'chat' | 'people' | 'minutes' | 'devices'>('none');
  const [pinnedPeerId, setPinnedPeerId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [sendingChat, setSendingChat] = useState<boolean>(false);
  const [minutesDraft, setMinutesDraft] = useState<string>('');
  const [savingMinutes, setSavingMinutes] = useState<boolean>(false);
  const [minutesSavedOk, setMinutesSavedOk] = useState<boolean>(false);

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

      const pc = new RTCPeerConnection(RTC_CONFIG);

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
      const activeIds = new Set(list.map((p) => p.peerId));

      Array.from(pcsRef.current.keys()).forEach((pid) => {
        if (!activeIds.has(pid)) {
          closePeerConnection(pid);
        }
      });

      // Deterministic initiator rule prevents SDP glare
      for (const p of list) {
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

  // Poll channel messages every 4s while inside the call so in-call chat stays synced across peers
  useEffect(() => {
    if (!onRefreshMessages) return;
    const id = window.setInterval(() => {
      onRefreshMessages();
    }, 4000);
    return () => window.clearInterval(id);
  }, [onRefreshMessages]);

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
        if (!cancelled && Array.isArray(data.participants)) {
          setParticipants(data.participants);
          reconcilePeerConnections(data.participants);
        }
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
      const acquired = await acquireLocalMedia(initialMode === 'video');
      if (cancelled) {
        acquired.stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = acquired.stream;
      setLocalStream(acquired.stream);
      setMicOn(acquired.mic);
      setCamOn(acquired.cam);

      const token = getMemberToken();
      if (!token) {
        await startHttpFallback(acquired.mic, acquired.cam);
        return;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/kova-meet?token=${encodeURIComponent(token)}`;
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
          setTransportLabel('Kết nối trực tiếp thời gian thực');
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
          if (
            (t === 'room:state' ||
              t === 'peer:joined' ||
              t === 'peer:left' ||
              t === 'peer:state') &&
            Array.isArray(data.participants)
          ) {
            const list = data.participants as MeetParticipant[];
            setParticipants(list);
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
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const [screenTrack] = displayStream.getVideoTracks();
      if (!screenTrack) return;

      screenStreamRef.current = displayStream;
      screenTrack.onended = () => {
        stopScreenShare();
      };

      await attachTrackToAllPeers(screenTrack, displayStream);

      setScreenSharing(true);
      setLocalStream(displayStream);
      setMediaNotice(null);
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

  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    setSendingChat(true);
    const ok = await onSendChannelMessage(
      chatInput.trim(),
      `HOP-${roomId.slice(-6).toUpperCase()}`
    );
    if (ok) setChatInput('');
    setSendingChat(false);
  };

  const handleSaveMinutes = async () => {
    if (!minutesDraft.trim()) return;
    setSavingMinutes(true);
    const attendeeNames = allTiles.map((t) => t.name).join(', ');
    const formatted = `[BIÊN BẢN CUỘC HỌP ${roomName}]\nThời lượng: ${formattedTime} · Tham dự: ${attendeeNames}\n\n${minutesDraft.trim()}`;
    const ok = await onSendChannelMessage(formatted, 'BIEN-BAN-HOP');
    if (ok) {
      setMinutesDraft('');
      setMinutesSavedOk(true);
      window.setTimeout(() => setMinutesSavedOk(false), 2600);
    }
    setSavingMinutes(false);
  };

  const formattedTime = useMemo(() => {
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [elapsedSec]);

  const remoteParticipants = useMemo(
    () => participants.filter((p) => p.peerId !== peerIdRef.current),
    [participants]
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
  const pinnedTile = pinnedPeerId ? allTiles.find((t) => t.peerId === pinnedPeerId) || null : null;

  // --- Minimized PiP Floating Bar ---
  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex w-80 items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-slate-100 shadow-lg">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold">{roomName}</div>
          <div className="font-mono-num text-[11px] text-emerald-400 tabular-nums">
            Đang họp · {totalPeople} người · {formattedTime}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
              micOn ? 'bg-slate-800 text-slate-100' : 'bg-rose-600 text-white'
            }`}
            title={micOn ? 'Tắt Micro' : 'Bật Micro'}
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
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label={`Phòng họp trực tuyến ${roomName}`}
    >
      {/* Top Meeting Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-emerald-400">
            <Video className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-white">{roomName}</h2>
              <span className="font-mono-num text-xs text-emerald-400 tabular-nums">
                {formattedTime}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {transportLabel} · {totalPeople} thành viên trong phòng
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Đã sao chép link mời
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Sao chép link mời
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
              Xem dạng Lưới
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
                  onPin={() => setPinnedPeerId(t.peerId)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Side Panel (Chat / Participants / Minutes / Devices) */}
        {sideTab !== 'none' && (
          <aside className="flex w-80 shrink-0 flex-col border-l border-slate-800 bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
              <div className="text-xs font-semibold text-white">
                {sideTab === 'chat'
                  ? `Trò chuyện kênh (${channelMessages.length})`
                  : sideTab === 'people'
                    ? `Thành viên tham dự (${totalPeople})`
                    : sideTab === 'minutes'
                      ? 'Biên bản & Ghi chú họp'
                      : 'Thiết bị Micro & Camera'}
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
              <>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
                  {channelMessages.length === 0 ? (
                    <div className="py-8 text-center text-slate-400">
                      Tin nhắn gửi tại đây được đồng bộ thẳng vào kênh Thảo luận nội bộ.
                    </div>
                  ) : (
                    channelMessages.slice(-40).map((m) => (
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
                        <p className="mt-1 whitespace-pre-wrap text-slate-300">{m.content}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-slate-800 p-2.5">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && chatInput.trim()) {
                          e.preventDefault();
                          handleSendChat();
                        }
                      }}
                      placeholder="Nhắn tin trong cuộc họp..."
                      className="h-8.5 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={sendingChat || !chatInput.trim()}
                      onClick={handleSendChat}
                      className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-slate-100 text-slate-900 disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}

            {sideTab === 'people' && (
              <div className="flex-1 divide-y divide-slate-800 overflow-y-auto p-3 text-xs">
                {allTiles.map((t) => (
                  <div key={t.peerId} className="flex items-center justify-between py-2.5">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">
                        {t.name} {t.isLocal ? '(Bạn)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.handRaised ? 'Đang giơ tay · ' : ''}
                        {t.screenSharing ? 'Đang chia sẻ màn hình' : t.role}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400">
                      {t.micOn ? (
                        <Mic className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <MicOff className="h-3.5 w-3.5 text-rose-400" />
                      )}
                      {t.camOn ? (
                        <Video className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <VideoOff className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {sideTab === 'minutes' && (
              <div className="flex flex-1 flex-col gap-3 p-3 text-xs">
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Ghi lại quyết định, đầu việc phân công trong cuộc họp. Khi bấm lưu, biên bản sẽ
                  được đăng tự động vào kênh Thảo luận để cả phòng theo dõi.
                </p>
                <textarea
                  rows={10}
                  value={minutesDraft}
                  onChange={(e) => setMinutesDraft(e.target.value)}
                  placeholder={'1. Nội dung chính đã thống nhất:\n- ...\n\n2. Đầu việc phân công & hạn chót:\n- ...'}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder:text-slate-500 focus:border-slate-500 focus:outline-none"
                />
                {minutesSavedOk && (
                  <div className="text-[11px] font-medium text-emerald-400">
                    Đã lưu biên bản cuộc họp vào kênh Thảo luận.
                  </div>
                )}
                <button
                  type="button"
                  disabled={savingMinutes || !minutesDraft.trim()}
                  onClick={handleSaveMinutes}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {savingMinutes ? 'Đang lưu biên bản...' : 'Lưu Biên bản vào Kênh'}
                </button>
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
          >
            <Hand className="h-4 w-4" />
            <span className="hidden md:inline">{handRaised ? 'Hạ tay' : 'Giơ tay'}</span>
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
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSideTab((t) => (t === 'devices' ? 'none' : 'devices'))}
            className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
              sideTab === 'devices'
                ? 'border-slate-500 bg-slate-800 text-white'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Chọn Micro & Camera"
          >
            <Settings className="h-3.5 w-3.5" />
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
            <span className="hidden sm:inline">Biên bản</span>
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
            <span className="font-mono-num">{totalPeople}</span>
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
          </button>
        </div>
      </div>
    </div>
  );
};

export default InternalVideoMeetingModal;
