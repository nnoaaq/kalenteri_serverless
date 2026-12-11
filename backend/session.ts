import { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { createDynamoDBClient } from "./createClients";
import { GetCommand } from "@aws-sdk/lib-dynamodb";

const { sessionsTable } = process.env;
/** 
TARKISTETAAN ONKO COOKIESSA TULLUT SESSION_ID AKTIIVINEN
@returns 200 JOS ON, 401 JOS EI OLE
*/
export const verifySession = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  try {
    // VARMENNETAAN ETTÄ YMPÄRISTÖMUUTTUJAT ON OLEMASSA
    if (!sessionsTable) throw new Error("Virhe ympäristömuuttujien kanssa");
    // HAETAAN LÄHETETYT COOKIET
    const cookies = event.cookies;
    if (!cookies) throw new Error("Keksejä ei tullut perille");
    const sessionId = cookies
      .find((cookie) => cookie.startsWith("sessionId"))
      ?.slice("sessionId=".length);
    if (!sessionId) throw new Error("SessionId ei ollut mukana evästeissä");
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
      throw new Error("Tietokannasta ei löytynyt sessionia");
    if (sessionFromDatabase.Item?.expiresAt <= Date.now() / 1000)
      throw new Error("Session on vanhentunut");
    return {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ok: true,
      }),
    };
  } catch (error) {
    return {
      statusCode: 401,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ok: false,
      }),
    };
  }
};
