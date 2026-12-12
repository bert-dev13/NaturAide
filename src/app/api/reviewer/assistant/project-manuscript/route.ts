import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { extractManuscriptTextForProject } from "@/lib/manuscript-text-extractor";
import { getManuscriptRecord } from "@/lib/manuscript-upload-service";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "REVIEWER" && session.role !== "RESEARCHER")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectIdRaw = searchParams.get("projectId");

    if (!projectIdRaw) {
      return NextResponse.json({ error: "projectId parameter is required" }, { status: 400 });
    }

    const projectId = parseInt(projectIdRaw, 10);
    if (isNaN(projectId)) {
      return NextResponse.json({ error: "Invalid projectId" }, { status: 400 });
    }

    // Enforce strict access control: reviewers must be assigned; researchers must own the project
    if (session.role === "REVIEWER") {
      const [assignRows]: any = await pool.query(
        "SELECT id FROM review_assignments WHERE projectId = ? AND reviewerId = ? LIMIT 1",
        [projectId, session.id]
      );
      if (!assignRows || assignRows.length === 0) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to review this research project." },
          { status: 403 }
        );
      }
    } else if (session.role === "RESEARCHER") {
      const [ownerRows]: any = await pool.query(
        "SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1",
        [projectId, session.id]
      );
      if (!ownerRows || ownerRows.length === 0) {
        return NextResponse.json(
          { error: "Access denied. You do not own this research project." },
          { status: 403 }
        );
      }
    }

    // Check if manuscript record exists
    const manuscript = await getManuscriptRecord(projectId);
    if (!manuscript) {
      return NextResponse.json({
        hasManuscript: false,
        message: "No manuscript has been uploaded for this dossier yet.",
      });
    }

    // Extract text from project manuscript
    const extraction = await extractManuscriptTextForProject(projectId);

    if (!extraction.extracted && !extraction.fullText.trim()) {
      return NextResponse.json({
        hasManuscript: true,
        fileName: extraction.fileName || manuscript.fileName || "manuscript.pdf",
        extracted: false,
        message: "Manuscript file exists but contains no readable machine text streams.",
      });
    }

    const preview = extraction.fullText.slice(0, 300) + (extraction.fullText.length > 300 ? "..." : "");

    return NextResponse.json({
      hasManuscript: true,
      extracted: true,
      paper: {
        fileName: extraction.fileName || manuscript.fileName || "dossier_manuscript.pdf",
        fileType: extraction.fileType,
        pageCount: extraction.pageCount || 1,
        characterCount: extraction.fullText.length,
        preview,
        fullText: extraction.fullText,
        sections: extraction.sections.slice(0, 8).map((s) => ({
          heading: s.heading,
          preview: s.content.slice(0, 160) + (s.content.length > 160 ? "..." : ""),
        })),
      },
    });
  } catch (error: any) {
    console.error("GET /api/reviewer/assistant/project-manuscript error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load project manuscript." },
      { status: 500 }
    );
  }
}

