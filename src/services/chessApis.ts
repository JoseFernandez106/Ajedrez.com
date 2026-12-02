import type {
  ExternalPlatform,
  ExternalPlayerProfile,
  ImportedGameSummary,
} from '../types/analysis';

function extractCountryCode(countryUrlOrCode?: string | null): string | null {
  if (!countryUrlOrCode) return null;
  const trimmed = countryUrlOrCode.trim();
  if (trimmed.includes('/')) {
    const seg = trimmed.split('/').filter(Boolean).pop();
    return seg ? seg.toUpperCase() : null;
  }
  return trimmed.toUpperCase();
}

export async function fetchChessComPlayerAndGames(
  rawUsername: string
): Promise<{ profile: ExternalPlayerProfile; games: ImportedGameSummary[] }> {
  const username = rawUsername.trim().toLowerCase();
  if (!username) throw new Error('Ingresa un nombre de usuario.');

  const headers = { Accept: 'application/json' };
  const [profileRes, statsRes, archivesRes] = await Promise.all([
    fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}`, { headers }),
    fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}/stats`, { headers }),
    fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`, {
      headers,
    }),
  ]);

  if (profileRes.status === 404) {
    throw new Error(`No se encontró al jugador "${rawUsername}" en Chess.com.`);
  }
  if (!profileRes.ok) {
    throw new Error('Error al consultar el perfil en Chess.com.');
  }

  const profileJson = await profileRes.json();
  const statsJson = statsRes.ok ? await statsRes.json() : {};
  const archivesJson = archivesRes.ok ? await archivesRes.json() : { archives: [] };

  const profile: ExternalPlayerProfile = {
    platform: 'chesscom',
    username: profileJson.username ?? username,
    displayName: profileJson.name || profileJson.username || username,
    avatarUrl: profileJson.avatar ?? null,
    title: profileJson.title ?? null,
    country: extractCountryCode(profileJson.country),
    ratings: {
      bullet: statsJson.chess_bullet?.last?.rating ?? null,
      blitz: statsJson.chess_blitz?.last?.rating ?? null,
      rapid: statsJson.chess_rapid?.last?.rating ?? null,
      classical: statsJson.chess_daily?.last?.rating ?? null,
    },
  };

  const archives: string[] = Array.isArray(archivesJson.archives) ? archivesJson.archives : [];
  let games: ImportedGameSummary[] = [];

  if (archives.length > 0) {
    const latestArchiveUrl = archives[archives.length - 1];
    const monthRes = await fetch(latestArchiveUrl, { headers });
    if (monthRes.ok) {
      const monthJson = await monthRes.json();
      const rawGames = Array.isArray(monthJson.games) ? monthJson.games : [];

      games = rawGames
        .slice(-25)
        .reverse()
        .filter((g: { pgn?: string; rules?: string }) => Boolean(g.pgn) && (!g.rules || g.rules === 'chess'))
        .map((g: {
          url?: string;
          uuid?: string;
          pgn: string;
          time_class?: string;
          end_time?: number;
          white?: { username?: string; rating?: number; result?: string };
          black?: { username?: string; rating?: number; result?: string };
        }, idx: number): ImportedGameSummary => {
          const wName = g.white?.username ?? 'Blancas';
          const bName = g.black?.username ?? 'Negras';
          const isWhite = wName.toLowerCase() === username;
          const wRes = g.white?.result ?? '';
          const bRes = g.black?.result ?? '';

          let result: '1-0' | '0-1' | '1/2-1/2' = '1/2-1/2';
          if (wRes === 'win') result = '1-0';
          else if (bRes === 'win') result = '0-1';

          let userOutcome: 'win' | 'loss' | 'draw' = 'draw';
          if ((isWhite && result === '1-0') || (!isWhite && result === '0-1')) {
            userOutcome = 'win';
          } else if (result !== '1/2-1/2') {
            userOutcome = 'loss';
          }

          const dateIso = g.end_time
            ? new Date(g.end_time * 1000).toLocaleDateString('es-ES', {
                day: '2-digit',
                month: 'short',
              })
            : 'Reciente';

          return {
            id: g.uuid ?? g.url ?? `cc-${idx}-${g.end_time ?? idx}`,
            platform: 'chesscom',
            whiteName: wName,
            whiteRating: g.white?.rating ?? null,
            blackName: bName,
            blackRating: g.black?.rating ?? null,
            result,
            userColor: isWhite ? 'w' : 'b',
            userOutcome,
            speed: g.time_class ? g.time_class.charAt(0).toUpperCase() + g.time_class.slice(1) : 'Estándar',
            playedAt: dateIso,
            pgn: g.pgn,
          };
        });
    }
  }

  return { profile, games };
}

export async function fetchLichessPlayerAndGames(
  rawUsername: string
): Promise<{ profile: ExternalPlayerProfile; games: ImportedGameSummary[] }> {
  const username = rawUsername.trim();
  if (!username) throw new Error('Ingresa un nombre de usuario.');

  const [userRes, gamesRes] = await Promise.all([
    fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`, {
      headers: { Accept: 'application/json' },
    }),
    fetch(
      `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=20&pgnInJson=true`,
      {
        headers: { Accept: 'application/x-ndjson' },
      }
    ),
  ]);

  if (userRes.status === 404) {
    throw new Error(`No se encontró al jugador "${rawUsername}" en Lichess.org.`);
  }
  if (!userRes.ok) {
    throw new Error('Error al consultar el perfil en Lichess.org.');
  }

  const userJson = await userRes.json();

  const profile: ExternalPlayerProfile = {
    platform: 'lichess',
    username: userJson.username ?? username,
    displayName: userJson.username ?? username,
    avatarUrl: null,
    title: userJson.title ?? null,
    country: extractCountryCode(userJson.profile?.country ?? userJson.profile?.flag),
    ratings: {
      bullet: userJson.perfs?.bullet?.rating ?? null,
      blitz: userJson.perfs?.blitz?.rating ?? null,
      rapid: userJson.perfs?.rapid?.rating ?? null,
      classical: userJson.perfs?.classical?.rating ?? null,
    },
  };

  const games: ImportedGameSummary[] = [];
  if (gamesRes.ok) {
    const ndjsonText = await gamesRes.text();
    const lines = ndjsonText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      try {
        const g = JSON.parse(line);
        if (!g.pgn || (g.variant && g.variant !== 'standard')) continue;

        const wName = g.players?.white?.user?.name ?? 'Anónimo';
        const bName = g.players?.black?.user?.name ?? 'Anónimo';
        const isWhite = wName.toLowerCase() === profile.username.toLowerCase();

        let result: '1-0' | '0-1' | '1/2-1/2' = '1/2-1/2';
        if (g.winner === 'white') result = '1-0';
        else if (g.winner === 'black') result = '0-1';

        let userOutcome: 'win' | 'loss' | 'draw' = 'draw';
        if ((isWhite && result === '1-0') || (!isWhite && result === '0-1')) {
          userOutcome = 'win';
        } else if (result !== '1/2-1/2') {
          userOutcome = 'loss';
        }

        const dateIso = g.createdAt
          ? new Date(g.createdAt).toLocaleDateString('es-ES', {
              day: '2-digit',
              month: 'short',
            })
          : 'Reciente';

        games.push({
          id: g.id ?? `li-${games.length}`,
          platform: 'lichess',
          whiteName: wName,
          whiteRating: g.players?.white?.rating ?? null,
          blackName: bName,
          blackRating: g.players?.black?.rating ?? null,
          result,
          userColor: isWhite ? 'w' : 'b',
          userOutcome,
          speed: g.speed ? String(g.speed).charAt(0).toUpperCase() + String(g.speed).slice(1) : 'Estándar',
          playedAt: dateIso,
          pgn: g.pgn,
        });
      } catch {
        // Skip malformed ndjson line
      }
    }
  }

  return { profile, games };
}

export async function fetchExternalPlayerGames(
  platform: ExternalPlatform,
  username: string
): Promise<{ profile: ExternalPlayerProfile; games: ImportedGameSummary[] }> {
  return platform === 'chesscom'
    ? fetchChessComPlayerAndGames(username)
    : fetchLichessPlayerAndGames(username);
}
