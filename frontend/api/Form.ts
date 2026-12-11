"use server";
import { PDFParse } from "pdf-parse";
import { saveToGoogleCalendar } from "./Calendar";
type ReadyDay = {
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
type FormState = {
  error?: string;
  success?: boolean;
  workDays?: ReadyDay[];
} | null;

export const handleFormSubmit = async (
  state: FormState,
  formData: FormData,
): Promise<FormState> => {
  try {
    const pdf = formData.get("pdf") as File | null;
    const calendarId = formData.get("calendar") as string | null;
    console.log(pdf);
    // TEHDÄÄN TARKISTUKSIA
    if (!pdf || pdf.size === 0) throw new Error("Pdf-tiedosto vaaditaan");
    if (!calendarId) throw new Error("Kalenterin valinta vaaditaan");
    if (pdf.type !== "application/pdf")
      throw new Error("Pdf-tiedosto vaaditaan");
    if (pdf.size >= 55555) throw new Error("Pdf-tiedosto on liian suuri");

    // ALOITETAAN PDF-PARSINTA
    const parser = new PDFParse({ data: await pdf.arrayBuffer() });
    // PALAUTETTAVAT TYÖPÄIVÄT KÄYTTÖLIITTYMÄLLE
    let readyDays = [];
    // SISÄLTÖ SIVUITTAIN
    const pdfTextPages = await parser.getText();
    // KAIKKI TEKSTI
    const pdfText = pdfTextPages.text;
    // ETSITÄÄIN PÄIVÄMÄÄRIÄ MUODOSSA 11.12.2026 TAI 1.2.2026
    const foundDays = [...pdfText.matchAll(/\d{1,2}\.\d{1,2}\.\d{4}/g)]
      .map((match, index, allMatches) => {
        // PILKOTAAN OSUMAT OMIKSI PALASIKSI
        const startIndex = match.index; // NYKYISEN OSUMAN ALUN SIJANTI TEKSISSÄ
        const endIndex =
          allMatches[index + 1]?.index ??
          pdfText.lastIndexOf("TYÖPÄIVÄN SISÄLTÖ"); // SEURAAVAN OSUMAN ALKU TAI VIIMEISIN "TYÖPÄIVÄN SISÄLTÖ"
        const textContent = pdfText.slice(startIndex, endIndex);
        const identifier =
          textContent.match(/([A-ZÅÄÖ]{3}-[A-Z0-9]{1,3}|[A-ZÅÄÖ]{3,5})/)?.[0] ??
          null;
        const rowsWithTimes = textContent
          .replace(/(\d{2}:\d{2}\s-\s\d{2}:\d{2})/g, "\n$1")
          .split("\n")
          .filter((line) => /^\d{2}:\d{2}\s-\s\d{2}:\d{2}/.test(line));
        return {
          day: match[0], // OSUMA (11.12.2026)
          identifier: identifier,
          content: rowsWithTimes,
        };
      })
      .filter((foundDay) => foundDay.identifier);
    if (foundDays.length == 0) throw new Error("Työpäiviä ei löytynyt.");
    // KÄSITELLÄÄN YKSITTÄINEN LÖYTYNYT PÄIVÄ
    for (let foundDay of foundDays) {
      // LUODAAN JOKAISELLE TYÖPÄIVÄLLE JSON
      const readyDay: ReadyDay = {
        day: foundDay.day,
        identifier: foundDay.identifier,
        start: null,
        end: null,
        content: null,
        lunchBreak: null,
        duration: null,
        drivenLines: null,
      };
      function convertTimeToMinutes(time: string) {
        // hh:mm muodossa kaikki
        const [hours, minutes] = time.split(":").map(Number);
        return hours * 60 + minutes;
      }
      function convertMinutesToUTC(dateStr: string, timeMinutes: number) {
        const [day, month, year] = dateStr.split(".").map(Number);

        // Luodaan Date-olio aloituspäivän klo 00:00 kohdalle
        // Huom: JS-kuukaudet ovat 0-indexed (0 = tammikuu, 7 = elokuu)
        const dateObj = new Date(year, month - 1, day, 0, 0, 0);

        // Lisätään minuutit suoraan Date-olioon.
        // Jos timeMinutes > 1440 (24h), JS siirtää päivämäärää automaattisesti eteenpäin!
        dateObj.setMinutes(timeMinutes);

        // Muotoillaan paikalliseen muotoon (YYYY-MM-DDTHH:mm:ss)
        const yyyy = dateObj.getFullYear();
        const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
        const dd = String(dateObj.getDate()).padStart(2, "0");
        const hh = String(dateObj.getHours()).padStart(2, "0");
        const min = String(dateObj.getMinutes()).padStart(2, "0");

        return `${yyyy}-${mm}-${dd}T${hh}:${min}:00`;
      }
      const toMinutes = (time: string): number => {
        const [hours, minutes] = time.split(":").map(Number);
        return hours * 60 + minutes;
      };

      const getDurationMinutes = (start: string, end: string): number => {
        const startMin = toMinutes(start);
        const endMin = toMinutes(end);
        return endMin >= startMin
          ? endMin - startMin
          : 1440 - startMin + endMin;
      };
      if (foundDay.content.length > 0) {
        // PÄIVÄSSÄ RIVEJÄ, JOTKA ALKAA KELLONAJALLA
        // HAETAAN ENSIMMÄINEN JA VIIMEINEN KELLONAIKA
        const dayStart = foundDay.content[0]?.match(/^\d{2}:\d{2}/)?.[0]; // ENSIMMÄISEN RIVIN ENSIMMÄINEN AIKA
        const dayEnd = foundDay.content
          .at(-1)
          ?.match(/^\d{2}:\d{2}\s*-\s*(\d{2}:\d{2})/)?.[1]; // VIIMEISEN RIVIN VIIMEINENAIKA
        // TALLENNETAAN "LÖYDÖKSET"
        readyDay.start =
          convertMinutesToUTC(
            foundDay.day,
            convertTimeToMinutes(dayStart as string),
          ) ?? null;
        readyDay.end =
          convertMinutesToUTC(
            foundDay.day,
            convertTimeToMinutes(dayEnd as string),
          ) ?? null;
        readyDay.duration =
          dayStart && dayEnd ? getDurationMinutes(dayStart, dayEnd) : 0;
        readyDay.content = foundDay.content.map((line) => {
          // RUOKATAUON ETSIMINEN
          const lunchMatch = line.match(
            /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2}).*\bruokatauko\b/i,
          );
          if (lunchMatch) {
            const lunchStart = lunchMatch[1];
            const lunchEnd = lunchMatch[2];
            const durationMinutes =
              lunchStart && lunchEnd
                ? getDurationMinutes(lunchStart, lunchEnd)
                : 0;
            readyDay.lunchBreak = {
              start: lunchStart,
              end: lunchEnd,
              duration: durationMinutes,
            };
          }

          return line
            .replace(/(.*)(Siirtymä kävellen).*/, "$1 [$2]")
            .replace(
              /(.*)(Aloitusaika ja siirtyminen muulla autolla).*/,
              "$1 [Siirtyminen pikku-autolla]",
            )
            .replace(/(.*)(Aloitusaika).*/, "$1 [$2]")
            .replace(/(.*)(Ptau muunnettu työajaksi).*/, "$1 [$2]")
            .replace(/(.*)(Lopetusaika).*/, "$1 [$2]")
            .replace(
              /(.*)(Siirtymän odotus \(p\)).*/,
              "$1 [Siirtymä odotus (p)]",
            )
            .replace(/(.*)(Siirtymän odotus).*/, "$1 [$2]")
            .replace(/(.*)(Ruokatauko).*/, "$1 [$2]")
            .replace(/(.*)(Varallaoloaika).*/, "$1 [$2]")
            .replace(/(.*)(Koulutus).*/, "$1 [$2]")
            .replace(/(.*)(Auto varikolle).*/, "$1 [$2]")
            .replace(/(.*)(Auto varikolta).*/, "$1 [$2]")
            .replace(/(.*)(Siirtymä matkustajana).*/, "$1 [$2]")
            .replace(
              /(.*)(Siirtyminen muulla autolla).*/,
              "$1 [Siirtyminen pikku-autolla]",
            )
            .replace(/(.*)(Matkustus vuorolla \d{3}).*/, "$1 [$2]")
            .replace(/CAR\s\d{3}\s/, "")
            .replace(/(.*)(\d{3})(.*)(?!.*\d{3})/, "$1[Vuoro : $2]$3")
            .replace(/(.*)(Linja-ajoa).*/, "$1 [$2]");
        });
      }
      // POIMITAAN UNIIKIT LINJAT
      if (readyDay.content) {
        const foundLines = readyDay.content.flatMap(
          (row) =>
            row.match(/(?<!:|\[.*|d)[345679]\d{1,2}?[ANVBK]?(?!\d)/g) ?? [],
        );
        readyDay.drivenLines = [...new Set(foundLines)].join(" | ");
      }

      readyDays.push(readyDay);
    }
    // PÄIVÄT KÄSITELTY
    await saveToGoogleCalendar(readyDays, calendarId);
    return { success: true, workDays: readyDays };
  } catch (error: any) {
    if (error instanceof Error) {
      return {
        error: error.message,
      };
    }
    return {
      error: "tuntematon virhe",
    };
  }
};
