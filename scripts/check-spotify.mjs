import assert from 'node:assert/strict';
import { barParts, formatTime, progressAt } from '../src/lib/spotify.ts';
import { cors, payload } from '../worker/spotify.js';

// times are m:ss, seconds padded, minutes not
assert.equal(formatTime(0), '0:00');
assert.equal(formatTime(117_000), '1:57');
assert.equal(formatTime(258_000), '4:18');
assert.equal(formatTime(-5_000), '0:00');

// the bar clamps and fills exactly `width` cells
assert.deepEqual(barParts(0, 10), { fill: '', empty: '▭▭▭▭▭▭▭▭▭▭', filled: 0 });
assert.equal(barParts(0.46, 10).filled, 5);
assert.equal(barParts(1, 10).filled, 10);
assert.equal(barParts(2, 10).filled, 10, 'over 100% clamps to full');
assert.equal(barParts(-1, 10).filled, 0, 'under 0% clamps to empty');

// progress advances while playing, freezes while paused, and never passes the duration
assert.equal(progressAt(1_000, 0, 10_000, false, 4_000), 5_000);
assert.equal(progressAt(1_000, 0, 10_000, true, 4_000), 1_000);
assert.equal(progressAt(9_000, 0, 10_000, false, 5_000), 10_000);
assert.equal(progressAt(1_000, 0, 0, false, 5_000), 0);

// the worker maps a track and drops fields the page never shows
assert.deepEqual(
    payload(
        {
            name: 'Song',
            artists: [{ name: 'A' }, { name: 'B' }],
            duration_ms: 1_000,
            external_urls: { spotify: 'https://open.spotify.com/track/x' },
        },
        true,
        250,
    ),
    {
        state: 'playing',
        name: 'Song',
        artists: 'A, B',
        url: 'https://open.spotify.com/track/x',
        progressMs: 250,
        durationMs: 1_000,
    },
);

// a podcast episode has no artists, so the show name is the fallback
assert.equal(
    payload({ name: 'Episode', show: { name: 'Show' }, duration_ms: 2_000 }, false, 0).artists,
    'Show',
);
assert.equal(payload({ name: 'Episode', duration_ms: 2_000 }, true, 0).artists, '');

// CORS echoes an allowed origin, falls back for strangers, and keeps the cache per origin
const env = { ALLOWED_ORIGIN: 'https://site.test,http://localhost:4321' };
assert.equal(cors(env, 'http://localhost:4321')['Access-Control-Allow-Origin'], 'http://localhost:4321');
assert.equal(cors(env, 'https://other.test')['Access-Control-Allow-Origin'], 'https://site.test');
assert.equal(cors(env, 'http://localhost:4321').Vary, 'Origin');

console.log('spotify checks passed');
