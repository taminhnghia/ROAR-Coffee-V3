import React, { useState } from 'react';
import { BookOpen, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import type { ProductRichDossier } from '../../lib/dossiers/types';

type SubTab = 'overview' | 'nutrition' | 'brewing' | 'specs' | 'faqs';

interface Props {
  dossier: ProductRichDossier | null;
  isCustomized: boolean;
  onChange: (next: ProductRichDossier) => void;
  onResetToDefault: () => void;
}

const inputCls =
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:border-[#00552B]';
const textareaCls =
  'w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-100 text-xs leading-relaxed focus:outline-none focus:border-[#00552B]';

function linesToArray(raw: string): string[] {
  return raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const ProductDossierEditor: React.FC<Props> = ({
  dossier,
  isCustomized,
  onChange,
  onResetToDefault,
}) => {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<SubTab>('overview');

  if (!dossier) {
    return (
      <div className="p-6 text-center text-slate-500 dark:text-slate-400 text-xs">
        {t(
          'Vui lòng chọn Danh mục và nhập tên sản phẩm để tải mẫu Hồ sơ chi tiết.',
          'Please pick a Category and Product Name to load the Detailed Dossier template.',
        )}
      </div>
    );
  }

  const patch = (partial: Partial<ProductRichDossier>) => {
    onChange({ ...dossier, ...partial });
  };

  const subTabs: Array<{ id: SubTab; label: string }> = [
    { id: 'overview', label: t('A. Tổng quan & 5 trục cảm quan', 'A. Overview & Sensory') },
    { id: 'nutrition', label: t('B. Thành phần & Dinh dưỡng', 'B. Ingredients & Nutrition') },
    { id: 'brewing', label: t('C. Cách pha / Hướng dẫn', 'C. Brewing / Usage') },
    { id: 'specs', label: t('D. Thông số & Bảo quản', 'D. Specs & Storage') },
    { id: 'faqs', label: t(`E. Câu hỏi FAQ (${dossier.faqs.length})`, `E. FAQs (${dossier.faqs.length})`) },
  ];

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#1D2D26] border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-start gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 dark:text-slate-100 text-xs">
              {t('Chỉnh sửa Hồ sơ chi tiết 4 Tab & FAQ hiển thị trên trang sản phẩm', 'Edit 4-Tab Detailed Product Dossier & Storefront FAQs')}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isCustomized
                ? t('Đang dùng nội dung tùy chỉnh từ Admin CMS (lưu trong cơ sở dữ liệu).', 'Using custom CMS dossier content stored in database.')
                : t('Đang nạp sẵn nội dung mẫu chuẩn ROAR — chỉ cần sửa trực tiếp bất kỳ mục nào rồi bấm Lưu.', 'Preloaded from ROAR default dossier — edit any field directly and click Save.')}
            </p>
          </div>
        </div>
        {isCustomized && (
          <button
            type="button"
            onClick={onResetToDefault}
            className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-950/70 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Khôi phục mẫu mặc định', 'Reset to Default')}</span>
          </button>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#101A16] border border-slate-200 dark:border-[#2C4238]">
        {subTabs.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSubTab(st.id)}
            className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
              subTab === st.id
                ? 'bg-[#00552B] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#00552B] dark:hover:text-[#6EE7A8]'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB A: OVERVIEW & SENSORY */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nhãn phân loại đầu mục (VI)', 'Category Kicker Label (VI)')}
              </label>
              <input
                type="text"
                value={dossier.categoryLabelVi}
                onChange={(e) => patch({ categoryLabelVi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nhãn phân loại đầu mục (EN)', 'Category Kicker Label (EN)')}
              </label>
              <input
                type="text"
                value={dossier.categoryLabelEn}
                onChange={(e) => patch({ categoryLabelEn: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề câu chuyện sản phẩm (VI)', 'Story Headline (VI)')}
              </label>
              <input
                type="text"
                value={dossier.storyTitleVi}
                onChange={(e) => patch({ storyTitleVi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Tiêu đề câu chuyện sản phẩm (EN)', 'Story Headline (EN)')}
              </label>
              <input
                type="text"
                value={dossier.storyTitleEn}
                onChange={(e) => patch({ storyTitleEn: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Đoạn mô tả chuyên sâu (VI · mỗi dòng = 1 đoạn)', 'Story Paragraphs (VI · 1 line per paragraph)')}
              </label>
              <textarea
                rows={4}
                value={dossier.storyParagraphsVi.join('\n')}
                onChange={(e) => patch({ storyParagraphsVi: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Đoạn mô tả chuyên sâu (EN · mỗi dòng = 1 đoạn)', 'Story Paragraphs (EN · 1 line per paragraph)')}
              </label>
              <textarea
                rows={4}
                value={dossier.storyParagraphsEn.join('\n')}
                onChange={(e) => patch({ storyParagraphsEn: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Công nghệ / Quy trình chế biến (VI)', 'Extraction / Process Tech (VI)')}
              </label>
              <input
                type="text"
                value={dossier.extractionTechVi}
                onChange={(e) => patch({ extractionTechVi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Công nghệ / Quy trình chế biến (EN)', 'Extraction / Process Tech (EN)')}
              </label>
              <input
                type="text"
                value={dossier.extractionTechEn}
                onChange={(e) => patch({ extractionTechEn: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Hàm lượng / Cấu phần chính (VI)', 'Coffee Content / Purity (VI)')}
              </label>
              <input
                type="text"
                value={dossier.coffeeContentVi}
                onChange={(e) => patch({ coffeeContentVi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Hàm lượng / Cấu phần chính (EN)', 'Coffee Content / Purity (EN)')}
              </label>
              <input
                type="text"
                value={dossier.coffeeContentEn}
                onChange={(e) => patch({ coffeeContentEn: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          {/* 4 Highlights */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800 dark:text-slate-100">
                {t('Điểm nổi bật sản phẩm (Highlights)', 'Product Highlights')}
              </label>
              <button
                type="button"
                onClick={() =>
                  patch({
                    highlights: [
                      ...dossier.highlights,
                      { titleVi: 'Điểm nổi bật mới', titleEn: 'New Highlight', descVi: '', descEn: '' },
                    ],
                  })
                }
                className="px-2 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm điểm nổi bật', 'Add Highlight')}
              </button>
            </div>
            <div className="space-y-2">
              {dossier.highlights.map((hl, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] grid grid-cols-1 md:grid-cols-2 gap-2 relative"
                >
                  <input
                    type="text"
                    placeholder="Tiêu đề VI"
                    value={hl.titleVi}
                    onChange={(e) => {
                      const next = [...dossier.highlights];
                      next[idx] = { ...hl, titleVi: e.target.value };
                      patch({ highlights: next });
                    }}
                    className={inputCls}
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Title EN"
                      value={hl.titleEn}
                      onChange={(e) => {
                        const next = [...dossier.highlights];
                        next[idx] = { ...hl, titleEn: e.target.value };
                        patch({ highlights: next });
                      }}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() => patch({ highlights: dossier.highlights.filter((_, i) => i !== idx) })}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                      title={t('Xóa', 'Delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Mô tả ngắn VI"
                    value={hl.descVi}
                    onChange={(e) => {
                      const next = [...dossier.highlights];
                      next[idx] = { ...hl, descVi: e.target.value };
                      patch({ highlights: next });
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Short description EN"
                    value={hl.descEn}
                    onChange={(e) => {
                      const next = [...dossier.highlights];
                      next[idx] = { ...hl, descEn: e.target.value };
                      patch({ highlights: next });
                    }}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 5 Sensory Axes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800 dark:text-slate-100">
                {t('Biểu đồ cảm quan 5 trục (Điểm 1.0 → 5.0)', '5-Axis Sensory Profile (1.0 → 5.0)')}
              </label>
              <button
                type="button"
                onClick={() =>
                  patch({
                    sensoryAxes: [
                      ...dossier.sensoryAxes,
                      { labelVi: 'Trục mới', labelEn: 'New Axis', score: 4.0, noteVi: '', noteEn: '' },
                    ],
                  })
                }
                className="px-2 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm trục', 'Add Axis')}
              </button>
            </div>
            <div className="space-y-2">
              {dossier.sensoryAxes.map((ax, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    placeholder="Tên trục VI"
                    value={ax.labelVi}
                    onChange={(e) => {
                      const next = [...dossier.sensoryAxes];
                      next[idx] = { ...ax, labelVi: e.target.value };
                      patch({ sensoryAxes: next });
                    }}
                    className={`${inputCls} sm:col-span-3`}
                  />
                  <input
                    type="text"
                    placeholder="Axis EN"
                    value={ax.labelEn}
                    onChange={(e) => {
                      const next = [...dossier.sensoryAxes];
                      next[idx] = { ...ax, labelEn: e.target.value };
                      patch({ sensoryAxes: next });
                    }}
                    className={`${inputCls} sm:col-span-2`}
                  />
                  <div className="sm:col-span-2 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.5}
                      value={ax.score}
                      onChange={(e) => {
                        const val = Math.min(5, Math.max(1, Number(e.target.value) || 1));
                        const next = [...dossier.sensoryAxes];
                        next[idx] = { ...ax, score: val };
                        patch({ sensoryAxes: next });
                      }}
                      className={`${inputCls} font-mono text-center`}
                    />
                    <span className="text-[11px] font-mono text-slate-500">/5</span>
                  </div>
                  <input
                    type="text"
                    placeholder="Ghi chú VI"
                    value={ax.noteVi}
                    onChange={(e) => {
                      const next = [...dossier.sensoryAxes];
                      next[idx] = { ...ax, noteVi: e.target.value };
                      patch({ sensoryAxes: next });
                    }}
                    className={`${inputCls} sm:col-span-2`}
                  />
                  <div className="sm:col-span-3 flex gap-1">
                    <input
                      type="text"
                      placeholder="Note EN"
                      value={ax.noteEn}
                      onChange={(e) => {
                        const next = [...dossier.sensoryAxes];
                        next[idx] = { ...ax, noteEn: e.target.value };
                        patch({ sensoryAxes: next });
                      }}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() => patch({ sensoryAxes: dossier.sensoryAxes.filter((_, i) => i !== idx) })}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Phù hợp cho (VI · mỗi dòng = 1 đối tượng)', 'Ideal For (VI · 1 line per item)')}
              </label>
              <textarea
                rows={3}
                value={dossier.idealForVi.join('\n')}
                onChange={(e) => patch({ idealForVi: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Phù hợp cho (EN · mỗi dòng = 1 đối tượng)', 'Ideal For (EN · 1 line per item)')}
              </label>
              <textarea
                rows={3}
                value={dossier.idealForEn.join('\n')}
                onChange={(e) => patch({ idealForEn: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB B: INGREDIENTS & NUTRITION */}
      {subTab === 'nutrition' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Thành phần chi tiết (VI)', 'Ingredients Breakdown (VI)')}
              </label>
              <textarea
                rows={3}
                value={dossier.ingredientsVi}
                onChange={(e) => patch({ ingredientsVi: e.target.value })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Thành phần chi tiết (EN)', 'Ingredients Breakdown (EN)')}
              </label>
              <textarea
                rows={3}
                value={dossier.ingredientsEn}
                onChange={(e) => patch({ ingredientsEn: e.target.value })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Thông tin dị ứng / Lưu ý (VI)', 'Allergen / Notice (VI)')}
              </label>
              <textarea
                rows={2}
                value={dossier.allergenVi}
                onChange={(e) => patch({ allergenVi: e.target.value })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Thông tin dị ứng / Lưu ý (EN)', 'Allergen / Notice (EN)')}
              </label>
              <textarea
                rows={2}
                value={dossier.allergenEn}
                onChange={(e) => patch({ allergenEn: e.target.value })}
                className={textareaCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Khẩu phần / Định lượng (VI)', 'Serving Size (VI)')}
              </label>
              <input
                type="text"
                value={dossier.nutrition.servingSizeVi}
                onChange={(e) =>
                  patch({ nutrition: { ...dossier.nutrition, servingSizeVi: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Khẩu phần / Định lượng (EN)', 'Serving Size (EN)')}
              </label>
              <input
                type="text"
                value={dossier.nutrition.servingSizeEn}
                onChange={(e) =>
                  patch({ nutrition: { ...dossier.nutrition, servingSizeEn: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Năng lượng / Chỉ số chính', 'Energy / Key Metric')}
              </label>
              <input
                type="text"
                value={dossier.nutrition.energyKcal}
                onChange={(e) =>
                  patch({ nutrition: { ...dossier.nutrition, energyKcal: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Caffeine / Chỉ số phụ', 'Caffeine / Secondary Metric')}
              </label>
              <input
                type="text"
                value={dossier.nutrition.caffeineMg}
                onChange={(e) =>
                  patch({ nutrition: { ...dossier.nutrition, caffeineMg: e.target.value } })
                }
                className={inputCls}
              />
            </div>
          </div>

          {/* Nutrition rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800 dark:text-slate-100">
                {t('Bảng chỉ tiêu dinh dưỡng / vật lý', 'Nutrition / Quality Metrics Table')}
              </label>
              <button
                type="button"
                onClick={() =>
                  patch({
                    nutrition: {
                      ...dossier.nutrition,
                      rows: [...dossier.nutrition.rows, { labelVi: 'Chỉ tiêu mới', labelEn: 'New Row', value: '' }],
                    },
                  })
                }
                className="px-2 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm dòng', 'Add Row')}
              </button>
            </div>
            <div className="space-y-1.5">
              {dossier.nutrition.rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Nhãn VI"
                    value={row.labelVi}
                    onChange={(e) => {
                      const rows = [...dossier.nutrition.rows];
                      rows[idx] = { ...row, labelVi: e.target.value };
                      patch({ nutrition: { ...dossier.nutrition, rows } });
                    }}
                    className={`${inputCls} sm:col-span-4`}
                  />
                  <input
                    type="text"
                    placeholder="Label EN"
                    value={row.labelEn}
                    onChange={(e) => {
                      const rows = [...dossier.nutrition.rows];
                      rows[idx] = { ...row, labelEn: e.target.value };
                      patch({ nutrition: { ...dossier.nutrition, rows } });
                    }}
                    className={`${inputCls} sm:col-span-4`}
                  />
                  <div className="sm:col-span-4 flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Giá trị (VD: 80 kcal)"
                      value={row.value}
                      onChange={(e) => {
                        const rows = [...dossier.nutrition.rows];
                        rows[idx] = { ...row, value: e.target.value };
                        patch({ nutrition: { ...dossier.nutrition, rows } });
                      }}
                      className={`${inputCls} font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          nutrition: {
                            ...dossier.nutrition,
                            rows: dossier.nutrition.rows.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Cam kết chất lượng ROAR (VI · mỗi dòng = 1 ý)', 'Quality Commitments (VI · 1 line per item)')}
              </label>
              <textarea
                rows={4}
                value={dossier.qualityCommitmentsVi.join('\n')}
                onChange={(e) => patch({ qualityCommitmentsVi: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Cam kết chất lượng ROAR (EN · mỗi dòng = 1 ý)', 'Quality Commitments (EN · 1 line per item)')}
              </label>
              <textarea
                rows={4}
                value={dossier.qualityCommitmentsEn.join('\n')}
                onChange={(e) => patch({ qualityCommitmentsEn: linesToArray(e.target.value) })}
                className={textareaCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB C: BREWING / USAGE GUIDE */}
      {subTab === 'brewing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nhiệt độ / Thông số khuyến nghị (VI)', 'Recommended Temp / Stage (VI)')}
              </label>
              <input
                type="text"
                value={dossier.brewingGuide.waterTempVi}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, waterTempVi: e.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Nhiệt độ / Thông số khuyến nghị (EN)', 'Recommended Temp / Stage (EN)')}
              </label>
              <input
                type="text"
                value={dossier.brewingGuide.waterTempEn}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, waterTempEn: e.target.value } })
                }
                className={inputCls}
              />
            </div>
          </div>

          {/* Method 1 */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] space-y-2.5">
            <p className="font-bold text-[#00552B] dark:text-[#6EE7A8]">
              {t('Cách 1 (Nóng / Phương pháp 1)', 'Method 1 (Hot / Primary)')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Tỷ lệ Cách 1 (VI)"
                value={dossier.brewingGuide.hotRatioVi}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, hotRatioVi: e.target.value } })
                }
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Method 1 Ratio (EN)"
                value={dossier.brewingGuide.hotRatioEn}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, hotRatioEn: e.target.value } })
                }
                className={inputCls}
              />
              <textarea
                rows={4}
                placeholder="Các bước VI (mỗi dòng = 1 bước)"
                value={dossier.brewingGuide.hotStepsVi.join('\n')}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, hotStepsVi: linesToArray(e.target.value) } })
                }
                className={textareaCls}
              />
              <textarea
                rows={4}
                placeholder="Steps EN (1 line per step)"
                value={dossier.brewingGuide.hotStepsEn.join('\n')}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, hotStepsEn: linesToArray(e.target.value) } })
                }
                className={textareaCls}
              />
            </div>
          </div>

          {/* Method 2 */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] space-y-2.5">
            <p className="font-bold text-[#00552B] dark:text-[#6EE7A8]">
              {t('Cách 2 (Uống đá / Phương pháp 2)', 'Method 2 (Iced / Secondary)')}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Tỷ lệ Cách 2 (VI)"
                value={dossier.brewingGuide.icedRatioVi}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, icedRatioVi: e.target.value } })
                }
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Method 2 Ratio (EN)"
                value={dossier.brewingGuide.icedRatioEn}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, icedRatioEn: e.target.value } })
                }
                className={inputCls}
              />
              <textarea
                rows={4}
                placeholder="Các bước VI (mỗi dòng = 1 bước)"
                value={dossier.brewingGuide.icedStepsVi.join('\n')}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, icedStepsVi: linesToArray(e.target.value) } })
                }
                className={textareaCls}
              />
              <textarea
                rows={4}
                placeholder="Steps EN (1 line per step)"
                value={dossier.brewingGuide.icedStepsEn.join('\n')}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, icedStepsEn: linesToArray(e.target.value) } })
                }
                className={textareaCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Mẹo chuyên gia / Barista Tip (VI)', 'Expert / Barista Tip (VI)')}
              </label>
              <textarea
                rows={3}
                value={dossier.brewingGuide.baristaTipVi}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, baristaTipVi: e.target.value } })
                }
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Mẹo chuyên gia / Barista Tip (EN)', 'Expert / Barista Tip (EN)')}
              </label>
              <textarea
                rows={3}
                value={dossier.brewingGuide.baristaTipEn}
                onChange={(e) =>
                  patch({ brewingGuide: { ...dossier.brewingGuide, baristaTipEn: e.target.value } })
                }
                className={textareaCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB D: SPECS & STORAGE */}
      {subTab === 'specs' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800 dark:text-slate-100">
                {t('Bảng thông số đóng gói & kỹ thuật', 'Packaging & Technical Specs')}
              </label>
              <button
                type="button"
                onClick={() =>
                  patch({
                    specs: [...dossier.specs, { labelVi: 'Thông số mới', labelEn: 'New Spec', valueVi: '', valueEn: '' }],
                  })
                }
                className="px-2 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Thêm thông số', 'Add Spec')}
              </button>
            </div>
            <div className="space-y-2">
              {dossier.specs.map((sp, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] grid grid-cols-1 md:grid-cols-2 gap-2"
                >
                  <input
                    type="text"
                    placeholder="Tên thông số VI"
                    value={sp.labelVi}
                    onChange={(e) => {
                      const next = [...dossier.specs];
                      next[idx] = { ...sp, labelVi: e.target.value };
                      patch({ specs: next });
                    }}
                    className={inputCls}
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Spec Label EN"
                      value={sp.labelEn}
                      onChange={(e) => {
                        const next = [...dossier.specs];
                        next[idx] = { ...sp, labelEn: e.target.value };
                        patch({ specs: next });
                      }}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() => patch({ specs: dossier.specs.filter((_, i) => i !== idx) })}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Giá trị VI"
                    value={sp.valueVi}
                    onChange={(e) => {
                      const next = [...dossier.specs];
                      next[idx] = { ...sp, valueVi: e.target.value };
                      patch({ specs: next });
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Value EN"
                    value={sp.valueEn}
                    onChange={(e) => {
                      const next = [...dossier.specs];
                      next[idx] = { ...sp, valueEn: e.target.value };
                      patch({ specs: next });
                    }}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Hướng dẫn bảo quản (VI)', 'Storage & Handling (VI)')}
              </label>
              <textarea
                rows={3}
                value={dossier.storageVi}
                onChange={(e) => patch({ storageVi: e.target.value })}
                className={textareaCls}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Hướng dẫn bảo quản (EN)', 'Storage & Handling (EN)')}
              </label>
              <textarea
                rows={3}
                value={dossier.storageEn}
                onChange={(e) => patch({ storageEn: e.target.value })}
                className={textareaCls}
              />
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB E: FAQs */}
      {subTab === 'faqs' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-800 dark:text-slate-100">
              {t('Danh sách Câu hỏi thường gặp (hiển thị Accordion & SEO Schema)', 'Product FAQs (Accordion & SEO FAQPage Schema)')}
            </label>
            <button
              type="button"
              onClick={() =>
                patch({
                  faqs: [...dossier.faqs, { qVi: 'Câu hỏi mới?', qEn: 'New question?', aVi: '', aEn: '' }],
                })
              }
              className="px-2.5 py-1 rounded-md bg-[#00552B]/10 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t('Thêm câu hỏi FAQ', 'Add FAQ')}
            </button>
          </div>
          <div className="space-y-2.5">
            {dossier.faqs.map((faq, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#101A16] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#00552B] dark:text-[#6EE7A8] text-[11px]">FAQ #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => patch({ faqs: dossier.faqs.filter((_, i) => i !== idx) })}
                    className="p-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Câu hỏi (VI)"
                    value={faq.qVi}
                    onChange={(e) => {
                      const next = [...dossier.faqs];
                      next[idx] = { ...faq, qVi: e.target.value };
                      patch({ faqs: next });
                    }}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Question (EN)"
                    value={faq.qEn}
                    onChange={(e) => {
                      const next = [...dossier.faqs];
                      next[idx] = { ...faq, qEn: e.target.value };
                      patch({ faqs: next });
                    }}
                    className={inputCls}
                  />
                  <textarea
                    rows={2}
                    placeholder="Câu trả lời (VI)"
                    value={faq.aVi}
                    onChange={(e) => {
                      const next = [...dossier.faqs];
                      next[idx] = { ...faq, aVi: e.target.value };
                      patch({ faqs: next });
                    }}
                    className={textareaCls}
                  />
                  <textarea
                    rows={2}
                    placeholder="Answer (EN)"
                    value={faq.aEn}
                    onChange={(e) => {
                      const next = [...dossier.faqs];
                      next[idx] = { ...faq, aEn: e.target.value };
                      patch({ faqs: next });
                    }}
                    className={textareaCls}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
