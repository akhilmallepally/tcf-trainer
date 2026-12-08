"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { C1Vault } from "@/components/C1Vault";
import { EcritSimulator } from "@/components/EcritSimulator";
import { OralSimulator } from "@/components/OralSimulator";
import { ProgressDashboard } from "@/components/ProgressDashboard";
import { MainTab } from "@/lib/types";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<MainTab>("ecrit");

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      <div className={activeTab === "ecrit" ? "block" : "hidden"}>
        <EcritSimulator />
      </div>
      <div className={activeTab === "oral" ? "block" : "hidden"}>
        <OralSimulator />
      </div>
      {activeTab === "vault" && <C1Vault />}
      {activeTab === "progress" && <ProgressDashboard />}
    </AppShell>
  );
}
