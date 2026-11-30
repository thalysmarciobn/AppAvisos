import { BSON, type Document } from 'bson';

/** Minimal byte stream the client needs; implemented by react-native-tcp-socket in the app and node:tls in tests. */
export type Transport = {
  write: (bytes: Uint8Array) => void;
  close: () => void;
  onData: (cb: (bytes: Uint8Array) => void) => void;
  onClose: (cb: (err?: Error) => void) => void;
};

export type OpenTransport = (host: string, port: number) => Promise<Transport>;

const OP_MSG = 2013;
const HEADER = 16;

export class MongoError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
  }
}

/**
 * One connection speaking the MongoDB wire protocol (OP_MSG only).
 * Requests are matched to replies by id, so concurrent commands are safe.
 */
export class Connection {
  private nextId = 1;
  private buffer = new Uint8Array(0);
  private pending = new Map<number, { resolve: (d: Document) => void; reject: (e: Error) => void }>();
  closed = false;

  constructor(
    private transport: Transport,
    readonly address: string,
  ) {
    transport.onData((bytes) => this.receive(bytes));
    transport.onClose((err) => this.fail(err ?? new MongoError('Conexão encerrada')));
  }

  static async open(openTransport: OpenTransport, address: string): Promise<Connection> {
    const [host, port] = address.split(':');
    return new Connection(await openTransport(host, Number(port) || 27017), address);
  }

  command(db: string, cmd: Document, timeoutMs = 15_000): Promise<Document> {
    if (this.closed) return Promise.reject(new MongoError('Conexão encerrada'));
    const body = BSON.serialize({ ...cmd, $db: db });
    const id = this.nextId++;
    const msg = new Uint8Array(HEADER + 4 + 1 + body.length);
    const view = new DataView(msg.buffer);
    view.setInt32(0, msg.length, true);
    view.setInt32(4, id, true);
    view.setInt32(8, 0, true);
    view.setInt32(12, OP_MSG, true);
    view.setUint32(16, 0, true); // flagBits
    msg[20] = 0; // section kind 0: body
    msg.set(body, 21);

    return new Promise<Document>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new MongoError('Tempo esgotado falando com o servidor'));
        this.close();
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (doc) => {
          clearTimeout(timer);
          if (doc.ok === 1) resolve(doc);
          else
            reject(new MongoError(String(doc.errmsg ?? 'Erro no servidor'), doc.code as number | undefined));
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.transport.write(msg);
    });
  }

  close() {
    if (this.closed) return;
    this.transport.close();
    this.fail(new MongoError('Conexão encerrada'));
  }

  private fail(err: Error) {
    this.closed = true;
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
  }

  private receive(bytes: Uint8Array) {
    const merged = new Uint8Array(this.buffer.length + bytes.length);
    merged.set(this.buffer);
    merged.set(bytes, this.buffer.length);
    this.buffer = merged;

    while (this.buffer.length >= HEADER) {
      const view = new DataView(this.buffer.buffer, this.buffer.byteOffset, this.buffer.byteLength);
      const length = view.getInt32(0, true);
      if (this.buffer.length < length) return;
      const responseTo = view.getInt32(8, true);
      const opCode = view.getInt32(12, true);
      const frame = this.buffer.subarray(0, length);
      this.buffer = this.buffer.slice(length);

      const waiter = this.pending.get(responseTo);
      if (!waiter) continue;
      this.pending.delete(responseTo);
      if (opCode !== OP_MSG || frame[20] !== 0) {
        waiter.reject(new MongoError(`Resposta inesperada (opCode ${opCode})`));
        continue;
      }
      waiter.resolve(BSON.deserialize(frame.subarray(21), { promoteLongs: true, promoteBuffers: false }));
    }
  }
}
