"use server";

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
    const data: { calendars: { id: string; name: string }[] } =
      await res.json();
    return data.calendars;
  } catch (error) {
    console.log("VIRHE::::::", error);
    return [];
  }
};
type WorkDay = {
  day: string;
  identifier: string | null;
  start: string | null;
  end: string | null;
  content: string[] | null;
  lunchBreak: {
    start: string | null;
    end: string | null;
    duration: number | null;
  } | null;
  duration: number | null;
  drivenLines: string | null;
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
      (workDay) => workDay.start && workDay.end,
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
  } catch (error) {
    throw error;
  }
};
