import { ImageResponse } from "next/og";
import prisma from "@/lib/prisma";

export const alt = "A little something, just for you";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pendant = await prisma.pendant.findUnique({ where: { slug } });
  const isPublished = pendant && pendant.status === "PUBLISHED";

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#000",
          backgroundImage:
            "radial-gradient(circle at 50% 45%, rgba(255,42,94,0.38) 0%, rgba(30,0,10,0.25) 45%, #000 75%)",
          fontFamily: "Georgia, serif",
        }}
      >
        {isPublished ? (
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            <span style={{ fontSize: 92, color: "#fff", letterSpacing: 2 }}>{pendant.customerName}</span>
            <span
              style={{
                fontSize: 76,
                color: "#ff3f6e",
                textShadow: "0 0 30px rgba(255,42,94,0.9)",
              }}
            >
              ♥
            </span>
            <span style={{ fontSize: 92, color: "#fff", letterSpacing: 2 }}>{pendant.recipientName}</span>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 88, color: "#fff" }}>
            <span>A little something</span>
          </div>
        )}
        <div style={{ display: "flex", marginTop: 34, fontSize: 32, color: "rgba(255,255,255,0.6)" }}>
          {isPublished ? pendant.title || "Endless Love" : "just for you"}
        </div>
      </div>
    ),
    { ...size }
  );
}
