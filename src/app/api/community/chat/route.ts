import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getLatestUserScreening } from "@/lib/safety-server";
import {
  executeChatWithFallback,
  resolveContextAndKnowledge,
  buildSystemPrompt,
  MANDATORY_DISCLAIMER,
  ChatMessageParam,
} from "@/lib/ai-assistant-service";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, code: "UNAUTHORIZED", error: "Please sign in to use Ask NaturAide." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const plantParam = searchParams.get("plant");
    const productParam = searchParams.get("product");
    const prepParam = searchParams.get("preparation");

    // Get active (non-archived) conversation for user
    let [convs]: any = await pool.query(
      "SELECT id, title, currentPlantId, currentProductId, currentPreparationId, activeContextType FROM conversations WHERE userId = ? AND isArchived = 0 ORDER BY updatedAt DESC LIMIT 1",
      [session.id]
    );

    let convId: number;
    let currentPlantId = null;
    let currentProductId = null;
    let currentPreparationId = null;
    let activeContextType = "NONE";

    if (convs.length === 0) {
      const [insertRes]: any = await pool.query(
        "INSERT INTO conversations (userId, title, isArchived) VALUES (?, 'Herbal Educational Chat', 0)",
        [session.id]
      );
      convId = insertRes.insertId;
    } else {
      convId = convs[0].id;
      currentPlantId = convs[0].currentPlantId;
      currentProductId = convs[0].currentProductId;
      currentPreparationId = convs[0].currentPreparationId;
      activeContextType = convs[0].activeContextType || "NONE";
    }

    // Handle Page -> Chat context query parameters
    if (plantParam) {
      const [plants]: any = await pool.query(
        "SELECT id, slug, commonName, scientificName FROM plants WHERE (id = ? OR slug = ?) AND is_pitahc = 1 LIMIT 1",
        [plantParam, plantParam]
      );
      if (plants.length > 0) {
        currentPlantId = plants[0].id;
        currentProductId = null;
        currentPreparationId = null;
        activeContextType = "PLANT";
        await pool.query(
          "UPDATE conversations SET currentPlantId = ?, currentProductId = NULL, currentPreparationId = NULL, activeContextType = 'PLANT', updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
          [currentPlantId, convId]
        );
      }
    } else if (productParam) {
      const [products]: any = await pool.query(
        "SELECT id, slug, name, brandName FROM herbal_products WHERE (id = ? OR slug = ?) AND publicationStatus IN ('VERIFIED', 'PUBLISHED') AND isPublished = 1 LIMIT 1",
        [productParam, productParam]
      );
      if (products.length > 0) {
        currentProductId = products[0].id;
        currentPlantId = null;
        currentPreparationId = null;
        activeContextType = "PRODUCT";
        await pool.query(
          "UPDATE conversations SET currentProductId = ?, currentPlantId = NULL, currentPreparationId = NULL, activeContextType = 'PRODUCT', updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
          [currentProductId, convId]
        );
      }
    } else if (prepParam) {
      const [preps]: any = await pool.query(
        "SELECT id, plant_id, title FROM traditional_preparations WHERE id = ? LIMIT 1",
        [prepParam]
      );
      if (preps.length > 0) {
        currentPreparationId = preps[0].id;
        currentPlantId = preps[0].plant_id;
        currentProductId = null;
        activeContextType = "PREPARATION";
        await pool.query(
          "UPDATE conversations SET currentPreparationId = ?, currentPlantId = ?, currentProductId = NULL, activeContextType = 'PREPARATION', updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
          [currentPreparationId, currentPlantId, convId]
        );
      }
    }

    // Resolve active context details for the frontend
    let activeContext: any = null;
    if ((activeContextType === "PLANT" || activeContextType === "PREPARATION") && currentPlantId) {
      const [pRows]: any = await pool.query(
        "SELECT id, slug, commonName, scientificName, simpleUse FROM plants WHERE id = ? LIMIT 1",
        [currentPlantId]
      );
      if (pRows.length > 0) {
        activeContext = {
          type: activeContextType,
          id: pRows[0].id,
          slug: pRows[0].slug,
          name: pRows[0].commonName,
          scientificName: pRows[0].scientificName,
          simpleUse: pRows[0].simpleUse,
        };
      }
    } else if (activeContextType === "PRODUCT" && currentProductId) {
      const [prRows]: any = await pool.query(
        "SELECT id, slug, name, brandName, manufacturer, dosageForm FROM herbal_products WHERE id = ? LIMIT 1",
        [currentProductId]
      );
      if (prRows.length > 0) {
        activeContext = {
          type: "PRODUCT",
          id: prRows[0].id,
          slug: prRows[0].slug,
          name: prRows[0].name,
          brandName: prRows[0].brandName,
          manufacturer: prRows[0].manufacturer,
          dosageForm: prRows[0].dosageForm,
        };
      }
    }

    // Fetch messages for active conversation
    const [messages]: any = await pool.query(
      "SELECT id, sender, content, metadata, createdAt FROM messages WHERE conversationId = ? ORDER BY createdAt ASC",
      [convId]
    );

    const formattedMessages = messages.map((m: any) => {
      let card = null;
      if (m.metadata) {
        try {
          card = typeof m.metadata === "string" ? JSON.parse(m.metadata) : m.metadata;
        } catch {
          card = null;
        }
      }
      return {
        id: m.id,
        sender: m.sender,
        content: m.content,
        card,
        createdAt: m.createdAt,
      };
    });

    return NextResponse.json({
      success: true,
      conversationId: convId,
      activeContext,
      messages: formattedMessages,
    });
  } catch (error) {
    console.error("Chat GET error:", error);
    return NextResponse.json(
      { success: false, code: "CHAT_LOAD_ERROR", error: "Unable to load your conversation history right now. Please try refreshing." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, code: "UNAUTHORIZED", error: "Your session has expired. Please sign in again to continue chatting." },
        { status: 401 }
      );
    }

    let body: {
      message?: unknown;
      conversationId?: number | null;
      plantId?: string | null;
      productId?: string | null;
      preparationId?: string | null;
    };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, code: "INVALID_JSON", error: "Invalid request payload. Please enter your question and try again." },
        { status: 400 }
      );
    }

    const { message, conversationId, plantId, productId, preparationId } = body || {};
    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { success: false, code: "EMPTY_MESSAGE", error: "Please enter a question before sending." },
        { status: 400 }
      );
    }

    const userText = message.trim();

    // Verify or find active conversation
    let convId = conversationId;
    let currentPlantId = null;
    let currentProductId = null;
    let currentPreparationId = null;
    let activeContextType = "NONE";

    if (!convId) {
      const [convs]: any = await pool.query(
        "SELECT id, currentPlantId, currentProductId, currentPreparationId, activeContextType FROM conversations WHERE userId = ? AND isArchived = 0 ORDER BY updatedAt DESC LIMIT 1",
        [session.id]
      );
      if (convs.length > 0) {
        convId = convs[0].id;
        currentPlantId = convs[0].currentPlantId;
        currentProductId = convs[0].currentProductId;
        currentPreparationId = convs[0].currentPreparationId;
        activeContextType = convs[0].activeContextType || "NONE";
      } else {
        const [insertRes]: any = await pool.query(
          "INSERT INTO conversations (userId, title, isArchived) VALUES (?, 'Herbal Educational Chat', 0)",
          [session.id]
        );
        convId = insertRes.insertId;
      }
    } else {
      const [convs]: any = await pool.query(
        "SELECT id, currentPlantId, currentProductId, currentPreparationId, activeContextType FROM conversations WHERE id = ? AND userId = ? LIMIT 1",
        [convId, session.id]
      );
      if (convs.length > 0) {
        currentPlantId = convs[0].currentPlantId;
        currentProductId = convs[0].currentProductId;
        currentPreparationId = convs[0].currentPreparationId;
        activeContextType = convs[0].activeContextType || "NONE";
      }
    }

    // Explicit overrides from client if passed
    if (plantId) {
      currentPlantId = plantId;
      currentProductId = null;
      activeContextType = "PLANT";
    } else if (productId) {
      currentProductId = productId;
      currentPlantId = null;
      activeContextType = "PRODUCT";
    } else if (preparationId) {
      currentPreparationId = preparationId;
      activeContextType = "PREPARATION";
    }

    // Retrieve recent conversation history (last 10 messages) for multi-turn context awareness
    const [recentMsgs]: any = await pool.query(
      "SELECT sender, content, metadata FROM messages WHERE conversationId = ? ORDER BY id DESC LIMIT 10",
      [convId]
    );

    // Save user message to MySQL
    const [userMsgRes]: any = await pool.query(
      "INSERT INTO messages (conversationId, sender, content) VALUES (?, 'USER', ?)",
      [convId, userText]
    );

    // 1. Check user screening status
    const screening = await getLatestUserScreening(session.id);
    const screeningOutcome = !screening
      ? "NO_SCREENING"
      : screening.evaluationResult === "PROFESSIONAL_GUIDANCE_REQUIRED"
      ? "PROFESSIONAL_GUIDANCE_REQUIRED"
      : "ELIGIBLE_TO_CONTINUE";

    // 2. Assess whether previous turn broke entity dependency (e.g. greeting, thanks, general question, casual chat)
    let isEntityEligible = true;
    if (recentMsgs && recentMsgs.length > 0) {
      const lastUserMsg = recentMsgs.find((m: any) => m.sender === "USER");
      if (lastUserMsg) {
        const norm = (lastUserMsg.content || "").toLowerCase().trim();
        if (
          norm === "hi" ||
          norm === "hello" ||
          norm === "hey" ||
          norm === "thanks" ||
          norm === "thank you" ||
          norm === "bye" ||
          norm === "goodbye" ||
          norm.includes("how are you") ||
          norm.includes("joke") ||
          norm.includes("what is my name") ||
          norm.includes("my name is") ||
          norm.includes("photosynthesis") ||
          norm.includes("biodiversity") ||
          norm.includes("what is medicinal plants") ||
          norm.includes("what are medicinal plants") ||
          norm.includes("what is a medicinal plant")
        ) {
          isEntityEligible = false;
        }
      }
    }

    const userDisplayName = session.firstName || session.name || null;

    // 3. Resolve conversational context and query grounded knowledge from MySQL
    const resolution = await resolveContextAndKnowledge(userText, {
      currentPlantId,
      currentProductId,
      currentPreparationId,
      activeContextType,
      isEntityEligible,
      recentMessages: recentMsgs,
      userName: userDisplayName,
    });

    // 4. Persist updated context in conversation record in MySQL
    if (resolution.activeType !== "NONE") {
      currentPlantId = resolution.plantId;
      currentProductId = resolution.productId;
      currentPreparationId = resolution.preparationId || null;
      activeContextType = resolution.activeType;
      await pool.query(
        "UPDATE conversations SET currentPlantId = ?, currentProductId = ?, currentPreparationId = ?, activeContextType = ?, updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
        [currentPlantId, currentProductId, currentPreparationId, activeContextType, convId]
      );
    } else {
      currentPlantId = null;
      currentProductId = null;
      currentPreparationId = null;
      activeContextType = "NONE";
      await pool.query(
        "UPDATE conversations SET currentPlantId = NULL, currentProductId = NULL, currentPreparationId = NULL, activeContextType = 'NONE', updatedAt = CURRENT_TIMESTAMP(3) WHERE id = ?",
        [convId]
      );
    }

    // 5. Generate natural conversational response via AI provider (only emergency safety notices bypass LLM)
    let assistantResponse: string | undefined =
      resolution.intent === "EMERGENCY" ? resolution.assistantDirectAnswer : undefined;
    let modelUsed = "natureaide-grounded-engine";
    let fallbackCount = 0;

    if (!assistantResponse) {
      const systemPrompt = buildSystemPrompt(
        screeningOutcome,
        resolution.knowledgeContextText,
        resolution.isUnknownEntity,
        false,
        userDisplayName,
        resolution.detectedLanguage || "en"
      );

      const history = [...(recentMsgs || [])].reverse();
      const formattedMessages: ChatMessageParam[] = [
        { role: "system", content: systemPrompt },
        ...history.map((m: any) => ({
          role: m.sender === "USER" ? ("user" as const) : ("assistant" as const),
          content: m.content,
        })),
      ];

      if (formattedMessages[formattedMessages.length - 1]?.content !== userText) {
        formattedMessages.push({ role: "user", content: userText });
      }

      const fallbackAnswer = resolution.groundedFallbackAnswer || resolution.assistantDirectAnswer;
      const result = await executeChatWithFallback(formattedMessages, fallbackAnswer);
      assistantResponse = result.content;
      modelUsed = result.modelUsed;
      fallbackCount = result.fallbackCount;
    }

    // 6. Save assistant response with structured card metadata to MySQL
    const cardMetadataJson = resolution.cardData ? JSON.stringify(resolution.cardData) : null;
    const [asstMsgRes]: any = await pool.query(
      "INSERT INTO messages (conversationId, sender, content, metadata) VALUES (?, 'ASSISTANT', ?, ?)",
      [convId, assistantResponse, cardMetadataJson]
    );

    return NextResponse.json({
      success: true,
      conversationId: convId,
      userMessage: {
        id: userMsgRes.insertId,
        sender: "USER",
        content: userText,
      },
      assistantMessage: {
        id: asstMsgRes.insertId,
        sender: "ASSISTANT",
        content: assistantResponse,
        card: resolution.cardData,
      },
      activeContext:
        resolution.activeType !== "NONE" && (resolution.plantId || resolution.productId)
          ? {
              type: resolution.activeType,
              id: resolution.plantId || resolution.productId,
              slug: resolution.activeEntitySlug,
              name: resolution.activeEntityName,
            }
          : null,
      modelUsed,
      fallbackCount,
    });
  } catch (error: unknown) {
    const errObj = error as { code?: string; message?: string };
    console.error("Chat POST error:", {
      code: errObj?.code || "UNKNOWN",
      message: errObj?.message || String(error),
    });

    const isDbUnavailable =
      errObj?.code === "ECONNREFUSED" ||
      errObj?.code === "PROTOCOL_CONNECTION_LOST" ||
      errObj?.code === "ETIMEDOUT";

    return NextResponse.json(
      {
        success: false,
        code: isDbUnavailable ? "SERVICE_UNAVAILABLE" : "CHAT_PROCESSING_ERROR",
        error: isDbUnavailable
          ? "NaturAide is temporarily unable to reach its knowledge base. Please try again in a moment."
          : "Something went wrong while processing your question. Please try again.",
      },
      { status: isDbUnavailable ? 503 : 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json(
        { success: false, code: "UNAUTHORIZED", error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Mark all existing non-archived conversations as archived
    await pool.query(
      "UPDATE conversations SET isArchived = 1, updatedAt = CURRENT_TIMESTAMP(3) WHERE userId = ? AND isArchived = 0",
      [session.id]
    );

    // Create a fresh active conversation
    const [insertRes]: any = await pool.query(
      "INSERT INTO conversations (userId, title, isArchived) VALUES (?, 'Herbal Educational Chat', 0)",
      [session.id]
    );

    return NextResponse.json({
      success: true,
      conversationId: insertRes.insertId,
      message: "Conversation successfully cleared",
    });
  } catch (error) {
    console.error("Chat DELETE error:", error);
    return NextResponse.json({ error: "Failed to clear chat" }, { status: 500 });
  }
}
