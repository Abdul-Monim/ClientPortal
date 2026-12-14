import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedFreelancer } from "@/services/auth";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB max for local sandbox uploads
const ALLOWED_MIME_PREFIXES = ["image/", "application/pdf", "video/mp4", "video/webm"];

function sanitizeSegment(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "file"
  );
}

export async function POST(request: NextRequest) {
  const freelancer = await getAuthenticatedFreelancer();
  if (!freelancer) {
    return NextResponse.json(
      { error: "Please sign in as a studio owner to upload deliverables." },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawSlug = String(formData.get("projectSlug") ?? "general");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file attached." }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const mime = file.type || "";
    const allowed = ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
    if (!allowed) {
      return NextResponse.json(
        { error: "Supported formats: images (PNG/JPG/WebP/SVG), PDF, and MP4/WebM video." },
        { status: 400 }
      );
    }

    const projectSlug = sanitizeSegment(rawSlug);
    const ext = path.extname(file.name).toLowerCase().replace(/[^a-z0-9.]/g, "") || ".bin";
    const baseName = sanitizeSegment(path.basename(file.name, path.extname(file.name)));
    const fileName = `${baseName}-${randomUUID().slice(0, 6)}${ext}`;

    const bytes = Buffer.from(await file.arrayBuffer());
    const uploadDir = path.join(process.cwd(), "public", "uploads", projectSlug);

    try {
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, fileName), bytes);
      return NextResponse.json({
        ok: true,
        url: `/uploads/${projectSlug}/${fileName}`,
        publicId: `local:${projectSlug}/${fileName}`,
        fileSizeBytes: file.size,
      });
    } catch {
      return NextResponse.json(
        {
          error:
            "Local disk is read-only on this host. Configure Cloudinary credentials or paste an external HTTPS file link.",
        },
        { status: 503 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 500 }
    );
  }
}
