import { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { createDynamoDBClient, createOauth2Client } from "./createClients";
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { google } from "googleapis";

const { sessionsTable } = process.env;
/** 
HAKEE KÄYTTÄJÄN KAIKKI KALENTERIT
COOKIES SISÄLLÄ SESSION-ID JOLLA HAETAAN TIETOKANNASTA ACCES TOKEN
*/
export const getAllCalendars = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    let calendars = [];
    if (!sessionsTable) throw new Error("Virhe ympäristömuuttujien kanssa");
    // HAETAAN TULLEET COOKIET
    const cookies = event.cookies;
    const sessionId = cookies
      ?.find((cookie) => cookie.startsWith("sessionId"))
      ?.slice("sessionId=".length);
    if (!sessionId) throw new Error("SessionId cookie ei matkassa mukana");
    // MUODOSTETAAN YHTEYS TIETOKANTAAN
    const database = createDynamoDBClient();
    const res = await database.send(
      new GetCommand({
        TableName: sessionsTable,
        Key: {
          pk: sessionId,
          sk: "ACTIVE_SESSION",
        },
      }),
    );
    const sessionFromDatabase = res.Item;
    if (!sessionFromDatabase)
      throw new Error("Sessionia ei löytynyt tietokannasta");

    // VARMENNETAAN VOIMASSA-OLO
    if (sessionFromDatabase.expiresAt <= Date.now() / 1000)
      throw new Error("Session vanhentunut");
    // HAETAAN SESSION-IDHEN LIITETYN KÄYTTÄJÄN KALENTERIT
    // LUODAAN OAUTH2CLIENT
    const oauth2Client = createOauth2Client();
    oauth2Client.setCredentials(sessionFromDatabase.tokens);
    const calendarApi = google.calendar({
      version: "v3",
      auth: oauth2Client,
    });
    const calendarList = await calendarApi.calendarList.list();
    for (let calendar of calendarList.data.items ?? []) {
      calendars.push({
        id: calendar.id,
        name: calendar.summary,
      });
    }
    return {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        calendars: calendars,
      }),
    };
  } catch (error) {
    return {
      statusCode: 404,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        error: error,
      }),
    };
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
/** 
TALLENNETAAN LÄHETETYT TYÖPÄIVÄT KALENTERIIN
*/
export const saveEvents = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    if (!sessionsTable) throw new Error("Virhe ympäristömuuttjien kanssa");
    // HAETAAN BODYSTÄ TYÖPÄIVÄT
    const body = JSON.parse(event.body as string);
    if (!body) throw new Error("Body eksynyt matkalla");
    const { workDays }: { workDays: WorkDay[] } = body;
    const { calendarId } = body;
    // HAETAAN TULLEET COOKIET
    const cookies = event.cookies;
    const sessionId = cookies
      ?.find((cookie) => cookie.startsWith("sessionId"))
      ?.slice("sessionId=".length);

    if (!sessionId) throw new Error("SessionId cookie ei matkassa mukana");
    // MUODOSTETAAN YHTEYS TIETOKANTAAN
    const database = createDynamoDBClient();
    const sessionFromDatabase = await database.send(
      new GetCommand({
        TableName: sessionsTable,
        Key: {
          pk: sessionId,
          sk: "ACTIVE_SESSION",
        },
      }),
    );
    if (!sessionFromDatabase.Item)
      throw new Error("Sessionia ei löytynyt tietokannasta");
    const tokens = sessionFromDatabase.Item.tokens;
    if (!tokens) throw new Error("Tokenit kateissa");
    // LUODAAN YHTEYS GOOGLEEN
    const oauth2Client = createOauth2Client();
    oauth2Client.setCredentials(tokens);
    // LUODAAN YHTEYS CALENDAR-APIIN
    const calendar = google.calendar({
      version: "v3",
      auth: oauth2Client,
    });
    // SUMMARY = TAPAHTUMAN OTSIKKO
    // START.DATETIME = TAPAHTUMAN ALKU
    // END.DATETIME = TAPAHTUMAN LOPPU
    // DESCRIPTION = TAPAHTUMAN TEKSTI
    const formatWorkDay = (start: string, end: string) => {
      const diffMs = new Date(end).getTime() - new Date(start).getTime();
      const totalMinutes = Math.floor(diffMs / 60000);

      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;

      return `${hours}:${String(minutes).padStart(2, "0")}`;
    };
    const results = await Promise.allSettled(
      workDays.map((workDay) => {
        const calendarApiFormat = {
          summary: workDay.drivenLines || "Työvuoro",
          start: {
            dateTime: workDay.start,
            timeZone: "Europe/Helsinki",
          },
          end: {
            dateTime: workDay.end,
            timeZone: "Europe/Helsinki",
          },
          description:
            `Työpäivän pituus ${workDay.start && workDay.end && formatWorkDay(workDay.start, workDay.end)}min\n` +
            `Ruokatauon pituus ${workDay.lunchBreak?.duration && workDay.lunchBreak.duration}min\n\n` +
            workDay.content
              ?.map((line) => line.replace(/\s*\t+\s*/g, " ").trim())
              .join("\n\n"),
        };
        // LÄHETETÄÄN VALMIS GOOGLEEN
        return calendar.events.insert({
          calendarId: calendarId,
          requestBody: calendarApiFormat,
        });
      }),
    );

    return {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        success: true,
      }),
    };
  } catch (error) {
    return {
      statusCode: 404,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        error: error,
      }),
    };
  }
};
