import { google } from "googleapis";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URL } =
  process.env;

/** LUODAAN GOOGLEN OAUTH2CLIENT */
export const createOauth2Client = () => {
  // VARMISTETAAN YMPÄRISTÖMUUTTUJAT
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URL) {
    throw new Error("Virhe ympäristömuuttujien kansssa");
  }
  // LUODAAN OAUTH2CLIENT
  return new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URL,
  );
};

/** LUODAAN DYNAMODB CLIENT */
export const createDynamoDBClient = () => {
  const dynamoDbClient = new DynamoDBClient({}); // LUODAAN UUSI DYNAMODBCLIENT
  return DynamoDBDocumentClient.from(dynamoDbClient);
};
