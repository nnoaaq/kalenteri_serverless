import { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { createDynamoDBClient, createOauth2Client } from "./createClients";
import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";

const { sessionsTable } = process.env;
/** 
LUO JA PALAUTTAA GOOGLEN KIRJAUTUMISLINKIN
PALAUTTAA "URL":"LINKKI" (200) TAI ERROR:"TAPAHTUNUT VIRHE" (400)
*/
export const createAuthUrl = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    // LUODAAN OAUTH2CLIENT
    const oauth2Client = createOauth2Client();
    // ANNETTAVAT OIKEUDET _SCOPES_
    // https://www.googleapis.com/auth/calendar.events --- View and edit events on all your calendars.
    // https://www.googleapis.com/auth/calendar.calendarlist.readonly --- See the list of Google calendars you're subscribed to.
    const scopes = [
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
    ];
    // LUODAAN KIRJAUTUMISLINKKI
    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: scopes,
    });
    // PALAUTETAAN LUOTU LINKKI JSONISSA
    return {
      statusCode: 200,
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        url: url,
      }),
    };
  } catch (error) {
    return {
      statusCode: 400,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        error: "Tuntematon virhe tapahtunut",
      }),
    };
  }
};

/** CALLBACK GOOGLEN KIRJAUTUMISELLE */
export const handleCallback = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    // VARMENNETAAN TAULUN NIMI YMPÄRISTÖMUUTTUJISTA
    if (!sessionsTable) throw new Error("Virhe ympäristömuuttujien kanssa");
    // QUERY-PARAMETREISTÄ CODE JOKA "VAIHDETAAN" ACCESS_TOKENIKSI
    const { code } = event.queryStringParameters ?? {};
    if (!code) throw new Error("Kriittinen koodi kadonnut matkalla.");
    // LUODAAN DYNAMODBCLIENT
    const database = createDynamoDBClient();
    // LUODAAN OAUTH2CLIENT
    const oauth2Client = createOauth2Client();
    //  SUORITETAAN VAIHTO
    const { tokens } = await oauth2Client.getToken(code);
    // TALLENNETAAN TOKENIT TIETOKANTAAN
    const sessionId = crypto.randomUUID();
    await database.send(
      new PutCommand({
        TableName: sessionsTable,
        Item: {
          pk: `${sessionId}`,
          sk: "ACTIVE_SESSION",
          expiresAt: Math.floor(Date.now() / 1000) + 60 * 55, // 55 min nykyhetkestä, GOOGLEN TOKENI VOIMASSA 1H ELI OTETAAN VARMAN PÄÄLLE
          tokens: tokens,
        },
      }),
    );
    return {
      statusCode: 200,
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sessionId: sessionId,
      }),
    };
  } catch (error) {
    if (error instanceof Error) {
      return {
        statusCode: 400,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          error: error?.message,
        }),
      };
    }
    return {
      statusCode: 500,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        error: "Tuntematon virhe tapahtunut",
      }),
    };
  }
};
