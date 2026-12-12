/** MUODOSTETAAN UNIX-AIKALEIMA
 @param date:string dd.mm.yyyy
 @param time:string hh:mm
 @returns number - UNIX-AIKALEIMA
*/
export const createUnixTimeStamp = (date: string, time: string) => {
  // PILKOTAAN JOKAINEN OMAKSI NUMEROKSI
  const [day, month, year] = date.split(".").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  // LUODAAN UTC-AIKAVYÖHYKKEELLÄ OLEVA DATEOBJEKTI
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const utcDateObj = new Date(utcMs);

  // LUODAAN SUOMEN AIKAVYÖHYKKEELLÄ OLEVA DATEOBJEKTI
  const finnishDateObj = new Date(
    utcDateObj.toLocaleString("en-US", { timeZone: "Europe/Helsinki" }),
  );
  const utcCheckDate = new Date(
    utcDateObj.toLocaleString("en-US", { timeZone: "UTC" }),
  );
  const offsetMs = finnishDateObj.getTime() - utcCheckDate.getTime();

  // VÄHENNETÄÄN AIKAVYÖHYKKEIDEN ERO
  return Math.floor((utcMs - offsetMs) / 1000);
};

/** MUODOSTETAAN MERKKIJONO HH:MM ANNETUSTA UNIX-AIKALEIMASTA
 @param timeStamp: number UNIX-AIKALEIMA
 @returns string HH.MM
 */
export const formatUnixTime = (timestamp: number) => {
  // LUODAAN DATE-OBJEKTI
  const dateObj = new Date(timestamp * 1000);
  return dateObj.toLocaleTimeString("fi-FI", {
    hour: "numeric",
    minute: "numeric",
    timeZone: "Europe/Helsinki",
  });
};

/** LASKETAAN AIKA-ERO KAHDEN UNIX-AIKALEIMAN VÄLILLÄ
 @param start:number UNIX-AIKALEIMA
 @param end:number UNIX-AIKALEIMA
 @returns string - HH:MM
 */
export const formatUnixTimeDifference = (start: number, end: number) => {
  const differenceInMinutes = Math.floor((end - start) / 60);
  const hours = Math.floor(differenceInMinutes / 60);
  const minutes = differenceInMinutes % 60;
  return `${hours}:${minutes} h`;
};
