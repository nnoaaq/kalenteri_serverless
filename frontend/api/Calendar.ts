"use server";
import { Calendar } from "@/types/Calendar";
import { WorkDay } from "@/types/Day";

import { cookies } from "next/headers";

const { databaseUrl } = process.env;

/** HAETAAN SESSIONIIN LIITETYN GOOGLE-KÄYTTÄJÄN KALENTERIT */
export const getGoogleCalendars = async () => {
  try {
    if (!databaseUrl) throw new Error("Virhe ympäristömuuttujien kanssa");
    const cookieStore = await cookies();
    const sessionIdInCookies = cookieStore.has("sessionId");
    if (!sessionIdInCookies) throw new Error("SessionId cookie puuttuu");
    const res = await fetch(`${databaseUrl}/calendar/getAll`, {
      headers: {
        Cookie: cookieStore.toString(),
      },
    });
    if (!res.ok) throw new Error("Virhe backendin vastauksen kanssa");
    const data: { calendars: Calendar[] } = await res.json();
    return data.calendars;
  } catch (error) {
    console.log("VIRHE::::::", error);
    return [];
  }
};
/** TALLENNETAAN LÖYDETYT TYÖPÄIVÄT */
export const saveToGoogleCalendar = async (
  workDays: WorkDay[],
  calendarId: string,
) => {
  try {
    // SUODATETAAN POIS PÄIVÄT, JOILLA EI OLE ALKU-JA-LOPPUAIKAA
    const cookieStore = await cookies();
    const sessionIdInCookies = cookieStore.has("sessionId");
    if (!sessionIdInCookies) throw new Error("SessionId cookie puuttuu");
    const filteredWorkDays = workDays.filter(
      (workDay) => workDay.details?.start && workDay.details?.end,
    );
    // LÄHETETÄÄN SUODATETUT TYÖPÄIVÄT OMALLE BACKENDILLE
    const res = await fetch(`${databaseUrl}/calendar/insert`, {
      method: "POST",
      headers: {
        Cookie: cookieStore.toString(),
      },
      body: JSON.stringify({
        calendarId,
        workDays: filteredWorkDays,
      }),
    });
    if (!res.ok) throw new Error(`Backend palautti statuksen (${res.status})`);
    // EI TARVITSE PALAUTTAA MITÄÄN > KUTSUVA TRYCATCH HOITAA KÄYTTÄJÄLLE MENEMISEN
  } catch (error) {
    console.log("Virhe tapahtumien lisäyksessä:", error);
    throw error;
  }
};
