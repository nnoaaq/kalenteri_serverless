"use server";

import { redirect } from "next/navigation";

const { databaseUrl } = process.env;
/** HAETAAN BACKENDILTÄ KIRJAUTUMISLINKKI JA SIIRRYTÄÄN SINNE */

export const getAndRedirectToAuthUrl = async () => {
  let url;
  try {
    if (!databaseUrl) throw new Error("Virhe ympäristömuuttujien kanssa");
    // HAETAAN TIETOKANNALTA LINKKI
    const res = await fetch(`${databaseUrl}/auth/url`, {
      method: "POST",
    });
    if (!res.ok) throw new Error("Virhe backendin vastauksessa");
    const data: { url: string } = await res.json();
    if (!data.url) throw new Error("Linkkiä ei löytynyt");
    url = data.url;
  } catch (error: any) {
    console.error("Virhe tapahtunut getAndRedirectToAuthUrl:", error);
    if (error instanceof Error || error instanceof TypeError) {
      return { message: error.message };
    }
  }
  if (url) {
    // SIIRRYTÄÄN SINNE
    redirect(url);
  }
};
