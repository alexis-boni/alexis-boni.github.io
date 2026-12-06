import http from 'node:http';
import { randomBytes } from 'node:crypto';

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
if (!clientId || !clientSecret) {
    console.error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.');
    process.exit(1);
}

const port = 8888;
const redirectUri = `http://127.0.0.1:${port}/callback`;
const state = randomBytes(16).toString('hex');
const scopes = 'user-read-currently-playing';

const authUrl = new URL('https://accounts.spotify.com/authorize');
authUrl.searchParams.set('client_id', clientId);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('redirect_uri', redirectUri);
authUrl.searchParams.set('scope', scopes);
authUrl.searchParams.set('state', state);

console.log(`1. Add this redirect URI in the Spotify dashboard: ${redirectUri}`);
console.log(`2. Open this URL and approve:\n\n${authUrl}\n`);

let timeout;

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', redirectUri);
    if (url.pathname !== '/callback') {
        res.writeHead(404);
        res.end();
        return;
    }

    if (url.searchParams.get('state') !== state) {
        res.end('state mismatch');
        return;
    }

    const code = url.searchParams.get('code');
    if (!code) {
        res.end('missing code');
        return;
    }

    try {
        const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
            method: 'POST',
            headers: {
                Authorization: `Basic ${basic}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                code,
                redirect_uri: redirectUri,
            }),
        });
        const json = await tokenRes.json();

        if (!tokenRes.ok) {
            res.end('token exchange failed, check the terminal');
            console.error(json);
            return;
        }

        res.end('Done. The refresh token is in your terminal.');
        console.log(`\nSPOTIFY_REFRESH_TOKEN=${json.refresh_token}\n`);
        if (timeout) clearTimeout(timeout);
        server.close();
    } catch (error) {
        res.end('token exchange failed, check the terminal');
        console.error(error);
    }
});

server.listen(port, '127.0.0.1');

const shutdown = (message) => {
    console.error(message);
    server.close(() => process.exit(0));
};

timeout = setTimeout(() => shutdown('Timed out waiting for Spotify approval.'), 5 * 60_000);

process.on('SIGINT', () => {
    if (timeout) clearTimeout(timeout);
    shutdown('Cancelled.');
});
