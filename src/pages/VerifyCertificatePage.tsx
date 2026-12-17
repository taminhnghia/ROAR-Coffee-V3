import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Download, GraduationCap, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { getFirebaseDb } from '../lib/firebaseClient';
import {
  downloadCertificatePng,
  loadLocalAcademyCertificates,
  type IssuedAcademyCertificate,
} from '../lib/academyCatalog';

export default function VerifyCertificatePage() {
  const { code: routeCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { lang, localePath } = useI18n();
  const { apiFetch } = useStore();
  const isVi = lang === 'vi';

  const [queryCode, setQueryCode] = useState<string>(routeCode ? routeCode.trim().toUpperCase() : '');
  const [loading, setLoading] = useState(false);
  const [verifiedCert, setVerifiedCert] = useState<IssuedAcademyCertificate | null>(null);
  const [notFound, setNotFound] = useState(false);

  const performLookup = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setNotFound(false);
    setVerifiedCert(null);

    try {
      // 1) Try Firestore public Zero-PII verification registry first (works on Vercel & Express)
      try {
        const snap = await getDoc(doc(getFirebaseDb(), 'academy_certificates', clean));
        if (snap.exists()) {
          const d = snap.data();
          setVerifiedCert({
            certCode: String(d.certCode || clean),
            recipientName: String(d.recipientName || ''),
            trackId: String(d.trackId || ''),
            trackTitleVi: String(d.trackTitleVi || ''),
            trackTitleEn: String(d.trackTitleEn || ''),
            scorePct: Number(d.scorePct || 100),
            issuedDate: String(d.issuedDate || '').slice(0, 10),
            status: d.status === 'revoked' ? 'revoked' : 'valid',
          });
          return;
        }
      } catch {
        // fallback to API
      }

      // 2) Try Express SQLite registry
      try {
        const res = await apiFetch(`/api/academy/verify/${encodeURIComponent(clean)}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.certificate) {
            const c = data.certificate;
            setVerifiedCert({
              certCode: String(c.cert_code || clean),
              recipientName: String(c.recipient_name || ''),
              trackId: String(c.track_id || ''),
              trackTitleVi: String(c.track_title_vi || ''),
              trackTitleEn: String(c.track_title_en || ''),
              scorePct: Number(c.score_pct || 100),
              issuedDate: String(c.issued_date || '').slice(0, 10),
              status: c.status === 'revoked' ? 'revoked' : 'valid',
            });
            return;
          }
        }
      } catch {
        // fallback to local device cache
      }

      // 3) Check local browser cache (useful when issued offline before signing into Google)
      const localFound = loadLocalAcademyCertificates().find((c) => c.certCode.toUpperCase() === clean);
      if (localFound) {
        setVerifiedCert(localFound);
        return;
      }

      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) {
      const clean = routeCode.trim().toUpperCase();
      setQueryCode(clean);
      performLookup(clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryCode.trim().toUpperCase();
    if (!clean) return;
    navigate(localePath(`/verify-cert/${encodeURIComponent(clean)}`), { replace: true });
    performLookup(clean);
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
            <ShieldCheck className="w-4 h-4" />
            ROAR COFFEE ACADEMY · PUBLIC CREDENTIAL VERIFICATION
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold mt-2 text-[#00552B] dark:text-[#E7F4EC]">
            {isVi ? 'Tra Cứu & Xác Thực Chứng Chỉ Điện Tử' : 'Verify Electronic Certificate'}
          </h1>
          <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1.5">
            {isVi
              ? 'Nhập mã chứng chỉ ROAR-CERT-... để xác minh tính hợp lệ công khai từ Học Viện Cà Phê ROAR.'
              : 'Enter a ROAR-CERT-... credential code to publicly verify authenticity.'}
          </p>
        </div>

        {/* Search Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#61756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryCode}
              onChange={(e) => setQueryCode(e.target.value.toUpperCase())}
              placeholder="ROAR-CERT-2026-XXXX"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm font-mono uppercase focus:outline-none focus:border-[#00552B]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !queryCode.trim()}
            className="px-6 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-sm font-semibold whitespace-nowrap"
          >
            {loading ? (isVi ? 'Đang tra cứu...' : 'Checking...') : isVi ? 'Xác thực ngay' : 'Verify'}
          </button>
        </form>

        {/* Verified Result */}
        {verifiedCert && (
          <div className="bg-white dark:bg-[#16221D] border-2 border-[#00552B] dark:border-[#C6A667] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEAE0] dark:border-[#243830]">
              <div className="flex items-center gap-2.5">
                {verifiedCert.status === 'valid' ? (
                  <CheckCircle2 className="w-7 h-7 text-[#00552B] dark:text-[#57D192]" />
                ) : (
                  <ShieldAlert className="w-7 h-7 text-red-600" />
                )}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                    {verifiedCert.status === 'valid'
                      ? isVi ? 'CHỨNG CHỈ HỢP LỆ · VERIFIED' : 'AUTHENTIC CREDENTIAL · VERIFIED'
                      : isVi ? 'CHỨNG CHỈ ĐÃ THU HỒI' : 'CREDENTIAL REVOKED'}
                  </div>
                  <div className="font-mono font-bold text-base">{verifiedCert.certCode}</div>
                </div>
              </div>
              <Award className="w-8 h-8 text-[#C6A667]" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Học viên được cấp' : 'Recipient'}
                </div>
                <div className="text-lg font-bold mt-0.5">{verifiedCert.recipientName}</div>
              </div>
              <div>
                <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Ngày cấp chứng chỉ' : 'Issue Date'}
                </div>
                <div className="font-semibold tabular-nums mt-0.5">{verifiedCert.issuedDate}</div>
              </div>
              <div>
                <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Chương trình đào tạo' : 'Course Track'}
                </div>
                <div className="font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5">
                  {isVi ? verifiedCert.trackTitleVi : verifiedCert.trackTitleEn}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                  {isVi ? 'Điểm đánh giá thực hành' : 'Assessment Score'}
                </div>
                <div className="font-bold tabular-nums mt-0.5">{verifiedCert.scorePct}%</div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#EFEAE0] dark:border-[#243830] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  downloadCertificatePng(
                    verifiedCert,
                    `${window.location.origin}${localePath(`/verify-cert/${verifiedCert.certCode}`)}`
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                {isVi ? 'Tải bản PNG Chứng Chỉ' : 'Download PNG Copy'}
              </button>
              <Link
                to={localePath('/academy')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                <GraduationCap className="w-4 h-4" />
                {isVi ? 'Tham gia Học Viện ROAR' : 'Explore ROAR Academy'}
              </Link>
            </div>
          </div>
        )}

        {notFound && !loading && (
          <div className="bg-white dark:bg-[#16221D] border border-amber-300 dark:border-amber-800 rounded-2xl p-6 text-center space-y-2">
            <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
            <h2 className="font-bold text-base">
              {isVi ? 'Không tìm thấy mã chứng chỉ này' : 'Certificate code not found'}
            </h2>
            <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE]">
              {isVi
                ? 'Vui lòng kiểm tra lại từng ký tự trong mã (ví dụ: ROAR-CERT-2026-AB12).'
                : 'Please double-check every character of the code (e.g., ROAR-CERT-2026-AB12).'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
