import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Coffee,
  Copy,
  Flame,
  Gift,
  Layers,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  Award,
  X,
} from 'lucide-react';
import heroCollectionImg from '../assets/images/roar_bright_hero_collection_1797855962237.jpg';
import damPhinBrightImg from '../assets/images/roar_dam_phin_bright_1797855961365.jpg';
import espressoGoldBrightImg from '../assets/images/roar_espresso_gold_bright_1797855964120.jpg';
import robustaS18BrightImg from '../assets/images/roar_robusta_s18_bright_1797855964554.jpg';
import arabicaS18BrightImg from '../assets/images/roar_arabica_s18_bright_1797855964319.jpg';
import culiS18BrightImg from '../assets/images/roar_culi_s18_bright_1797855965881.jpg';
import espressoNakedShotImg from '../assets/images/handbook_naked_portafilter_shot_1796750871692.jpg';
import { type Product, type ProductVariant, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { resolveMediaUrl } from '../lib/media';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { formatVndNumber } from '../lib/currencyFormat';
import { resolveVolumeTier, type VolumePriceTier } from '../lib/pricing';
import { buildPimCatalog, getPimSummaryStats } from '../lib/roarPim';
import { RelatedProducts } from '../components/collection';

type CoffeeGroupFilter = 'all' | 'ground' | 'espresso' | 'beans_s18' | 'washed_cbu';
type ProgramTierKey = 'retail' | 'member' | 'combo' | 'horeca';

interface FeaturedLineSpec {
  id: string;
  slug: string;
  fallbackProductId: number;
  sku: string;
  category: Product['category'];
  groups: CoffeeGroupFilter[];
  codeLabel: string;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  originVi: string;
  roastVi: string;
  screenVi: string;
  brewVi: string;
  notesVi: string;
  catalogImageKey: string;
  lifestyleImg: string;
  fallbackPriceVnd: number;
  fallbackPriceUsd: number;
  fallbackVariants: ProductVariant[];
  fallbackTiers?: VolumePriceTier[];
  maxPromoPct: number;
  promoLabelVi: string;
  isBeanKg?: boolean;
  sensory: {
    body: number;
    aroma: number;
    crema: number;
    acidity: number;
    caffeine: number;
  };
  bestForVi: string;
}

const FEATURED_LINES: FeaturedLineSpec[] = [
  {
    id: 'dam',
    slug: 'roar-dam-bold',
    fallbackProductId: 4,
    sku: 'RC-RST-DAM',
    category: 'roasted',
    groups: ['all', 'ground'],
    codeLabel: '01',
    nameVi: 'Cà phê rang xay Đậm',
    nameEn: 'ROAR Bold Dark Roast',
    subtitleVi: 'Vị đắng thanh sâu lắng · Hậu ngọt kéo dài',
    subtitleEn: 'Deep velvet bitterness · Long clean finish',
    originVi: 'Tây Nguyên (Đắk Lắk)',
    roastVi: 'Rang đậm · Dark Roast',
    screenVi: 'S16/S18',
    brewVi: 'Phin · Cà phê sữa đá',
    notesVi: 'Ca cao đen · Caramel nướng · Khói gỗ nhẹ',
    catalogImageKey: '/assets/roasted-ground/roar-dam-bold.jpg',
    lifestyleImg: damPhinBrightImg,
    fallbackPriceVnd: 195000,
    fallbackPriceUsd: 7.9,
    fallbackVariants: [
      { label: '250g · Phin Ground', sku: 'RC-RST-DAM-250G-PHIN', priceVnd: 195000, priceUsd: 7.9 },
      { label: '250g · Whole Bean', sku: 'RC-RST-DAM-250G-WB', priceVnd: 195000, priceUsd: 7.9 },
      { label: '500g · Phin Ground', sku: 'RC-RST-DAM-500G-PHIN', priceVnd: 370000, priceUsd: 15.0 },
    ],
    maxPromoPct: 30,
    promoLabelVi: 'Ưu đãi bậc & mã tới -30%',
    sensory: { body: 94, aroma: 76, crema: 86, acidity: 24, caffeine: 92 },
    bestForVi: 'Người mê gu cà phê Việt đậm đà, sữa đá sánh ngậy tỉnh táo suốt ngày dài.',
  },
  {
    id: 'phin',
    slug: 'roar-phin-heritage',
    fallbackProductId: 5,
    sku: 'RC-RST-PHN',
    category: 'roasted',
    groups: ['all', 'ground'],
    codeLabel: '02',
    nameVi: 'Cà phê rang xay Phin',
    nameEn: 'ROAR Heritage Phin',
    subtitleVi: 'Cỡ xay chuẩn Phin · Giọt sánh tròn vị',
    subtitleEn: 'Calibrated Phin grind · Rich velvety drip',
    originVi: 'Tây Nguyên chọn lọc',
    roastVi: 'Rang chuẩn Phin',
    screenVi: 'S16/S18',
    brewVi: 'Phin nhôm · Phin gốm · Đá/Nóng',
    notesVi: 'Sô-cô-la sữa · Hạt dẻ rang · Ngọt bùi hậu vị',
    catalogImageKey: '/assets/roasted-ground/roar-phin-heritage.jpg',
    lifestyleImg: damPhinBrightImg,
    fallbackPriceVnd: 210000,
    fallbackPriceUsd: 8.5,
    fallbackVariants: [
      { label: '250g · Phin Ground', sku: 'RC-RST-PHN-250G-PHIN', priceVnd: 210000, priceUsd: 8.5 },
      { label: '500g · Phin Ground', sku: 'RC-RST-PHN-500G-PHIN', priceVnd: 395000, priceUsd: 16.0 },
    ],
    maxPromoPct: 30,
    promoLabelVi: 'Ưu đãi bậc & mã tới -30%',
    sensory: { body: 88, aroma: 84, crema: 80, acidity: 32, caffeine: 86 },
    bestForVi: 'Nghi thức pha Phin buổi sáng tại nhà, văn phòng hoặc quán cà phê truyền thống.',
  },
  {
    id: 'espresso',
    slug: 'roar-espresso',
    fallbackProductId: 6,
    sku: 'RC-RST-ESP',
    category: 'roasted',
    groups: ['all', 'ground', 'espresso'],
    codeLabel: '03',
    nameVi: 'Cà phê rang xay / hạt Espresso',
    nameEn: 'ROAR Espresso',
    subtitleVi: 'Sẵn sàng cả dạng hạt & xay mịn pha máy',
    subtitleEn: 'Available in whole bean & fine Espresso grind',
    originVi: 'Đắk Lắk & Lâm Đồng',
    roastVi: 'Medium-Dark Espresso',
    screenVi: 'S16/S18',
    brewVi: 'Máy Espresso 18g → 36g · Moka Pot',
    notesVi: 'Crema vằn hổ · Cacao · Đường nâu · Cân bằng',
    catalogImageKey: '/assets/roasted-ground/roar-espresso.jpg',
    lifestyleImg: espressoNakedShotImg,
    fallbackPriceVnd: 195000,
    fallbackPriceUsd: 7.9,
    fallbackVariants: [
      { label: '250g · Espresso Fine Ground', sku: 'RC-RST-ESP-250G-ESP', priceVnd: 195000, priceUsd: 7.9 },
      { label: '250g · Whole Bean', sku: 'RC-RST-ESP-250G-WB', priceVnd: 195000, priceUsd: 7.9 },
      { label: '500g · Whole Bean', sku: 'RC-RST-ESP-500G-WB', priceVnd: 380000, priceUsd: 15.5 },
      { label: '1kg · Barista Pack', sku: 'RC-RST-ESP-1KG-BRS', priceVnd: 720000, priceUsd: 29.0 },
    ],
    maxPromoPct: 32,
    promoLabelVi: 'Mã ROARESPRESSO50 · Tới -32%',
    sensory: { body: 86, aroma: 86, crema: 92, acidity: 42, caffeine: 82 },
    bestForVi: 'Chiết xuất Espresso ổn định, nền hoàn hảo cho Latte, Cappuccino và Americano đá.',
  },
  {
    id: 'espresso-gold',
    slug: 'roar-espresso-gold',
    fallbackProductId: 7,
    sku: 'RC-RST-ESG',
    category: 'roasted',
    groups: ['all', 'ground', 'espresso'],
    codeLabel: '04',
    nameVi: 'Espresso Gold',
    nameEn: 'ROAR Espresso Gold',
    subtitleVi: 'Phiên bản thượng hạng · Crema vàng óng mượt',
    subtitleEn: 'Reserve golden crema · Silky aromatic pull',
    originVi: 'Cầu Đất & Đắk Lắk',
    roastVi: 'Signature Espresso Gold',
    screenVi: 'S18 tuyển chọn',
    brewVi: 'Espresso 90–94°C · Milk-based Drinks',
    notesVi: 'Mật ong · Hạt phỉ · Cam caramel · Hậu mượt',
    catalogImageKey: '/assets/roasted-ground/roar-espresso-gold.jpg',
    lifestyleImg: espressoGoldBrightImg,
    fallbackPriceVnd: 235000,
    fallbackPriceUsd: 9.5,
    fallbackVariants: [
      { label: '250g · Whole Bean (Gold)', sku: 'RC-RST-ESG-250G-WB', priceVnd: 235000, priceUsd: 9.5 },
      { label: '500g · Whole Bean (Gold)', sku: 'RC-RST-ESG-500G-WB', priceVnd: 440000, priceUsd: 17.8 },
      { label: '1kg · HORECA Gold Pack', sku: 'RC-RST-ESG-1KG-HRC', priceVnd: 840000, priceUsd: 34.0 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Chiết khấu chiến dịch tới -35%',
    sensory: { body: 84, aroma: 94, crema: 96, acidity: 54, caffeine: 74 },
    bestForVi: 'Chủ quán Specialty, văn phòng cao cấp và tín đồ yêu crema dày vàng óng hương hoa.',
  },
  {
    id: 'robusta-s18',
    slug: 'roasted-beans-robusta-s18',
    fallbackProductId: 37,
    sku: 'RC-RBN-ROS18',
    category: 'roasted_beans',
    groups: ['all', 'beans_s18', 'espresso'],
    codeLabel: '05',
    nameVi: 'Cà phê hạt rang Robusta S18',
    nameEn: 'ROAR Roasted Robusta S18',
    subtitleVi: '100% nguyên hạt sàng 18 (7.1mm) · Crema dày bền',
    subtitleEn: '100% Screen-18 whole beans · Thick lasting crema',
    originVi: 'Đắk Lắk & Gia Lai',
    roastVi: 'Medium-Dark · Agtron ~48',
    screenVi: 'S18 (7.1mm)',
    brewVi: 'Xay pha Phin · Espresso · Phối trộn',
    notesVi: 'Sô-cô-la đen · Hạt dẻ rang · Đường thắng',
    catalogImageKey: '/assets/roasted-beans/robusta-s18.jpg',
    lifestyleImg: robustaS18BrightImg,
    fallbackPriceVnd: 240000,
    fallbackPriceUsd: 9.26,
    fallbackVariants: [
      { label: '1 kg', sku: 'RC-RBN-ROS18-1KG', priceVnd: 240000, priceUsd: 9.26 },
      { label: '5–19 kg', sku: 'RC-RBN-ROS18-5-19KG', priceVnd: 225000, priceUsd: 8.68 },
      { label: '20–49 kg', sku: 'RC-RBN-ROS18-20-49KG', priceVnd: 210000, priceUsd: 8.1 },
      { label: '50–99 kg', sku: 'RC-RBN-ROS18-50-99KG', priceVnd: 195000, priceUsd: 7.52 },
      { label: 'Sỉ: ≥100 kg', sku: 'RC-RBN-ROS18-100KG', priceVnd: 180000, priceUsd: 6.94 },
    ],
    fallbackTiers: [
      { minKg: 1, maxKg: 4, labelVi: '1 kg', labelEn: '1 kg', priceVnd: 240000, priceUsd: 9.26 },
      { minKg: 5, maxKg: 19, labelVi: '5–19 kg', labelEn: '5–19 kg', priceVnd: 225000, priceUsd: 8.68 },
      { minKg: 20, maxKg: 49, labelVi: '20–49 kg', labelEn: '20–49 kg', priceVnd: 210000, priceUsd: 8.1 },
      { minKg: 50, maxKg: 99, labelVi: '50–99 kg', labelEn: '50–99 kg', priceVnd: 195000, priceUsd: 7.52 },
      { minKg: 100, maxKg: null, labelVi: 'Sỉ: ≥100 kg', labelEn: 'Wholesale: ≥100 kg', priceVnd: 180000, priceUsd: 6.94 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Bậc sỉ -25% · Hợp đồng tới -35%',
    isBeanKg: true,
    sensory: { body: 96, aroma: 74, crema: 95, acidity: 18, caffeine: 96 },
    bestForVi: 'Xương sống phối trộn cho quán cà phê, tạo body dày mạnh và lớp crema cực bền.',
  },
  {
    id: 'arabica-s18',
    slug: 'roasted-beans-arabica-s18',
    fallbackProductId: 39,
    sku: 'RC-RBN-ARS18',
    category: 'roasted_beans',
    groups: ['all', 'beans_s18', 'espresso'],
    codeLabel: '06',
    nameVi: 'Cà phê hạt rang Arabica S18',
    nameEn: 'ROAR Roasted Arabica S18',
    subtitleVi: '100% Cầu Đất sàng 18 · Hương hoa thanh tao',
    subtitleEn: '100% Cau Dat Screen-18 · Floral citrus clarity',
    originVi: 'Cầu Đất – Lâm Đồng',
    roastVi: 'Medium Roast · Agtron ~58',
    screenVi: 'S18 (7.1mm+)',
    brewVi: 'Pour-Over V60 · Espresso · Cold Brew',
    notesVi: 'Hoa nhài · Cam chín · Sô-cô-la sữa · Ngọt thanh',
    catalogImageKey: '/assets/roasted-beans/arabica-s18.jpg',
    lifestyleImg: arabicaS18BrightImg,
    fallbackPriceVnd: 360000,
    fallbackPriceUsd: 13.88,
    fallbackVariants: [
      { label: '1 kg', sku: 'RC-RBN-ARS18-1KG', priceVnd: 360000, priceUsd: 13.88 },
      { label: '5–19 kg', sku: 'RC-RBN-ARS18-5-19KG', priceVnd: 335000, priceUsd: 12.92 },
      { label: '20–49 kg', sku: 'RC-RBN-ARS18-20-49KG', priceVnd: 315000, priceUsd: 12.15 },
      { label: '50–99 kg', sku: 'RC-RBN-ARS18-50-99KG', priceVnd: 295000, priceUsd: 11.38 },
      { label: 'Sỉ: ≥100 kg', sku: 'RC-RBN-ARS18-100KG', priceVnd: 275000, priceUsd: 10.61 },
    ],
    fallbackTiers: [
      { minKg: 1, maxKg: 4, labelVi: '1 kg', labelEn: '1 kg', priceVnd: 360000, priceUsd: 13.88 },
      { minKg: 5, maxKg: 19, labelVi: '5–19 kg', labelEn: '5–19 kg', priceVnd: 335000, priceUsd: 12.92 },
      { minKg: 20, maxKg: 49, labelVi: '20–49 kg', labelEn: '20–49 kg', priceVnd: 315000, priceUsd: 12.15 },
      { minKg: 50, maxKg: 99, labelVi: '50–99 kg', labelEn: '50–99 kg', priceVnd: 295000, priceUsd: 11.38 },
      { minKg: 100, maxKg: null, labelVi: 'Sỉ: ≥100 kg', labelEn: 'Wholesale: ≥100 kg', priceVnd: 275000, priceUsd: 10.61 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Bậc sỉ -24% · Hợp đồng tới -35%',
    isBeanKg: true,
    sensory: { body: 64, aroma: 98, crema: 70, acidity: 86, caffeine: 58 },
    bestForVi: 'Tín đồ hương thơm tinh tế, pha V60, Cold Brew hoặc phối cùng Robusta tạo gu độc bản.',
  },
  {
    id: 'culi-s18',
    slug: 'roasted-beans-culi-s18',
    fallbackProductId: 38,
    sku: 'RC-RBN-CUS18',
    category: 'roasted_beans',
    groups: ['all', 'beans_s18', 'ground'],
    codeLabel: '07',
    nameVi: 'Cà phê hạt rang Culi S18',
    nameEn: 'ROAR Roasted Culi S18',
    subtitleVi: 'Hạt tròn đơn hiếm gặp · Nội lực caffeine đậm sâu',
    subtitleEn: 'Rare single-seed peaberry · Concentrated intensity',
    originVi: 'Đắk Lắk & Đắk Nông',
    roastVi: 'Full City · Agtron ~45',
    screenVi: 'S18 Peaberry',
    brewVi: 'Phin · Espresso blend · Đen đá nguyên bản',
    notesVi: 'Ca cao đắng · Gỗ tuyết tùng · Mạch nha đậm',
    catalogImageKey: '/assets/roasted-beans/culi-s18.jpg',
    lifestyleImg: culiS18BrightImg,
    fallbackPriceVnd: 275000,
    fallbackPriceUsd: 10.61,
    fallbackVariants: [
      { label: '1 kg', sku: 'RC-RBN-CUS18-1KG', priceVnd: 275000, priceUsd: 10.61 },
      { label: '5–19 kg', sku: 'RC-RBN-CUS18-5-19KG', priceVnd: 255000, priceUsd: 9.83 },
      { label: '20–49 kg', sku: 'RC-RBN-CUS18-20-49KG', priceVnd: 240000, priceUsd: 9.26 },
      { label: '50–99 kg', sku: 'RC-RBN-CUS18-50-99KG', priceVnd: 225000, priceUsd: 8.68 },
      { label: 'Sỉ: ≥100 kg', sku: 'RC-RBN-CUS18-100KG', priceVnd: 210000, priceUsd: 8.1 },
    ],
    fallbackTiers: [
      { minKg: 1, maxKg: 4, labelVi: '1 kg', labelEn: '1 kg', priceVnd: 275000, priceUsd: 10.61 },
      { minKg: 5, maxKg: 19, labelVi: '5–19 kg', labelEn: '5–19 kg', priceVnd: 255000, priceUsd: 9.83 },
      { minKg: 20, maxKg: 49, labelVi: '20–49 kg', labelEn: '20–49 kg', priceVnd: 240000, priceUsd: 9.26 },
      { minKg: 50, maxKg: 99, labelVi: '50–99 kg', labelEn: '50–99 kg', priceVnd: 225000, priceUsd: 8.68 },
      { minKg: 100, maxKg: null, labelVi: 'Sỉ: ≥100 kg', labelEn: 'Wholesale: ≥100 kg', priceVnd: 210000, priceUsd: 8.1 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Bậc sỉ -24% · Hợp đồng tới -35%',
    isBeanKg: true,
    sensory: { body: 98, aroma: 82, crema: 90, acidity: 20, caffeine: 98 },
    bestForVi: 'Người sành cà phê đậm sâu hoặc nhà rang/quán muốn nâng cấp chiều sâu hậu vị.',
  },
  {
    id: 'robusta-s18-cbu',
    slug: 'roasted-beans-robusta-s18-cbu',
    fallbackProductId: 41,
    sku: 'RC-RBN-ROS18CBU',
    category: 'roasted_beans',
    groups: ['all', 'beans_s18', 'washed_cbu', 'espresso'],
    codeLabel: '08',
    nameVi: 'Cà phê hạt rang Robusta S18 CBU',
    nameEn: 'ROAR Roasted Robusta S18 Washed',
    subtitleVi: 'Chế biến ướt (Full Washed) · Crema mịn dày không gắt',
    subtitleEn: 'Full Washed Fine Robusta · Smooth velvety crema',
    originVi: 'Đắk Lắk & Lâm Đồng',
    roastVi: 'Medium · Agtron ~52 · CBU',
    screenVi: 'S18 (7.1mm)',
    brewVi: 'Espresso · Phin · Milk-based Drinks',
    notesVi: 'Sô-cô-la sữa · Hạnh nhân bùi · Mật mía êm dịu',
    catalogImageKey: '/assets/roasted-beans/robusta-s18-cbu.jpg',
    lifestyleImg: robustaS18BrightImg,
    fallbackPriceVnd: 265000,
    fallbackPriceUsd: 10.22,
    fallbackVariants: [
      { label: '1 kg', sku: 'RC-RBN-ROS18CBU-1KG', priceVnd: 265000, priceUsd: 10.22 },
      { label: '5–19 kg', sku: 'RC-RBN-ROS18CBU-5-19KG', priceVnd: 248000, priceUsd: 9.56 },
      { label: '20–49 kg', sku: 'RC-RBN-ROS18CBU-20-49KG', priceVnd: 232000, priceUsd: 8.95 },
      { label: '50–99 kg', sku: 'RC-RBN-ROS18CBU-50-99KG', priceVnd: 218000, priceUsd: 8.41 },
      { label: 'Sỉ: ≥100 kg', sku: 'RC-RBN-ROS18CBU-100KG', priceVnd: 202000, priceUsd: 7.79 },
    ],
    fallbackTiers: [
      { minKg: 1, maxKg: 4, labelVi: '1 kg', labelEn: '1 kg', priceVnd: 265000, priceUsd: 10.22 },
      { minKg: 5, maxKg: 19, labelVi: '5–19 kg', labelEn: '5–19 kg', priceVnd: 248000, priceUsd: 9.56 },
      { minKg: 20, maxKg: 49, labelVi: '20–49 kg', labelEn: '20–49 kg', priceVnd: 232000, priceUsd: 8.95 },
      { minKg: 50, maxKg: 99, labelVi: '50–99 kg', labelEn: '50–99 kg', priceVnd: 218000, priceUsd: 8.41 },
      { minKg: 100, maxKg: null, labelVi: 'Sỉ: ≥100 kg', labelEn: 'Wholesale: ≥100 kg', priceVnd: 202000, priceUsd: 7.79 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Bậc sỉ -24% · Hợp đồng tới -35%',
    isBeanKg: true,
    sensory: { body: 90, aroma: 84, crema: 96, acidity: 34, caffeine: 90 },
    bestForVi: 'Fine Robusta chế biến ướt sạch vị, lý tưởng cho quán Espresso chuộng crema mượt hậu ngọt.',
  },
  {
    id: 'culi-s18-cbu',
    slug: 'green-cu-s18-cbu',
    fallbackProductId: 36,
    sku: 'CU-S18-CBU',
    category: 'green_bean',
    groups: ['all', 'washed_cbu'],
    codeLabel: '09',
    nameVi: 'Culi S18 Chế biến ướt (CBU)',
    nameEn: 'ROAR Culi Peaberry S18 Washed (Green)',
    subtitleVi: 'Nhân xanh chưa rang · Chọn lọc hạt tròn đơn',
    subtitleEn: 'Unroasted green peaberry · Wet-processed clean cup',
    originVi: 'Tây Nguyên (Chọn lọc)',
    roastVi: 'Nhân xanh · Chế biến ướt (CBU)',
    screenVi: 'S18 Peaberry',
    brewVi: 'Nguyên liệu rang · Mẫu cupping 1kg',
    notesVi: 'Nhân sạch đồng đều · Sẵn mẫu 1kg & bao 30–69kg',
    catalogImageKey: '/assets/green-beans/culi-cbu.jpg',
    lifestyleImg: culiS18BrightImg,
    fallbackPriceVnd: 172000,
    fallbackPriceUsd: 6.88,
    fallbackVariants: [
      { label: 'Sample 1kg', sku: 'CU-S18-CBU-SMP-1KG', priceVnd: 344000, priceUsd: 13.76 },
      { label: 'Bao 30kg (đ/kg)', sku: 'CU-S18-CBU-BAG-30KG', priceVnd: 172000, priceUsd: 6.88 },
      { label: 'Bao 60kg (đ/kg)', sku: 'CU-S18-CBU-BAG-60KG', priceVnd: 172000, priceUsd: 6.88 },
      { label: 'Bao 69kg XK', sku: 'CU-S18-CBU-BAG-69KG', priceVnd: 172000, priceUsd: 6.88 },
    ],
    maxPromoPct: 35,
    promoLabelVi: 'Báo giá lô sỉ B2B tới -35%',
    sensory: { body: 94, aroma: 86, crema: 88, acidity: 38, caffeine: 95 },
    bestForVi: 'Xưởng rang & đối tác B2B tìm nguồn Culi S18 chế biến ướt sạch vị, đồng đều theo lô.',
  },
];

const ACTIVE_VOUCHERS = [
  {
    code: 'THANHVIEN15',
    badge: 'Thành viên ROAR',
    discountText: '-15%',
    descVi: 'Áp dụng mọi dòng cà phê rang xay (đơn từ 250.000₫, tối đa 180.000₫).',
    minOrderVnd: 250000,
  },
  {
    code: 'ROARESPRESSO50',
    badge: 'Dòng Espresso & Gold',
    discountText: '-50.000₫',
    descVi: 'Trừ trực tiếp khi chọn ROAR Espresso hoặc Espresso Gold (đơn từ 350.000₫).',
    minOrderVnd: 350000,
  },
  {
    code: 'ROARCOMBO12',
    badge: 'Combo Rang Mới',
    discountText: '-12%',
    descVi: 'Giảm tối đa 150.000₫ cho mọi Bộ Combo & đơn từ 400.000₫.',
    minOrderVnd: 400000,
  },
  {
    code: 'DOANHGIA12',
    badge: 'Đơn Lớn / Doanh Nghiệp',
    discountText: '-12%',
    descVi: 'Giảm tối đa 350.000₫ cho mọi đơn hàng giá trị từ 1.000.000₫.',
    minOrderVnd: 1000000,
  },
];

const CURATED_COMBOS = [
  {
    id: 'combo-sang-ban-linh',
    code: 'COMBO 01',
    titleVi: 'Đôi Gu Sáng Bản Lĩnh',
    subtitleVi: 'Cà phê rang xay Đậm (500g) + Phin (500g)',
    descVi: 'Sự giao thoa hoàn hảo giữa chiều sâu đậm mạnh và giọt Phin sánh mượt mỗi sáng.',
    promoBadgeVi: 'Tổng ưu đãi tới -22%',
    voucherCode: 'ROARCOMBO12',
    items: [
      { slug: 'roar-dam-bold', variantHint: '500g', qty: 1 },
      { slug: 'roar-phin-heritage', variantHint: '500g', qty: 1 },
    ],
    img: damPhinBrightImg,
  },
  {
    id: 'combo-barista-espresso',
    code: 'COMBO 02',
    titleVi: 'Song Kiếm Espresso & Gold',
    subtitleVi: 'Espresso (1kg Barista) + Espresso Gold (1kg HORECA)',
    descVi: 'Cặp bài trùng crema vằn hổ vàng óng cho máy pha gia đình, văn phòng và quán nhỏ.',
    promoBadgeVi: 'Tổng ưu đãi tới -27%',
    voucherCode: 'DOANHGIA12',
    items: [
      { slug: 'roar-espresso', variantHint: '1kg', qty: 1 },
      { slug: 'roar-espresso-gold', variantHint: '1kg', qty: 1 },
    ],
    img: espressoGoldBrightImg,
  },
  {
    id: 'combo-tu-tru-s18',
    code: 'COMBO 03',
    titleVi: 'Tứ Trụ Hạt Rang S18 Tuyển Chọn',
    subtitleVi: 'Robusta S18 + Arabica S18 + Culi S18 + Espresso Gold',
    descVi: 'Trọn bộ 3 dòng hạt S18 nguyên chất phối cùng Espresso Gold để tự sáng tạo chữ ký vị.',
    promoBadgeVi: 'Chiết khấu sỉ lên đến -35%',
    voucherCode: 'DOANHGIA12',
    items: [
      { slug: 'roasted-beans-robusta-s18', variantHint: '1 kg', qty: 1 },
      { slug: 'roasted-beans-arabica-s18', variantHint: '1 kg', qty: 1 },
      { slug: 'roasted-beans-culi-s18', variantHint: '1 kg', qty: 1 },
      { slug: 'roar-espresso-gold', variantHint: '1kg', qty: 1 },
    ],
    img: heroCollectionImg,
  },
];

const FAQ_ITEMS = [
  {
    q: 'Làm sao để đạt mức chiết khấu lên đến 35%?',
    a: 'ROAR kết hợp ưu đãi bậc số lượng tự động (giảm ngay tới 15% cho rang xay từ 10 gói và tới 25% cho hạt rang S18 từ 100kg) cùng mã ưu đãi chiến dịch / thành viên và chính sách hợp đồng đối tác quán HORECA để tổng mức tiết kiệm lên đến 35%.',
  },
  {
    q: 'Dòng Espresso và Espresso Gold có tùy chọn rang xay sẵn lẫn nguyên hạt không?',
    a: 'Có. Ngay trên từng thẻ sản phẩm, bạn có thể chọn giữa dạng hạt nguyên chất (Whole Bean) cho máy xay tại nhà/quán hoặc dạng xay mịn chuẩn Espresso / Phin trước khi bấm thêm vào giỏ.',
  },
  {
    q: 'Hạt rang Robusta S18, Arabica S18, Culi S18 có gì khác nhau?',
    a: 'Robusta S18 cho body dày, crema bền và nốt sô-cô-la đen mạnh mẽ. Arabica S18 từ Cầu Đất nổi bật hương hoa nhài, cam chín và hậu chua thanh tinh tế. Culi S18 là hạt tròn đơn hiếm gặp với caffeine cao và hậu ngọt đậm sâu.',
  },
  {
    q: 'Cà phê có được rang mới trước khi giao không?',
    a: '8 dòng rang xay & hạt rang đều rang mộc 100% nguyên chất theo từng mẻ tại xưởng ROAR, đóng túi van 1 chiều giữ hương tươi; riêng Culi S18 CBU cung ứng dạng nhân xanh chưa rang cho xưởng rang và đánh giá mẫu 1kg. Miễn phí vận chuyển toàn quốc cho đơn từ 500.000₫.',
  },
];

function useReveal() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, visible };
}

function LuxuryCoffeeImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F4EFE5] to-[#E6DEC8] dark:from-[#16231C] dark:to-[#0E1713] text-[#003D25] dark:text-[#C6A667] ${className || ''}`}
      >
        <Coffee className="w-10 h-10 opacity-60 mb-2" strokeWidth={1.3} />
        <span className="text-xs tracking-[0.18em] uppercase font-medium opacity-70">ROAR Coffee</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

function RevealBlock({
  children,
  delayMs = 0,
  className = '',
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const { ref, visible } = useReveal();
  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${delayMs}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`transition-[opacity,transform] duration-700 ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function RoastedCollectionLandingPage() {
  const { addToCart, formatPrice, setPendingVoucherCode, showToast } = useStore();
  const { localePath } = useI18n();

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [groupFilter, setGroupFilter] = useState<CoffeeGroupFilter>('all');
  const [viewModeMap, setViewModeMap] = useState<Record<string, 'catalog' | 'lifestyle'>>({});
  const [selectedVariantMap, setSelectedVariantMap] = useState<Record<string, number>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activeCompareId, setActiveCompareId] = useState<string>('espresso-gold');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroMounted, setHeroMounted] = useState(false);

  // Interactive Multi-Product Savings Estimator state
  const [calcSelections, setCalcSelections] = useState<Record<string, number>>({
    'espresso-gold': 3,
    'robusta-s18': 5,
  });
  const [calcProgram, setCalcProgram] = useState<ProgramTierKey>('horeca');

  // Subtle hero pointer spotlight (compositor-only transform)
  const [heroParallax, setHeroParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setHeroMounted(true));
    document.title = 'Bộ Sưu Tập Cà Phê Rang Xay & Hạt Rang S18 — Ưu Đãi Lên Đến 35% | ROAR Coffee';
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback()
      .then((rows) => {
        if (active && Array.isArray(rows)) setCatalogProducts(rows);
      })
      .catch(() => {
        // Fallback specs are already seeded safely below
      });
    return () => {
      active = false;
    };
  }, []);

  const productBySlug = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of catalogProducts) {
      map.set(p.slug, p);
    }
    return map;
  }, [catalogProducts]);

  const pimFamilyCounts = useMemo(() => {
    const pimCatalog = buildPimCatalog(catalogProducts);
    return getPimSummaryStats(pimCatalog).familyCounts;
  }, [catalogProducts]);

  const enrichedLines = useMemo(() => {
    return FEATURED_LINES.map((spec) => {
      const live = productBySlug.get(spec.slug);
      const variants =
        live && Array.isArray(live.variants) && live.variants.length > 0
          ? live.variants
          : spec.fallbackVariants;
      const pricingTiers =
        live && Array.isArray(live.pricing_tiers) && live.pricing_tiers.length > 0
          ? live.pricing_tiers
          : spec.fallbackTiers || [];
      return {
        spec,
        product: live || null,
        productId: live?.id ?? spec.fallbackProductId,
        sku: live?.sku ?? spec.sku,
        nameVi: live?.name_vi ?? spec.nameVi,
        nameEn: live?.name_en ?? spec.nameEn,
        variants,
        pricingTiers,
        basePriceVnd: live?.price_vnd ?? spec.fallbackPriceVnd,
        basePriceUsd: live?.price_usd ?? spec.fallbackPriceUsd,
        origin: live?.origin_region || spec.originVi,
        roast: live?.roast_profile_vi || spec.roastVi,
        screen: live?.screen_size || spec.screenVi,
        catalogImg: resolveMediaUrl(live?.image_key || spec.catalogImageKey),
        imageKeyForCart: live?.image_key || spec.catalogImageKey,
      };
    });
  }, [productBySlug]);

  const filteredLines = useMemo(() => {
    if (groupFilter === 'all') return enrichedLines;
    return enrichedLines.filter((item) => item.spec.groups.includes(groupFilter));
  }, [enrichedLines, groupFilter]);

  const activeCompare = useMemo(
    () => enrichedLines.find((item) => item.spec.id === activeCompareId) || enrichedLines[0],
    [enrichedLines, activeCompareId]
  );

  const shortCalcName = (nameVi: string) =>
    nameVi
      .replace('Cà phê rang xay / hạt ', '')
      .replace('Cà phê rang xay ', '')
      .replace('Cà phê hạt rang ', '')
      .replace(' (CBU)', ' CBU');

  const toggleCalcProduct = (lineId: string) => {
    const spec = FEATURED_LINES.find((s) => s.id === lineId);
    const defaultQty = spec?.category === 'green_bean' ? 1 : spec?.isBeanKg ? 5 : 3;
    setCalcSelections((prev) => {
      if (prev[lineId] !== undefined) {
        const next = { ...prev };
        delete next[lineId];
        return next;
      }
      return { ...prev, [lineId]: defaultQty };
    });
  };

  const updateCalcItemQty = (lineId: string, nextQty: number) => {
    const spec = FEATURED_LINES.find((s) => s.id === lineId);
    const maxQty = spec?.isBeanKg || spec?.category === 'green_bean' ? 100 : 50;
    const clamped = Math.max(1, Math.min(maxQty, Math.floor(Number.isFinite(nextQty) ? nextQty : 1)));
    setCalcSelections((prev) => {
      if (prev[lineId] === undefined) return prev;
      return { ...prev, [lineId]: clamped };
    });
  };

  const clearCalcSelections = () => setCalcSelections({});

  const selectAllCalcProducts = () => {
    const next: Record<string, number> = {};
    for (const line of enrichedLines) {
      next[line.spec.id] =
        calcSelections[line.spec.id] ?? (line.spec.category === 'green_bean' ? 1 : line.spec.isBeanKg ? 2 : 2);
    }
    setCalcSelections(next);
  };

  // Multi-product calculator math (honest preview of real volume tiers + campaign/member/B2B potential up to 35%)
  const calcResult = useMemo(() => {
    const items = enrichedLines
      .filter((line) => calcSelections[line.spec.id] !== undefined)
      .map((line) => {
        const isGreenKg = line.spec.category === 'green_bean';
        const isBeanKg = Boolean(line.spec.isBeanKg);
        const maxQty = isBeanKg || isGreenKg ? 100 : 50;
        const unitLabel = isBeanKg || isGreenKg ? 'kg' : 'gói';
        const qty = Math.max(1, Math.min(maxQty, Math.floor(calcSelections[line.spec.id] || 1)));

        // Match the exact cart variant used when adding from the estimator
        let cartVariant: ProductVariant = line.variants[0];
        if (isGreenKg) {
          cartVariant =
            qty >= 30
              ? line.variants.find((v) => v.label.includes('30kg')) || line.variants[1] || line.variants[0]
              : line.variants[0];
        } else if (!isBeanKg) {
          const selectedIdx = selectedVariantMap[line.spec.id] ?? 0;
          cartVariant = line.variants[selectedIdx] || line.variants[0];
        }

        const unitBaseVnd = isBeanKg ? line.basePriceVnd : (cartVariant?.priceVnd ?? line.basePriceVnd);
        const grossVnd = unitBaseVnd * qty;

        let volumePct = 0;
        let volumeSaveVnd = 0;
        let tierNote = '';
        if (isBeanKg && line.pricingTiers.length > 0) {
          const tier = resolveVolumeTier(line.pricingTiers, qty);
          if (tier && unitBaseVnd > 0 && tier.priceVnd < unitBaseVnd) {
            volumePct = Math.round(((unitBaseVnd - tier.priceVnd) / unitBaseVnd) * 1000) / 10;
            volumeSaveVnd = Math.max(0, (unitBaseVnd - tier.priceVnd) * qty);
            tierNote = tier.labelVi;
          }
        } else if (isGreenKg) {
          if (qty >= 30) tierNote = 'Giá bao sỉ ≥30kg';
          else tierNote = 'Mẫu 1kg';
        } else {
          if (qty >= 10) volumePct = 15;
          else if (qty >= 5) volumePct = 10;
          else if (qty >= 3) volumePct = 5;
          volumeSaveVnd = Math.round((grossVnd * volumePct) / 100);
          if (volumePct > 0) tierNote = `Bậc ${qty} gói`;
        }

        return {
          line,
          qty,
          maxQty,
          unitLabel,
          isGreenKg,
          isBeanKg,
          cartVariant,
          unitBaseVnd,
          grossVnd,
          volumePct,
          volumeSaveVnd,
          tierNote,
        };
      });

    const grossVnd = items.reduce((sum, item) => sum + item.grossVnd, 0);
    const totalVolumeSaveVnd = items.reduce((sum, item) => sum + item.volumeSaveVnd, 0);
    const volumePct = grossVnd > 0 ? Math.round((totalVolumeSaveVnd / grossVnd) * 1000) / 10 : 0;

    const totalKg = items
      .filter((i) => i.unitLabel === 'kg')
      .reduce((sum, i) => sum + i.qty, 0);
    const totalPacks = items
      .filter((i) => i.unitLabel === 'gói')
      .reduce((sum, i) => sum + i.qty, 0);

    const hasEspresso = items.some((i) => i.line.spec.id === 'espresso' || i.line.spec.id === 'espresso-gold');
    const hasOnlyGroundPacks = items.length > 0 && items.every((i) => !i.isBeanKg && !i.isGreenKg);

    // Program campaign uplift (capped realistically at 35% total)
    let programLabel = 'Khách lẻ';
    let voucherSuggestion = 'ROARCOMBO12';
    let extraCampaignPct = 0;

    if (items.length > 0) {
      if (calcProgram === 'member') {
        programLabel = 'Thành viên ROAR';
        voucherSuggestion = 'THANHVIEN15';
        extraCampaignPct = 10;
      } else if (calcProgram === 'combo') {
        programLabel = 'Combo Doanh nghiệp';
        voucherSuggestion = 'DOANHGIA12';
        extraCampaignPct = 12;
      } else if (calcProgram === 'horeca') {
        programLabel = 'Đối tác Quán / HORECA';
        voucherSuggestion = 'DOANHGIA12';
        extraCampaignPct = hasOnlyGroundPacks ? 18 : 15;
      } else if (grossVnd >= 1000000) {
        voucherSuggestion = 'DOANHGIA12';
        extraCampaignPct = 12;
      } else if (hasEspresso) {
        voucherSuggestion = 'ROARESPRESSO50';
        extraCampaignPct = 5;
      } else if (grossVnd >= 400000) {
        voucherSuggestion = 'ROARCOMBO12';
        extraCampaignPct = 5;
      }
    }

    const totalDiscountPct = grossVnd > 0 ? Math.min(35, Math.round(volumePct + extraCampaignPct)) : 0;
    const estimatedSaveVnd = Math.round((grossVnd * totalDiscountPct) / 100);
    const estimatedNetVnd = Math.max(0, grossVnd - estimatedSaveVnd);

    return {
      items,
      isEmpty: items.length === 0,
      totalKg,
      totalPacks,
      grossVnd,
      volumePct,
      extraCampaignPct,
      totalDiscountPct,
      estimatedSaveVnd,
      estimatedNetVnd,
      programLabel,
      voucherSuggestion,
    };
  }, [enrichedLines, calcSelections, selectedVariantMap, calcProgram]);

  const handleCopyVoucher = async (code: string) => {
    setPendingVoucherCode(code);
    try {
      await navigator.clipboard?.writeText(code);
    } catch {
      // Clipboard optional inside iframe
    }
    setCopiedCode(code);
    showToast(`Đã lưu & áp dụng sẵn mã ưu đãi ${code} cho giỏ hàng`);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? null : curr));
    }, 2200);
  };

  const handleAddLineToCart = (
    line: (typeof enrichedLines)[number],
    qty = 1,
    explicitVariant?: ProductVariant,
    silent = false
  ) => {
    const selectedIdx = selectedVariantMap[line.spec.id] ?? 0;
    const variant = explicitVariant || line.variants[selectedIdx] || line.variants[0];
    const unitVnd = variant?.priceVnd ?? line.basePriceVnd;
    const unitUsd = variant?.priceUsd ?? line.basePriceUsd;
    const isBeanKg = Boolean(line.spec.isBeanKg && line.pricingTiers.length > 0);
    const inferredKg = isBeanKg
      ? variant?.label?.includes('100')
        ? 100
        : variant?.label?.includes('50')
        ? 50
        : variant?.label?.includes('20')
        ? 20
        : variant?.label?.includes('5–')
        ? 5
        : qty
      : qty;

    addToCart({
      productId: line.productId,
      slug: line.spec.slug,
      sku: variant?.sku || line.sku,
      nameVi: line.nameVi,
      nameEn: line.nameEn,
      variantLabel: variant?.label || (isBeanKg ? `${inferredKg} kg` : '250g'),
      unitPriceVnd: unitVnd,
      unitPriceUsd: unitUsd,
      baseUnitPriceVnd: unitVnd,
      baseUnitPriceUsd: unitUsd,
      category: line.spec.category,
      quantity: isBeanKg ? inferredKg : qty,
      imageKey: line.imageKeyForCart,
      unit: isBeanKg ? 'kg' : 'unit',
      pricingTiers: isBeanKg ? line.pricingTiers : undefined,
    });
    if (!silent) {
      showToast(`Đã thêm ${line.spec.nameVi} (${variant?.label || 'Mặc định'}) vào giỏ hàng`);
    }
  };

  const handleAddComboToCart = (combo: (typeof CURATED_COMBOS)[number]) => {
    setPendingVoucherCode(combo.voucherCode);
    for (const cItem of combo.items) {
      const line = enrichedLines.find((l) => l.spec.slug === cItem.slug);
      if (!line) continue;
      const matchedVariant =
        line.variants.find((v) => v.label.toLowerCase().includes(cItem.variantHint.toLowerCase())) ||
        line.variants[0];
      handleAddLineToCart(line, cItem.qty, matchedVariant, true);
    }
    showToast(`Đã thêm trọn bộ ${combo.titleVi} & gắn sẵn mã ${combo.voucherCode}`);
  };

  const handleAddAllCalcItemsToCart = () => {
    if (calcResult.isEmpty) return;
    setPendingVoucherCode(calcResult.voucherSuggestion);
    for (const item of calcResult.items) {
      handleAddLineToCart(item.line, item.qty, item.cartVariant, true);
    }
    showToast(
      `Đã thêm ${calcResult.items.length} sản phẩm & gắn sẵn mã ${calcResult.voucherSuggestion}`
    );
  };

  const handleHeroPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroParallax({ x: nx * 10, y: ny * 8 });
  };

  return (
    <div className="min-h-screen bg-[#FCFAF6] dark:bg-[#0E1512] text-[#1E1D1A] dark:text-[#F4F1EA] selection:bg-[#00552B] selection:text-[#F6E6BD]">
      {/* SECTION 1: BRIGHT SUNLIT LUXURY HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FBF8F2] to-[#F5EFE3] dark:from-[#121D18] dark:via-[#0F1814] dark:to-[#0C1410] border-b border-[#E8E0D2] dark:border-[#C6A667]/20">
        {/* Soft architectural morning sunlight wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-[-8%] w-[580px] h-[580px] rounded-full bg-[radial-gradient(circle,rgba(198,166,103,0.18)_0%,rgba(255,250,235,0)_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-160px] left-[-10%] w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(0,85,43,0.08)_0%,rgba(0,85,43,0)_70%)]"
        />

        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-5 space-y-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#00552B] dark:text-[#D9BF84]">
                ROAR Coffee · Bộ sưu tập Rang Mộc & Hạt S18
              </p>

              <h1
                style={{ textWrap: 'balance' }}
                className="text-[clamp(2.25rem,4.3vw,3.85rem)] font-bold tracking-[-0.025em] leading-[1.12] text-[#0E2419] dark:text-[#FAF7F0]"
              >
                Tinh hoa rang xay{' '}
                <span className="text-[#00552B] dark:text-[#D8BB78]">&amp; hạt S18</span> — Ưu đãi đến{' '}
                <span className="tabular-nums text-[#A8843F] dark:text-[#E5C989]">35%</span>
              </h1>

              <p className="text-[15.5px] sm:text-base leading-[1.7] text-[#3E3A33] dark:text-[#D8D3C8] max-w-[54ch]">
                Khơi bản lĩnh. Đậm chất riêng. Trọn bộ 9 sản phẩm: Đậm, Phin, Espresso, Espresso Gold,
                Robusta S18, Arabica S18, Culi S18 cùng Robusta &amp; Culi chế biến ướt (CBU).
              </p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium tracking-[0.04em] text-[#5B5447] dark:text-[#BDB6A8]">
                <span>100% nguyên chất</span>
                <span className="opacity-40">·</span>
                <span>Chiết khấu tới 35%</span>
                <span className="opacity-40">·</span>
                <span>Freeship từ 500.000₫</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <a
                  href="#bo-suu-tap"
                  className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#003D25] hover:bg-[#00552B] text-[#FAF7F0] text-sm font-semibold tracking-[0.01em] shadow-[0_12px_30px_-10px_rgba(0,61,37,0.45)] transition-[transform,background-color,box-shadow] duration-300 hover:-translate-y-0.5"
                >
                  Khám phá ưu đãi 35%
                  <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                </a>
                <a
                  href="#bang-chiet-khau"
                  className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#003D25] dark:text-[#E2C585] border-b border-[#C6A667] hover:border-[#003D25] dark:hover:border-white transition-colors"
                >
                  Tính thử chiết khấu
                </a>
              </div>
            </div>

            {/* Sunlit Hero Photography Column */}
            <div
              className="lg:col-span-7"
              onMouseMove={handleHeroPointerMove}
              onMouseLeave={() => setHeroParallax({ x: 0, y: 0 })}
            >
              <div className="relative rounded-[28px] overflow-hidden bg-[#EFE8DA] dark:bg-[#16221C] border border-[#E5DBC8] dark:border-[#C6A667]/25 shadow-[0_32px_70px_-28px_rgba(24,20,12,0.22)] aspect-[16/10]">
                <img
                  src={heroCollectionImg}
                  alt="Bộ sưu tập cà phê rang xay Đậm, Phin, Espresso Gold và hạt rang S18 trên đá travertine đón nắng sớm"
                  referrerPolicy="no-referrer"
                  style={{
                    transform: `translate3d(${heroParallax.x * -0.5}px, ${heroParallax.y * -0.5}px, 0) scale(${
                      heroMounted ? 1.02 : 1.07
                    })`,
                    transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className="w-full h-full object-cover transition-transform duration-1000 will-change-transform"
                />
                {/* Soft sunlit bottom caption strip — minimal luxury framing */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1E16]/75 via-[#0D1E16]/25 to-transparent px-6 py-5 sm:px-8 sm:py-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-[#FAF7F0]">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#E6CD92] font-semibold">
                      Đặc quyền mùa rang mới
                    </p>
                    <p className="text-sm sm:text-[15px] font-medium mt-0.5">
                      Robusta S18 · Arabica S18 · Culi S18 · Espresso Gold
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <span className="text-[11px] uppercase tracking-[0.16em] text-white/75 block">
                      Chiết khấu combo &amp; sỉ
                    </span>
                    <span className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight text-[#F0D69B]">
                      −35%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quiet Value Ribbon */}
          <div className="mt-12 lg:mt-16 pt-8 border-t border-[#E6DEC9] dark:border-[#C6A667]/20 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {[
              { icon: Flame, title: 'Rang mới mỗi tuần', desc: 'Van 1 chiều khóa trọn hương tươi' },
              { icon: Award, title: 'Sàng chuẩn S18 (7.1mm)', desc: 'Hạt đồng đều, chiết xuất ổn định' },
              { icon: Tag, title: 'Ưu đãi đa tầng tới 35%', desc: 'Bậc số lượng + mã giảm + đối tác' },
              { icon: Truck, title: 'Giao nhanh toàn quốc', desc: 'Miễn phí vận chuyển đơn từ 500K' },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <item.icon className="w-5 h-5 text-[#A8843F] dark:text-[#D9BF84] shrink-0 mt-0.5" strokeWidth={1.6} />
                <div>
                  <p className="text-sm font-semibold text-[#15281F] dark:text-[#F4F1EA]">{item.title}</p>
                  <p className="text-xs text-[#615A4C] dark:text-[#B4AD9E] mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: ALL 9 SIGNATURE COFFEE LINES SHOWCASE (BALANCED 3×3 GRID) */}
      <section id="bo-suu-tap" className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <RevealBlock className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8 lg:mb-10">
          <div className="space-y-2 max-w-[600px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#D9BF84]">
              Danh mục tuyển chọn · 09 sản phẩm cân đối
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="text-[clamp(1.65rem,2.8vw,2.4rem)] font-bold tracking-[-0.02em] text-[#10261C] dark:text-[#FAF7F0]"
            >
              Đậm · Phin · Espresso · S18 &amp; Chế biến ướt
            </h2>
            <p className="text-sm text-[#554F43] dark:text-[#C5BEAF] leading-relaxed">
              Hiển thị đúng ảnh sản phẩm danh mục chính hãng. Chuyển góc nhìn nhanh để xem thêm phối cảnh thưởng thức.
            </p>
          </div>

          {/* Interactive Filter Buttons */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc dòng cà phê">
            {[
              { id: 'all', label: 'Tất cả (9)' },
              { id: 'ground', label: 'Rang xay (4)' },
              { id: 'espresso', label: 'Espresso (4)' },
              { id: 'beans_s18', label: 'Hạt rang S18 (4)' },
              { id: 'washed_cbu', label: 'Chế biến ướt (2)' },
            ].map((tab) => {
              const active = groupFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroupFilter(tab.id as CoffeeGroupFilter)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-[background-color,color,border-color,transform] duration-200 cursor-pointer ${
                    active
                      ? 'bg-[#003D25] text-[#FAF7F0] dark:bg-[#C6A667] dark:text-[#0E1813]'
                      : 'bg-white dark:bg-[#14201A] text-[#3B362E] dark:text-[#D5CFC2] border border-[#DFD6C6] dark:border-[#C6A667]/25 hover:border-[#003D25] dark:hover:border-[#C6A667]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </RevealBlock>

        {/* Product Grid — Balanced Compact 3×3 Symmetrical Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
          {filteredLines.map((line, index) => {
            const viewMode = viewModeMap[line.spec.id] || 'catalog';
            const activeVarIdx = selectedVariantMap[line.spec.id] ?? 0;
            const currentVariant = line.variants[activeVarIdx] || line.variants[0];
            const displayPriceVnd = currentVariant?.priceVnd ?? line.basePriceVnd;
            const displayPriceUsd = currentVariant?.priceUsd ?? line.basePriceUsd;

            return (
              <RevealBlock key={line.spec.id} delayMs={(index % 3) * 65} className="h-full">
                <article className="group h-full flex flex-col rounded-2xl bg-white dark:bg-[#14201A] border border-[#E8E0D2] dark:border-[#C6A667]/20 overflow-hidden transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[#C6A667] hover:shadow-[0_20px_44px_-22px_rgba(20,18,12,0.16)]">
                  {/* Compact 4:5 Image Canvas aligned with ShopPage & 896×1200 catalog assets */}
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#F2ECE0] dark:bg-[#1B2A22]">
                    <LuxuryCoffeeImage
                      src={viewMode === 'catalog' ? line.catalogImg : line.spec.lifestyleImg}
                      alt={`${line.nameVi} — ${viewMode === 'catalog' ? 'Ảnh sản phẩm chính hãng' : 'Phối cảnh thưởng thức'}`}
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setViewModeMap((prev) => ({
                          ...prev,
                          [line.spec.id]: viewMode === 'catalog' ? 'lifestyle' : 'catalog',
                        }))
                      }
                      className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#0E1813]/85 backdrop-blur-md text-[10.5px] font-semibold text-[#182B21] dark:text-[#F4F1EA] border border-[#E3D9C5]/80 dark:border-[#C6A667]/30 hover:bg-[#003D25] hover:text-white hover:border-[#003D25] transition-colors cursor-pointer"
                    >
                      {viewMode === 'catalog' ? 'Xem phối cảnh' : 'Xem sản phẩm'}
                    </button>
                  </div>

                  {/* Compact Editorial Body */}
                  <div className="flex-1 flex flex-col p-4 sm:p-5">
                    <div className="flex items-baseline justify-between gap-2 text-[10.5px] uppercase tracking-[0.14em] text-[#786D5A] dark:text-[#B9B09E] font-medium">
                      <span className="truncate">
                        {line.spec.codeLabel} · {line.origin}
                      </span>
                      <span className="text-[#9E7B34] dark:text-[#E5C989] font-semibold tabular-nums shrink-0">
                        Tới −{line.spec.maxPromoPct}%
                      </span>
                    </div>

                    <Link to={localePath(`/product/${line.spec.slug}`)} className="mt-1.5 block">
                      <h3 className="text-[16.5px] sm:text-[17px] font-bold tracking-[-0.015em] leading-snug text-[#11261C] dark:text-[#FAF7F0] group-hover:text-[#00552B] dark:group-hover:text-[#DFC180] transition-colors line-clamp-1">
                        {line.spec.nameVi}
                      </h3>
                    </Link>

                    <p className="mt-1 text-[12.5px] text-[#585144] dark:text-[#C5BEAF] line-clamp-1">
                      {line.spec.notesVi}
                    </p>

                    <p className="mt-1 text-[11.5px] text-[#7B7261] dark:text-[#9E9789] line-clamp-1">
                      {line.roast} · {line.screen}
                    </p>

                    {/* Compact Intensity Hairline */}
                    <div className="mt-3 pt-2.5 border-t border-[#F0EAE0] dark:border-[#C6A667]/15 flex items-center justify-between gap-2.5">
                      <span className="text-[10.5px] uppercase tracking-[0.1em] text-[#6E6556] dark:text-[#ACA496] shrink-0">
                        Độ đậm
                      </span>
                      <div className="flex-1 max-w-[130px] h-[3px] rounded-full bg-[#ECE5D8] dark:bg-[#24362C] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-[width] duration-700"
                          style={{ width: `${line.spec.sensory.body}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-semibold tabular-nums text-[#1A3126] dark:text-[#E5D2A4]">
                        {Math.round(line.spec.sensory.body / 10)}/10
                      </span>
                    </div>

                    {/* Compact Variant Selector */}
                    <div className="mt-3 flex flex-wrap gap-1">
                      {line.variants.slice(0, 4).map((v, vIdx) => {
                        const selected = vIdx === activeVarIdx;
                        return (
                          <button
                            key={`${line.spec.id}-${v.label}`}
                            type="button"
                            onClick={() =>
                              setSelectedVariantMap((prev) => ({
                                ...prev,
                                [line.spec.id]: vIdx,
                              }))
                            }
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#003D25] text-white dark:bg-[#C6A667] dark:text-[#0E1813]'
                                : 'bg-[#F6F2EA] dark:bg-[#1B2B23] text-[#453F35] dark:text-[#CBC4B5] hover:bg-[#EAE3D5] dark:hover:bg-[#253B30]'
                            }`}
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Pinned Price & Add to Cart Footer */}
                    <div className="mt-auto pt-3.5 flex items-end justify-between gap-3 border-t border-[#F0EAE0] dark:border-[#C6A667]/15">
                      <div>
                        <span className="text-[10.5px] text-[#7D7464] dark:text-[#A9A294] block">
                          {line.spec.category === 'green_bean'
                            ? 'Giá nhân xanh'
                            : line.spec.isBeanKg
                            ? 'Đơn giá / kg'
                            : 'Giá niêm yết'}
                        </span>
                        <span className="text-lg font-bold tabular-nums text-[#0E2419] dark:text-[#F4E3B8]">
                          {formatPrice(displayPriceVnd, displayPriceUsd)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddLineToCart(line)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#003D25] hover:bg-[#00552B] text-white text-xs font-semibold transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer shrink-0"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Thêm giỏ
                      </button>
                    </div>
                  </div>
                </article>
              </RevealBlock>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE PROMO TIERS & SAVINGS ESTIMATOR (UP TO 35%) */}
      <section
        id="bang-chiet-khau"
        className="bg-[#F4EEE2] dark:bg-[#121D18] border-y border-[#E6DCCA] dark:border-[#C6A667]/20 py-12 lg:py-16"
      >
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-[700px] mb-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#9A762F] dark:text-[#E5C989]">
              Chính sách chiết khấu đa tầng · Lên đến 35%
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="mt-2.5 text-[clamp(1.75rem,3vw,2.6rem)] font-bold tracking-[-0.02em] text-[#10261C] dark:text-[#FAF7F0]"
            >
              Mua càng chuẩn gu, tiết kiệm càng lớn
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] text-[#514B3F] dark:text-[#C5BEAF] leading-relaxed">
              Tự động cộng dồn ưu đãi bậc số lượng trong giỏ hàng kết hợp các mã voucher đang mở và chính sách giá sỉ dành cho quán cà phê / doanh nghiệp.
            </p>
          </RevealBlock>

          {/* 3-Tier Clean Architectural Ladder */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {[
              {
                step: 'TẦNG 01',
                title: 'Mua lẻ & Dùng thử',
                pct: '5% – 15%',
                detail: 'Rang xay từ 3 gói giảm 5%, 5–9 gói giảm 10%, từ 10 gói giảm 15% tự động ngay trong giỏ.',
                note: 'Gợi ý mã: THANHVIEN15 · ROARESPRESSO50',
              },
              {
                step: 'TẦNG 02',
                title: 'Combo Gia Đình & Văn Phòng',
                pct: '20% – 25%',
                detail: 'Kết hợp bộ combo Đậm · Phin · Espresso cùng mã ưu đãi ROARCOMBO12 hoặc DOANHGIA12.',
                note: 'Hạt rang S18 bậc 20–100 kg giảm thẳng tới 25%',
              },
              {
                step: 'TẦNG 03',
                title: 'Đối Tác Quán & Hợp Đồng Sỉ',
                pct: 'Lên đến 35%',
                detail: 'Chính sách cung ứng định kỳ cho quán Espresso, chuỗi HORECA và đại lý phân phối toàn quốc.',
                note: 'Duyệt báo giá chính thức qua cổng B2B ROAR',
              },
            ].map((tier, idx) => (
              <RevealBlock key={tier.step} delayMs={idx * 90}>
                <div className="h-full rounded-2xl bg-white dark:bg-[#17241D] border border-[#E5DBC8] dark:border-[#C6A667]/25 p-7 flex flex-col">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#786D5A] dark:text-[#B5AC9A]">
                    {tier.step}
                  </span>
                  <div className="mt-3 text-3xl sm:text-4xl font-bold tabular-nums text-[#003D25] dark:text-[#E8CC8C] tracking-tight">
                    {tier.pct}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-[#14291F] dark:text-white">{tier.title}</h3>
                  <p className="mt-2 text-sm text-[#585144] dark:text-[#C4BDB0] leading-relaxed flex-1">
                    {tier.detail}
                  </p>
                  <p className="mt-5 pt-4 border-t border-[#F0EAE0] dark:border-[#C6A667]/15 text-xs font-medium text-[#8C6D32] dark:text-[#D9BF84]">
                    {tier.note}
                  </p>
                </div>
              </RevealBlock>
            ))}
          </div>

          {/* Interactive Savings Estimator Panel */}
          <RevealBlock>
            <div className="rounded-[24px] bg-white dark:bg-[#14201A] border border-[#E2D8C4] dark:border-[#C6A667]/30 p-5 sm:p-8 lg:p-10 shadow-[0_24px_60px_-32px_rgba(18,22,18,0.18)]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#D9BF84]">
                        Công cụ tính nhanh · Đa sản phẩm
                      </p>
                      <h3 className="mt-1 text-2xl font-bold text-[#10261C] dark:text-[#FAF7F0]">
                        Dự toán mức chiết khấu cho đơn hàng của bạn
                      </h3>
                    </div>
                    <span className="text-xs font-medium text-[#665E4F] dark:text-[#B8B0A0] tabular-nums">
                      Đã chọn {calcResult.items.length}/{enrichedLines.length} sản phẩm
                    </span>
                  </div>

                  {/* Step 1: Multi-select coffee lines */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[#665E4F] dark:text-[#B8B0A0]">
                        1. Chọn một hoặc nhiều dòng cà phê
                      </label>
                      <div className="flex items-center gap-3 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={selectAllCalcProducts}
                          className="text-[#00552B] dark:text-[#D9BF84] hover:underline cursor-pointer"
                        >
                          Chọn tất cả
                        </button>
                        {calcResult.items.length > 0 && (
                          <button
                            type="button"
                            onClick={clearCalcSelections}
                            className="text-[#837A69] dark:text-[#9D9688] hover:text-[#7A2E2E] dark:hover:text-[#F09A9A] hover:underline cursor-pointer"
                          >
                            Xóa chọn
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {enrichedLines.map((line) => {
                        const qty = calcSelections[line.spec.id];
                        const selected = qty !== undefined;
                        const unitLabel = line.spec.isBeanKg || line.spec.category === 'green_bean' ? 'kg' : 'gói';
                        return (
                          <button
                            key={line.spec.id}
                            type="button"
                            onClick={() => toggleCalcProduct(line.spec.id)}
                            aria-pressed={selected}
                            className={`px-3 py-2.5 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 border ${
                              selected
                                ? 'bg-[#003D25] border-[#003D25] text-white dark:bg-[#C6A667] dark:border-[#C6A667] dark:text-[#0E1813]'
                                : 'bg-[#F8F5EF] border-transparent dark:bg-[#1B2B23] text-[#3E3930] dark:text-[#D0C9BA] hover:bg-[#EDE6D8] dark:hover:bg-[#24392E]'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-4 h-4 shrink-0 rounded flex items-center justify-center border transition-colors ${
                                  selected
                                    ? 'bg-white/20 border-white/40 dark:bg-[#0E1813]/20 dark:border-[#0E1813]/30'
                                    : 'border-[#C9BEA8] dark:border-[#C6A667]/35 bg-white/70 dark:bg-transparent'
                                }`}
                              >
                                {selected && <Check className="w-3 h-3" strokeWidth={2.5} />}
                              </span>
                              <span className="truncate">{shortCalcName(line.spec.nameVi)}</span>
                            </span>
                            {selected && (
                              <span className="shrink-0 text-[10px] font-bold tabular-nums opacity-90">
                                {qty} {unitLabel}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Per-product quantity list */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[#665E4F] dark:text-[#B8B0A0]">
                        2. Điều chỉnh số lượng từng sản phẩm
                      </label>
                      {!calcResult.isEmpty && (
                        <span className="text-[11px] font-semibold tabular-nums text-[#003D25] dark:text-[#E5C989]">
                          {[
                            calcResult.totalPacks > 0 ? `${calcResult.totalPacks} gói` : '',
                            calcResult.totalKg > 0 ? `${calcResult.totalKg} kg` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>

                    {calcResult.isEmpty ? (
                      <div className="rounded-xl border border-dashed border-[#D8CEBB] dark:border-[#C6A667]/30 bg-[#FAF7F2] dark:bg-[#19261F] px-4 py-6 text-center text-sm text-[#6E6555] dark:text-[#B8B0A0]">
                        Chạm vào một hoặc nhiều dòng cà phê ở bước 1 để bắt đầu dự toán chiết khấu kết hợp.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                        {calcResult.items.map((item) => (
                          <div
                            key={item.line.spec.id}
                            className="flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-xl bg-[#F8F5EF] dark:bg-[#19261F] border border-[#EAE2D3] dark:border-[#C6A667]/20 px-3 py-2.5"
                          >
                            <img
                              src={item.line.catalogImg}
                              alt={item.line.spec.nameVi}
                              className="w-10 h-12 rounded-md object-cover shrink-0 border border-[#E2D8C4] dark:border-[#C6A667]/25"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs sm:text-sm font-semibold text-[#10261C] dark:text-[#FAF7F0] truncate">
                                  {shortCalcName(item.line.spec.nameVi)}
                                </p>
                                {item.isGreenKg && (
                                  <span className="text-[10px] font-medium text-[#7A6A46] dark:text-[#D9BF84]">
                                    (Nhân xanh)
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6E6555] dark:text-[#B3AB9B] tabular-nums">
                                <span>
                                  {formatVndNumber(item.unitBaseVnd)} ₫/{item.unitLabel}
                                </span>
                                {item.volumePct > 0 ? (
                                  <span className="font-semibold text-[#00552B] dark:text-[#D9BF84]">
                                    · Bậc SL −{item.volumePct}%
                                  </span>
                                ) : (
                                  item.tierNote && <span>· {item.tierNote}</span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 ml-auto shrink-0">
                              <div className="inline-flex items-center rounded-lg border border-[#D8CEBB] dark:border-[#C6A667]/30 bg-white dark:bg-[#111A15]">
                                <button
                                  type="button"
                                  aria-label={`Giảm số lượng ${item.line.spec.nameVi}`}
                                  onClick={() => updateCalcItemQty(item.line.spec.id, item.qty - 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#3E3930] dark:text-[#D0C9BA] hover:bg-[#F3EDE2] dark:hover:bg-[#1E2E26] rounded-l-lg cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={item.maxQty}
                                  value={item.qty}
                                  aria-label={`Số lượng ${item.line.spec.nameVi}`}
                                  onChange={(e) => updateCalcItemQty(item.line.spec.id, Number(e.target.value))}
                                  className="w-11 h-7 text-center text-xs font-bold tabular-nums bg-transparent text-[#10261C] dark:text-[#FAF7F0] focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  aria-label={`Tăng số lượng ${item.line.spec.nameVi}`}
                                  onClick={() => updateCalcItemQty(item.line.spec.id, item.qty + 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#3E3930] dark:text-[#D0C9BA] hover:bg-[#F3EDE2] dark:hover:bg-[#1E2E26] rounded-r-lg cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <span className="hidden sm:inline-block w-24 text-right text-xs font-bold tabular-nums text-[#10261C] dark:text-[#FAF7F0]">
                                {formatVndNumber(item.grossVnd)} ₫
                              </span>
                              <button
                                type="button"
                                aria-label={`Bỏ chọn ${item.line.spec.nameVi}`}
                                onClick={() => toggleCalcProduct(item.line.spec.id)}
                                className="w-6 h-6 flex items-center justify-center rounded-md text-[#837A69] hover:text-[#7A2E2E] hover:bg-[#EFE6DC] dark:hover:bg-[#2A2020] dark:hover:text-[#F09A9A] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Step 3: Program */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#665E4F] dark:text-[#B8B0A0] mb-2">
                      3. Nhóm ưu đãi
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { key: 'retail', label: 'Khách lẻ' },
                        { key: 'member', label: 'Thành viên' },
                        { key: 'combo', label: 'Doanh nghiệp' },
                        { key: 'horeca', label: 'Quán HORECA' },
                      ].map((p) => {
                        const active = calcProgram === p.key;
                        return (
                          <button
                            key={p.key}
                            type="button"
                            onClick={() => setCalcProgram(p.key as ProgramTierKey)}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#003D25] text-white dark:bg-[#C6A667] dark:text-[#0E1813]'
                                : 'bg-[#F8F5EF] dark:bg-[#1B2B23] text-[#3E3930] dark:text-[#D0C9BA] hover:bg-[#EDE6D8] dark:hover:bg-[#24392E]'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Multi-Product Summary Card */}
                <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0E281C] to-[#003D25] text-[#FAF7F0] p-6 sm:p-7 space-y-5 lg:sticky lg:top-24">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.18em] text-[#DFC285]">
                        Ước tính {calcResult.programLabel}
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {calcResult.isEmpty
                          ? 'Chưa chọn sản phẩm'
                          : `${calcResult.items.length} dòng sản phẩm`}
                      </p>
                      {!calcResult.isEmpty && (
                        <p className="text-xs text-white/70 tabular-nums mt-0.5">
                          {[
                            calcResult.totalPacks > 0 ? `${calcResult.totalPacks} gói` : '',
                            calcResult.totalKg > 0 ? `${calcResult.totalKg} kg` : '',
                            `Mã gợi ý: ${calcResult.voucherSuggestion}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="text-3xl font-bold tabular-nums text-[#F0D493] shrink-0">
                      −{calcResult.totalDiscountPct}%
                    </span>
                  </div>

                  {/* Selected items compact breakdown */}
                  {!calcResult.isEmpty && (
                    <div className="max-h-36 overflow-y-auto pr-1 space-y-1.5 border-y border-white/15 py-3 text-xs tabular-nums">
                      {calcResult.items.map((item) => (
                        <div key={item.line.spec.id} className="flex items-center justify-between gap-2 text-white/85">
                          <span className="truncate">
                            {shortCalcName(item.line.spec.nameVi)}{' '}
                            <span className="text-white/60">
                              × {item.qty} {item.unitLabel}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium text-white">
                            {formatVndNumber(item.grossVnd)} ₫
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Discount breakdown bar */}
                  <div className="space-y-2 text-xs">
                    <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#C6A667] to-[#F3DC9F] transition-[width] duration-500"
                        style={{ width: `${Math.min(100, (calcResult.totalDiscountPct / 35) * 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-white/75 tabular-nums">
                      <span>Bậc số lượng TB: −{calcResult.volumePct}%</span>
                      <span>Ưu đãi CT: −{calcResult.extraCampaignPct}%</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/15 space-y-2 text-sm tabular-nums">
                    <div className="flex justify-between text-white/75">
                      <span>Tổng giá niêm yết</span>
                      <span className={calcResult.grossVnd > 0 ? 'line-through' : ''}>
                        {formatVndNumber(calcResult.grossVnd)} ₫
                      </span>
                    </div>
                    <div className="flex justify-between text-[#EED18B]">
                      <span>Tiết kiệm dự kiến</span>
                      <span>−{formatVndNumber(calcResult.estimatedSaveVnd)} ₫</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold text-white pt-1">
                      <span>Tạm tính sau ưu đãi</span>
                      <span>{formatVndNumber(calcResult.estimatedNetVnd)} ₫</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <button
                      type="button"
                      disabled={calcResult.isEmpty}
                      onClick={handleAddAllCalcItemsToCart}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-[#C6A667] hover:bg-[#D8BB78] disabled:opacity-45 disabled:hover:bg-[#C6A667] disabled:cursor-not-allowed text-[#0E1E16] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {calcResult.items.length > 1
                        ? `Thêm tất cả (${calcResult.items.length}) & gắn mã`
                        : 'Thêm & gắn mã'}
                    </button>
                    <Link
                      to={localePath('/bao-gia-si')}
                      className="inline-flex items-center justify-center px-4 py-3 rounded-full border border-[#C6A667]/50 text-[#F4E3B8] hover:bg-white/10 text-xs font-semibold transition-colors"
                    >
                      Báo giá sỉ B2B
                    </Link>
                  </div>

                  <p className="text-[11px] leading-relaxed text-white/60">
                    * Số liệu trên là ước tính kết hợp bậc giá niêm yết từng dòng cùng voucher/chính sách hợp đồng. Giá thanh toán chính thức được xác nhận tự động ở bước checkout hoặc báo giá B2B.
                  </p>
                </div>
              </div>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* SECTION 4: CURATED COMBOS + ACTIVE VOUCHER STRIP */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-12">
        {/* Curated Combos */}
        <div>
          <RevealBlock className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#D9BF84]">
                Bộ đôi &amp; Tứ trụ tiết kiệm
              </p>
              <h2 className="mt-2 text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-[-0.02em] text-[#10261C] dark:text-[#FAF7F0]">
                Combo phối sẵn — Thêm giỏ 1 chạm
              </h2>
            </div>
            <Link
              to={localePath('/combo-tiet-kiem')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#003D25] dark:text-[#DFC285] hover:underline"
            >
              Tự phối combo riêng <ArrowRight className="w-4 h-4" />
            </Link>
          </RevealBlock>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {CURATED_COMBOS.map((combo, idx) => (
              <RevealBlock key={combo.id} delayMs={idx * 90} className="h-full">
                <div className="group h-full flex flex-col rounded-2xl bg-white dark:bg-[#14201A] border border-[#E8E0D2] dark:border-[#C6A667]/25 overflow-hidden hover:border-[#C6A667] transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_22px_48px_-24px_rgba(20,18,12,0.16)]">
                  <div
                    className={`grid gap-1 bg-[#EAE2D3] dark:bg-[#1B2A22] overflow-hidden ${
                      combo.items.length === 2
                        ? 'grid-cols-2 aspect-[3/2]'
                        : 'grid-cols-2 grid-rows-2 aspect-[3/2]'
                    }`}
                  >
                    {combo.items.map((cItem) => {
                      const matched = enrichedLines.find((l) => l.spec.slug === cItem.slug);
                      const imgSrc = matched?.catalogImg || resolveMediaUrl(productBySlug.get(cItem.slug)?.image_key);
                      return (
                        <div key={`${combo.id}-${cItem.slug}`} className="relative overflow-hidden bg-[#F5F0E6] dark:bg-[#16221C]">
                          <LuxuryCoffeeImage
                            src={imgSrc}
                            alt={matched?.nameVi || combo.titleVi}
                            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.04]"
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex-1 flex flex-col p-6">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-[#7D725F] dark:text-[#B4AA98]">
                      <span>{combo.code}</span>
                      <span className="font-semibold text-[#9B752E] dark:text-[#E5C989]">{combo.promoBadgeVi}</span>
                    </div>
                    <h3 className="mt-2 text-xl font-bold text-[#10261C] dark:text-white">{combo.titleVi}</h3>
                    <p className="mt-1 text-xs font-medium text-[#00552B] dark:text-[#D2B676]">{combo.subtitleVi}</p>
                    <p className="mt-3 text-sm text-[#585144] dark:text-[#C5BEAF] leading-relaxed flex-1">
                      {combo.descVi}
                    </p>
                    <div className="mt-6 pt-4 border-t border-[#F0EAE0] dark:border-[#C6A667]/15 flex items-center justify-between gap-3">
                      <span className="text-xs font-mono text-[#7C7260] dark:text-[#B3AA99]">
                        Mã: <strong className="text-[#142A1F] dark:text-[#F0D594]">{combo.voucherCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddComboToCart(combo)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#003D25] hover:bg-[#00552B] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        Chọn trọn bộ
                      </button>
                    </div>
                  </div>
                </div>
              </RevealBlock>
            ))}
          </div>
        </div>

        {/* Active Vouchers Grid */}
        <RevealBlock>
          <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#131F1A] border border-[#E6DBC6] dark:border-[#C6A667]/25 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9A762F] dark:text-[#E5C989]">
                  Kho mã đang mở tại hệ thống
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#10261C] dark:text-[#FAF7F0]">
                  Sao chép &amp; tự động gắn vào giỏ hàng
                </h3>
              </div>
              <Link
                to={localePath('/promotions')}
                className="text-xs font-semibold text-[#00552B] dark:text-[#DFC285] hover:underline"
              >
                Xem toàn bộ khuyến mãi →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ACTIVE_VOUCHERS.map((voucher) => {
                const isCopied = copiedCode === voucher.code;
                return (
                  <div
                    key={voucher.code}
                    className="rounded-xl bg-white dark:bg-[#192820] border border-dashed border-[#C6A667]/60 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] text-[#7A705F] dark:text-[#B5AC9A]">{voucher.badge}</span>
                        <span className="text-base font-bold tabular-nums text-[#00552B] dark:text-[#EED18B]">
                          {voucher.discountText}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#544E42] dark:text-[#C5BEAF] leading-relaxed">
                        {voucher.descVi}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyVoucher(voucher.code)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                        isCopied
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F4EEE2] dark:bg-[#22352A] text-[#0E2419] dark:text-[#F0D69B] hover:bg-[#003D25] hover:text-white'
                      }`}
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {isCopied ? 'Đã áp dụng!' : voucher.code}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </RevealBlock>
      </section>

      {/* SECTION 5: INTERACTIVE SENSORY & BREW COMPARATOR */}
      <section className="bg-white dark:bg-[#111C17] border-y border-[#EAE2D3] dark:border-[#C6A667]/20 py-12 lg:py-16">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-[660px] mb-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#D9BF84]">
              Bảng so sánh hương vị
            </p>
            <h2 className="mt-2 text-[clamp(1.75rem,3vw,2.5rem)] font-bold tracking-[-0.02em] text-[#10261C] dark:text-[#FAF7F0]">
              Chọn đúng chất gu trong 10 giây
            </h2>
          </RevealBlock>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col divide-y divide-[#EEE7DA] dark:divide-[#C6A667]/15 border-y border-[#EEE7DA] dark:border-[#C6A667]/15">
              {enrichedLines.map((item) => {
                const selected = item.spec.id === activeCompare.spec.id;
                return (
                  <button
                    key={item.spec.id}
                    type="button"
                    onClick={() => setActiveCompareId(item.spec.id)}
                    className={`py-4 px-3 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#F8F4EC] dark:bg-[#192820] text-[#003D25] dark:text-[#F0D69B]'
                        : 'hover:bg-[#FCF9F4] dark:hover:bg-[#16221C] text-[#353028] dark:text-[#D5CFC2]'
                    }`}
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-xs font-mono opacity-60 tabular-nums">{item.spec.codeLabel}</span>
                      <span className="font-semibold truncate">{item.spec.nameVi}</span>
                    </div>
                    <span className="text-xs opacity-65 shrink-0 hidden sm:inline">{item.screen}</span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[#FAF7F1] dark:bg-[#16231C] border border-[#E6DEC9] dark:border-[#C6A667]/25 overflow-hidden grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 aspect-[3/4] sm:aspect-auto overflow-hidden bg-[#EDE6D8] dark:bg-[#1D2D24]">
                <LuxuryCoffeeImage
                  src={activeCompare.catalogImg}
                  alt={activeCompare.nameVi}
                  className="w-full h-full object-cover object-center transition-transform duration-700"
                />
              </div>
              <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#9A762F] dark:text-[#DFC285] font-semibold">
                    {activeCompare.origin} · {activeCompare.spec.brewVi}
                  </p>
                  <h3 className="mt-1.5 text-2xl font-bold text-[#10261C] dark:text-white">
                    {activeCompare.spec.nameVi}
                  </h3>
                  <p className="mt-2 text-sm text-[#544E42] dark:text-[#C5BEAF] leading-relaxed">
                    {activeCompare.spec.bestForVi}
                  </p>

                  {/* Animated Sensory Hairline Bars */}
                  <div className="mt-5 space-y-3">
                    {[
                      { label: 'Độ đậm (Body)', val: activeCompare.spec.sensory.body },
                      { label: 'Hương thơm (Aroma)', val: activeCompare.spec.sensory.aroma },
                      { label: 'Crema / Sánh', val: activeCompare.spec.sensory.crema },
                      { label: 'Chua thanh (Acidity)', val: activeCompare.spec.sensory.acidity },
                      { label: 'Nội lực Caffeine', val: activeCompare.spec.sensory.caffeine },
                    ].map((metric) => (
                      <div key={metric.label} className="space-y-1">
                        <div className="flex justify-between text-xs text-[#595246] dark:text-[#BEB7A9]">
                          <span>{metric.label}</span>
                          <span className="tabular-nums font-semibold">{metric.val}/100</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E6DEC9] dark:bg-[#23362C] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-[width] duration-700 ease-out"
                            style={{ width: `${metric.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E6DEC9] dark:border-[#C6A667]/20">
                  <div>
                    <span className="text-[11px] text-[#7D7464] dark:text-[#A9A294] block">Từ</span>
                    <span className="text-xl font-bold tabular-nums text-[#0E2419] dark:text-[#F0D69B]">
                      {formatPrice(activeCompare.basePriceVnd, activeCompare.basePriceUsd)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Link
                      to={localePath(`/product/${activeCompare.spec.slug}`)}
                      className="px-4 py-2.5 rounded-full border border-[#CFC5B2] dark:border-[#C6A667]/40 text-xs font-semibold text-[#182B21] dark:text-[#FAF7F0] hover:border-[#003D25] transition-colors"
                    >
                      Chi tiết
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleAddLineToCart(activeCompare)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#003D25] hover:bg-[#00552B] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Thêm giỏ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: FAQ & QUALITY PROMISE + FINAL INVITATION */}
      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <RevealBlock className="text-center mb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#00552B] dark:text-[#D9BF84]">
            Giải đáp nhanh
          </p>
          <h2 className="mt-2 text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold tracking-[-0.02em] text-[#10261C] dark:text-[#FAF7F0]">
            Câu hỏi thường gặp
          </h2>
        </RevealBlock>

        <div className="divide-y divide-[#E7DFD0] dark:divide-[#C6A667]/20 border-y border-[#E7DFD0] dark:border-[#C6A667]/20">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  aria-expanded={expanded}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-[15px] sm:text-base font-semibold text-[#13281E] dark:text-[#FAF7F0]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#9A762F] dark:text-[#DFC285] shrink-0 transition-transform duration-300 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ${
                    expanded ? 'grid-rows-[1fr] opacity-100 pb-5' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden text-sm text-[#585144] dark:text-[#C5BEAF] leading-relaxed pr-8">
                    {item.a}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Minimal Luxury Closing Banner */}
        <RevealBlock className="mt-16 rounded-[28px] bg-gradient-to-br from-[#F3ECE0] via-[#FAF6EE] to-[#FFFFFF] dark:from-[#16251E] dark:via-[#111D17] dark:to-[#0E1612] border border-[#E3D8C2] dark:border-[#C6A667]/30 p-8 sm:p-12 text-center space-y-5">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#9A762F] dark:text-[#E5C989]">
            <Sparkles className="w-3.5 h-3.5" />
            ROAR Coffee – Khơi bản lĩnh. Đậm chất riêng.
          </p>
          <h2
            style={{ textWrap: 'balance' }}
            className="text-[clamp(1.65rem,3vw,2.45rem)] font-bold tracking-[-0.02em] text-[#0E2419] dark:text-[#FAF7F0]"
          >
            Sẵn sàng nâng tầm ly cà phê mỗi sáng?
          </h2>
          <p className="max-w-[54ch] mx-auto text-sm sm:text-[15px] text-[#554F43] dark:text-[#C5BEAF] leading-relaxed">
            Chọn ngay Đậm, Phin, Espresso, Espresso Gold hoặc hạt rang S18 để giữ trọn ưu đãi chiến dịch lên đến 35%.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <a
              href="#bo-suu-tap"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#003D25] hover:bg-[#00552B] text-white text-sm font-semibold transition-colors"
            >
              Chọn sản phẩm ngay
              <ArrowRight className="w-4 h-4" />
            </a>
            <Link
              to={localePath('/partners')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[#C6A667] text-[#0E2419] dark:text-[#F0D69B] hover:bg-[#003D25] hover:text-white hover:border-[#003D25] text-sm font-semibold transition-colors"
            >
              <Layers className="w-4 h-4" />
              Nhận báo giá sỉ HORECA
            </Link>
          </div>
          <div className="pt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[#706757] dark:text-[#A9A192]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              100% Rang mộc nguyên chất
            </span>
            <span>·</span>
            <span>Hóa đơn VAT đầy đủ cho Doanh nghiệp &amp; Quán</span>
          </div>
        </RevealBlock>
      </section>

      {/* Reusable C02 component: Unified 13 ROAR PIM product families */}
      <RelatedProducts familyCounts={pimFamilyCounts} />
    </div>
  );
}
