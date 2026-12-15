import React from 'react';
import { useParams } from 'react-router-dom';
import { ScaCuppingRoastLab } from '../components/ScaCuppingRoastLab';
import { BrewWaterChemistryLab } from '../components/BrewWaterChemistryLab';
import { B2BSampleKitHub } from '../components/B2BSampleKitHub';
import { B2BSupplyContractHub } from '../components/B2BSupplyContractHub';
import { DeliveryPodDispatchHub } from '../components/DeliveryPodDispatchHub';
import { EquipmentMaintenanceHub } from '../components/EquipmentMaintenanceHub';
import { CafeMenuQrBuilder } from '../components/CafeMenuQrBuilder';
import { PartnerMediaKitVault } from '../components/PartnerMediaKitVault';
import { EsgImpactCertificateHub } from '../components/EsgImpactCertificateHub';

const PageShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-7 sm:py-10">{children}</div>
);

export const ScaCuppingLabPage: React.FC = () => (
  <PageShell>
    <ScaCuppingRoastLab />
  </PageShell>
);

export const BrewWaterLabPage: React.FC = () => (
  <PageShell>
    <BrewWaterChemistryLab />
  </PageShell>
);

export const B2BSampleKitPage: React.FC = () => (
  <PageShell>
    <B2BSampleKitHub />
  </PageShell>
);

export const SupplyContractsPage: React.FC = () => (
  <PageShell>
    <B2BSupplyContractHub />
  </PageShell>
);

export const DeliveryPodPage: React.FC = () => {
  const { code } = useParams<{ code?: string }>();
  return (
    <PageShell>
      <DeliveryPodDispatchHub initialCode={code} />
    </PageShell>
  );
};

export const EquipmentCarePage: React.FC = () => (
  <PageShell>
    <EquipmentMaintenanceHub />
  </PageShell>
);

export const CafeMenuQrPage: React.FC = () => (
  <PageShell>
    <CafeMenuQrBuilder />
  </PageShell>
);

export const PartnerMediaKitPage: React.FC = () => (
  <PageShell>
    <PartnerMediaKitVault />
  </PageShell>
);

export const EsgImpactPage: React.FC = () => (
  <PageShell>
    <EsgImpactCertificateHub />
  </PageShell>
);
