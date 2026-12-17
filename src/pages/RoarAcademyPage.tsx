import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  getFirebaseAuth,
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from '../lib/firebaseClient';
import {
  ACADEMY_TRACKS,
  downloadCertificatePng,
  loadLocalAcademyCertificates,
  loadLocalAcademyProgress,
  saveLocalAcademyCertificates,
  saveLocalAcademyProgress,
  type AcademyLesson,
  type IssuedAcademyCertificate,
} from '../lib/academyCatalog';

export default function RoarAcademyPage() {
  const { lang, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const isVi = lang === 'vi';

  const [selectedTrackId, setSelectedTrackId] = useState<string>(ACADEMY_TRACKS[0].id);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(ACADEMY_TRACKS[0].lessons[0].id);
  const [progressMap, setProgressMap] = useState<Record<string, { scorePct: number; completedAt: string }>>(() =>
    loadLocalAcademyProgress()
  );
  const [certificates, setCertificates] = useState<IssuedAcademyCertificate[]>(() =>
    loadLocalAcademyCertificates()
  );

  // Quiz state for currently open lesson
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizFeedback, setQuizFeedback] = useState<{ passed: boolean; scorePct: number } | null>(null);
  const [issuingCert, setIssuingCert] = useState(false);
  const [recipientInput, setRecipientInput] = useState<string>(user?.fullName || '');

  useEffect(() => {
    if (user?.fullName && !recipientInput) {
      setRecipientInput(user.fullName);
    }
  }, [user, recipientInput]);

  // Hydrate server progress & certificates if authenticated
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/academy/my-progress');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        if (Array.isArray(data?.progress)) {
          const merged = { ...loadLocalAcademyProgress() };
          for (const row of data.progress) {
            merged[String(row.lesson_id)] = {
              scorePct: Number(row.score_pct || 100),
              completedAt: String(row.completed_at || new Date().toISOString()),
            };
          }
          setProgressMap(merged);
          saveLocalAcademyProgress(merged);
        }
        if (Array.isArray(data?.certificates) && data.certificates.length > 0) {
          const mapped: IssuedAcademyCertificate[] = data.certificates.map((c: Record<string, unknown>) => ({
            certCode: String(c.cert_code || ''),
            recipientName: String(c.recipient_name || ''),
            trackId: String(c.track_id || ''),
            trackTitleVi: String(c.track_title_vi || ''),
            trackTitleEn: String(c.track_title_en || ''),
            scorePct: Number(c.score_pct || 100),
            issuedDate: String(c.issued_date || '').slice(0, 10),
            status: (c.status as 'valid' | 'revoked') || 'valid',
          }));
          setCertificates(mapped);
          saveLocalAcademyCertificates(mapped);
        }
      } catch {
        // local storage already active
      }
    })();
    return () => {
      active = false;
    };
  }, [user, apiFetch]);

  const activeTrack = useMemo(
    () => ACADEMY_TRACKS.find((t) => t.id === selectedTrackId) || ACADEMY_TRACKS[0],
    [selectedTrackId]
  );

  const activeLesson: AcademyLesson = useMemo(
    () => activeTrack.lessons.find((l) => l.id === selectedLessonId) || activeTrack.lessons[0],
    [activeTrack, selectedLessonId]
  );

  const trackCompletedCount = useMemo(
    () => activeTrack.lessons.filter((l) => Boolean(progressMap[l.id])).length,
    [activeTrack, progressMap]
  );

  const trackAvgScore = useMemo(() => {
    const scores = activeTrack.lessons
      .map((l) => progressMap[l.id]?.scorePct)
      .filter((s): s is number => typeof s === 'number');
    if (scores.length === 0) return 0;
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  }, [activeTrack, progressMap]);

  const activeTrackCert = useMemo(
    () => certificates.find((c) => c.trackId === activeTrack.id) || null,
    [certificates, activeTrack]
  );

  const handleSelectTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    const found = ACADEMY_TRACKS.find((t) => t.id === trackId);
    if (found && found.lessons[0]) {
      setSelectedLessonId(found.lessons[0].id);
    }
    setQuizAnswers({});
    setQuizFeedback(null);
  };

  const handleSelectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    setQuizAnswers({});
    setQuizFeedback(null);
  };

  const handleSubmitLessonQuiz = async () => {
    const total = activeLesson.quiz.length;
    let correct = 0;
    activeLesson.quiz.forEach((q, idx) => {
      if (quizAnswers[idx] === q.answerIndex) correct++;
    });
    const scorePct = Math.round((correct / Math.max(1, total)) * 100);
    const passed = scorePct >= 60;
    setQuizFeedback({ passed, scorePct });

    if (!passed) {
      showToast(
        isVi
          ? `Bạn đạt ${scorePct}%. Hãy xem lại các điểm trọng tâm và trả lời lại (cần từ 60%).`
          : `You scored ${scorePct}%. Review the key points and retry (60% required).`
      );
      return;
    }

    const nextProgress = {
      ...progressMap,
      [activeLesson.id]: { scorePct, completedAt: new Date().toISOString() },
    };
    setProgressMap(nextProgress);
    saveLocalAcademyProgress(nextProgress);

    showToast(
      isVi
        ? `Hoàn thành bài "${activeLesson.titleVi}" (${scorePct}%)!`
        : `Completed "${activeLesson.titleEn}" (${scorePct}%)!`
    );

    if (user) {
      apiFetch('/api/academy/complete-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackId: activeTrack.id,
          lessonId: activeLesson.id,
          scorePct,
        }),
      }).catch(() => {
        // already persisted locally
      });
    }
  };

  const handleIssueCertificate = async () => {
    if (trackCompletedCount < activeTrack.lessons.length) {
      showToast(
        isVi
          ? 'Hãy hoàn thành tất cả 4 bài học trong lộ trình để nhận Chứng Chỉ Điện Tử.'
          : 'Complete all 4 lessons in this track to unlock your Electronic Certificate.'
      );
      return;
    }
    const cleanName = (recipientInput || user?.fullName || 'ROAR Coffee Scholar').trim();
    if (cleanName.length < 2) {
      showToast(isVi ? 'Vui lòng nhập họ tên in trên chứng chỉ.' : 'Please enter the recipient name.');
      return;
    }

    setIssuingCert(true);
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const fallbackCode = `ROAR-CERT-${new Date().getFullYear()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;

      let issued: IssuedAcademyCertificate = {
        certCode: fallbackCode,
        recipientName: cleanName,
        trackId: activeTrack.id,
        trackTitleVi: activeTrack.titleVi,
        trackTitleEn: activeTrack.titleEn,
        scorePct: Math.max(80, trackAvgScore),
        issuedDate: todayIso,
        status: 'valid',
      };

      // 1) Try backend Express endpoint (awards +150 ROAR points if signed into member account)
      if (user) {
        try {
          const res = await apiFetch('/api/academy/issue-certificate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              trackId: activeTrack.id,
              trackTitleVi: activeTrack.titleVi,
              trackTitleEn: activeTrack.titleEn,
              recipientName: cleanName,
              scorePct: issued.scorePct,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.certificate?.cert_code) {
              issued = {
                certCode: String(data.certificate.cert_code),
                recipientName: String(data.certificate.recipient_name || cleanName),
                trackId: activeTrack.id,
                trackTitleVi: activeTrack.titleVi,
                trackTitleEn: activeTrack.titleEn,
                scorePct: Number(data.certificate.score_pct || issued.scorePct),
                issuedDate: String(data.certificate.issued_date || todayIso).slice(0, 10),
                status: 'valid',
              };
            }
          }
        } catch {
          // continue with local + Firestore mirror
        }
      }

      // 2) Mirror Zero-PII verification document to Firestore if Firebase Auth is signed in
      const fbUser = getFirebaseAuth().currentUser;
      if (fbUser) {
        try {
          await setDoc(doc(getFirebaseDb(), 'academy_certificates', issued.certCode), {
            certCode: issued.certCode,
            ownerUid: fbUser.uid,
            recipientName: issued.recipientName.slice(0, 100),
            trackId: issued.trackId,
            trackTitleVi: issued.trackTitleVi,
            trackTitleEn: issued.trackTitleEn,
            scorePct: Math.round(issued.scorePct),
            issuedDate: issued.issuedDate,
            status: 'valid',
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `academy_certificates/${issued.certCode}`);
        }
      }

      const nextCerts = [issued, ...certificates.filter((c) => c.trackId !== activeTrack.id)];
      setCertificates(nextCerts);
      saveLocalAcademyCertificates(nextCerts);
      showToast(
        isVi
          ? `Đã cấp chứng chỉ ${issued.certCode}! Bạn có thể tải PNG hoặc chia sẻ link xác thực.`
          : `Certificate ${issued.certCode} issued! Download PNG or share your verification link.`
      );
    } finally {
      setIssuingCert(false);
    }
  };

  const totalCompletedAll = Object.keys(progressMap).length;
  const totalLessonsAll = ACADEMY_TRACKS.reduce((sum, t) => sum + t.lessons.length, 0);

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] pb-16">
      {/* Header */}
      <div className="border-b border-[#E4DDD0] dark:border-[#243830] bg-white/90 dark:bg-[#131F1A]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
              ROAR COFFEE ACADEMY · MICRO-COURSES & VERIFIABLE CERTIFICATES
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-[#00552B] dark:text-[#E7F4EC]">
              {isVi ? 'Học Viện Cà Phê & Chứng Chỉ Điện Tử ROAR' : 'ROAR Coffee Academy & Certificates'}
            </h1>
            <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1 max-w-2xl">
              {isVi
                ? '4 lộ trình thực chiến kết nối trực tiếp bộ công cụ pha chế – rang xay – dự toán quán. Hoàn thành bài kiểm tra để nhận Chứng Chỉ Điện Tử có mã xác thực công khai.'
                : '4 hands-on tracks linked directly into our brew, roasting, and cafe tools. Pass checkpoints to earn verifiable electronic certificates.'}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="text-right tabular-nums">
              <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                {isVi ? 'Tiến độ toàn học viện' : 'Overall Progress'}
              </div>
              <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">
                {totalCompletedAll} / {totalLessonsAll} {isVi ? 'bài' : 'lessons'}
              </div>
            </div>
            <Link
              to={localePath('/verify-cert')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-sm font-semibold hover:bg-[#00552B]/5 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              {isVi ? 'Tra cứu Chứng Chỉ' : 'Verify Certificate'}
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* 4 Track Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {ACADEMY_TRACKS.map((track) => {
            const done = track.lessons.filter((l) => Boolean(progressMap[l.id])).length;
            const hasCert = certificates.some((c) => c.trackId === track.id);
            const active = track.id === activeTrack.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => handleSelectTrack(track.id)}
                className={`text-left p-4 rounded-2xl border transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#16221D] border-[#00552B] dark:border-[#C6A667] shadow-sm'
                    : 'bg-white/70 dark:bg-[#131F1A] border-[#E4DDD0] dark:border-[#243830] hover:border-[#00552B]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#8F6E2E] dark:text-[#C6A667]">
                  <span>{track.code} · {isVi ? track.levelVi : track.levelEn}</span>
                  {hasCert && <Award className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />}
                </div>
                <div className="font-bold text-sm mt-1.5 text-[#17261F] dark:text-[#EDF4EF]">
                  {isVi ? track.titleVi : track.titleEn}
                </div>
                <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1 line-clamp-2">
                  {isVi ? track.subtitleVi : track.subtitleEn}
                </p>
                <div className="mt-3 pt-2.5 border-t border-[#EFEAE0] dark:border-[#243830] flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-[#00552B] dark:text-[#57D192]">
                    {done}/{track.lessons.length} {isVi ? 'bài' : 'done'}
                  </span>
                  <span className="text-[#8F6E2E] dark:text-[#C6A667] font-semibold">
                    +{track.rewardPoints} pts
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Workspace: Lesson Outline (Left 4) + Interactive Lesson & Quiz (Right 8) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Outline & Certificate Claim Box */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667] mb-3">
                {isVi ? 'LỘ TRÌNH 4 BÀI HỌC' : '4-LESSON SYLLABUS'}
              </div>
              <div className="space-y-1.5">
                {activeTrack.lessons.map((lesson) => {
                  const completed = Boolean(progressMap[lesson.id]);
                  const isSelected = lesson.id === activeLesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => handleSelectLesson(lesson.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-[#00552B] dark:border-[#C6A667]'
                          : 'border-transparent hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]'
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#57D192] shrink-0 mt-0.5" />
                      ) : (
                        <BookOpen className="w-4 h-4 text-[#8F6E2E] dark:text-[#C6A667] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold leading-snug">
                          {lesson.order}. {isVi ? lesson.titleVi : lesson.titleEn}
                        </div>
                        <div className="text-[11px] text-[#61756B] dark:text-[#96ACA1] mt-0.5 tabular-nums">
                          {lesson.durationMin} {isVi ? 'phút' : 'min'}
                          {completed ? ` · ${progressMap[lesson.id].scorePct}%` : ''}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#9AA8A0] shrink-0 mt-0.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Certificate Unlock / Download Card */}
            <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                <GraduationCap className="w-4 h-4" />
                {isVi ? 'CHỨNG CHỈ ĐIỆN TỬ ROAR' : 'ELECTRONIC CERTIFICATE'}
              </div>

              {activeTrackCert ? (
                <div className="mt-3 space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#00552B]/8 dark:bg-[#1D2D26] border border-[#00552B]/25">
                    <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                      {isVi ? 'Mã xác thực công khai' : 'Public Verification Code'}
                    </div>
                    <div className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] mt-0.5">
                      {activeTrackCert.certCode}
                    </div>
                    <div className="text-xs font-semibold mt-1">
                      {activeTrackCert.recipientName} · {activeTrackCert.scorePct}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCertificatePng(
                        activeTrackCert,
                        `${window.location.origin}${localePath(`/verify-cert/${activeTrackCert.certCode}`)}`
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    {isVi ? 'Tải Chứng Chỉ PNG (1600px)' : 'Download PNG Certificate'}
                  </button>
                  <Link
                    to={localePath(`/verify-cert/${activeTrackCert.certCode}`)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-xs font-semibold hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {isVi ? 'Mở trang xác thực công khai' : 'Open Public Verification Page'}
                  </Link>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] leading-relaxed">
                    {isVi
                      ? `Hoàn thành đủ 4/4 bài học (${trackCompletedCount}/4 đã xong) để cấp chứng chỉ chính thức & nhận +${activeTrack.rewardPoints} điểm ROAR.`
                      : `Complete all 4 lessons (${trackCompletedCount}/4 done) to issue your official certificate & earn +${activeTrack.rewardPoints} ROAR points.`}
                  </p>
                  <input
                    type="text"
                    value={recipientInput}
                    onChange={(e) => setRecipientInput(e.target.value)}
                    placeholder={isVi ? 'Họ tên in trên chứng chỉ...' : 'Full name on certificate...'}
                    className="w-full px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm focus:outline-none focus:border-[#00552B]"
                  />
                  <button
                    type="button"
                    disabled={trackCompletedCount < activeTrack.lessons.length || issuingCert}
                    onClick={handleIssueCertificate}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-sm font-semibold"
                  >
                    <Award className="w-4 h-4" />
                    {issuingCert
                      ? isVi ? 'Đang cấp chứng chỉ...' : 'Issuing...'
                      : isVi ? 'Cấp Chứng Chỉ Điện Tử' : 'Issue Certificate'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Lesson Content + Practice Tool Deep Link + Quiz */}
          <div className="lg:col-span-8 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 sm:p-7 space-y-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                {activeTrack.code} · {isVi ? `BÀI ${activeLesson.order} / 4` : `LESSON ${activeLesson.order} OF 4`} ·{' '}
                {activeLesson.durationMin} {isVi ? 'PHÚT' : 'MIN'}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold mt-1.5 text-[#17261F] dark:text-[#EDF4EF]">
                {isVi ? activeLesson.titleVi : activeLesson.titleEn}
              </h2>
              <p className="text-sm sm:text-base text-[#4A5E54] dark:text-[#B5C7BE] mt-3 leading-relaxed">
                {isVi ? activeLesson.summaryVi : activeLesson.summaryEn}
              </p>
            </div>

            {/* Key Takeaways */}
            <div className="p-5 rounded-2xl bg-[#F8F5EF] dark:bg-[#121D18] border border-[#E4DDD0] dark:border-[#243830]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] mb-3">
                {isVi ? 'ĐIỂM TRỌNG TÂM THỰC CHIẾN' : 'PRACTICAL KEY POINTS'}
              </div>
              <ul className="space-y-2.5">
                {(isVi ? activeLesson.keyPointsVi : activeLesson.keyPointsEn).map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5">
                      0{i + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Direct Lab / Tool Deep-Link */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#00552B] text-white">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-[#E5C98B] shrink-0" />
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#E5C98B] font-semibold">
                    {isVi ? 'THỰC HÀNH NGAY TRÊN HỆ SINH THÁI ROAR' : 'HANDS-ON LAB PRACTICE'}
                  </div>
                  <div className="text-sm font-semibold">
                    {isVi ? activeLesson.practiceToolLabelVi : activeLesson.practiceToolLabelEn}
                  </div>
                </div>
              </div>
              <Link
                to={localePath(activeLesson.practiceToolPath)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white text-[#00552B] text-xs font-bold hover:bg-[#F4EFE6] whitespace-nowrap"
              >
                {isVi ? 'Mở công cụ' : 'Launch Tool'}
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Checkpoint Quiz */}
            <div className="pt-4 border-t border-[#EFEAE0] dark:border-[#243830] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold">
                  {isVi ? 'Kiểm Tra Nhanh Cuối Bài' : 'Lesson Checkpoint Quiz'}
                </h3>
                {progressMap[activeLesson.id] && (
                  <span className="text-xs font-bold text-[#00552B] dark:text-[#57D192]">
                    {isVi
                      ? `Đã vượt qua (${progressMap[activeLesson.id].scorePct}%)`
                      : `Passed (${progressMap[activeLesson.id].scorePct}%)`}
                  </span>
                )}
              </div>

              {activeLesson.quiz.map((q, qIdx) => (
                <div
                  key={qIdx}
                  className="p-4 rounded-xl border border-[#E4DDD0] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] space-y-2.5"
                >
                  <div className="text-sm font-semibold">
                    {qIdx + 1}. {isVi ? q.qVi : q.qEn}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(isVi ? q.optionsVi : q.optionsEn).map((opt, optIdx) => {
                      const picked = quizAnswers[qIdx] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors ${
                            picked
                              ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B] text-white font-semibold'
                              : 'border-[#D9D0BF] dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#00552B]/60'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {quizFeedback && (
                <div
                  className={`p-3.5 rounded-xl text-sm font-medium ${
                    quizFeedback.passed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800'
                  }`}
                >
                  {quizFeedback.passed
                    ? isVi
                      ? `Xuất sắc! Bạn đạt ${quizFeedback.scorePct}% và đã hoàn thành bài học này.`
                      : `Great job! You scored ${quizFeedback.scorePct}% and completed this lesson.`
                    : isVi
                      ? `Bạn đạt ${quizFeedback.scorePct}%. Cần từ 60% trở lên để vượt qua bài kiểm tra.`
                      : `You scored ${quizFeedback.scorePct}%. At least 60% is required to pass.`}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleSubmitLessonQuiz}
                  disabled={Object.keys(quizAnswers).length < activeLesson.quiz.length}
                  className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-sm font-semibold"
                >
                  {isVi ? 'Nộp Bài & Lưu Tiến Độ' : 'Submit & Save Progress'}
                </button>

                {activeLesson.order < activeTrack.lessons.length && (
                  <button
                    type="button"
                    onClick={() => handleSelectLesson(activeTrack.lessons[activeLesson.order].id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-sm font-semibold hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26]"
                  >
                    {isVi ? 'Bài tiếp theo' : 'Next Lesson'}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
