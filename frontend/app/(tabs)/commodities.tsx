import React from "react";

import { TabStub } from "@/src/components/TabStub";
import { useI18n } from "@/src/i18n";

export default function CommoditiesTab() {
  const { t } = useI18n();
  return (
    <TabStub
      testID="commodities-tab"
      icon="feather"
      title={t("nav.commodities")}
      body={t("stub.commodities")}
    />
  );
}
