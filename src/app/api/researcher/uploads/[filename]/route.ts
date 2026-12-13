import { NextResponse } from "next/server";
import fsp from "node:fs/promises";
import path from "node:path";
import { getSession } from "@/lib/auth";
import {
  resolveExistingResearchUploadPath,
  sanitizeSingleFilename,
} from "@/lib/upload-storage";

const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".tsv": "text/tab-separated-values; charset=utf-8",
  ".pdb": "chemical/x-pdb",
  ".mol2": "chemical/x-mol2",
  ".sdf": "chemical/x-mdl-sdfile",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".zip": "application/zip",
};

// GET /api/researcher/uploads/[filename]
export async function GET(
  req: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const session = await getSession();
    if (!session || (session.role !== "RESEARCHER" && session.role !== "REVIEWER")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { filename } = await params;
    const safeName = sanitizeSingleFilename(filename);
    if (!safeName) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const diskPath = resolveExistingResearchUploadPath(safeName);
    if (!diskPath) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const buffer = await fsp.readFile(/*turbopackIgnore: true*/ diskPath);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
    const forceDownload = new URL(req.url).searchParams.get("download") === "1";
    const isInlineable =
      !forceDownload &&
      (contentType === "application/pdf" || contentType.startsWith("image/"));

    const disposition = isInlineable
      ? `inline; filename="${safeName}"`
      : `attachment; filename="${safeName}"`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.length),
        "Content-Disposition": disposition,
        "Cache-Control": "private, no-cache",
      },
    });
  } catch (error) {
    console.error("Error serving research upload:", error);
    return NextResponse.json({ error: "Unable to read file" }, { status: 500 });
  }
}
