const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API_URL = 'https://api.spotify.com/v1';

let cached = { token: '', expiresAt: 0 };

async function accessToken(env) {
    if (cached.token && Date.now() < cached.expiresAt - 60_000) return cached.token;

    const basic = btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`);
    const res = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: {
            Authorization: `Basic ${basic}`,
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: env.SPOTIFY_REFRESH_TOKEN,
        }),
    });

    if (!res.ok) throw new Error(`Spotify token request failed (${res.status})`);
    const body = await res.json();
    cached = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
    return cached.token;
}

async function spotify(env, path) {
    const token = await accessToken(env);
    return fetch(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
}

export function payload(item, isPlaying, progressMs) {
    return {
        state: isPlaying ? 'playing' : 'paused',
        name: item.name,
        artists: (item.artists ?? []).map((artist) => artist.name).join(', ') || item.show?.name || '',
        url: item.external_urls?.spotify,
        progressMs,
        durationMs: item.duration_ms,
    };
}

export function cors(env, origin = '', cache = 'public, max-age=20') {
    const allowed = (env.ALLOWED_ORIGIN || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);

    return {
        'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] || '*'),
        'Vary': 'Origin',
        'Access-Control-Allow-Methods': 'GET',
        'Access-Control-Allow-Headers': 'Accept',
        'Cache-Control': cache,
    };
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') || '';
        if (request.method === 'OPTIONS') return new Response(null, { headers: cors(env, origin) });
        if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors(env, origin) });

        try {
            const res = await spotify(env, '/me/player/currently-playing');
            if (res.status === 204) {
                return Response.json({ state: 'idle' }, { headers: cors(env, origin) });
            }
            if (!res.ok) throw new Error(`currently-playing (${res.status})`);

            const data = await res.json();
            if (!data?.item) {
                return Response.json({ state: 'idle' }, { headers: cors(env, origin) });
            }

            return Response.json(
                payload(data.item, data.is_playing, data.progress_ms ?? 0),
                { headers: cors(env, origin) },
            );
        } catch {
            return Response.json({ state: 'offline' }, { headers: cors(env, origin, 'no-store') });
        }
    },
};
