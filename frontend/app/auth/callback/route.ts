import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
const { databaseUrl } = process.env;
export const GET = async (req: NextRequest) => {
  try {
    const searchParams = req.nextUrl.searchParams;
    const code = searchParams.get("code");
    if (!code) throw new Error("Code ei saapunut");
    // KOODI SAAPUNUT, LÄHETETÄÄN SE BACKENDILLE
    if (!databaseUrl) throw new Error("Virhe ympäristömuuttujien kanssa");
    const res = await fetch(`${databaseUrl}/auth/callback?code=${code}`);
    if (!res.ok) throw new Error("Virhe backendin kanssa");
    const data: { sessionId: string } = await res.json();
    if (!data.sessionId) throw new Error("SessionId ei palautunut backendistä");
    // ASETETAAN COOKIE SIVULLE
    const cookieStore = await cookies();
    cookieStore.set({
      name: "sessionId",
      value: data.sessionId,
      httpOnly: false,
      secure: false,
      sameSite: "lax",
      path: "/",
    });
    // OHJATAAN ETUSIVULLE
    return NextResponse.redirect(new URL("/", req.url));
  } catch (error) {
    return NextResponse.redirect(new URL("/", req.url));
  }
};
