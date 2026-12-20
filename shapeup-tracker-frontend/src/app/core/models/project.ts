export interface Project {
  id: number;
  name: string;
  appetiteWeeks: number;
  pitch: Pitch;
  createdAt: string;
  updatedAt: string;
  /** The signed-in user's role in this project. */
  role: ProjectRole;
  pitchStatus: PitchStatus;
}

/**
 * Where the pitch is in the Shape Up lifecycle. The backend decides which moves are allowed (409 otherwise);
 * PITCH_MOVES mirrors it so the UI only offers those. Keep in sync with PitchStatus.java.
 */
export type PitchStatus = 'SHAPING' | 'PITCHED' | 'BET' | 'SHIPPED' | 'SHELVED';

const PITCH_STATUS_INFO: Record<PitchStatus, { label: string; description: string; tone: string }> = {
  SHAPING: { label: 'Shaping', description: 'The idea is being written', tone: 'border-line text-ink-2' },
  PITCHED: { label: 'Pitched', description: 'Waiting for the betting table', tone: 'border-amber-500/50 text-amber-400' },
  BET: { label: 'Bet', description: 'The team is building it', tone: 'border-accent/50 text-accent' },
  SHIPPED: { label: 'Shipped', description: 'Built and released', tone: 'border-emerald-500/50 text-emerald-400' },
  SHELVED: { label: 'Shelved', description: 'Not bet on for now; it can be shaped again', tone: 'border-line text-ink-3' },
};

export function pitchStatusInfo(status: PitchStatus) {
  return PITCH_STATUS_INFO[status];
}

export interface PitchMove {
  to: PitchStatus;
  /** The button text, e.g. "Bet on it". */
  action: string;
  /** Betting, shelving and shipping decide where the team's time goes: owners only. */
  ownerOnly: boolean;
}

const PITCH_MOVES: Record<PitchStatus, readonly PitchMove[]> = {
  SHAPING: [{ to: 'PITCHED', action: 'Pitch it', ownerOnly: false }],
  PITCHED: [
    { to: 'BET', action: 'Bet on it', ownerOnly: true },
    { to: 'SHELVED', action: 'Shelve', ownerOnly: true },
    { to: 'SHAPING', action: 'Back to shaping', ownerOnly: false },
  ],
  BET: [{ to: 'SHIPPED', action: 'Mark as shipped', ownerOnly: true }],
  SHIPPED: [],
  SHELVED: [{ to: 'SHAPING', action: 'Shape again', ownerOnly: false }],
};

/** The moves this role may make from the given state. */
export function pitchMoves(status: PitchStatus, role: ProjectRole | null | undefined): readonly PitchMove[] {
  return PITCH_MOVES[status].filter((move) => (move.ownerOnly ? canManage(role) : canEdit(role)));
}

/**
 * A person's role in one project. The backend enforces it (403 otherwise); the UI only uses it to hide what the
 * user cannot do. Keep in sync with ProjectRole.java.
 */
export type ProjectRole = 'OWNER' | 'EDITOR' | 'VIEWER';

export const ROLES: readonly { value: ProjectRole; label: string; description: string }[] = [
  { value: 'OWNER', label: 'Owner', description: 'Everything, including members and deleting the project' },
  { value: 'EDITOR', label: 'Editor', description: 'Changes the pitch, use cases, tasks and ADRs' },
  { value: 'VIEWER', label: 'Viewer', description: 'Reads and exports' },
];

export function roleLabel(role: ProjectRole): string {
  return ROLES.find((r) => r.value === role)?.label ?? role;
}

/** Unknown (still loading) counts as "no", so controls never flash for a viewer. */
export function canEdit(role: ProjectRole | null | undefined): boolean {
  return role === 'OWNER' || role === 'EDITOR';
}

export function canManage(role: ProjectRole | null | undefined): boolean {
  return role === 'OWNER';
}

/** The Shape Up pitch, apart from the appetite. An empty text means "not written yet". */
export interface Pitch {
  problem: string;
  solution: string;
  rabbitHoles: string;
  noGos: string;
}

export const PITCH_PARTS: readonly { key: keyof Pitch; label: string; hint: string }[] = [
  { key: 'problem', label: 'Problem', hint: 'What happens today, and who is affected?' },
  { key: 'solution', label: 'Solution', hint: 'What are the main elements, without detailed design?' },
  { key: 'rabbitHoles', label: 'Rabbit holes', hint: 'What could eat the appetite, and how do we avoid it?' },
  { key: 'noGos', label: 'No-gos', hint: 'What is deliberately left out?' },
];

export const PITCH_TEXT_MAX = 10_000;

export function writtenParts(pitch: Pitch): number {
  return PITCH_PARTS.filter((part) => pitch[part.key].trim()).length;
}

/** Only a pitch with every part written can be pitched. */
export function isPitchComplete(pitch: Pitch): boolean {
  return writtenParts(pitch) === PITCH_PARTS.length;
}

/** What the API accepts when creating or replacing a project. */
export interface ProjectInput {
  name: string;
  appetiteWeeks: number;
}

/** Limits stated in the backend contract (openapi.yaml). */
export const PROJECT_LIMITS = { nameMax: 100, appetiteMin: 1, appetiteMax: 52, appetiteDefault: 6 } as const;
