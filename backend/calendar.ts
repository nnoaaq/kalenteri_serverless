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
  day?: string; // PÄIVÄMÄÄRÄ
  summary?: string; // TL:DR (AJETUT LINJAT)
  description?: string; // "PÄIVÄOHJELMA"
  identifier?: string; // VUOROTUNNISTE
  details?: {
    start?: number; // VUORON ALKU UNIX-AIKALEIMANA
    end?: number; // VUORON LOPPU UNIX-AIKALEIMANA
    lunchBreak?: {
      start?: number; // RUOKATAUON ALKU UNIX-AIKALEIMANA
      end?: number; // RUOKATAUON LOPPU UNIX-AIKALEIMANA
    };
  };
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
    if (!calendarId) throw new Error("Kalenterin tunnniste kadonnut matkalla");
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
    const results = await Promise.allSettled(
      workDays.map((workDay) => {
        if (!workDay.details?.start || !workDay.details?.end)
          throw new Error("Vuoron aloitusaikaja lopetusaika puuttuu.");
        const calendarApiFormat = {
          summary: workDay.summary,
          start: {
            dateTime: new Date(workDay.details?.start * 1000).toISOString(),
            timeZone: "Europe/Helsinki",
          },
          end: {
            dateTime: new Date(workDay.details?.end * 1000).toISOString(),
            timeZone: "Europe/Helsinki",
          },
          description: workDay.description,
        };
        // LÄHETETÄÄN VALMIS GOOGLEEN
        return calendar.events.insert({
          calendarId: calendarId,
          requestBody: calendarApiFormat,
        });
      }),
    );
    console.log(results);
    return {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        success: true,
        results: results,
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
