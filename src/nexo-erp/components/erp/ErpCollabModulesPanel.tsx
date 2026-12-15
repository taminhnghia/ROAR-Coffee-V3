import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Hash,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Ticket,
  Users,
  Video,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { InternalVideoMeetingModal } from './InternalVideoMeetingModal';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ActiveMeetingRoomSummary {
  roomId: string;
  channelName: string;
  participantCount: number;
  participantNames?: string[];
  participants?: Array<{ peerId?: string; name?: string }>;
  startedAt: string;
}

interface ErpCollabModulesPanelProps {
  activeSubModule: Extract<ErpSubModuleId, 'discuss' | 'knowledge_lms' | 'events_surveys'>;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onRefreshState?: () => void;
  isManager: boolean;
  currentUserName?: string;
  autoJoinMeetRoomId?: string | null;
  onClearAutoJoinMeet?: () => void;
}

export const ErpCollabModulesPanel: React.FC<ErpCollabModulesPanelProps> = ({
  activeSubModule,
  state,
  onStateChange,
  onRefreshState,
  isManager,
  currentUserName = 'Thành viên NEXO',
  autoJoinMeetRoomId,
  onClearAutoJoinMeet,
}) => {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // --- C9: Discuss & Video Meeting ---
  const [activeChannelId, setActiveChannelId] = useState(
    state.discussChannels?.[0]?.id || 'ch_general'
  );
  const [msgText, setMsgText] = useState('');
  const [msgRefTag, setMsgRefTag] = useState('');
  const [newChName, setNewChName] = useState('');
  const [newChDesc, setNewChDesc] = useState('');
  const [activeMeetings, setActiveMeetings] = useState<ActiveMeetingRoomSummary[]>([]);
  const [joinedMeeting, setJoinedMeeting] = useState<{
    roomId: string;
    roomName: string;
    initialMode: 'video' | 'audio';
  } | null>(null);

  // --- C10: Knowledge & LMS ---
  const [kbTab, setKbTab] = useState<'wiki' | 'lms'>('wiki');
  const [kbQuery, setKbQuery] = useState('');
  const [kbTitle, setKbTitle] = useState('');
  const [kbCat, setKbCat] = useState('Quy trình vận hành');
  const [kbContent, setKbContent] = useState('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, Record<number, number>>>({});
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseDept, setNewCourseDept] = useState('Toàn công ty');
  const [newCourseSummary, setNewCourseSummary] = useState('');
  const [newCourseLessons, setNewCourseLessons] = useState('');

  // --- C11: Events & Surveys ---
  const [esTab, setEsTab] = useState<'events' | 'surveys'>('events');
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [evtLoc, setEvtLoc] = useState('');
  const [evtCap, setEvtCap] = useState(50);
  const [regEventId, setRegEventId] = useState(state.events?.[0]?.id || '');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');

  const [srvTitle, setSrvTitle] = useState('');
  const [srvAudience, setSrvAudience] = useState('Khách hàng & Đại lý');
  const [srvQ1, setSrvQ1] = useState('');
  const [srvRespName, setSrvRespName] = useState('');
  const [srvAnswers, setSrvAnswers] = useState<Record<string, Record<string, string>>>({});

  const fetchActiveMeetings = useCallback(async () => {
    try {
      const res = await memberAuthFetch('/api/erp/discuss/meetings/active');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.rooms)) {
        setActiveMeetings(data.rooms);
      }
    } catch {
      // ignore transient network error
    }
  }, []);

  useEffect(() => {
    if (activeSubModule !== 'discuss') return;
    fetchActiveMeetings();
    const timer = window.setInterval(fetchActiveMeetings, 6000);
    return () => window.clearInterval(timer);
  }, [activeSubModule, fetchActiveMeetings]);

  useEffect(() => {
    if (!autoJoinMeetRoomId || activeSubModule !== 'discuss') return;
    const matchedChannel = state.discussChannels.find((c) => c.id === autoJoinMeetRoomId);
    if (matchedChannel) {
      setActiveChannelId(matchedChannel.id);
    }
    setJoinedMeeting({
      roomId: autoJoinMeetRoomId,
      roomName: matchedChannel ? `# ${matchedChannel.name}` : `Phòng họp ${autoJoinMeetRoomId}`,
      initialMode: 'video',
    });
    onClearAutoJoinMeet?.();
  }, [activeSubModule, autoJoinMeetRoomId, onClearAutoJoinMeet, state.discussChannels]);

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      if (successMsg) setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP. Vui lòng kiểm tra mạng và thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const renderNotice = () =>
    notice ? (
      <div
        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
          notice.type === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
        }`}
      >
        <span>{notice.text}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          className="ml-3 text-[11px] underline opacity-75 hover:opacity-100"
        >
          Đóng
        </button>
      </div>
    ) : null;

  const startOrJoinChannelMeeting = async (
    channelId: string,
    channelName: string,
    mode: 'video' | 'audio'
  ) => {
    const existing = activeMeetings.find((r) => r.roomId === channelId);
    setJoinedMeeting({
      roomId: channelId,
      roomName: `# ${channelName}`,
      initialMode: mode,
    });
    if (!existing || existing.participantCount === 0) {
      await runMutation(
        '/api/erp/discuss/messages',
        'POST',
        {
          channelId,
          content:
            mode === 'video'
              ? `Đã mở phòng họp Video trực tuyến cho kênh #${channelName} — đồng nghiệp bấm "Họp Video" hoặc "Tham gia" để vào ngay.`
              : `Đã mở cuộc gọi thoại nhóm cho kênh #${channelName} — đồng nghiệp bấm "Gọi thoại" để tham gia ngay.`,
          referenceTag: mode === 'video' ? 'HOP-VIDEO' : 'GOI-THOAI',
        },
        ''
      );
    }
  };

  // =========================================================================
  // C9: Internal Discuss + Real-Time Video/Audio Meetings
  // =========================================================================
  if (activeSubModule === 'discuss') {
    const activeChannel =
      state.discussChannels.find((c) => c.id === activeChannelId) || state.discussChannels[0];
    const messages = state.discussMessages.filter(
      (m) => m.channelId === (activeChannel?.id || '')
    );
    const activeChannelMeeting = activeMeetings.find((r) => r.roomId === activeChannel?.id);

    return (
      <div className="space-y-4">
        {renderNotice()}

        {joinedMeeting && (
          <InternalVideoMeetingModal
            roomId={joinedMeeting.roomId}
            roomName={joinedMeeting.roomName}
            initialMode={joinedMeeting.initialMode}
            currentUserName={currentUserName}
            channelMessages={state.discussMessages.filter(
              (m) => m.channelId === joinedMeeting.roomId
            )}
            onSendChannelMessage={async (content, refTag) => {
              return runMutation(
                '/api/erp/discuss/messages',
                'POST',
                { channelId: joinedMeeting.roomId, content, referenceTag: refTag || '' },
                ''
              );
            }}
            onRefreshMessages={onRefreshState}
            onLeave={() => {
              setJoinedMeeting(null);
              window.setTimeout(fetchActiveMeetings, 400);
            }}
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Channels Sidebar */}
          <div className="lg:col-span-4 space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <MessageSquare className="h-3.5 w-3.5" />
              Kênh thảo luận phòng ban ({state.discussChannels.length})
            </div>

            <div className="space-y-1">
              {state.discussChannels.map((ch) => {
                const active = activeChannel?.id === ch.id;
                const count = state.discussMessages.filter((m) => m.channelId === ch.id).length;
                const liveRoom = activeMeetings.find((r) => r.roomId === ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannelId(ch.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Hash className="h-3 w-3 shrink-0 opacity-75" />
                        <span className="truncate">{ch.name}</span>
                        {liveRoom && liveRoom.participantCount > 0 && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 font-mono-num text-[10px] font-semibold ${
                              active
                                ? 'text-emerald-300 dark:text-emerald-700'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            <Video className="h-3 w-3" />
                            Đang họp ({liveRoom.participantCount})
                          </span>
                        )}
                      </div>
                      {ch.description && (
                        <div
                          className={`mt-0.5 truncate text-[11px] ${
                            active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500'
                          }`}
                        >
                          {ch.description}
                        </div>
                      )}
                    </div>
                    <span className="ml-2 font-mono-num text-[11px] opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="text-[11px] font-semibold text-slate-500">Tạo kênh nhóm / dự án mới</div>
              <div className="mt-2 space-y-2">
                <input
                  type="text"
                  value={newChName}
                  onChange={(e) => setNewChName(e.target.value)}
                  placeholder="Tên kênh (VD: Dự án Khai trương Q2)"
                  className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={newChDesc}
                  onChange={(e) => setNewChDesc(e.target.value)}
                  placeholder="Mô tả ngắn mục tiêu kênh"
                  className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/discuss/channels',
                      'POST',
                      { name: newChName, description: newChDesc },
                      'Đã tạo kênh thảo luận mới.'
                    );
                    if (ok) {
                      setNewChName('');
                      setNewChDesc('');
                    }
                  }}
                  className="inline-flex h-8.5 w-full items-center justify-center gap-1 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tạo kênh
                </button>
              </div>
            </div>
          </div>

          {/* Message Feed */}
          <div className="lg:col-span-8 flex flex-col justify-between rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Hash className="h-4 w-4 text-slate-400" />
                  <span className="truncate">{activeChannel?.name}</span>
                </div>
                <p className="text-xs text-slate-500">{activeChannel?.description}</p>
              </div>

              {activeChannel && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      startOrJoinChannelMeeting(activeChannel.id, activeChannel.name, 'audio')
                    }
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    Gọi thoại
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      startOrJoinChannelMeeting(activeChannel.id, activeChannel.name, 'video')
                    }
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Họp Video
                  </button>
                </div>
              )}
            </div>

            {/* Active Meeting Banner */}
            {activeChannel && activeChannelMeeting && activeChannelMeeting.participantCount > 0 && (() => {
              const meetingNames = Array.isArray(activeChannelMeeting.participantNames)
                ? activeChannelMeeting.participantNames
                : Array.isArray(activeChannelMeeting.participants)
                  ? activeChannelMeeting.participants
                      .map((p) => p?.name || '')
                      .filter(Boolean)
                  : [];
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <span className="font-semibold">
                        Đang có cuộc họp trực tuyến ({activeChannelMeeting.participantCount} thành viên)
                      </span>
                      {meetingNames.length > 0 && (
                        <span className="ml-1.5 opacity-80">
                          · {meetingNames.slice(0, 4).join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      startOrJoinChannelMeeting(activeChannel.id, activeChannel.name, 'video')
                    }
                    className="inline-flex h-7.5 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Tham gia ngay
                  </button>
                </div>
              );
            })()}

            <div className="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Chưa có tin nhắn nào trong kênh này. Hãy bắt đầu trao đổi hoặc mở phòng họp Video cùng đội ngũ.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {m.senderName}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500">
                          {m.senderRole}
                          {m.referenceTag ? ` · Mã: ${m.referenceTag}` : ''}
                        </span>
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {new Date(m.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {m.content}
                    </p>
                    {(m.referenceTag === 'HOP-VIDEO' || m.referenceTag === 'GOI-THOAI') &&
                      activeChannel && (
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() =>
                              startOrJoinChannelMeeting(
                                activeChannel.id,
                                activeChannel.name,
                                m.referenceTag === 'GOI-THOAI' ? 'audio' : 'video'
                              )
                            }
                            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {m.referenceTag === 'GOI-THOAI' ? (
                              <Phone className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Video className="h-3 w-3 text-emerald-600" />
                            )}
                            Vào phòng họp ngay
                          </button>
                        </div>
                      )}
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={msgRefTag}
                  onChange={(e) => setMsgRefTag(e.target.value)}
                  placeholder="Mã chứng từ (tùy chọn, VD: LSX-002)"
                  className="h-9 w-48 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && msgText.trim() && activeChannel) {
                      e.preventDefault();
                      runMutation(
                        '/api/erp/discuss/messages',
                        'POST',
                        { channelId: activeChannel.id, content: msgText, referenceTag: msgRefTag },
                        'Đã gửi trao đổi vào kênh.'
                      ).then((ok) => {
                        if (ok) {
                          setMsgText('');
                          setMsgRefTag('');
                        }
                      });
                    }
                  }}
                  placeholder="Nhập nội dung trao đổi, dùng @Tên để nhắc đồng nghiệp..."
                  className="h-9 flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy || !msgText.trim() || !activeChannel}
                  onClick={async () => {
                    if (!activeChannel) return;
                    const ok = await runMutation(
                      '/api/erp/discuss/messages',
                      'POST',
                      { channelId: activeChannel.id, content: msgText, referenceTag: msgRefTag },
                      'Đã gửi trao đổi vào kênh.'
                    );
                    if (ok) {
                      setMsgText('');
                      setMsgRefTag('');
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900"
                >
                  <Send className="h-3.5 w-3.5" />
                  Gửi
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // C10: Knowledge Base (Wiki) & eLearning (LMS)
  // =========================================================================
  if (activeSubModule === 'knowledge_lms') {
    const filteredArticles = state.knowledgeArticles.filter((a) => {
      const q = kbQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
      );
    });

    return (
      <div className="space-y-5">
        {renderNotice()}

        <CompactTabBar
          variant="underline"
          activeId={kbTab}
          onChange={setKbTab}
          items={[
            {
              id: 'wiki',
              label: 'Kho Kiến thức & SOP nội bộ',
              shortLabel: 'Kiến thức & SOP',
              count: state.knowledgeArticles.length,
              icon: BookOpen,
            },
            {
              id: 'lms',
              label: 'Đào tạo Trực tuyến & Trắc nghiệm LMS',
              shortLabel: 'Đào tạo LMS',
              count: state.lmsCourses.length,
              icon: GraduationCap,
            },
          ]}
        />

        {kbTab === 'wiki' ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Đăng Tài liệu SOP / Hướng dẫn mới</h3>
              <div className="mt-3 space-y-2.5">
                <input
                  type="text"
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Tiêu đề quy trình / hướng dẫn"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={kbCat}
                  onChange={(e) => setKbCat(e.target.value)}
                  placeholder="Danh mục (VD: Bán hàng, Kho vận, CSKH)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={5}
                  value={kbContent}
                  onChange={(e) => setKbContent(e.target.value)}
                  placeholder="Nội dung chi tiết từng bước thực hiện..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/knowledge/articles',
                      'POST',
                      { title: kbTitle, category: kbCat, content: kbContent },
                      'Đã xuất bản bài viết vào Kho Kiến thức nội bộ.'
                    );
                    if (ok) {
                      setKbTitle('');
                      setKbContent('');
                    }
                  }}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Xuất bản Tài liệu Wiki
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <input
                type="text"
                value={kbQuery}
                onChange={(e) => setKbQuery(e.target.value)}
                placeholder="Tìm kiếm quy trình, chính sách, hướng dẫn nội bộ..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              {filteredArticles.map((art) => (
                <article
                  key={art.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="text-[11px] text-slate-500">
                    {art.category} · Tác giả: {art.author} · Cập nhật{' '}
                    {new Date(art.updatedAt).toLocaleDateString('vi-VN')}
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {art.title}
                  </h4>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {art.content}
                  </p>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {isManager && (
              <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold">Tạo Khóa Đào tạo Nội bộ mới</h3>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    placeholder="Tên khóa đào tạo"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={newCourseDept}
                    onChange={(e) => setNewCourseDept(e.target.value)}
                    placeholder="Bộ phận áp dụng"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={newCourseSummary}
                    onChange={(e) => setNewCourseSummary(e.target.value)}
                    placeholder="Tóm tắt mục tiêu khóa học"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newCourseLessons}
                    onChange={(e) => setNewCourseLessons(e.target.value)}
                    placeholder="Danh sách bài học (ngăn cách bởi dấu ;)"
                    className="h-9 flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const lessons = newCourseLessons
                        .split(';')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const ok = await runMutation(
                        '/api/erp/lms/courses',
                        'POST',
                        {
                          title: newCourseTitle,
                          department: newCourseDept,
                          summary: newCourseSummary,
                          lessons: lessons.length ? lessons : ['Bài 1: Kiến thức nền tảng'],
                        },
                        'Đã tạo khóa đào tạo nội bộ LMS.'
                      );
                      if (ok) {
                        setNewCourseTitle('');
                        setNewCourseSummary('');
                        setNewCourseLessons('');
                      }
                    }}
                    className="h-9 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                  >
                    Tạo Khóa học
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {state.lmsCourses.map((course) => {
                const courseDraft = quizAnswers[course.id] || {};
                return (
                  <div
                    key={course.id}
                    className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          {course.department} · Thời lượng {course.durationMinutes} phút ·{' '}
                          {course.completions.length} lượt hoàn thành
                        </div>
                        <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {course.title}
                        </h4>
                        {course.summary && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                            {course.summary}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Nội dung bài giảng
                        </div>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                          {course.lessons.map((ls, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{ls}</span>
                            </li>
                          ))}
                        </ul>

                        {course.completions.length > 0 && (
                          <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                            <div className="text-[11px] font-semibold text-slate-500">
                              Chứng nhận hoàn thành gần đây
                            </div>
                            <div className="mt-1 space-y-1 text-xs">
                              {course.completions.slice(0, 5).map((comp, i) => (
                                <div key={i} className="flex items-center justify-between">
                                  <span className="inline-flex items-center gap-1">
                                    <Award className="h-3.5 w-3.5 text-amber-600" />
                                    {comp.employeeName}
                                  </span>
                                  <span
                                    className={`font-mono-num font-semibold ${
                                      comp.passed
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-600'
                                    }`}
                                  >
                                    {comp.scorePct}% ({comp.passed ? 'Đạt' : 'Chưa đạt'})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Bài kiểm tra hoàn thành khóa học (Đạt ≥ 70%)
                        </div>
                        {course.quiz.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-500">
                            Khóa học không yêu cầu trắc nghiệm. Bấm xác nhận để ghi nhận hoàn thành.
                          </p>
                        ) : (
                          <div className="mt-2.5 space-y-3">
                            {course.quiz.map((q, qIdx) => (
                              <div key={qIdx} className="space-y-1 text-xs">
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  Câu {qIdx + 1}: {q.question}
                                </div>
                                {q.options.map((opt, oIdx) => (
                                  <label
                                    key={oIdx}
                                    className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-400"
                                  >
                                    <input
                                      type="radio"
                                      name={`quiz_${course.id}_${qIdx}`}
                                      checked={courseDraft[qIdx] === oIdx}
                                      onChange={() =>
                                        setQuizAnswers((prev) => ({
                                          ...prev,
                                          [course.id]: { ...courseDraft, [qIdx]: oIdx },
                                        }))
                                      }
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const answers = course.quiz.map((_, i) => courseDraft[i] ?? -1);
                            runMutation(
                              '/api/erp/lms/complete',
                              'POST',
                              { courseId: course.id, answers },
                              'Đã chấm điểm và lưu kết quả hoàn thành khóa học.'
                            );
                          }}
                          className="mt-3 h-8.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                        >
                          Nộp bài & Ghi nhận chứng chỉ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // C11: Events & Surveys
  // =========================================================================
  return (
    <div className="space-y-5">
      {renderNotice()}

      <CompactTabBar
        variant="underline"
        activeId={esTab}
        onChange={setEsTab}
        items={[
          {
            id: 'events',
            label: 'Sự kiện & Check-in Vé QR',
            shortLabel: 'Sự kiện & QR',
            count: state.events.length,
            icon: CalendarDays,
          },
          {
            id: 'surveys',
            label: 'Khảo sát Khách hàng & Nội bộ',
            shortLabel: 'Khảo sát',
            count: state.surveys.length,
            icon: ClipboardList,
          },
        ]}
      />

      {esTab === 'events' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Đăng ký Khách tham dự & Cấp mã vé</h3>
              <div className="mt-3 space-y-2.5">
                <select
                  value={regEventId || state.events[0]?.id || ''}
                  onChange={(e) => setRegEventId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {state.events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.code} — {e.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Họ tên khách / Đại lý"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Số điện thoại"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="Email nhận vé (tùy chọn)"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const targetId = regEventId || state.events[0]?.id;
                    if (!targetId) return;
                    const ok = await runMutation(
                      `/api/erp/events/${targetId}/register`,
                      'POST',
                      { fullName: regName, phone: regPhone, email: regEmail },
                      'Đã đăng ký khách tham dự và cấp mã vé check-in.'
                    );
                    if (ok) {
                      setRegName('');
                      setRegPhone('');
                      setRegEmail('');
                    }
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <Ticket className="h-3.5 w-3.5" />
                  Cấp vé tham dự
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Tạo Sự kiện / Hội thảo mới</h3>
              <div className="mt-3 space-y-2">
                <input
                  type="text"
                  value={evtTitle}
                  onChange={(e) => setEvtTitle(e.target.value)}
                  placeholder="Tên sự kiện / Workshop"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={evtCap}
                    onChange={(e) => setEvtCap(Number(e.target.value) || 50)}
                    placeholder="Sức chứa"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <input
                  type="text"
                  value={evtLoc}
                  onChange={(e) => setEvtLoc(e.target.value)}
                  placeholder="Địa điểm tổ chức"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/events',
                      'POST',
                      { title: evtTitle, date: evtDate, location: evtLoc, capacity: evtCap },
                      'Đã khởi tạo sự kiện mới.'
                    );
                    if (ok) {
                      setEvtTitle('');
                      setEvtLoc('');
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  Tạo Sự kiện
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {state.events.map((evt) => {
              const checkedCount = evt.attendees.filter((a) => a.checkedIn).length;
              return (
                <div
                  key={evt.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="font-mono-num text-xs text-slate-500">
                        {evt.code} · {evt.date} · {evt.location}
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {evt.title}
                      </h4>
                    </div>
                    <div className="font-mono-num text-xs text-slate-600 dark:text-slate-400">
                      Check-in: {checkedCount}/{evt.attendees.length} (Sức chứa {evt.capacity})
                    </div>
                  </div>

                  <div className="mt-3 divide-y divide-slate-200 border-t border-slate-200 text-xs dark:divide-slate-800 dark:border-slate-800">
                    {evt.attendees.length === 0 ? (
                      <div className="py-4 text-center text-slate-400">Chưa có khách đăng ký</div>
                    ) : (
                      evt.attendees.map((att) => (
                        <div key={att.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {att.fullName}
                            </div>
                            <div className="font-mono-num text-[11px] text-slate-500">
                              Vé: {att.ticketCode} · {att.phone}
                            </div>
                          </div>
                          {att.checkedIn ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Đã Check-in
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/events/${evt.id}/checkin`,
                                  'PATCH',
                                  { attendeeId: att.id },
                                  `Đã xác nhận Check-in cho ${att.fullName} (${att.ticketCode}).`
                                )
                              }
                              className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              Check-in 1 chạm
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold">Tạo Biểu mẫu Khảo sát mới</h3>
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                placeholder="Tiêu đề khảo sát"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={srvAudience}
                onChange={(e) => setSrvAudience(e.target.value)}
                placeholder="Đối tượng (VD: Đại lý B2B, Nhân viên)"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                rows={3}
                value={srvQ1}
                onChange={(e) => setSrvQ1(e.target.value)}
                placeholder="Câu hỏi khảo sát chính (thang đánh giá: Rất hài lòng / Hài lòng / Cần cải thiện)"
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const ok = await runMutation(
                    '/api/erp/surveys',
                    'POST',
                    {
                      title: srvTitle,
                      audience: srvAudience,
                      questions: [
                        {
                          prompt: srvQ1,
                          options: ['Rất hài lòng', 'Hài lòng', 'Cần cải thiện'],
                        },
                      ],
                    },
                    'Đã tạo biểu mẫu khảo sát mới.'
                  );
                  if (ok) {
                    setSrvTitle('');
                    setSrvQ1('');
                  }
                }}
                className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                Phát hành Khảo sát
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {state.surveys.map((srv) => {
              const draft = srvAnswers[srv.id] || {};
              const totalResp = srv.responses.length;
              return (
                <div
                  key={srv.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-500">Đối tượng: {srv.audience}</div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {srv.title}
                      </h4>
                    </div>
                    <span className="font-mono-num text-xs text-slate-500">
                      {totalResp} phản hồi
                    </span>
                  </div>

                  <div className="mt-3 space-y-4">
                    {srv.questions.map((q) => (
                      <div key={q.id} className="space-y-2 text-xs">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {q.prompt}
                        </div>
                        <div className="space-y-1.5">
                          {q.options.map((opt) => {
                            const count = srv.responses.filter(
                              (r) => r.answers[q.id] === opt
                            ).length;
                            const pct = totalResp > 0 ? Math.round((count / totalResp) * 100) : 0;
                            const chosen = draft[q.id] === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setSrvAnswers((prev) => ({
                                    ...prev,
                                    [srv.id]: { ...draft, [q.id]: opt },
                                  }))
                                }
                                className={`block w-full rounded-lg border p-2 text-left transition-colors ${
                                  chosen
                                    ? 'border-slate-900 bg-slate-50 dark:border-slate-200 dark:bg-slate-800'
                                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <span>{opt}</span>
                                  <span className="font-mono-num text-[11px] text-slate-500">
                                    {count} ({pct}%)
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                  <div
                                    className="h-full rounded-full bg-slate-800 dark:bg-slate-200"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <input
                        type="text"
                        value={srvRespName}
                        onChange={(e) => setSrvRespName(e.target.value)}
                        placeholder="Tên người trả lời (tùy chọn)"
                        className="h-8.5 flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        disabled={busy || Object.keys(draft).length === 0}
                        onClick={async () => {
                          const ok = await runMutation(
                            `/api/erp/surveys/${srv.id}/respond`,
                            'POST',
                            { respondentName: srvRespName, answers: draft },
                            'Đã ghi nhận phản hồi khảo sát và cập nhật thống kê.'
                          );
                          if (ok) {
                            setSrvRespName('');
                            setSrvAnswers((prev) => ({ ...prev, [srv.id]: {} }));
                          }
                        }}
                        className="h-8.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white disabled:opacity-45 dark:bg-slate-100 dark:text-slate-900"
                      >
                        Gửi phản hồi mẫu
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
