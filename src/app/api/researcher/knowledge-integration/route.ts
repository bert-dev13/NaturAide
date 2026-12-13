import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Join the single matching current version per proposal (LEFT JOIN preserves proposals without versions)
    const [proposals]: any = await pool.query(
      `
      SELECT kip.id, kip.projectId, kip.researcherId, kip.plantId,
             kip.proposalCode, kip.title,
             COALESCE(kip.changeType, kip.knowledgeArea, 'KNOWLEDGE_UPDATE') as proposalType,
             kip.knowledgeArea, kip.changeType, kip.currentVersionNumber,
             kip.status, kip.sourceFindingTitle, kip.createdAt, kip.updatedAt,
             kiv.proposedContent,
             COALESCE(NULLIF(TRIM(kiv.supportingFindingSummary), ''), kiv.reasonForChange) as evidenceBasis,
             rp.title as projectTitle, p.commonName as plantName
      FROM knowledge_integration_proposals kip
      LEFT JOIN (
        SELECT v1.proposalId, v1.versionNumber, v1.proposedContent,
               v1.supportingFindingSummary, v1.reasonForChange
        FROM knowledge_integration_versions v1
        INNER JOIN (
          SELECT proposalId, versionNumber, MAX(id) AS latestVersionId
          FROM knowledge_integration_versions
          GROUP BY proposalId, versionNumber
        ) latest_v ON v1.id = latest_v.latestVersionId
      ) kiv ON kiv.proposalId = kip.id AND kiv.versionNumber = kip.currentVersionNumber
      LEFT JOIN research_projects rp ON kip.projectId = rp.id
      LEFT JOIN plants p ON kip.plantId = p.id
      WHERE kip.researcherId = ?
      ORDER BY kip.createdAt DESC
      `,
      [session.id]
    );

    return NextResponse.json({ success: true, proposals });
  } catch (error) {
    console.error("Global knowledge proposals error:", error);
    return NextResponse.json({ error: "Failed to load knowledge proposals" }, { status: 500 });
  }
}
