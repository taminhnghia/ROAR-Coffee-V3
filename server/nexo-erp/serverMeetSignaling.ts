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
  joinedAt: string;
  lastSeenMs: number;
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
  participants: Map<string, MeetParticipantInfo>;
  sockets: Map<string, MeetSocketLike>;
  signalQueues: Map<string, MeetSignalEnvelope[]>;
}

export interface MeetSignalingDeps {
  requireMemberSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: { sub: string; role: string; fullName?: string; email?: string } } | null;
  verifyAuthToken: (
    token: string
  ) => { sub: string; role: string; fullName?: string; email?: string } | null;
}

const rooms = new Map<string, MeetRoomInternal>();
const STALE_HTTP_PEER_MS = 35_000;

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
    joinedAt: p.joinedAt,
  };
}

function getOrCreateRoom(roomId: string, channelName?: string): MeetRoomInternal {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      roomId,
      channelName: clampText(channelName, 100) || `Phòng họp #${roomId}`,
      startedAt: new Date().toISOString(),
      participants: new Map(),
      sockets: new Map(),
      signalQueues: new Map(),
    };
    rooms.set(roomId, room);
  } else if (channelName && channelName.trim()) {
    room.channelName = clampText(channelName, 100);
  }
  return room;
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

function removePeerFromRoom(roomId: string, peerId: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  const existed = room.participants.delete(peerId);
  room.sockets.delete(peerId);
  room.signalQueues.delete(peerId);
  if (existed) {
    broadcastRoomWs(room, {
      type: 'peer:left',
      roomId,
      peerId,
      participants: Array.from(room.participants.values()).map(toPublicParticipant),
    });
  }
  if (room.participants.size === 0) {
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
          participantCount: r.participants.size,
          participantNames: publicList.map((p) => p.name),
          participants: publicList,
        };
      });
    res.json({ rooms: active });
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

    const room = getOrCreateRoom(roomId, req.body?.channelName);
    const participant: MeetParticipantInfo = {
      peerId,
      userId: session.payload.sub,
      name: clampText(req.body?.name, 80) || session.payload.fullName || 'Thành viên NEXO',
      role: session.payload.role === 'manager' ? 'Quản lý' : 'Nhân viên',
      micOn: req.body?.micOn !== false,
      camOn: Boolean(req.body?.camOn),
      screenSharing: Boolean(req.body?.screenSharing),
      handRaised: false,
      joinedAt: room.participants.get(peerId)?.joinedAt || new Date().toISOString(),
      lastSeenMs: Date.now(),
    };
    const isNew = !room.participants.has(peerId);
    room.participants.set(peerId, participant);

    const list = Array.from(room.participants.values()).map(toPublicParticipant);
    if (isNew) {
      broadcastRoomWs(
        room,
        { type: 'peer:joined', roomId, peer: toPublicParticipant(participant), participants: list },
        peerId
      );
    }
    res.json({
      ok: true,
      room: {
        roomId: room.roomId,
        channelName: room.channelName,
        startedAt: room.startedAt,
      },
      participants: list,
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

  // Poll pending signals + latest room participants + refresh heartbeat
  app.get('/api/erp/discuss/meetings/:roomId/poll', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const roomId = sanitizeRoomId(req.params.roomId);
    const peerId = sanitizePeerId(req.query.peerId);
    const room = rooms.get(roomId);
    if (!room) {
      res.json({ participants: [], signals: [] });
      return;
    }
    const p = room.participants.get(peerId);
    if (p) p.lastSeenMs = Date.now();
    const signals = room.signalQueues.get(peerId) || [];
    room.signalQueues.set(peerId, []);
    res.json({
      participants: Array.from(room.participants.values()).map(toPublicParticipant),
      signals,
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
          const payload = deps.verifyAuthToken(token);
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
          authPayload: { sub: string; role: string; fullName?: string }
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

          if (joinedRoomId && joinedPeerId && (joinedRoomId !== roomId || joinedPeerId !== peerId)) {
            removePeerFromRoom(joinedRoomId, joinedPeerId);
          }

          joinedRoomId = roomId;
          joinedPeerId = peerId;

          const room = getOrCreateRoom(roomId, String(msg.channelName || ''));
          const participant: MeetParticipantInfo = {
            peerId,
            userId: authPayload.sub,
            name: clampText(msg.name, 80) || authPayload.fullName || 'Thành viên NEXO',
            role: authPayload.role === 'manager' ? 'Quản lý' : 'Nhân viên',
            micOn: msg.micOn !== false,
            camOn: Boolean(msg.camOn),
            screenSharing: Boolean(msg.screenSharing),
            handRaised: Boolean(msg.handRaised),
            joinedAt: room.participants.get(peerId)?.joinedAt || new Date().toISOString(),
            lastSeenMs: Date.now(),
          };

          room.participants.set(peerId, participant);
          room.sockets.set(peerId, ws);

          const participants = Array.from(room.participants.values()).map(toPublicParticipant);

          // Deliver initial authoritative room state to joining peer
          ws.send(
            JSON.stringify({
              type: 'room:state',
              room: {
                roomId: room.roomId,
                channelName: room.channelName,
                startedAt: room.startedAt,
              },
              participants,
            })
          );

          // Notify other peers so existing peers can initiate/accept WebRTC handshakes
          broadcastRoomWs(
            room,
            {
              type: 'peer:joined',
              roomId,
              peer: toPublicParticipant(participant),
              participants,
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
