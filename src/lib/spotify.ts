export type SpotifyState = 'playing' | 'paused' | 'idle' | 'offline';

export interface SpotifyNowPlaying {
    state: SpotifyState;
    name?: string;
    artists?: string;
    url?: string;
    progressMs?: number;
    durationMs?: number;
}

export function formatTime(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function barParts(pct: number, width = 10): { fill: string; empty: string; filled: number } {
    const filled = Math.round(Math.min(1, Math.max(0, pct)) * width);
    return { fill: '▬'.repeat(filled), empty: '▭'.repeat(width - filled), filled };
}

export function progressAt(
    progressMs: number,
    receivedAt: number,
    durationMs: number,
    paused: boolean,
    now = Date.now(),
): number {
    if (durationMs <= 0) return 0;
    const elapsed = paused ? 0 : Math.max(0, now - receivedAt);
    return Math.min(durationMs, Math.max(0, progressMs + elapsed));
}
