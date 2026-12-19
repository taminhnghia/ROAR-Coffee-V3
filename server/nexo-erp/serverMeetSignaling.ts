import type http from 'http';
import type express from 'express';

const WS_OPEN = 1;

interface MeetSocketLike {
  readyState: number;
  send: (data: string) => void;
  on: (event: string, listener: (...args: any[]) => void) => void;
  close?: () => void;
}

export interface MeetParticipantInfo {
  peerId: string;
  userId: string;
  name: string;
  role: string;
  micOn: boolean;
  camOn: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  breakoutRoomId: string;
  joinedAt: string;
  lastSeenMs: number;
}

export interface MeetWaitingParticipant {
  peerId: string;
  userId: string;
  name: string;
  role: string;
  requestedAt: string;
  lastSeenMs: number;
}

export interface MeetBreakoutRoom {
  id: string;
  name: string;
}

export interface MeetPollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface MeetPollItem {
  id: string;
  question: string;
  createdBy: string;
  createdAt: string;
  closed: boolean;
  options: MeetPollOption[];
}

export interface MeetChatAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  isImage: boolean;
}

export interface MeetChatMessage {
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

export interface MeetTranscriptEntry {
  id: string;
  roomId: string;
  peerId: string;
  speakerName: string;
  text: string;
  createdAt: string;
}

export interface MeetAttendanceEntry {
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

export interface MeetInviteAlert {
  id: string;
  roomId: string;
  roomName: string;
  fromName: string;
  targetText: string;
  note: string;
  restricted: boolean;
  createdAt: string;
  expiresAtMs: number;
}

export interface MeetWhiteboardStroke {
  id: string;
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
  author: string;
}

export interface MeetSignalEnvelope {
  id: string;
  kind: 'offer' | 'answer' | 'ice' | 'reaction';
  fromPeerId: string;
  fromName: string;
  targetPeerId?: string;
  payload: unknown;
  createdAt: number;
}

interface MeetRoomInternal {
  roomId: string;
  channelName: string;
  startedAt: string;
  hostPeerId: string;
  hostName: string;
  locked: boolean;
  restricted: boolean;
  chatDisabled: boolean;
  waitingRoomEnabled: boolean;
  participants: Map<string, MeetParticipantInfo>;
  attendance: Map<string, MeetAttendanceEntry>;
  waitingRoom: Map<string, MeetWaitingParticipant>;
  admittedPeerIds: Set<string>;
  waitingSockets: Map<string, MeetSocketLike>;
  breakoutRooms: MeetBreakoutRoom[];
  breakoutAnnouncement: { id: string; byName: string; text: string; ts: string } | null;
  sockets: Map<string, MeetSocketLike>;
  signalQueues: Map<string, MeetSignalEnvelope[]>;
  polls: MeetPollItem[];
  whiteboardStrokes: MeetWhiteboardStroke[];
  chatMessages: MeetChatMessage[];
  transcript: MeetTranscriptEntry[];
}

export interface MeetAuthPayload {
  sub: string;
  role: string;
  fullName?: string;
  email?: string;
}

export interface MeetSignalingDeps {
  requireMemberSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: MeetAuthPayload } | null;
  verifyAuthToken: (token: string) => MeetAuthPayload | null;
  verifyUpgradeRequest?: (req: http.IncomingMessage) => MeetAuthPayload | null;
}

const rooms = new Map<string, MeetRoomInternal>();
const activeInvites: MeetInviteAlert[] = [];
const STALE_HTTP_PEER_MS = 35_000;
const INVITE_TTL_MS = 30 * 60_000;
const MAX_ATTACHMENT_BYTES = 2_500_000;
const ALLOWED_ATTACHMENT_MIMES = new Set([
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
const RESTRICTED_ROOMS = new Set(['roar_board']);

function sanitizeAttachment(raw: any): MeetChatAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const mimeType = String(raw.mimeType || '').trim().toLowerCase();
  if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType)) return undefined;
  const dataUrl = String(raw.dataUrl || '').trim();
  const expectedPrefix = `data:${mimeType};base64,`;
  if (!dataUrl.startsWith(expectedPrefix) || dataUrl.length > 3_600_000) return undefined;
  const sizeBytes = Math.max(0, Math.min(MAX_ATTACHMENT_BYTES, Number(raw.sizeBytes) || 0));
  const base64Part = dataUrl.slice(expectedPrefix.length);
  const estBytes = Math.floor((base64Part.length * 3) / 4);
  if (estBytes > MAX_ATTACHMENT_BYTES) return undefined;
  const safeName = clampText(String(raw.name || 'tep-dinh-kem').replace(/[\\/]/g, '_'), 120) || 'tep-dinh-kem';
  return {
    name: safeName,
    mimeType,
    sizeBytes: sizeBytes || estBytes,
    dataUrl,
    isImage: mimeType.startsWith('image/'),
  };
}

function recordAttendanceJoin(room: MeetRoomInternal, p: MeetParticipantInfo) {
  const key = p.userId || p.peerId;
  const nowIso = new Date().toISOString();
  const existing = room.attendance.get(key);
  if (existing) {
    existing.isPresent = true;
    existing.name = p.name;
    existing.role = p.role;
    existing.lastActiveAt = nowIso;
    existing.leftAt = undefined;
  } else {
    room.attendance.set(key, {
      key,
      userId: p.userId,
      name: p.name,
      role: p.role,
      joinedAt: nowIso,
      lastActiveAt: nowIso,
      totalDurationSec: 0,
      isPresent: true,
    });
  }
}

function recordAttendanceTouch(room: MeetRoomInternal, p: MeetParticipantInfo) {
  const key = p.userId || p.peerId;
  const entry = room.attendance.get(key);
  if (!entry) {
    recordAttendanceJoin(room, p);
    return;
  }
  const now = Date.now();
  const prev = new Date(entry.lastActiveAt).getTime() || now;
  const delta = Math.max(0, Math.min(60, Math.round((now - prev) / 1000)));
  entry.totalDurationSec += delta;
  entry.lastActiveAt = new Date(now).toISOString();
  entry.isPresent = true;
}

function recordAttendanceLeave(room: MeetRoomInternal, p: MeetParticipantInfo) {
  const key = p.userId || p.peerId;
  const entry = room.attendance.get(key);
  if (!entry) return;
  const now = Date.now();
  const prev = new Date(entry.lastActiveAt).getTime() || now;
  const delta = Math.max(0, Math.min(60, Math.round((now - prev) / 1000)));
  entry.totalDurationSec += delta;
  entry.lastActiveAt = new Date(now).toISOString();
  entry.leftAt = new Date(now).toISOString();
  entry.isPresent = false;
}

function toPublicAttendance(room: MeetRoomInternal): MeetAttendanceEntry[] {
  return Array.from(room.attendance.values())
    .map((a) => ({ ...a }))
    .sort((a, b) => Number(b.isPresent) - Number(a.isPresent) || a.joinedAt.localeCompare(b.joinedAt));
}

function pruneInvites() {
  const now = Date.now();
  for (let i = activeInvites.length - 1; i >= 0; i--) {
    if (activeInvites[i].expiresAtMs <= now) {
      activeInvites.splice(i, 1);
    }
  }
  if (activeInvites.length > 50) {
    activeInvites.splice(50);
  }
}

function buildIceServersConfig() {
  const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];
  const turnUrlRaw = String(process.env.ROAR_TURN_URL || '').trim();
  const turnUsername = String(process.env.ROAR_TURN_USERNAME || '').trim();
  const turnCredential = String(process.env.ROAR_TURN_CREDENTIAL || '').trim();
  let turnConfigured = false;
  if (turnUrlRaw) {
    const urls = turnUrlRaw
      .split(',')
      .map((u) => u.trim())
      .filter((u) => /^turns?:/i.test(u));
    if (urls.length > 0) {
      const entry: { urls: string[]; username?: string; credential?: string } = { urls };
      if (turnUsername) entry.username = turnUsername;
      if (turnCredential) entry.credential = turnCredential;
      iceServers.push(entry);
      turnConfigured = true;
    }
  }
  return { iceServers, turnConfigured };
}

function sanitizeRoomId(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function sanitizePeerId(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function clampText(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function toPublicParticipant(p: MeetParticipantInfo) {
  return {
    peerId: p.peerId,
    userId: p.userId,
    name: p.name,
    role: p.role,
    micOn: p.micOn,
    camOn: p.camOn,
    screenSharing: p.screenSharing,
    handRaised: p.handRaised,
    breakoutRoomId: p.breakoutRoomId || '',
    joinedAt: p.joinedAt,
  };
}

function toPublicWaiting(w: MeetWaitingParticipant) {
  return {
    peerId: w.peerId,
    userId: w.userId,
    name: w.name,
    role: w.role,
    requestedAt: w.requestedAt,
  };
}

function toPublicRoomMeta(room: MeetRoomInternal) {
  return {
    roomId: room.roomId,
    channelName: room.channelName,
    startedAt: room.startedAt,
    hostPeerId: room.hostPeerId,
    hostName: room.hostName,
    locked: room.locked,
    restricted: room.restricted,
    chatDisabled: room.chatDisabled,
    waitingRoomEnabled: room.waitingRoomEnabled,
    breakoutRooms: room.breakoutRooms,
    breakoutAnnouncement: room.breakoutAnnouncement,
  };
}

function isRestrictedRoom(roomId: string): boolean {
  return RESTRICTED_ROOMS.has(roomId.toLowerCase());
}

function getOrCreateRoom(
  roomId: string,
  channelName?: string,
  hostPeerId?: string,
  hostName?: string
): MeetRoomInternal {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      roomId,
      channelName: clampText(channelName, 100) || `Phòng họp #${roomId}`,
      startedAt: new Date().toISOString(),
      hostPeerId: hostPeerId || '',
      hostName: clampText(hostName, 80) || '',
      locked: false,
      restricted: isRestrictedRoom(roomId),
      chatDisabled: false,
      waitingRoomEnabled: false,
      participants: new Map(),
      attendance: new Map(),
      waitingRoom: new Map(),
      admittedPeerIds: new Set(),
      waitingSockets: new Map(),
      breakoutRooms: [],
      breakoutAnnouncement: null,
      sockets: new Map(),
      signalQueues: new Map(),
      polls: [],
      whiteboardStrokes: [],
      chatMessages: [],
      transcript: [],
    };
    rooms.set(roomId, room);
  } else {
    if (channelName && channelName.trim()) {
      room.channelName = clampText(channelName, 100);
    }
    if (!room.hostPeerId && hostPeerId) {
      room.hostPeerId = hostPeerId;
      room.hostName = clampText(hostName, 80) || room.hostName;
    }
  }
  return room;
}

function sanitizeStroke(raw: any, author: string): MeetWhiteboardStroke | null {
  if (!raw || !Array.isArray(raw.points) || raw.points.length < 1) return null;
  const pts = raw.points
    .slice(0, 200)
    .map((pt: any) => ({
      x: Math.max(0, Math.min(1, Number(pt?.x) || 0)),
      y: Math.max(0, Math.min(1, Number(pt?.y) || 0)),
    }));
  const color = /^#[0-9a-fA-F]{3,8}$/.test(String(raw.color || ''))
    ? String(raw.color)
    : '#00552B';
  const width = Math.max(1, Math.min(24, Number(raw.width) || 3));
  return {
    id: clampText(raw.id, 48) || `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    color,
    width,
    points: pts,
    author: clampText(author, 60) || 'Thành viên',
  };
}

function broadcastRoomWs(
  room: MeetRoomInternal,
  message: Record<string, unknown>,
  excludePeerId?: string
) {
  const serialized = JSON.stringify(message);
  room.sockets.forEach((ws, pid) => {
    if (excludePeerId && pid === excludePeerId) return;
    if (ws.readyState === WS_OPEN) {
      try {
        ws.send(serialized);
      } catch {
        // Ignore transient write errors
      }
    }
  });
}

function enqueueSignalForPeer(
  room: MeetRoomInternal,
  targetPeerId: string,
  env: MeetSignalEnvelope
) {
  const ws = room.sockets.get(targetPeerId);
  if (ws && ws.readyState === WS_OPEN) {
    try {
      ws.send(JSON.stringify({ type: 'signal', envelope: env }));
      return;
    } catch {
      // Fallback to HTTP queue
    }
  }
  const q = room.signalQueues.get(targetPeerId) || [];
  q.push(env);
  if (q.length > 120) q.splice(0, q.length - 120);
  room.signalQueues.set(targetPeerId, q);
}

function sendToWaitingSocket(room: MeetRoomInternal, peerId: string, message: Record<string, unknown>) {
  const ws = room.waitingSockets.get(peerId);
  if (ws && ws.readyState === WS_OPEN) {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // Ignore transient write error
    }
  }
}

function removePeerFromRoom(roomId: string, peerId: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  const leaving = room.participants.get(peerId);
  if (leaving) recordAttendanceLeave(room, leaving);
  const existed = room.participants.delete(peerId);
  const wasWaiting = room.waitingRoom.delete(peerId);
  room.waitingSockets.delete(peerId);
  room.sockets.delete(peerId);
  room.signalQueues.delete(peerId);
  if (room.hostPeerId === peerId) {
    const nextHost = room.participants.values().next().value as MeetParticipantInfo | undefined;
    room.hostPeerId = nextHost?.peerId || '';
    room.hostName = nextHost?.name || '';
  }
  if (existed) {
    broadcastRoomWs(room, {
      type: 'peer:left',
      roomId,
      peerId,
      room: toPublicRoomMeta(room),
      participants: Array.from(room.participants.values()).map(toPublicParticipant),
      attendance: toPublicAttendance(room),
      waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
    });
  } else if (wasWaiting) {
    broadcastRoomWs(room, {
      type: 'waiting:update',
      waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
    });
  }
  if (room.participants.size === 0 && room.waitingRoom.size === 0) {
    rooms.delete(roomId);
  }
}

function pruneStalePeers() {
  const now = Date.now();
  rooms.forEach((room, roomId) => {
    const stale: string[] = [];
    room.participants.forEach((p, pid) => {
      const ws = room.sockets.get(pid);
      const hasOpenWs = Boolean(ws && ws.readyState === WS_OPEN);
      if (!hasOpenWs && now - p.lastSeenMs > STALE_HTTP_PEER_MS) {
        stale.push(pid);
      }
    });
    room.waitingRoom.forEach((w, pid) => {
      const ws = room.waitingSockets.get(pid);
      const hasOpenWs = Boolean(ws && ws.readyState === WS_OPEN);
      if (!hasOpenWs && now - w.lastSeenMs > STALE_HTTP_PEER_MS) {
        stale.push(pid);
      }
    });
    stale.forEach((pid) => removePeerFromRoom(roomId, pid));
  });
}

let cleanupTimerStarted = false;
function ensureCleanupTimer() {
  if (cleanupTimerStarted) return;
  cleanupTimerStarted = true;
  const timer = setInterval(pruneStalePeers, 15_000);
  if (typeof timer.unref === 'function') timer.unref();
}

export function registerMeetHttpRoutes(app: express.Express, deps: MeetSignalingDeps) {
  ensureCleanupTimer();

  // Server-provided STUN/TURN configuration (credentials stay strictly in server env vars)
  app.get('/api/erp/discuss/meetings/ice-config', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    res.json(buildIceServersConfig());
  });

  // List currently active meetings across all Thảo luận nội bộ channels
  app.get('/api/erp/discuss/meetings/active', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    pruneStalePeers();
    const active = Array.from(rooms.values())
      .filter((r) => r.participants.size > 0)
      .map((r) => {
        const publicList = Array.from(r.participants.values()).map(toPublicParticipant);
        return {
          roomId: r.roomId,
          channelName: r.channelName,
          startedAt: r.startedAt,
          hostName: r.hostName,
          locked: r.locked,
          restricted: r.restricted,
          waitingCount: r.waitingRoom.size,
          breakoutCount: r.breakoutRooms.length,
          participantCount: r.participants.size,
          participantNames: publicList.map((p) => p.name),
          participants: publicList,
        };
      });
    res.json({ rooms: active });
  });

  // List active instant meeting invites / @mention pings
  app.get('/api/erp/discuss/meetings/invites', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    pruneInvites();
    const isManager = session.payload.role === 'manager';
    const visible = activeInvites
      .filter((inv) => !inv.restricted || isManager)
      .map(({ expiresAtMs: _e, ...rest }) => rest);
    res.json({ invites: visible });
  });

  // Send an instant meeting invite / @mention alert to ERP workspace
  app.post('/api/erp/discuss/meetings/:roomId/invite', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    if (!roomId) {
      res.status(400).json({ error: 'Mã phòng họp không hợp lệ.' });
      return;
    }
    const restricted = isRestrictedRoom(roomId);
    if (restricted && session.payload.role !== 'manager') {
      res.status(403).json({ error: 'Bạn không có quyền gửi lời mời phòng Ban Giám đốc.' });
      return;
    }
    pruneInvites();
    const existingRoom = rooms.get(roomId);
    const roomName =
      clampText(req.body?.roomName, 100) || existingRoom?.channelName || `Phòng họp ${roomId}`;
    const targetText = clampText(req.body?.targetText, 100) || 'Toàn bộ đội ngũ';
    const note = clampText(req.body?.note, 180) || 'Mời tham gia họp trực tuyến ngay';
    const invite: MeetInviteAlert = {
      id: `minv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      roomName,
      fromName: session.payload.fullName || 'Thành viên ROAR',
      targetText,
      note,
      restricted,
      createdAt: new Date().toISOString(),
      expiresAtMs: Date.now() + INVITE_TTL_MS,
    };
    activeInvites.unshift(invite);
    if (activeInvites.length > 50) activeInvites.length = 50;
    const { expiresAtMs: _e, ...pub } = invite;
    res.status(201).json({ ok: true, invite: pub });
  });

  // Quick-create an instant Zoom/Meet-style meeting room code
  app.post('/api/erp/discuss/meetings/quick-create', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const rawTitle = clampText(req.body?.title, 90);
    const shortCode = `ROAR-${Math.random().toString(36).slice(2, 5).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;
    const roomId = sanitizeRoomId(shortCode);
    const title = rawTitle || `Họp trực tuyến ${shortCode}`;
    const room = getOrCreateRoom(roomId, title, '', session.payload.fullName || 'Chủ trì');
    res.json({
      ok: true,
      room: toPublicRoomMeta(room),
      code: shortCode,
    });
  });

  // Join a meeting room (HTTP signaling & presence)
  app.post('/api/erp/discuss/meetings/:roomId/join', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const peerId = sanitizePeerId(req.body?.peerId);
    if (!roomId || !peerId) {
      res.status(400).json({ error: 'Thiếu mã phòng họp hoặc định danh thiết bị.' });
      return;
    }

    if (isRestrictedRoom(roomId) && session.payload.role !== 'manager') {
      res.status(403).json({ error: 'Phòng họp Ban Giám đốc chỉ dành cho Quản lý / Ban Điều hành.' });
      return;
    }

    const existingRoom = rooms.get(roomId);
    if (
      existingRoom &&
      existingRoom.locked &&
      !existingRoom.participants.has(peerId) &&
      session.payload.role !== 'manager'
    ) {
      res.status(403).json({ error: 'Phòng họp hiện đang bị khóa bởi người chủ trì.' });
      return;
    }

    const displayName =
      clampText(req.body?.name, 80) || session.payload.fullName || 'Thành viên ROAR';
    const room = getOrCreateRoom(roomId, req.body?.channelName, peerId, displayName);
    const isManager = session.payload.role === 'manager';

    if (
      room.waitingRoomEnabled &&
      !room.participants.has(peerId) &&
      !room.admittedPeerIds.has(peerId) &&
      room.hostPeerId !== peerId &&
      !isManager
    ) {
      const waiter: MeetWaitingParticipant = {
        peerId,
        userId: session.payload.sub,
        name: displayName,
        role: 'Nhân viên',
        requestedAt: room.waitingRoom.get(peerId)?.requestedAt || new Date().toISOString(),
        lastSeenMs: Date.now(),
      };
      room.waitingRoom.set(peerId, waiter);
      broadcastRoomWs(room, {
        type: 'waiting:update',
        waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      });
      res.json({
        ok: true,
        waiting: true,
        room: toPublicRoomMeta(room),
        participants: [],
        polls: [],
        whiteboardStrokes: [],
      });
      return;
    }

    room.waitingRoom.delete(peerId);
    const participant: MeetParticipantInfo = {
      peerId,
      userId: session.payload.sub,
      name: displayName,
      role: isManager ? 'Quản lý' : 'Nhân viên',
      micOn: req.body?.micOn !== false,
      camOn: Boolean(req.body?.camOn),
      screenSharing: Boolean(req.body?.screenSharing),
      handRaised: false,
      breakoutRoomId: room.participants.get(peerId)?.breakoutRoomId || '',
      joinedAt: room.participants.get(peerId)?.joinedAt || new Date().toISOString(),
      lastSeenMs: Date.now(),
    };
    const isNew = !room.participants.has(peerId);
    room.participants.set(peerId, participant);
    recordAttendanceJoin(room, participant);

    const list = Array.from(room.participants.values()).map(toPublicParticipant);
    const attendance = toPublicAttendance(room);
    if (isNew) {
      broadcastRoomWs(
        room,
        {
          type: 'peer:joined',
          roomId,
          room: toPublicRoomMeta(room),
          peer: toPublicParticipant(participant),
          participants: list,
          attendance,
          waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
        },
        peerId
      );
    }
    res.json({
      ok: true,
      waiting: false,
      room: toPublicRoomMeta(room),
      participants: list,
      attendance,
      waitingList: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      polls: room.polls,
      whiteboardStrokes: room.whiteboardStrokes.slice(-250),
      chatMessages: room.chatMessages.slice(-150),
      transcript: room.transcript.slice(-200),
    });
  });

  // Relay WebRTC offer / answer / ICE candidate via HTTP (works seamlessly with WS peers too)
  app.post('/api/erp/discuss/meetings/:roomId/signal', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Phòng họp hiện không tồn tại.' });
      return;
    }
    const fromPeerId = sanitizePeerId(req.body?.fromPeerId);
    const targetPeerId = sanitizePeerId(req.body?.targetPeerId);
    const kind = req.body?.kind;
    if (
      !fromPeerId ||
      !targetPeerId ||
      (kind !== 'offer' && kind !== 'answer' && kind !== 'ice')
    ) {
      res.status(400).json({ error: 'Tín hiệu kết nối WebRTC không hợp lệ.' });
      return;
    }
    const sender = room.participants.get(fromPeerId);
    if (sender) sender.lastSeenMs = Date.now();

    const env: MeetSignalEnvelope = {
      id: `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      fromPeerId,
      fromName: sender?.name || session.payload.fullName || 'Thành viên',
      targetPeerId,
      payload: req.body?.payload,
      createdAt: Date.now(),
    };
    enqueueSignalForPeer(room, targetPeerId, env);
    res.json({ ok: true });
  });

  // Poll pending signals + latest room participants + polls + whiteboard + refresh heartbeat
  app.get('/api/erp/discuss/meetings/:roomId/poll', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const peerId = sanitizePeerId(req.query.peerId);
    const room = rooms.get(roomId);
    if (!room) {
      res.json({ participants: [], signals: [], polls: [], whiteboardStrokes: [] });
      return;
    }
    const p = room.participants.get(peerId);
    const w = room.waitingRoom.get(peerId);
    if (w) {
      w.lastSeenMs = Date.now();
      res.json({
        waiting: true,
        admitted: room.admittedPeerIds.has(peerId),
        room: toPublicRoomMeta(room),
        participants: [],
        signals: [],
        polls: [],
        whiteboardStrokes: [],
      });
      return;
    }
    if (!p && room.admittedPeerIds.has(peerId)) {
      res.json({
        waiting: false,
        admitted: true,
        room: toPublicRoomMeta(room),
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
        signals: [],
        polls: room.polls,
        whiteboardStrokes: room.whiteboardStrokes.slice(-250),
      });
      return;
    }
    if (p) {
      p.lastSeenMs = Date.now();
      recordAttendanceTouch(room, p);
    }
    const signals = room.signalQueues.get(peerId) || [];
    room.signalQueues.set(peerId, []);
    res.json({
      waiting: false,
      room: toPublicRoomMeta(room),
      participants: Array.from(room.participants.values()).map(toPublicParticipant),
      attendance: toPublicAttendance(room),
      waitingList: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      signals,
      polls: room.polls,
      whiteboardStrokes: room.whiteboardStrokes.slice(-250),
      chatMessages: room.chatMessages.slice(-150),
      transcript: room.transcript.slice(-200),
    });
  });

  // Collaborative actions (host controls, live polls, shared whiteboard) via HTTP fallback
  app.post('/api/erp/discuss/meetings/:roomId/collab', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Phòng họp không tồn tại.' });
      return;
    }
    const peerId = sanitizePeerId(req.body?.peerId);
    const me = room.participants.get(peerId);
    if (me) me.lastSeenMs = Date.now();
    const actorName = me?.name || session.payload.fullName || 'Thành viên';
    const isHost = room.hostPeerId === peerId || session.payload.role === 'manager';
    const action = String(req.body?.action || '');

    if (action === 'lock-room' && isHost) {
      room.locked = Boolean(req.body?.locked);
      broadcastRoomWs(room, { type: 'room:meta', room: toPublicRoomMeta(room) });
    } else if (action === 'mute-all' && isHost) {
      room.participants.forEach((p, pid) => {
        if (pid !== peerId) p.micOn = false;
      });
      broadcastRoomWs(room, {
        type: 'host:mute-all',
        byName: actorName,
        exceptPeerId: peerId,
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
      });
    } else if (action === 'lower-all-hands' && isHost) {
      room.participants.forEach((p) => {
        p.handRaised = false;
      });
      broadcastRoomWs(room, {
        type: 'peer:state',
        roomId,
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
      });
    } else if (action === 'poll:create') {
      const question = clampText(req.body?.question, 180);
      const rawOpts = Array.isArray(req.body?.options) ? req.body.options : [];
      const opts: MeetPollOption[] = rawOpts
        .map((label: unknown, idx: number) => ({
          id: `opt_${idx + 1}`,
          label: clampText(label, 80),
          voterIds: [],
        }))
        .filter((o: MeetPollOption) => Boolean(o.label))
        .slice(0, 6);
      if (!question || opts.length < 2) {
        res.status(400).json({ error: 'Bình chọn cần câu hỏi và ít nhất 2 lựa chọn.' });
        return;
      }
      const poll: MeetPollItem = {
        id: `poll_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        question,
        createdBy: actorName,
        createdAt: new Date().toISOString(),
        closed: false,
        options: opts,
      };
      room.polls = [poll, ...room.polls].slice(0, 20);
      broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
    } else if (action === 'poll:vote') {
      const pollId = String(req.body?.pollId || '');
      const optionId = String(req.body?.optionId || '');
      const voterKey = session.payload.sub || peerId;
      const poll = room.polls.find((item) => item.id === pollId);
      if (poll && !poll.closed) {
        poll.options.forEach((o) => {
          o.voterIds = o.voterIds.filter((v) => v !== voterKey);
          if (o.id === optionId) o.voterIds.push(voterKey);
        });
        broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
      }
    } else if (action === 'poll:close' && isHost) {
      const poll = room.polls.find((item) => item.id === String(req.body?.pollId || ''));
      if (poll) {
        poll.closed = true;
        broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
      }
    } else if (action === 'wb:stroke') {
      const stroke = sanitizeStroke(req.body?.stroke, actorName);
      if (stroke && !room.whiteboardStrokes.some((s) => s.id === stroke.id)) {
        room.whiteboardStrokes = [...room.whiteboardStrokes.slice(-249), stroke];
        broadcastRoomWs(room, { type: 'wb:stroke', stroke }, peerId);
      }
    } else if (action === 'wb:clear') {
      room.whiteboardStrokes = [];
      broadcastRoomWs(room, { type: 'wb:clear', byName: actorName });
    } else if (action === 'waiting:toggle' && isHost) {
      room.waitingRoomEnabled = Boolean(req.body?.enabled);
      broadcastRoomWs(room, {
        type: 'room:meta',
        room: toPublicRoomMeta(room),
        waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      });
    } else if (action === 'waiting:admit' && isHost) {
      const target = String(req.body?.targetPeerId || '');
      const toAdmit =
        target === 'all' ? Array.from(room.waitingRoom.keys()) : target ? [target] : [];
      toAdmit.forEach((pid) => {
        room.waitingRoom.delete(pid);
        room.admittedPeerIds.add(pid);
        sendToWaitingSocket(room, pid, { type: 'waiting:admitted', roomId });
      });
      broadcastRoomWs(room, {
        type: 'waiting:update',
        waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      });
    } else if (action === 'waiting:deny' && isHost) {
      const target = sanitizePeerId(req.body?.targetPeerId);
      if (target) {
        room.waitingRoom.delete(target);
        sendToWaitingSocket(room, target, {
          type: 'waiting:denied',
          error: 'Chủ trì đã từ chối yêu cầu tham gia phòng họp.',
        });
        room.waitingSockets.delete(target);
        broadcastRoomWs(room, {
          type: 'waiting:update',
          waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
        });
      }
    } else if (action === 'breakout:create' && isHost) {
      const count = Math.max(2, Math.min(6, Number(req.body?.count) || 2));
      const autoAssign = req.body?.autoAssign !== false;
      room.breakoutRooms = Array.from({ length: count }, (_, idx) => ({
        id: `bo_${idx + 1}`,
        name: `Nhóm ${idx + 1}`,
      }));
      room.breakoutAnnouncement = null;
      if (autoAssign) {
        const list = Array.from(room.participants.values());
        list.forEach((part, idx) => {
          part.breakoutRoomId = room.breakoutRooms[idx % room.breakoutRooms.length].id;
        });
      }
      broadcastRoomWs(room, {
        type: 'room:meta',
        room: toPublicRoomMeta(room),
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
      });
    } else if (action === 'breakout:move') {
      const targetPid = sanitizePeerId(req.body?.targetPeerId) || peerId;
      const targetBo = String(req.body?.breakoutRoomId || '').trim();
      const canMove = isHost || targetPid === peerId;
      if (canMove) {
        const p = room.participants.get(targetPid);
        if (p && (targetBo === '' || room.breakoutRooms.some((b) => b.id === targetBo))) {
          p.breakoutRoomId = targetBo;
          broadcastRoomWs(room, {
            type: 'peer:state',
            roomId,
            room: toPublicRoomMeta(room),
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
        }
      }
    } else if (action === 'breakout:broadcast' && isHost) {
      const text = clampText(req.body?.text, 240);
      if (text) {
        room.breakoutAnnouncement = {
          id: `ba_${Date.now().toString(36)}`,
          byName: actorName,
          text,
          ts: new Date().toISOString(),
        };
        broadcastRoomWs(room, {
          type: 'breakout:announcement',
          announcement: room.breakoutAnnouncement,
          room: toPublicRoomMeta(room),
        });
      }
    } else if (action === 'breakout:close' && isHost) {
      room.breakoutRooms = [];
      room.breakoutAnnouncement = null;
      room.participants.forEach((part) => {
        part.breakoutRoomId = '';
      });
      broadcastRoomWs(room, {
        type: 'room:meta',
        room: toPublicRoomMeta(room),
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
      });
    } else if (action === 'chat:toggle' && isHost) {
      room.chatDisabled = Boolean(req.body?.disabled);
      broadcastRoomWs(room, { type: 'room:meta', room: toPublicRoomMeta(room) });
    } else if (action === 'chat:send') {
      if (room.chatDisabled && !isHost) {
        res.status(403).json({ error: 'Chủ trì đang tạm khóa chat trong phòng họp.' });
        return;
      }
      const content = clampText(req.body?.content, 1000);
      const attachment = sanitizeAttachment(req.body?.attachment);
      if (!content && !attachment) {
        res.status(400).json({ error: 'Vui lòng nhập nội dung hoặc đính kèm tệp hợp lệ.' });
        return;
      }
      const msgItem: MeetChatMessage = {
        id: clampText(req.body?.clientMsgId, 64) || `mchat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        roomId,
        breakoutRoomId: me?.breakoutRoomId || '',
        senderPeerId: peerId || session.payload.sub,
        senderName: actorName,
        senderRole: session.payload.role === 'manager' ? 'Quản lý' : 'Nhân viên',
        content,
        attachment,
        createdAt: new Date().toISOString(),
      };
      if (!room.chatMessages.some((m) => m.id === msgItem.id)) {
        room.chatMessages = [...room.chatMessages.slice(-199), msgItem];
        broadcastRoomWs(room, { type: 'chat:message', message: msgItem });
      }
      res.json({
        ok: true,
        message: msgItem,
        room: toPublicRoomMeta(room),
        waitingList: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
        polls: room.polls,
        whiteboardStrokes: room.whiteboardStrokes.slice(-250),
        chatMessages: room.chatMessages.slice(-150),
        transcript: room.transcript.slice(-200),
        attendance: toPublicAttendance(room),
        participants: Array.from(room.participants.values()).map(toPublicParticipant),
      });
      return;
    } else if (action === 'transcript:append') {
      const text = clampText(req.body?.text, 500);
      if (text) {
        const entry: MeetTranscriptEntry = {
          id: clampText(req.body?.entryId, 64) || `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          roomId,
          peerId: peerId || session.payload.sub,
          speakerName: actorName,
          text,
          createdAt: new Date().toISOString(),
        };
        if (!room.transcript.some((x) => x.id === entry.id)) {
          room.transcript = [...room.transcript.slice(-249), entry];
          broadcastRoomWs(room, { type: 'transcript:entry', entry });
        }
      }
    } else if (action === 'transcript:clear' && isHost) {
      room.transcript = [];
      broadcastRoomWs(room, { type: 'transcript:clear' });
    }

    res.json({
      ok: true,
      room: toPublicRoomMeta(room),
      waitingList: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
      polls: room.polls,
      whiteboardStrokes: room.whiteboardStrokes.slice(-250),
      chatMessages: room.chatMessages.slice(-150),
      transcript: room.transcript.slice(-200),
      attendance: toPublicAttendance(room),
      participants: Array.from(room.participants.values()).map(toPublicParticipant),
    });
  });

  // Update participant mic/cam/screen/hand state or send quick reaction
  app.post('/api/erp/discuss/meetings/:roomId/state', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const room = rooms.get(roomId);
    if (!room) {
      res.status(404).json({ error: 'Phòng họp không tồn tại.' });
      return;
    }
    const peerId = sanitizePeerId(req.body?.peerId);
    const p = room.participants.get(peerId);
    if (!p) {
      res.status(404).json({ error: 'Không tìm thấy thành viên trong phòng.' });
      return;
    }
    p.lastSeenMs = Date.now();
    if (typeof req.body?.micOn === 'boolean') p.micOn = req.body.micOn;
    if (typeof req.body?.camOn === 'boolean') p.camOn = req.body.camOn;
    if (typeof req.body?.screenSharing === 'boolean') p.screenSharing = req.body.screenSharing;
    if (typeof req.body?.handRaised === 'boolean') p.handRaised = req.body.handRaised;

    const list = Array.from(room.participants.values()).map(toPublicParticipant);
    broadcastRoomWs(room, {
      type: 'peer:state',
      roomId,
      peer: toPublicParticipant(p),
      participants: list,
    });

    if (typeof req.body?.reaction === 'string' && req.body.reaction.trim()) {
      const emoji = clampText(req.body.reaction, 8);
      const reactionEnv: MeetSignalEnvelope = {
        id: `rx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'reaction',
        fromPeerId: peerId,
        fromName: p.name,
        payload: { emoji },
        createdAt: Date.now(),
      };
      room.participants.forEach((_, targetPid) => {
        if (targetPid !== peerId) {
          enqueueSignalForPeer(room, targetPid, reactionEnv);
        }
      });
    }

    res.json({ ok: true, participants: list });
  });

  // Leave meeting room cleanly
  app.post('/api/erp/discuss/meetings/:roomId/leave', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const peerId = sanitizePeerId(req.body?.peerId);
    if (roomId && peerId) {
      removePeerFromRoom(roomId, peerId);
    }
    res.json({ ok: true });
  });
}

export function attachMeetWebSocketServer(
  httpServer: http.Server,
  deps: MeetSignalingDeps
) {
  ensureCleanupTimer();
  const wsPkg = 'ws';
  void import(/* @vite-ignore */ wsPkg)
    .then((wsMod) => {
      const WsServerCtor = wsMod.WebSocketServer || wsMod.default?.WebSocketServer;
      if (!WsServerCtor) return;
      const wss = new WsServerCtor({ noServer: true });

      httpServer.on('upgrade', (request, socket, head) => {
        try {
          const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
          if (url.pathname !== '/ws/kova-meet') return;

          const token = url.searchParams.get('token') || '';
          const payload =
            (token ? deps.verifyAuthToken(token) : null) ||
            (deps.verifyUpgradeRequest ? deps.verifyUpgradeRequest(request) : null);
          if (!payload) {
            socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
            socket.destroy();
            return;
          }

          wss.handleUpgrade(request, socket, head, (ws: MeetSocketLike) => {
            wss.emit('connection', ws, request, payload);
          });
        } catch {
          socket.destroy();
        }
      });

      wss.on(
        'connection',
        (
          ws: MeetSocketLike,
          _req: http.IncomingMessage,
          authPayload: MeetAuthPayload
        ) => {
      let joinedRoomId = '';
      let joinedPeerId = '';

      ws.on('message', (raw: unknown) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(raw));
        } catch {
          return;
        }
        const type = String(msg.type || '');

        if (type === 'join') {
          const roomId = sanitizeRoomId(msg.roomId);
          const peerId = sanitizePeerId(msg.peerId);
          if (!roomId || !peerId) return;

          if (isRestrictedRoom(roomId) && authPayload.role !== 'manager') {
            ws.send(
              JSON.stringify({
                type: 'room:denied',
                error: 'Phòng họp Ban Giám đốc chỉ dành cho Quản lý / Ban Điều hành.',
              })
            );
            return;
          }

          const existing = rooms.get(roomId);
          if (
            existing &&
            existing.locked &&
            !existing.participants.has(peerId) &&
            authPayload.role !== 'manager'
          ) {
            ws.send(JSON.stringify({ type: 'room:locked', error: 'Phòng họp hiện đang bị khóa bởi chủ trì.' }));
            return;
          }

          if (joinedRoomId && joinedPeerId && (joinedRoomId !== roomId || joinedPeerId !== peerId)) {
            removePeerFromRoom(joinedRoomId, joinedPeerId);
          }

          joinedRoomId = roomId;
          joinedPeerId = peerId;

          const displayName =
            clampText(msg.name, 80) || authPayload.fullName || 'Thành viên ROAR';
          const room = getOrCreateRoom(roomId, String(msg.channelName || ''), peerId, displayName);
          const isManager = authPayload.role === 'manager';

          if (
            room.waitingRoomEnabled &&
            !room.participants.has(peerId) &&
            !room.admittedPeerIds.has(peerId) &&
            room.hostPeerId !== peerId &&
            !isManager
          ) {
            const waiter: MeetWaitingParticipant = {
              peerId,
              userId: authPayload.sub,
              name: displayName,
              role: 'Nhân viên',
              requestedAt: room.waitingRoom.get(peerId)?.requestedAt || new Date().toISOString(),
              lastSeenMs: Date.now(),
            };
            room.waitingRoom.set(peerId, waiter);
            room.waitingSockets.set(peerId, ws);
            ws.send(
              JSON.stringify({
                type: 'waiting:status',
                waiting: true,
                room: toPublicRoomMeta(room),
              })
            );
            broadcastRoomWs(room, {
              type: 'waiting:update',
              waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
            });
            return;
          }

          room.waitingRoom.delete(peerId);
          room.waitingSockets.delete(peerId);

          const participant: MeetParticipantInfo = {
            peerId,
            userId: authPayload.sub,
            name: displayName,
            role: isManager ? 'Quản lý' : 'Nhân viên',
            micOn: msg.micOn !== false,
            camOn: Boolean(msg.camOn),
            screenSharing: Boolean(msg.screenSharing),
            handRaised: Boolean(msg.handRaised),
            breakoutRoomId: room.participants.get(peerId)?.breakoutRoomId || '',
            joinedAt: room.participants.get(peerId)?.joinedAt || new Date().toISOString(),
            lastSeenMs: Date.now(),
          };

          room.participants.set(peerId, participant);
          room.sockets.set(peerId, ws);
          recordAttendanceJoin(room, participant);

          const participants = Array.from(room.participants.values()).map(toPublicParticipant);
          const attendance = toPublicAttendance(room);
          const waitingList = Array.from(room.waitingRoom.values()).map(toPublicWaiting);

          // Deliver initial authoritative room state + polls + whiteboard + waiting list + transcript + attendance
          ws.send(
            JSON.stringify({
              type: 'room:state',
              room: toPublicRoomMeta(room),
              participants,
              attendance,
              waitingList,
              polls: room.polls,
              whiteboardStrokes: room.whiteboardStrokes.slice(-250),
              chatMessages: room.chatMessages.slice(-150),
              transcript: room.transcript.slice(-200),
            })
          );

          // Notify other peers so existing peers can initiate/accept WebRTC handshakes
          broadcastRoomWs(
            room,
            {
              type: 'peer:joined',
              roomId,
              room: toPublicRoomMeta(room),
              peer: toPublicParticipant(participant),
              participants,
              attendance,
              waitingList,
            },
            peerId
          );
          return;
        }

        if (!joinedRoomId || !joinedPeerId) return;
        const room = rooms.get(joinedRoomId);
        if (!room) return;
        const me = room.participants.get(joinedPeerId);
        if (me) me.lastSeenMs = Date.now();
        const isHost = room.hostPeerId === joinedPeerId || authPayload.role === 'manager';

        if (type === 'signal') {
          const targetPeerId = sanitizePeerId(msg.targetPeerId);
          const kind = msg.kind;
          if (!targetPeerId || (kind !== 'offer' && kind !== 'answer' && kind !== 'ice')) return;
          const env: MeetSignalEnvelope = {
            id: `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            kind,
            fromPeerId: joinedPeerId,
            fromName: me?.name || authPayload.fullName || 'Thành viên',
            targetPeerId,
            payload: msg.payload,
            createdAt: Date.now(),
          };
          enqueueSignalForPeer(room, targetPeerId, env);
          return;
        }

        if (type === 'state' && me) {
          if (typeof msg.micOn === 'boolean') me.micOn = msg.micOn;
          if (typeof msg.camOn === 'boolean') me.camOn = msg.camOn;
          if (typeof msg.screenSharing === 'boolean') me.screenSharing = msg.screenSharing;
          if (typeof msg.handRaised === 'boolean') me.handRaised = msg.handRaised;
          broadcastRoomWs(room, {
            type: 'peer:state',
            roomId: joinedRoomId,
            peer: toPublicParticipant(me),
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
          return;
        }

        if (type === 'host:mute-all' && isHost) {
          room.participants.forEach((p, pid) => {
            if (pid !== joinedPeerId) p.micOn = false;
          });
          broadcastRoomWs(room, {
            type: 'host:mute-all',
            byName: me?.name || 'Chủ trì',
            exceptPeerId: joinedPeerId,
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
          return;
        }

        if (type === 'host:lower-all-hands' && isHost) {
          room.participants.forEach((p) => {
            p.handRaised = false;
          });
          broadcastRoomWs(room, {
            type: 'peer:state',
            roomId: joinedRoomId,
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
          return;
        }

        if (type === 'host:lock-room' && isHost) {
          room.locked = Boolean(msg.locked);
          broadcastRoomWs(room, { type: 'room:meta', room: toPublicRoomMeta(room) });
          return;
        }

        if (type === 'poll:create') {
          const question = clampText(msg.question, 180);
          const rawOpts = Array.isArray(msg.options) ? msg.options : [];
          const opts: MeetPollOption[] = rawOpts
            .map((label: unknown, idx: number) => ({
              id: `opt_${idx + 1}`,
              label: clampText(label, 80),
              voterIds: [],
            }))
            .filter((o: MeetPollOption) => Boolean(o.label))
            .slice(0, 6);
          if (!question || opts.length < 2) return;
          const poll: MeetPollItem = {
            id: `poll_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            question,
            createdBy: me?.name || authPayload.fullName || 'Thành viên',
            createdAt: new Date().toISOString(),
            closed: false,
            options: opts,
          };
          room.polls = [poll, ...room.polls].slice(0, 20);
          broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
          return;
        }

        if (type === 'poll:vote') {
          const pollId = String(msg.pollId || '');
          const optionId = String(msg.optionId || '');
          const voterKey = authPayload.sub || joinedPeerId;
          const poll = room.polls.find((item) => item.id === pollId);
          if (poll && !poll.closed) {
            poll.options.forEach((o) => {
              o.voterIds = o.voterIds.filter((v) => v !== voterKey);
              if (o.id === optionId) o.voterIds.push(voterKey);
            });
            broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
          }
          return;
        }

        if (type === 'poll:close' && isHost) {
          const poll = room.polls.find((item) => item.id === String(msg.pollId || ''));
          if (poll) {
            poll.closed = true;
            broadcastRoomWs(room, { type: 'polls:update', polls: room.polls });
          }
          return;
        }

        if (type === 'wb:stroke') {
          const stroke = sanitizeStroke(msg.stroke, me?.name || 'Thành viên');
          if (stroke && !room.whiteboardStrokes.some((s) => s.id === stroke.id)) {
            room.whiteboardStrokes = [...room.whiteboardStrokes.slice(-249), stroke];
            broadcastRoomWs(room, { type: 'wb:stroke', stroke }, joinedPeerId);
          }
          return;
        }

        if (type === 'wb:clear') {
          room.whiteboardStrokes = [];
          broadcastRoomWs(room, { type: 'wb:clear', byName: me?.name || 'Thành viên' });
          return;
        }

        if (type === 'waiting:toggle' && isHost) {
          room.waitingRoomEnabled = Boolean(msg.enabled);
          broadcastRoomWs(room, {
            type: 'room:meta',
            room: toPublicRoomMeta(room),
            waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
          });
          return;
        }

        if (type === 'waiting:admit' && isHost) {
          const target = String(msg.targetPeerId || '');
          const toAdmit =
            target === 'all' ? Array.from(room.waitingRoom.keys()) : target ? [target] : [];
          toAdmit.forEach((pid) => {
            room.waitingRoom.delete(pid);
            room.admittedPeerIds.add(pid);
            sendToWaitingSocket(room, pid, { type: 'waiting:admitted', roomId: joinedRoomId });
          });
          broadcastRoomWs(room, {
            type: 'waiting:update',
            waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
          });
          return;
        }

        if (type === 'waiting:deny' && isHost) {
          const target = sanitizePeerId(msg.targetPeerId);
          if (target) {
            room.waitingRoom.delete(target);
            sendToWaitingSocket(room, target, {
              type: 'waiting:denied',
              error: 'Chủ trì đã từ chối yêu cầu tham gia phòng họp.',
            });
            room.waitingSockets.delete(target);
            broadcastRoomWs(room, {
              type: 'waiting:update',
              waiting: Array.from(room.waitingRoom.values()).map(toPublicWaiting),
            });
          }
          return;
        }

        if (type === 'breakout:create' && isHost) {
          const count = Math.max(2, Math.min(6, Number(msg.count) || 2));
          const autoAssign = msg.autoAssign !== false;
          room.breakoutRooms = Array.from({ length: count }, (_, idx) => ({
            id: `bo_${idx + 1}`,
            name: `Nhóm ${idx + 1}`,
          }));
          room.breakoutAnnouncement = null;
          if (autoAssign) {
            const list = Array.from(room.participants.values());
            list.forEach((part, idx) => {
              part.breakoutRoomId = room.breakoutRooms[idx % room.breakoutRooms.length].id;
            });
          }
          broadcastRoomWs(room, {
            type: 'room:meta',
            room: toPublicRoomMeta(room),
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
          return;
        }

        if (type === 'breakout:move') {
          const targetPid = sanitizePeerId(msg.targetPeerId) || joinedPeerId;
          const targetBo = String(msg.breakoutRoomId || '').trim();
          if (isHost || targetPid === joinedPeerId) {
            const p = room.participants.get(targetPid);
            if (p && (targetBo === '' || room.breakoutRooms.some((b) => b.id === targetBo))) {
              p.breakoutRoomId = targetBo;
              broadcastRoomWs(room, {
                type: 'peer:state',
                roomId: joinedRoomId,
                room: toPublicRoomMeta(room),
                participants: Array.from(room.participants.values()).map(toPublicParticipant),
              });
            }
          }
          return;
        }

        if (type === 'breakout:broadcast' && isHost) {
          const text = clampText(msg.text, 240);
          if (text) {
            room.breakoutAnnouncement = {
              id: `ba_${Date.now().toString(36)}`,
              byName: me?.name || 'Chủ trì',
              text,
              ts: new Date().toISOString(),
            };
            broadcastRoomWs(room, {
              type: 'breakout:announcement',
              announcement: room.breakoutAnnouncement,
              room: toPublicRoomMeta(room),
            });
          }
          return;
        }

        if (type === 'breakout:close' && isHost) {
          room.breakoutRooms = [];
          room.breakoutAnnouncement = null;
          room.participants.forEach((part) => {
            part.breakoutRoomId = '';
          });
          broadcastRoomWs(room, {
            type: 'room:meta',
            room: toPublicRoomMeta(room),
            participants: Array.from(room.participants.values()).map(toPublicParticipant),
          });
          return;
        }

        if (type === 'chat:toggle' && isHost) {
          room.chatDisabled = Boolean(msg.disabled);
          broadcastRoomWs(room, { type: 'room:meta', room: toPublicRoomMeta(room) });
          return;
        }

        if (type === 'chat:send') {
          if (room.chatDisabled && !isHost) {
            ws.send(
              JSON.stringify({
                type: 'chat:error',
                error: 'Chủ trì đang tạm khóa chat trong phòng họp.',
              })
            );
            return;
          }
          const content = clampText(msg.content, 1000);
          const attachment = sanitizeAttachment(msg.attachment);
          if (!content && !attachment) return;
          const msgItem: MeetChatMessage = {
            id: clampText(msg.clientMsgId, 64) || `mchat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            roomId: joinedRoomId,
            breakoutRoomId: me?.breakoutRoomId || '',
            senderPeerId: joinedPeerId,
            senderName: me?.name || authPayload.fullName || 'Thành viên',
            senderRole: authPayload.role === 'manager' ? 'Quản lý' : 'Nhân viên',
            content,
            attachment,
            createdAt: new Date().toISOString(),
          };
          if (!room.chatMessages.some((m) => m.id === msgItem.id)) {
            room.chatMessages = [...room.chatMessages.slice(-199), msgItem];
            broadcastRoomWs(room, { type: 'chat:message', message: msgItem });
          }
          return;
        }

        if (type === 'transcript:append') {
          const text = clampText(msg.text, 500);
          if (!text) return;
          const entry: MeetTranscriptEntry = {
            id: clampText(msg.entryId, 64) || `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            roomId: joinedRoomId,
            peerId: joinedPeerId,
            speakerName: me?.name || authPayload.fullName || 'Thành viên',
            text,
            createdAt: new Date().toISOString(),
          };
          if (!room.transcript.some((x) => x.id === entry.id)) {
            room.transcript = [...room.transcript.slice(-249), entry];
            broadcastRoomWs(room, { type: 'transcript:entry', entry });
          }
          return;
        }

        if (type === 'transcript:clear' && isHost) {
          room.transcript = [];
          broadcastRoomWs(room, { type: 'transcript:clear' });
          return;
        }

        if (type === 'reaction' && me) {
          const emoji = clampText(msg.emoji, 8);
          if (!emoji) return;
          const env: MeetSignalEnvelope = {
            id: `rx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'reaction',
            fromPeerId: joinedPeerId,
            fromName: me.name,
            payload: { emoji },
            createdAt: Date.now(),
          };
          room.participants.forEach((_, pid) => {
            if (pid !== joinedPeerId) enqueueSignalForPeer(room, pid, env);
          });
          return;
        }

        if (type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
          return;
        }

        if (type === 'leave') {
          removePeerFromRoom(joinedRoomId, joinedPeerId);
          joinedRoomId = '';
          joinedPeerId = '';
        }
      });

      ws.on('close', () => {
        if (joinedRoomId && joinedPeerId) {
          removePeerFromRoom(joinedRoomId, joinedPeerId);
        }
      });
        }
      );
    })
    .catch(() => {
      // Serverless environments without ws use HTTP polling signaling routes seamlessly.
    });
}
