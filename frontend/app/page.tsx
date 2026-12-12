import { verifySessionIsActive } from "@/api/Session";
import { Container } from "./components/Container";
import { getGoogleCalendars } from "@/api/Calendar";
import { connection } from "next/server";
export const instant = false;
export default async function Home() {
  await connection();
  // TARKISTETAAN ONKO SESSIO AKTIIVINEN ALUSSA
  const isLoggedIn = await verifySessionIsActive();
  const calendars = isLoggedIn ? await getGoogleCalendars() : [];
  return (
    <>
      <Container isLoggedIn={isLoggedIn} calendars={calendars} />
    </>
  );
}
