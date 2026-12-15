import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, Link2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { isSafeStaticRedirectUrl } from '../lib/staticEnterpriseRuntime';
import { ShortUrlTool } from '../components/ShortUrlTool';

export const ShortUrlPage: React.FC = () => {
  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <ShortUrlTool />
    </div>
  );
};

export const ShortLinkRedirectPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t, localePath } = useI18n();
  const { apiFetch } = useStore();
  const [status, setStatus] = useState<'loading' | 'redirecting' | 'not_found'>('loading');
  const [target, setTarget] = useState('');

  useEffect(() => {
    if (!slug) {
      setStatus('not_found');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/short-links/resolve/${encodeURIComponent(slug)}`);
        if (!res.ok) {
          if (!cancelled) setStatus('not_found');
          return;
        }
        const d = await res.json();
        const url = String(d?.link?.target_url || '').trim();
        if (!url || !isSafeStaticRedirectUrl(url)) {
          if (!cancelled) setStatus('not_found');
          return;
        }
        if (cancelled) return;
        setTarget(url);
        setStatus('redirecting');
        if (url.startsWith('/')) {
          navigate(url, { replace: true });
        } else {
          window.location.assign(url);
        }
      } catch {
        if (!cancelled) setStatus('not_found');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div className="max-w-lg mx-auto px-6 py-16 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center mx-auto">
        <Link2 className="w-6 h-6" />
      </div>
      {status === 'loading' && (
        <>
          <h1 className="text-xl font-bold">{t('Đang chuyển hướng liên kết ROAR...', 'Redirecting ROAR short link...')}</h1>
          <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">roarcoffee.vn/s/{slug}</p>
        </>
      )}
      {status === 'redirecting' && (
        <>
          <h1 className="text-xl font-bold">{t('Đang mở trang đích...', 'Opening destination...')}</h1>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 break-all">{target}</p>
          {target && isSafeStaticRedirectUrl(target) && (
            <a
              href={target}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold"
            >
              <span>{t('Chuyển ngay', 'Continue Now')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </>
      )}
      {status === 'not_found' && (
        <>
          <h1 className="text-xl font-bold">{t('Không tìm thấy liên kết rút gọn', 'Short Link Not Found')}</h1>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            {t(
              `Đường dẫn roarcoffee.vn/s/${slug || ''} không tồn tại hoặc đã bị gỡ bỏ.`,
              `The short link roarcoffee.vn/s/${slug || ''} does not exist or has been removed.`
            )}
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              to={localePath('/rut-gon-link')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold"
            >
              <span>{t('Tạo link rút gọn mới', 'Create Short Link')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={localePath('/')}
              className="px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
            >
              {t('Về trang chủ', 'Home')}
            </Link>
          </div>
        </>
      )}
    </div>
  );
};
