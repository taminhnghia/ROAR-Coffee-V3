export interface ProductSensoryAxis {
  labelVi: string;
  labelEn: string;
  score: number; // 1..5
  noteVi: string;
  noteEn: string;
}

export interface ProductHighlightItem {
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
}

export interface NutritionRow {
  labelVi: string;
  labelEn: string;
  value: string;
  subItem?: boolean;
}

export interface ProductSpecRow {
  labelVi: string;
  labelEn: string;
  valueVi: string;
  valueEn: string;
}

export interface ProductFaqEntry {
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
}

export interface ProductDossierLabels {
  tabOverviewVi?: string;
  tabOverviewEn?: string;
  tabNutritionVi?: string;
  tabNutritionEn?: string;
  tabBrewingVi?: string;
  tabBrewingEn?: string;
  tabSpecsVi?: string;
  tabSpecsEn?: string;
  sensoryHeadingVi?: string;
  sensoryHeadingEn?: string;
  processLabelVi?: string;
  processLabelEn?: string;
  contentLabelVi?: string;
  contentLabelEn?: string;
  ingredientsHeadingVi?: string;
  ingredientsHeadingEn?: string;
  allergenHeadingVi?: string;
  allergenHeadingEn?: string;
  nutritionHeadingVi?: string;
  nutritionHeadingEn?: string;
  servingLabelVi?: string;
  servingLabelEn?: string;
  tempLabelVi?: string;
  tempLabelEn?: string;
  prepTimeVi?: string;
  prepTimeEn?: string;
  method1TitleVi?: string;
  method1TitleEn?: string;
  method2TitleVi?: string;
  method2TitleEn?: string;
  tipLabelVi?: string;
  tipLabelEn?: string;
  storageHeadingVi?: string;
  storageHeadingEn?: string;
}

export interface ProductRichDossier {
  slug: string;
  categoryLabelVi: string;
  categoryLabelEn: string;
  storyTitleVi: string;
  storyTitleEn: string;
  storyParagraphsVi: string[];
  storyParagraphsEn: string[];
  highlights: ProductHighlightItem[];
  sensoryAxes: ProductSensoryAxis[];
  extractionTechVi: string;
  extractionTechEn: string;
  coffeeContentVi: string;
  coffeeContentEn: string;
  ingredientsVi: string;
  ingredientsEn: string;
  allergenVi: string;
  allergenEn: string;
  nutrition: {
    servingSizeVi: string;
    servingSizeEn: string;
    energyKcal: string;
    caffeineMg: string;
    rows: NutritionRow[];
    disclaimerVi: string;
    disclaimerEn: string;
  };
  brewingGuide: {
    waterTempVi: string;
    waterTempEn: string;
    hotRatioVi: string;
    hotRatioEn: string;
    hotStepsVi: string[];
    hotStepsEn: string[];
    icedRatioVi: string;
    icedRatioEn: string;
    icedStepsVi: string[];
    icedStepsEn: string[];
    baristaTipVi: string;
    baristaTipEn: string;
  };
  specs: ProductSpecRow[];
  storageVi: string;
  storageEn: string;
  qualityCommitmentsVi: string[];
  qualityCommitmentsEn: string[];
  idealForVi: string[];
  idealForEn: string[];
  faqs: ProductFaqEntry[];
  labels?: ProductDossierLabels;
}
