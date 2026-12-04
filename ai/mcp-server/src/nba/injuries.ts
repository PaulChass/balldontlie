/**
 * Port of the PHP `StatsManager::injury`.
 *
 * Source: ESPN's public NBA injuries feed (JSON). It is more reliable than the
 * previous Rotowire table — it does not come back empty when injuries are known
 * — and it groups players by team, so one request covers the whole league. The
 * feed identifies teams by ESPN's own stable team id (no tricode in the
 * payload), which we map to the NBA tricode to filter by team.
 */
import { nbaFetchJson } from "./client.js";
import { teamById } from "./teams.js";

// site.web.api (not site.api): site.api answers 403 (Akamai) from datacenter
// IPs like the prod host; site.web.api serves the same JSON without the block.
const ESPN_INJURIES_URL =
  "https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/injuries";

const BROWSER_HEADERS: Record<string, string> = {
  Accept: "application/json, text/plain, */*",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

/** ESPN team id -> NBA tricode (the injuries feed carries no tricode). */
const ESPN_ID_TO_TRICODE: Record<string, string> = {
  "1": "ATL", "2": "BOS", "3": "NOP", "4": "CHI", "5": "CLE",
  "6": "DAL", "7": "DEN", "8": "DET", "9": "GSW", "10": "HOU",
  "11": "IND", "12": "LAC", "13": "LAL", "14": "MIA", "15": "MIL",
  "16": "MIN", "17": "BKN", "18": "NYK", "19": "ORL", "20": "PHI",
  "21": "PHX", "22": "POR", "23": "SAC", "24": "SAS", "25": "OKC",
  "26": "UTA", "27": "WAS", "28": "TOR", "29": "MEM", "30": "CHA",
};

interface EspnInjuryEntry {
  status?: string;
  athlete?: { displayName?: string };
  details?: { type?: string };
}

interface EspnTeamGroup {
  id?: string | number;
  injuries?: EspnInjuryEntry[];
}

interface EspnInjuriesResponse {
  injuries?: EspnTeamGroup[];
}

export interface InjuryEntry {
  player: string;
  injury: string;
  status: string;
}

/** Current injury report for one team. */
export async function getInjuries(
  teamId: number,
  signal?: AbortSignal,
): Promise<InjuryEntry[]> {
  const team = teamById(teamId);
  if (!team) throw new Error(`Unknown team id ${teamId}.`);

  const payload = await nbaFetchJson<EspnInjuriesResponse>(
    ESPN_INJURIES_URL,
    "espn.com",
    signal,
    BROWSER_HEADERS,
  );
  if (!payload || !Array.isArray(payload.injuries)) return [];

  const group = payload.injuries.find(
    (g) => g && ESPN_ID_TO_TRICODE[String(g.id)] === team.tricode,
  );
  if (!group || !Array.isArray(group.injuries)) return [];

  return group.injuries
    .map((e) => ({
      player: e.athlete?.displayName ?? "",
      injury: e.details?.type ?? "",
      status: e.status ?? "",
    }))
    .filter((e) => e.player !== "");
}
