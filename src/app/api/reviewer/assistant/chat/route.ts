import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/db-init";
import {
  retrieveProjectForReviewer,
  executeProfessionalReviewerChat,
  AttachedPaperData,
} from "@/lib/researcher-assistant-grounding";
import { extractManuscriptTextForProject } from "@/lib/manuscript-text-extractor";

async function isReviewerAssignedToProject(projectId: number, reviewerId: number): Promise<boolean> {
  const [rows]: any = await pool.query(
    "SELECT id FROM review_assignments WHERE projectId = ? AND reviewerId = ? LIMIT 1",
    [projectId, reviewerId]
  );
  return Array.isArray(rows) && rows.length > 0;
}

export async function GET(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectIdRaw = searchParams.get("projectId");
    const projectId = projectIdRaw ? parseInt(projectIdRaw, 10) : null;

    if (projectId !== null && !isNaN(projectId)) {
      const allowed = await isReviewerAssignedToProject(projectId, session.id);
      if (!allowed) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to review this research project." },
          { status: 403 }
        );
      }
    }

    const [convRows]: any = await pool.query(
      projectId !== null && !isNaN(projectId)
        ? `SELECT id, title, projectId, updatedAt FROM conversations
           WHERE userId = ? AND activeContextType = 'PROFESSIONAL_REVIEW'
             AND isArchived = 0 AND projectId = ?
           ORDER BY updatedAt DESC LIMIT 1`
        : `SELECT id, title, projectId, updatedAt FROM conversations
           WHERE userId = ? AND activeContextType = 'PROFESSIONAL_REVIEW'
             AND isArchived = 0 AND projectId IS NULL
           ORDER BY updatedAt DESC LIMIT 1`,
      projectId !== null && !isNaN(projectId) ? [session.id, projectId] : [session.id]
    );

    if (!convRows || convRows.length === 0) {
      return NextResponse.json({ success: true, conversationId: null, messages: [] });
    }

    const conv = convRows[0];
    const [msgRows]: any = await pool.query(
      `SELECT id, sender, content, metadata, createdAt
       FROM messages
       WHERE conversationId = ?
       ORDER BY id ASC
       LIMIT 100`,
      [conv.id]
    );

    const messages = (msgRows || []).map((row: any) => {
      let parsedMeta: any = null;
      if (row.metadata) {
        try {
          parsedMeta = typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata;
        } catch {
          parsedMeta = null;
        }
      }
      return {
        id: row.id,
        sender: row.sender,
        content: row.content,
        createdAt: row.createdAt,
        truncated: Boolean(parsedMeta?.truncated),
        finishReason: parsedMeta?.finishReason || undefined,
        attachedPaper: parsedMeta?.attachedPaper
          ? {
              fileName: parsedMeta.attachedPaper.fileName,
              pageCount: parsedMeta.attachedPaper.pageCount,
            }
          : undefined,
      };
    });

    return NextResponse.json({
      success: true,
      conversationId: conv.id,
      messages,
    });
  } catch (error) {
    console.error("GET /api/reviewer/assistant/chat error:", error);
    return NextResponse.json({ error: "Failed to load conversation history" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { conversationId, projectId, message, attachedPaper, isRetry } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    const userText = message.trim();
    let currentConvId = conversationId ? parseInt(conversationId, 10) : null;
    const selectedProjectId = projectId ? parseInt(projectId, 10) : null;

    // 0. Enforce strict reviewer assignment check on selectedProjectId
    if (selectedProjectId !== null && !isNaN(selectedProjectId)) {
      const assigned = await isReviewerAssignedToProject(selectedProjectId, session.id);
      if (!assigned) {
        return NextResponse.json(
          { error: "Access denied. You are not assigned to review this research project." },
          { status: 403 }
        );
      }
    }

    // 1. Validate conversation ownership & prevent cross-project context bleed
    if (currentConvId && !isNaN(currentConvId)) {
      const [convCheck]: any = await pool.query(
        "SELECT id, projectId FROM conversations WHERE id = ? AND userId = ? LIMIT 1",
        [currentConvId, session.id]
      );
      if (!convCheck || convCheck.length === 0) {
        return NextResponse.json({ error: "Conversation not found or unauthorized" }, { status: 403 });
      }
      const existingProjId = convCheck[0].projectId != null ? Number(convCheck[0].projectId) : null;
      if (existingProjId !== selectedProjectId) {
        // Never mix context between different research projects
        currentConvId = null;
      }
    }

    if (!currentConvId || isNaN(currentConvId)) {
      const generatedTitle = userText.length > 35 ? `${userText.slice(0, 32)}...` : userText;
      const [insertConv]: any = await pool.query(
        `INSERT INTO conversations (userId, title, projectId, activeContextType, isArchived)
         VALUES (?, ?, ?, 'PROFESSIONAL_REVIEW', 0)`,
        [session.id, generatedTitle, selectedProjectId]
      );
      currentConvId = insertConv.insertId;
    }

    // 2. Resolve active attached paper (from current payload, previous turn, or assigned project manuscript)
    let activePaper: AttachedPaperData | null = attachedPaper || null;

    if (!activePaper && currentConvId) {
      const [prevMsgs]: any = await pool.query(
        `SELECT metadata FROM messages WHERE conversationId = ? AND metadata LIKE '%attachedPaper%' ORDER BY id DESC LIMIT 1`,
        [currentConvId]
      );
      if (prevMsgs.length > 0) {
        try {
          const parsed = JSON.parse(prevMsgs[0].metadata);
          if (parsed.attachedPaper && parsed.attachedPaper.text) {
            activePaper = parsed.attachedPaper;
          }
        } catch {
          // ignore malformed metadata
        }
      }
    }

    if (!activePaper && selectedProjectId) {
      const queryLower = userText.toLowerCase();
      if (
        queryLower.includes("paper") ||
        queryLower.includes("manuscript") ||
        queryLower.includes("evaluate") ||
        queryLower.includes("review")
      ) {
        try {
          const extraction = await extractManuscriptTextForProject(selectedProjectId);
          if (extraction.extracted && extraction.fullText.trim()) {
            activePaper = {
              fileName: extraction.fileName || "dossier_manuscript.pdf",
              fileType: extraction.fileType,
              text: extraction.fullText,
              pageCount: extraction.pageCount,
            };
          }
        } catch {
          // ignore extraction failure; AI will note unavailability
        }
      }
    }

    // 3. Save user message (skip duplicate insert when retrying an interrupted/truncated turn)
    let userMsgId = Number.MAX_SAFE_INTEGER;
    if (!isRetry) {
      const userMeta: Record<string, any> = { projectId: selectedProjectId };
      if (activePaper) {
        userMeta.attachedPaper = {
          fileName: activePaper.fileName,
          fileType: activePaper.fileType,
          pageCount: activePaper.pageCount,
          text: activePaper.text ? activePaper.text.slice(0, 35000) : "",
        };
      }

      const [userMsgInsert]: any = await pool.query(
        `INSERT INTO messages (conversationId, sender, content, metadata)
         VALUES (?, 'USER', ?, ?)`,
        [currentConvId, userText, JSON.stringify(userMeta)]
      );
      userMsgId = Number(userMsgInsert.insertId);
    }

    // 4. Fetch recent history strictly from this conversation
    const [historyRows]: any = await pool.query(
      `SELECT sender, content
       FROM messages
       WHERE conversationId = ? AND id < ?
       ORDER BY id ASC
       LIMIT 10`,
      [currentConvId, userMsgId]
    );

    const history: Array<{ role: "user" | "assistant"; content: string }> = historyRows.map((h: any) => ({
      role: h.sender === "USER" ? "user" : "assistant",
      content: h.content,
    }));

    // 5. Retrieve full authorized reviewer dossier context
    let projectRecord = null;
    if (selectedProjectId) {
      projectRecord = await retrieveProjectForReviewer(selectedProjectId, session.id);
    }

    // 6. Execute peer-review chat with Together AI
    const aiResult = await executeProfessionalReviewerChat(history, userText, projectRecord, activePaper);

    // 7. Save assistant message
    const metadata = {
      model: aiResult.model,
      sources: aiResult.sources || [],
      projectId: selectedProjectId,
      plantName: projectRecord?.plantName || null,
      truncated: Boolean(aiResult.truncated),
      finishReason: aiResult.finishReason || "stop",
      attachedPaper: activePaper
        ? { fileName: activePaper.fileName, pageCount: activePaper.pageCount }
        : null,
      generatedAt: new Date().toISOString(),
    };

    const [assistantMsgInsert]: any = await pool.query(
      `INSERT INTO messages (conversationId, sender, content, metadata)
       VALUES (?, 'ASSISTANT', ?, ?)`,
      [currentConvId, aiResult.content, JSON.stringify(metadata)]
    );

    await pool.query("UPDATE conversations SET updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?", [
      currentConvId,
    ]);

    return NextResponse.json({
      success: true,
      conversationId: currentConvId,
      truncated: Boolean(aiResult.truncated),
      finishReason: aiResult.finishReason || "stop",
      message: {
        id: assistantMsgInsert.insertId,
        sender: "ASSISTANT",
        content: aiResult.content,
        metadata,
        truncated: Boolean(aiResult.truncated),
        finishReason: aiResult.finishReason || "stop",
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("POST /api/reviewer/assistant/chat error:", error);
    return NextResponse.json({ error: "Failed to generate AI response" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "REVIEWER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");

    if (conversationId) {
      await pool.query(
        "UPDATE conversations SET isArchived = 1, updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ? AND userId = ?",
        [parseInt(conversationId, 10), session.id]
      );
    } else {
      await pool.query(
        "UPDATE conversations SET isArchived = 1, updatedAt = CURRENT_TIMESTAMP(3) WHERE userId = ? AND activeContextType = 'PROFESSIONAL_REVIEW' AND isArchived = 0",
        [session.id]
      );
    }

    return NextResponse.json({ success: true, message: "Chat history cleared successfully." });
  } catch (error) {
    console.error("DELETE /api/reviewer/assistant/chat error:", error);
    return NextResponse.json({ error: "Failed to clear chat" }, { status: 500 });
  }
}
