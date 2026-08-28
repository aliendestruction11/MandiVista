import React from "react";

import { TabStub } from "@/src/components/TabStub";
import { useI18n } from "@/src/i18n";

export default function ProfileTab() {
  const { t } = useI18n();
  return (
    <TabStub testID="profile-tab" icon="user" title={t("nav.profile")} body={t("stub.profile")} />
  );
}
