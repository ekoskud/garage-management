import type { IncomingMessage, ServerResponse } from 'node:http'
export declare function createApiHandler(dbPath?: string, getBuild?: () => string): (req: IncomingMessage, res: ServerResponse) => Promise<boolean>
