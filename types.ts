export type GameMode = 'SOLO' | 'PARTY';

export type ChallengeType = 'TRUTH' | 'DARE';

export interface Player {
  id: string;
  name: string;
  phoneNumber?: string;
  avatar?: string; // Data URL for profile picture
  score: number;
  isAI?: boolean;
}

export interface Challenge {
  text: string;
  type: ChallengeType;
  intensity?: number; // 1-3
}

export type GamePhase = 
  | 'SETUP' 
  | 'PLAYER_SELECTION' // Whose turn is it?
  | 'CHOICE' // Truth or Dare?
  | 'GENERATING' // AI is thinking
  | 'CHALLENGE' // Display the challenge
  | 'AI_TURN'; // AI is playing (in Solo mode)

export interface GameState {
  mode: GameMode;
  players: Player[];
  currentPlayerIndex: number;
  phase: GamePhase;
  currentChallenge: Challenge | null;
  history: string[]; // Keep track to avoid repeats
}