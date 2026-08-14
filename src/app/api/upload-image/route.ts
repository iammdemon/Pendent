import { uploadImageToImgbb } from "@/lib/imgbb";
import { getSession } from "@/lib/auth";

// Vercel's default Serverless Function timeout (10s on Hobby) can be
// shorter than a cold-start + external-API round trip for a few-hundred-KB
// upload — bump the budget for this route specifically. Route Handlers
// (unlike Server Action files) support this config export directly.
export const maxDuration = 30;

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || typeof session.adminId !== "string") {
    return Response.json({ ok: false, error: "Not authorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const dataUrl = body?.dataUrl;
  if (typeof dataUrl !== "string" || !dataUrl) {
    return Response.json({ ok: false, error: "Missing image data." }, { status: 400 });
  }

  const result = await uploadImageToImgbb(dataUrl);
  return Response.json(result, { status: result.ok ? 200 : 502 });
}
