import React from "react";

import { TabStub } from "@/src/components/TabStub";
import { useI18n } from "@/src/i18n";

export default function MarketTab() {
  const { t } = useI18n();
  return (
    <TabStub
      testID="market-tab"
      icon="bar-chart-2"
      title={t("nav.market")}
      body={t("stub.market")}
    />
  );
}
