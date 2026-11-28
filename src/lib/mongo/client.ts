import type { Document } from 'bson';

import { Connection, MongoError, type OpenTransport } from './connection';
import { authenticate, type Mechanism } from './scram';

export type ClientOptions = {
  /** Replica set members, "host:port". */
  hosts: string[];
  user: string;
  password: string;
  openTransport: OpenTransport;
  randomBytes: (n: number) => Uint8Array;
};

/**
 * Tiny MongoDB client: finds the primary, authenticates once and keeps one connection open.
 * Enough for a handful of commands per minute from a phone, nothing more.
 */
export class MongoClient {
  private conn: Connection | null = null;
  private connecting: Promise<Connection> | null = null;

  constructor(private options: ClientOptions) {}

  async command(db: string, cmd: Document, timeoutMs?: number): Promise<Document> {
    const conn = await this.connection();
    try {
      return await conn.command(db, cmd, timeoutMs);
    } catch (e) {
      // Primary stepped down or the socket died: reconnect once and retry.
      if (conn.closed || isNotPrimary(e)) {
        this.drop();
        return (await this.connection()).command(db, cmd, timeoutMs);
      }
      throw e;
    }
  }

  /** All documents of a find, following the cursor. */
  async find(db: string, collection: string, filter: Document, extra: Document = {}): Promise<Document[]> {
    const res = await this.command(db, { find: collection, filter, batchSize: 500, ...extra });
    const docs = [...(res.cursor.firstBatch as Document[])];
    let cursorId = res.cursor.id;
    while (cursorId && Number(cursorId) !== 0) {
      const more = await this.command(db, { getMore: cursorId, collection, batchSize: 500 });
      docs.push(...(more.cursor.nextBatch as Document[]));
      cursorId = more.cursor.id;
    }
    return docs;
  }

  close() {
    this.drop();
  }

  private drop() {
    this.conn?.close();
    this.conn = null;
  }

  private connection(): Promise<Connection> {
    if (this.conn && !this.conn.closed) return Promise.resolve(this.conn);
    this.connecting ??= this.connect().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  private async connect(): Promise<Connection> {
    const { hosts, openTransport, user, password, randomBytes } = this.options;
    let lastError: unknown = new MongoError('Nenhum servidor disponível');

    for (const host of hosts) {
      let conn: Connection | null = null;
      try {
        conn = await Connection.open(openTransport, host);
        // saslSupportedMechs tells which SCRAM variants this user has credentials for.
        const helloCmd = { hello: 1, saslSupportedMechs: `admin.${user}` };
        let hello = await conn.command('admin', helloCmd);
        if (!hello.isWritablePrimary) {
          conn.close();
          conn = null;
          if (typeof hello.primary !== 'string') continue;
          conn = await Connection.open(openTransport, hello.primary);
          hello = await conn.command('admin', helloCmd);
        }
        const mechs = (hello.saslSupportedMechs as string[] | undefined) ?? [];
        const mechanism: Mechanism =
          mechs.includes('SCRAM-SHA-256') || !mechs.includes('SCRAM-SHA-1') ? 'SCRAM-SHA-256' : 'SCRAM-SHA-1';
        await authenticate(conn, user, password, randomBytes, mechanism);
        this.conn = conn;
        return conn;
      } catch (e) {
        conn?.close();
        lastError = e;
      }
    }
    throw lastError;
  }
}

function isNotPrimary(e: unknown) {
  // NotWritablePrimary, NotPrimaryNoSecondaryOk, InterruptedDueToReplStateChange, PrimarySteppedDown
  return e instanceof MongoError && [10107, 13435, 11602, 189].includes(e.code ?? 0);
}
