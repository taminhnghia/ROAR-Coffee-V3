import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

export interface SupportChatOfferItem {
  productId: number;
  slug: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  unitPriceVnd: number;
  unitPriceUsd: number;
  quantity: number;
  imageKey: string;
}

export interface SupportChatThread {
  chatId: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  memberCode: string;
  status: 'open' | 'resolved';
  lastMessage: string;
  lastSender: 'customer' | 'admin';
  unreadForAdmin: number;
  unreadForCustomer: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SupportChatMessage {
  msgId: string;
  senderUid: string;
  senderRole: 'customer' | 'admin';
  senderName: string;
  text: string;
  offerType: 'none' | 'voucher' | 'cart_offer';
  offerCode: string;
  offerTitle: string;
  offerItems: SupportChatOfferItem[];
  createdAt?: Timestamp | null;
}

export function buildCustomerChatId(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return `chat_${clean}`;
}

export async function ensureCustomerSupportThread(profile: {
  name?: string;
  email?: string;
  memberCode?: string;
}): Promise<SupportChatThread> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Vui lòng đăng nhập Google để mở cuộc trò chuyện trực tiếp với CSKH ROAR.');
  }
  const db = getFirebaseDb();
  const chatId = buildCustomerChatId(currentUser.uid);
  const ref = doc(db, 'support_chats', chatId);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return snap.data() as SupportChatThread;
  }

  const customerName = (profile.name || currentUser.displayName || 'Khách hàng ROAR').trim().slice(0, 96) || 'Khách hàng ROAR';
  const customerEmail = (profile.email || currentUser.email || '').trim().slice(0, 155);
  const memberCode = (profile.memberCode || '').trim().slice(0, 44);

  const payload = {
    chatId,
    customerUid: currentUser.uid,
    customerName,
    customerEmail,
    memberCode,
    status: 'open' as const,
    lastMessage: '',
    lastSender: 'customer' as const,
    unreadForAdmin: 0,
    unreadForCustomer: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return { ...payload, createdAt: null, updatedAt: null };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `support_chats/${chatId}`);
    throw err;
  }
}

export async function sendCustomerSupportMessage(
  text: string,
  profile: { name?: string; email?: string; memberCode?: string },
  currentUnreadForAdmin = 0
): Promise<void> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Vui lòng đăng nhập Google để gửi tin nhắn.');
  }
  const cleanText = text.trim().slice(0, 1180);
  if (!cleanText) return;

  const thread = await ensureCustomerSupportThread(profile);
  const db = getFirebaseDb();
  const msgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const senderName = (profile.name || currentUser.displayName || 'Khách hàng ROAR').trim().slice(0, 96) || 'Khách hàng ROAR';

  try {
    await setDoc(doc(db, 'support_chats', thread.chatId, 'messages', msgId), {
      msgId,
      senderUid: currentUser.uid,
      senderRole: 'customer',
      senderName,
      text: cleanText,
      offerType: 'none',
      offerCode: '',
      offerTitle: '',
      offerItems: [],
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'support_chats', thread.chatId), {
      lastMessage: cleanText.slice(0, 380),
      lastSender: 'customer',
      unreadForAdmin: Math.min(999, Math.max(1, currentUnreadForAdmin + 1)),
      unreadForCustomer: 0,
      status: 'open',
      customerName: senderName,
      customerEmail: (profile.email || currentUser.email || '').trim().slice(0, 155),
      memberCode: (profile.memberCode || '').trim().slice(0, 44),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `support_chats/${thread.chatId}`);
    throw err;
  }
}

export async function sendAdminSupportReply(params: {
  chatId: string;
  text: string;
  adminName?: string;
  offerType?: 'none' | 'voucher' | 'cart_offer';
  offerCode?: string;
  offerTitle?: string;
  offerItems?: SupportChatOfferItem[];
  currentUnreadForCustomer?: number;
}): Promise<void> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Cần đăng nhập tài khoản Google Quản trị để phản hồi khách hàng.');
  }
  const cleanText = params.text.trim().slice(0, 1180);
  if (!cleanText) return;

  const db = getFirebaseDb();
  const msgId = `a_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const senderName = (params.adminName || currentUser.displayName || 'ROAR CSKH').trim().slice(0, 96) || 'ROAR CSKH';
  const offerType = params.offerType || 'none';
  const offerCode = (params.offerCode || '').trim().slice(0, 60);
  const offerTitle = (params.offerTitle || '').trim().slice(0, 150);
  const offerItems = Array.isArray(params.offerItems) ? params.offerItems.slice(0, 12) : [];

  try {
    await setDoc(doc(db, 'support_chats', params.chatId, 'messages', msgId), {
      msgId,
      senderUid: currentUser.uid,
      senderRole: 'admin',
      senderName,
      text: cleanText,
      offerType,
      offerCode,
      offerTitle,
      offerItems,
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'support_chats', params.chatId), {
      lastMessage: cleanText.slice(0, 380),
      lastSender: 'admin',
      unreadForAdmin: 0,
      unreadForCustomer: Math.min(999, Math.max(1, (params.currentUnreadForCustomer || 0) + 1)),
      status: 'open',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `support_chats/${params.chatId}`);
    throw err;
  }
}

export async function updateSupportThreadStatus(
  chatId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  const db = getFirebaseDb();
  try {
    await updateDoc(doc(db, 'support_chats', chatId), {
      status,
      unreadForAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `support_chats/${chatId}`);
    throw err;
  }
}

export async function markCustomerReadThread(chatId: string): Promise<void> {
  const db = getFirebaseDb();
  try {
    await updateDoc(doc(db, 'support_chats', chatId), {
      unreadForCustomer: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // ignore passive read receipts
  }
}

export function subscribeCustomerSupportThread(
  uid: string,
  onData: (thread: SupportChatThread | null) => void
): () => void {
  const db = getFirebaseDb();
  const chatId = buildCustomerChatId(uid);
  return onSnapshot(
    doc(db, 'support_chats', chatId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as SupportChatThread) : null);
    },
    () => {
      onData(null);
    }
  );
}

export function subscribeSupportMessages(
  chatId: string,
  onData: (messages: SupportChatMessage[]) => void
): () => void {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'support_chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportChatMessage[] = [];
      snap.forEach((d) => list.push(d.data() as SupportChatMessage));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, `support_chats/${chatId}/messages`);
    }
  );
}

export function subscribeAllSupportThreadsAdmin(
  onData: (threads: SupportChatThread[]) => void,
  onError?: (err: Error) => void
): () => void {
  const db = getFirebaseDb();
  const q = query(collection(db, 'support_chats'), orderBy('updatedAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportChatThread[] = [];
      snap.forEach((d) => list.push(d.data() as SupportChatThread));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'support_chats');
      onError?.(err);
    }
  );
}
