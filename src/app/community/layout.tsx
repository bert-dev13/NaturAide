import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import CommunityLayoutShell from "@/components/community/CommunityLayoutShell";

export const instant = false;

export default async function CommunityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/login?redirect=/community");
  }

  if (session.role !== "COMMUNITY") {
    if (session.role === "RESEARCHER") redirect("/researcher");
    if (session.role === "REVIEWER") redirect("/reviewer");
    redirect("/login");
  }

  const cookieStore = await cookies();
  const cookieScreening = cookieStore.get("natureaide_screening")?.value;
  const rawScreening = cookieScreening || session.screeningResult || "NONE";
  const isEligibleForDashboard = rawScreening === "ELIGIBLE_TO_CONTINUE";

  return (
    <CommunityLayoutShell isEligibleForDashboard={isEligibleForDashboard}>
      {children}
    </CommunityLayoutShell>
  );
}
