import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

export type PvpGameType = 'caro' | 'connect4' | 'minichess' | 'quiz';
export type PvpRoomStatus = 'waiting' | 'playing' | 'finished';
export type PvpTurn = 'host' | 'guest';
export type PvpWinner = '' | 'host' | 'guest' | 'draw';

export interface PvpRoomDoc {
  roomCode: string;
  gameType: PvpGameType;
  status: PvpRoomStatus;
  hostUid: string;
  hostName: string;
  guestUid: string;
  guestName: string;
  wagerPoints: number;
  turn: PvpTurn;
  board: Array<string | number>;
  lastMove: string;
  hostScore: number;
  guestScore: number;
  winner: PvpWinner;
  lastReaction: string;
  rematchCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PvpQuizQuestion {
  id: number;
  qVi: string;
  qEn: string;
  optionsVi: string[];
  optionsEn: string[];
  answer: number;
}

export const PVP_COFFEE_QUIZ_BANK: PvpQuizQuestion[] = [
  {
    id: 1,
    qVi: 'Nhiệt độ nước chuẩn thường dùng cho Pour-over V60 hạt rang vừa (Medium) là bao nhiêu?',
    qEn: 'What is the standard water temperature for a Medium-roast V60 Pour-over?',
    optionsVi: ['72°C – 78°C', '88°C – 93°C', '100°C sôi bùng', '60°C – 65°C'],
    optionsEn: ['72°C – 78°C', '88°C – 93°C', '100°C rolling boil', '60°C – 65°C'],
    answer: 1,
  },
  {
    id: 2,
    qVi: 'Tỉ lệ pha Espresso chuẩn (Normale 1:2) với 18g bột cà phê sẽ cho ra bao nhiêu gram chiết xuất?',
    qEn: 'A standard 1:2 Espresso ratio with 18g dose yields how many grams of espresso?',
    optionsVi: ['18g', '27g', '36g', '54g'],
    optionsEn: ['18g', '27g', '36g', '54g'],
    answer: 2,
  },
  {
    id: 3,
    qVi: 'Vùng trồng Arabica Cầu Đất nổi tiếng của Việt Nam thuộc tỉnh nào?',
    qEn: 'Which Vietnamese province is home to the famous Cau Dat Arabica region?',
    optionsVi: ['Đắk Lắk', 'Lâm Đồng', 'Gia Lai', 'Sơn La'],
    optionsEn: ['Dak Lak', 'Lam Dong', 'Gia Lai', 'Son La'],
    answer: 1,
  },
  {
    id: 4,
    qVi: 'Trong rang cà phê, tỷ lệ DTR (Development Time Ratio) lý tưởng phổ biến nằm trong khoảng nào?',
    qEn: 'In coffee roasting, what is the commonly targeted Development Time Ratio (DTR)?',
    optionsVi: ['5% – 8%', '15% – 25%', '40% – 55%', '60% – 75%'],
    optionsEn: ['5% – 8%', '15% – 25%', '40% – 55%', '60% – 75%'],
    answer: 1,
  },
  {
    id: 5,
    qVi: 'Phương pháp sơ chế "Honey Process" có đặc trưng nổi bật là gì?',
    qEn: 'What defines the "Honey Process" in green coffee processing?',
    optionsVi: [
      'Trộn thêm mật ong rừng khi phơi',
      'Giữ lại một phần lớp nhớt quả (mucilage) khi phơi khô',
      'Ngâm hạt trong nước sôi 24 giờ',
      'Rang hạt cùng đường caramel',
    ],
    optionsEn: [
      'Mixing wild honey during drying',
      'Leaving part of the fruit mucilage on the parchment while drying',
      'Soaking beans in boiling water for 24h',
      'Roasting beans with caramelized sugar',
    ],
    answer: 1,
  },
  {
    id: 6,
    qVi: 'Giữa Arabica và Robusta, loại hạt nào thường có hàm lượng Caffeine cao gấp ~2 lần?',
    qEn: 'Between Arabica and Robusta, which species typically contains ~2x more caffeine?',
    optionsVi: ['Arabica', 'Robusta', 'Bằng nhau tuyệt đối', 'Liberica không có caffeine'],
    optionsEn: ['Arabica', 'Robusta', 'Identical levels', 'Liberica has zero caffeine'],
    answer: 1,
  },
  {
    id: 7,
    qVi: 'Nếu ly Espresso chảy quá nhanh (12 giây) và có vị chua gắt loãng, bạn nên chỉnh máy xay thế nào?',
    qEn: 'If an Espresso pulls too fast (12s) and tastes sour & watery, how should you adjust the grinder?',
    optionsVi: ['Xay thô hơn (Coarser)', 'Xay mịn hơn (Finer)', 'Giảm lượng bột đi nửa', 'Giảm nhiệt độ nước xuống 70°C'],
    optionsEn: ['Grind coarser', 'Grind finer', 'Halve the dose', 'Drop water temp to 70°C'],
    answer: 1,
  },
  {
    id: 8,
    qVi: 'Tiếng "First Crack" khi rang cà phê xảy ra do nguyên nhân vật lý chính nào?',
    qEn: 'What physical event primarily causes "First Crack" during coffee roasting?',
    optionsVi: [
      'Hơi nước & khí CO₂ tích áp lực phá vỡ cấu trúc thành tế bào hạt',
      'Hạt cà phê bị cháy hoàn toàn lớp dầu bề mặt',
      'Trống rang bị kẹt cơ khí',
      'Đường sucrose đông đặc lại',
    ],
    optionsEn: [
      'Built-up steam & CO₂ pressure fracturing the bean cellular structure',
      'Surface oils igniting completely',
      'Roaster drum friction',
      'Sucrose freezing solid',
    ],
    answer: 0,
  },
  {
    id: 9,
    qVi: 'Nhiệt độ đánh bọt sữa (Microfoam) lý tưởng cho Latte Art để giữ vị ngọt tự nhiên là khoảng nào?',
    qEn: 'What is the ideal milk steaming temperature for sweet Latte Art microfoam?',
    optionsVi: ['35°C – 40°C', '58°C – 65°C', '85°C – 95°C', '100°C'],
    optionsEn: ['35°C – 40°C', '58°C – 65°C', '85°C – 95°C', '100°C'],
    answer: 1,
  },
  {
    id: 10,
    qVi: 'Chỉ số TDS (Total Dissolved Solids) thường được dùng để đo điều gì trong ly cà phê?',
    qEn: 'What does TDS (Total Dissolved Solids) measure in brewed coffee?',
    optionsVi: [
      'Độ ẩm của hạt nhân xanh',
      'Nồng độ chất hòa tan cà phê trong nước chiết xuất',
      'Tốc độ quay của lưỡi dao máy xay',
      'Độ cao của nông trại',
    ],
    optionsEn: [
      'Moisture content of green beans',
      'Concentration of dissolved coffee solids in the brew',
      'Grinder burr RPM',
      'Farm elevation',
    ],
    answer: 1,
  },
];

// Initial board constructors per game type (strictly <= 225 elements of string/int to satisfy Firestore rules)
export function createInitialBoard(gameType: PvpGameType): Array<string | number> {
  if (gameType === 'caro') {
    return Array.from({ length: 225 }, () => 0); // 15x15: 0 empty, 1 host (X), 2 guest (O)
  }
  if (gameType === 'connect4') {
    return Array.from({ length: 42 }, () => 0); // 6 rows x 7 cols: 0 empty, 1 host, 2 guest
  }
  if (gameType === 'minichess') {
    // 6x6 Los Alamos Chess: top rows = guest (black, lowercase), bottom rows = host (white, uppercase)
    // Pieces: r=Rook, n=Knight, q=Queen, k=King, p=Pawn, ''=empty
    return [
      'r', 'n', 'q', 'k', 'n', 'r',
      'p', 'p', 'p', 'p', 'p', 'p',
      '', '', '', '', '', '',
      '', '', '', '', '', '',
      'P', 'P', 'P', 'P', 'P', 'P',
      'R', 'N', 'Q', 'K', 'N', 'R',
    ];
  }
  // Quiz: board[0] = current question index (0..7), board[1..8] = picked option history encoded
  return [0, -1, -1, -1, -1, -1, -1, -1, -1];
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ROAR-${suffix}`;
}

export function getSeededQuizQuestions(roomCode: string): PvpQuizQuestion[] {
  let seed = 0;
  for (let i = 0; i < roomCode.length; i++) {
    seed = (seed * 31 + roomCode.charCodeAt(i)) % 9973;
  }
  const copy = [...PVP_COFFEE_QUIZ_BANK];
  for (let i = copy.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, 8);
}

// --- Caro 15x15 Win Checker ---
export function checkCaroWinner(board: Array<string | number>, lastIdx: number): PvpWinner {
  const mark = Number(board[lastIdx]);
  if (mark !== 1 && mark !== 2) return '';
  const size = 15;
  const r0 = Math.floor(lastIdx / size);
  const c0 = lastIdx % size;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < size && c >= 0 && c < size && Number(board[r * size + c]) === mark) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (count >= 5) {
      return mark === 1 ? 'host' : 'guest';
    }
  }
  if (board.every((cell) => Number(cell) !== 0)) return 'draw';
  return '';
}

// --- Connect 4 (6 rows x 7 cols) Drop & Win Checker ---
export function dropConnect4Piece(
  board: Array<string | number>,
  col: number,
  mark: 1 | 2
): { nextBoard: number[]; placedIdx: number } | null {
  if (col < 0 || col >= 7) return null;
  for (let r = 5; r >= 0; r--) {
    const idx = r * 7 + col;
    if (Number(board[idx]) === 0) {
      const nextBoard = board.map((v) => Number(v));
      nextBoard[idx] = mark;
      return { nextBoard, placedIdx: idx };
    }
  }
  return null;
}

export function checkConnect4Winner(board: number[], lastIdx: number): PvpWinner {
  const mark = board[lastIdx];
  if (mark !== 1 && mark !== 2) return '';
  const r0 = Math.floor(lastIdx / 7);
  const c0 = lastIdx % 7;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    let count = 1;
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < 6 && c >= 0 && c < 7 && board[r * 7 + c] === mark) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (count >= 4) return mark === 1 ? 'host' : 'guest';
  }
  if (board.every((cell) => cell !== 0)) return 'draw';
  return '';
}

// --- Tactical Mini-Chess 6x6 Helpers ---
export function isHostPiece(piece: string): boolean {
  return piece.length === 1 && piece === piece.toUpperCase();
}
export function isGuestPiece(piece: string): boolean {
  return piece.length === 1 && piece === piece.toLowerCase();
}

export function getMiniChessLegalMoves(board: string[], fromIdx: number, side: PvpTurn): number[] {
  const piece = board[fromIdx] || '';
  if (!piece) return [];
  if (side === 'host' && !isHostPiece(piece)) return [];
  if (side === 'guest' && !isGuestPiece(piece)) return [];

  const r = Math.floor(fromIdx / 6);
  const c = fromIdx % 6;
  const moves: number[] = [];
  const isAlly = (p: string) => (side === 'host' ? isHostPiece(p) : isGuestPiece(p));
  const isEnemy = (p: string) => (side === 'host' ? isGuestPiece(p) : isHostPiece(p));
  const type = piece.toLowerCase();

  const trySlide = (dirs: Array<[number, number]>, maxSteps = 5) => {
    for (const [dr, dc] of dirs) {
      for (let s = 1; s <= maxSteps; s++) {
        const nr = r + dr * s;
        const nc = c + dc * s;
        if (nr < 0 || nr >= 6 || nc < 0 || nc >= 6) break;
        const target = board[nr * 6 + nc] || '';
        if (!target) {
          moves.push(nr * 6 + nc);
        } else {
          if (isEnemy(target)) moves.push(nr * 6 + nc);
          break;
        }
      }
    }
  };

  if (type === 'p') {
    const dir = side === 'host' ? -1 : 1;
    const nr = r + dir;
    if (nr >= 0 && nr < 6) {
      if (!board[nr * 6 + c]) moves.push(nr * 6 + c);
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        if (nc >= 0 && nc < 6 && isEnemy(board[nr * 6 + nc] || '')) {
          moves.push(nr * 6 + nc);
        }
      }
    }
  } else if (type === 'n') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 6 && nc >= 0 && nc < 6) {
        const target = board[nr * 6 + nc] || '';
        if (!isAlly(target)) moves.push(nr * 6 + nc);
      }
    }
  } else if (type === 'r') {
    trySlide([[0, 1], [0, -1], [1, 0], [-1, 0]]);
  } else if (type === 'q') {
    trySlide([[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
  } else if (type === 'k') {
    trySlide([[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]], 1);
  }

  return moves;
}

export function applyMiniChessMove(
  board: string[],
  fromIdx: number,
  toIdx: number,
  side: PvpTurn
): { nextBoard: string[]; winner: PvpWinner; captured: string } {
  const nextBoard = [...board];
  let piece = nextBoard[fromIdx];
  const captured = nextBoard[toIdx] || '';
  nextBoard[fromIdx] = '';
  const toRow = Math.floor(toIdx / 6);
  // Pawn promotion to Queen
  if (piece === 'P' && toRow === 0) piece = 'Q';
  if (piece === 'p' && toRow === 5) piece = 'q';
  nextBoard[toIdx] = piece;

  let winner: PvpWinner = '';
  if (captured === 'k') winner = 'host';
  else if (captured === 'K') winner = 'guest';

  return { nextBoard, winner, captured };
}

// --- Firestore Real-Time Operations ---
export async function createPvpRoom(params: {
  gameType: PvpGameType;
  hostName: string;
  wagerPoints: number;
}): Promise<PvpRoomDoc> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Vui lòng đăng nhập Google để tạo phòng đấu trực tiếp 1v1.');
  }
  const db = getFirebaseDb();
  const roomCode = generateRoomCode();
  const safeName = (params.hostName || currentUser.displayName || 'ROAR Player').trim().slice(0, 72) || 'ROAR Player';
  const safeWager = Math.max(0, Math.min(500, Math.round(Number(params.wagerPoints) || 0)));

  const payload = {
    roomCode,
    gameType: params.gameType,
    status: 'waiting' as PvpRoomStatus,
    hostUid: currentUser.uid,
    hostName: safeName,
    guestUid: '',
    guestName: '',
    wagerPoints: safeWager,
    turn: 'host' as PvpTurn,
    board: createInitialBoard(params.gameType),
    lastMove: '',
    hostScore: 0,
    guestScore: 0,
    winner: '' as PvpWinner,
    lastReaction: '',
    rematchCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'pvp_rooms', roomCode), payload);
    return { ...payload, createdAt: null, updatedAt: null };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `pvp_rooms/${roomCode}`);
    throw err;
  }
}

export async function joinPvpRoom(roomCode: string, guestName: string): Promise<void> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Vui lòng đăng nhập Google để tham gia phòng đấu 1v1.');
  }
  const cleanCode = roomCode.trim().toUpperCase();
  const db = getFirebaseDb();
  const safeName = (guestName || currentUser.displayName || 'Challenger').trim().slice(0, 72) || 'Challenger';

  try {
    await updateDoc(doc(db, 'pvp_rooms', cleanCode), {
      guestUid: currentUser.uid,
      guestName: safeName,
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pvp_rooms/${cleanCode}`);
    throw err;
  }
}

export async function commitPvpMove(
  roomCode: string,
  patch: {
    board: Array<string | number>;
    turn: PvpTurn;
    lastMove: string;
    hostScore: number;
    guestScore: number;
    status: PvpRoomStatus;
    winner: PvpWinner;
    lastReaction?: string;
  }
): Promise<void> {
  const db = getFirebaseDb();
  const cleanCode = roomCode.trim().toUpperCase();
  const updatePayload: Record<string, unknown> = {
    board: patch.board,
    turn: patch.turn,
    lastMove: patch.lastMove.slice(0, 80),
    hostScore: Math.max(0, Math.min(100000, Math.round(patch.hostScore))),
    guestScore: Math.max(0, Math.min(100000, Math.round(patch.guestScore))),
    status: patch.status,
    winner: patch.winner,
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.lastReaction === 'string') {
    updatePayload.lastReaction = patch.lastReaction.slice(0, 64);
  }
  try {
    await updateDoc(doc(db, 'pvp_rooms', cleanCode), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pvp_rooms/${cleanCode}`);
    throw err;
  }
}

export async function sendPvpReaction(roomCode: string, reactionLabel: string): Promise<void> {
  const db = getFirebaseDb();
  const cleanCode = roomCode.trim().toUpperCase();
  try {
    await updateDoc(doc(db, 'pvp_rooms', cleanCode), {
      lastReaction: reactionLabel.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pvp_rooms/${cleanCode}`);
  }
}

export async function requestPvpRematch(room: PvpRoomDoc): Promise<void> {
  const db = getFirebaseDb();
  const cleanCode = room.roomCode.trim().toUpperCase();
  const nextStarter: PvpTurn = room.rematchCount % 2 === 0 ? 'guest' : 'host';
  try {
    await updateDoc(doc(db, 'pvp_rooms', cleanCode), {
      board: createInitialBoard(room.gameType),
      turn: nextStarter,
      lastMove: '',
      hostScore: 0,
      guestScore: 0,
      status: 'playing',
      winner: '',
      rematchCount: room.rematchCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `pvp_rooms/${cleanCode}`);
    throw err;
  }
}

export function subscribePvpRoom(
  roomCode: string,
  onData: (room: PvpRoomDoc | null) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  const cleanCode = roomCode.trim().toUpperCase();
  return onSnapshot(
    doc(db, 'pvp_rooms', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as PvpRoomDoc);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `pvp_rooms/${cleanCode}`);
      onError?.(err);
    }
  );
}

export function subscribeWaitingPvpRooms(
  onData: (rooms: PvpRoomDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  const q = query(collection(db, 'pvp_rooms'), where('status', '==', 'waiting'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const list: PvpRoomDoc[] = [];
      snap.forEach((docSnap) => {
        list.push(docSnap.data() as PvpRoomDoc);
      });
      list.sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'pvp_rooms');
      onError?.(err);
    }
  );
}

// Local match history persistence fallback when server API isn't available
export interface LocalPvpHistoryEntry {
  id: string;
  roomCode: string;
  gameType: PvpGameType;
  opponentName: string;
  outcome: 'win' | 'loss' | 'draw';
  wagerPoints: number;
  pointsDelta: number;
  createdAt: string;
}

const PVP_HISTORY_KEY = 'roar_pvp_match_history_v1';

export function readLocalPvpHistory(): LocalPvpHistoryEntry[] {
  try {
    const raw = localStorage.getItem(PVP_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function appendLocalPvpHistory(entry: LocalPvpHistoryEntry): LocalPvpHistoryEntry[] {
  const existing = readLocalPvpHistory().filter((item) => item.id !== entry.id);
  const next = [entry, ...existing].slice(0, 30);
  try {
    localStorage.setItem(PVP_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  return next;
}
