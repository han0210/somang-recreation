// Types for the generated bundle game-server.js (built by `npm run build:edge`).
// Kept minimal on purpose: the bundled code is covered by the Vitest suite in src/server.
export function handleHttpRequest(req: Request, deps: unknown): Promise<Response>;
export function handleJoinHttpRequest(req: Request, deps: unknown): Promise<Response>;
export function createSupabaseRepository(client: unknown): unknown;
export function createSupabaseJoinRepository(client: unknown): unknown;
export function resolveAdminKey(getEnv: (name: string) => string | undefined): string;
export function createSupabaseAuth(client: unknown): {
  getUserId(accessToken: string): Promise<string | null>;
  isOperator(userId: string): Promise<boolean>;
};
