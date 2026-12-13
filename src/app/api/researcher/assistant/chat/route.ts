import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/db-init";
import {
  retrieveProjectResearchRecord,
  executeResearcherChat,
  AttachedPaperData,
} from "@/lib/researcher-assistant-grounding";
import { extractManuscriptTextForProject } from "@/lib/manuscript-text-extractor";

export async function POST(request: NextRequest) {
  try {
    await ensureDatabaseReady();
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { conversationId, projectId, message, attachedPaper, isRetry } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    const userText = message.trim();
    let currentConvId = conversationId ? parseInt(conversationId, 10) : null;
    let selectedProjectId = projectId ? parseInt(projectId, 10) : null;

    // 0. Enforce strict project ownership so another researcher's private project/manuscript can never leak
    if (selectedProjectId && !isNaN(selectedProjectId)) {
      const [ownedProj]: any = await pool.query(
        "SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1",
        [selectedProjectId, session.id]
      );
      if (!ownedProj || ownedProj.length === 0) {
        return NextResponse.json(
          { error: "Selected research project was not found or is not accessible." },
          { status: 404 }
        );
      }
    } else {
      selectedProjectId = null;
    }

    // 1. Resolve or create conversation
    if (!currentConvId || isNaN(currentConvId)) {
      // Generate clean title from message
      const generatedTitle = userText.length > 35 ? `${userText.slice(0, 32)}...` : userText;
      const [insertConv]: any = await pool.query(
        `INSERT INTO conversations (userId, title, projectId, activeContextType, isArchived)
         VALUES (?, ?, ?, 'RESEARCH_PROJECT', 0)`,
        [session.id, generatedTitle, selectedProjectId]
      );
      currentConvId = insertConv.insertId;
    } else {
      // Verify ownership
      const [checkConv]: any = await pool.query(
        "SELECT id, projectId FROM conversations WHERE id = ? AND userId = ? LIMIT 1",
        [currentConvId, session.id]
      );
      if (checkConv.length === 0) {
        return NextResponse.json({ error: "Conversation not found or unauthorized" }, { status: 404 });
      }

      // If user selected or changed project, update conversation
      if (selectedProjectId && checkConv[0].projectId !== selectedProjectId) {
        await pool.query(
          "UPDATE conversations SET projectId = ?, updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
          [selectedProjectId, currentConvId]
        );
      } else if (!selectedProjectId && checkConv[0].projectId) {
        // Independently verify ownership of inherited conversation.projectId before loading any context/manuscript
        const inheritedProjectId = Number(checkConv[0].projectId);
        if (Number.isInteger(inheritedProjectId) && inheritedProjectId > 0) {
          const [inheritedOwned]: any = await pool.query(
            "SELECT id FROM research_projects WHERE id = ? AND researcherId = ? LIMIT 1",
            [inheritedProjectId, session.id]
          );
          selectedProjectId = inheritedOwned && inheritedOwned.length > 0 ? inheritedProjectId : null;
        }
      }
    }

    // 2. Resolve active attached paper (from current payload, previous turn, or project manuscript)
    let activePaper: AttachedPaperData | null = attachedPaper || null;

    // Check if previous messages in this conversation have an attached paper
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
        } catch {}
      }
    }

    // If still no attached paper, but user query mentions "paper" or "manuscript" and project has one:
    if (!activePaper && selectedProjectId) {
      const queryLower = userText.toLowerCase();
      if (
        queryLower.includes("paper") ||
        queryLower.includes("manuscript") ||
        queryLower.includes("document") ||
        queryLower.includes("summarize") ||
        queryLower.includes("findings")
      ) {
        try {
          const extraction = await extractManuscriptTextForProject(selectedProjectId);
          if (extraction.extracted && extraction.fullText.trim()) {
            activePaper = {
              fileName: extraction.fileName || "project_manuscript.pdf",
              fileType: "pdf",
              text: extraction.fullText,
              pageCount: extraction.pageCount || 1,
            };
          }
        } catch {}
      }
    }

    // 3. Save user message to database (skip duplicate insert when retrying an interrupted turn)
    let userMsgId = Number.MAX_SAFE_INTEGER;
    if (!isRetry) {
      const userMetadata: any = { projectId: selectedProjectId };
      if (activePaper) {
        userMetadata.attachedPaper = {
          fileName: activePaper.fileName,
          pageCount: activePaper.pageCount || 1,
          text: activePaper.text ? activePaper.text.slice(0, 5000) : "",
        };
      }

      const [userMsgInsert]: any = await pool.query(
        `INSERT INTO messages (conversationId, sender, content, metadata)
         VALUES (?, 'USER', ?, ?)`,
        [currentConvId, userText, JSON.stringify(userMetadata)]
      );
      userMsgId = Number(userMsgInsert.insertId);
    }

    // 4. Fetch the 8 most recent messages deterministically, then restore chronological order
    const [historyRowsDesc]: any = await pool.query(
      `SELECT id, sender, content
       FROM messages
       WHERE conversationId = ? AND id < ?
       ORDER BY id DESC
       LIMIT 8`,
      [currentConvId, userMsgId]
    );

    const history: Array<{ role: "user" | "assistant"; content: string }> = [...historyRowsDesc]
      .reverse()
      .map((h: any) => ({
        role: h.sender === "USER" ? "user" : "assistant",
        content: h.content,
      }));

    // 5. Retrieve grounded project context across Stages 1–6
    let projectRecord = null;
    if (selectedProjectId) {
      projectRecord = await retrieveProjectResearchRecord(selectedProjectId, session.id);
    }

    // 6. Execute generation via Together AI
    const aiResult = await executeResearcherChat(history, userText, projectRecord, activePaper);

    // 7. Save assistant message to database
    const metadata = {
      model: aiResult.model,
      sources: aiResult.sources || [],
      projectId: selectedProjectId,
      plantName: projectRecord?.plantName || null,
      generatedAt: new Date().toISOString(),
      truncated: Boolean(aiResult.truncated),
      finishReason: aiResult.finishReason || "stop",
      attachedPaper: activePaper
        ? {
            fileName: activePaper.fileName,
            pageCount: activePaper.pageCount || 1,
          }
        : undefined,
    };

    const [assistantMsgInsert]: any = await pool.query(
      `INSERT INTO messages (conversationId, sender, content, metadata)
       VALUES (?, 'ASSISTANT', ?, ?)`,
      [currentConvId, aiResult.content, JSON.stringify(metadata)]
    );

    // Update conversation updatedAt
    await pool.query("UPDATE conversations SET updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?", [currentConvId]);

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
      sources: aiResult.sources || [],
      model: aiResult.model,
    });
  } catch (error: unknown) {
    console.error("Error in researcher assistant chat:", error);
    return NextResponse.json(
      { error: "Unable to complete the AI response right now. Please try again." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== "RESEARCHER") {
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
        "UPDATE conversations SET isArchived = 1, updatedAt = CURRENT_TIMESTAMP(3) WHERE userId = ? AND activeContextType = 'RESEARCH_PROJECT' AND isArchived = 0",
        [session.id]
      );
    }

    return NextResponse.json({ success: true, message: "Chat history cleared successfully." });
  } catch (error) {
    console.error("DELETE /api/researcher/assistant/chat error:", error);
    return NextResponse.json({ error: "Failed to clear chat" }, { status: 500 });
  }
}
