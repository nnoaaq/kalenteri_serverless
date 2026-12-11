"use server";
import { cookies } from "next/headers";

const { databaseUrl } = process.env;
/** TARKISTETAAN ONKO SESSIO AKTIIVINEN 
 @returns TRUE/FALSE
*/
export const verifySessionIsActive = async () => {
  try {
    if (!databaseUrl) return false;
    // HAETAAN SELAIMELTA TULLEET EVÄSTEET
    const cookieStore = await cookies();
    const sessionIdCookie = cookieStore.get("sessionId");

    if (!sessionIdCookie) return false; // COOKIE EI OLE ASETETTU
    const res = await fetch(`${databaseUrl}/session/verify`, {
      headers: {
        Cookie: cookieStore.toString(),
      },
    });
    return res.ok;
  } catch (error) {
    console.log("virhe server side funktiossa", error);
    return false;
  }
};
