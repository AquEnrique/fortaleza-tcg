// The tournament as the backend sends it (types generated from its contract, see core/api).
import type { Schemas } from '../api/client';

export type Player = Schemas['Player'];
export type Tournament = Schemas['Tournament'];
export type TournamentView = Schemas['TournamentView'];
export type DisplayPairing = Schemas['DisplayPairing'];

// null when the player had no match in that round. The contract can't express nullable
// items inside a list, so it's added here.
export type RoundResult = Schemas['RoundResult'] | null;
export type StandingsPlayer = Omit<Schemas['StandingsPlayer'], 'roundResults'> & { roundResults: RoundResult[] };

// A pairing being put together by hand; a bye has { id: 'bye', name: 'BYE' } as player2.
export type ManualPairing = Pick<DisplayPairing, 'player1' | 'player2'>;
