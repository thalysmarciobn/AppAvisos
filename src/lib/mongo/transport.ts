import TcpSocket from 'react-native-tcp-socket';

import type { OpenTransport } from './connection';

const CONNECT_TIMEOUT_MS = 15_000;

/** TLS transport backed by react-native-tcp-socket; certificates are checked against the Android trust store. */
export const openTlsTransport: OpenTransport = (host, port) =>
  new Promise((resolve, reject) => {
    const onConnectError = (err: Error) => {
      clearTimeout(timer);
      reject(err);
    };
    // A dead network can leave a connect hanging forever; give up so the caller retries.
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`Tempo esgotado conectando a ${host}`));
    }, CONNECT_TIMEOUT_MS);
    const socket = TcpSocket.connectTLS({ host, port }, () => {
      clearTimeout(timer);
      socket.off('error', onConnectError);
      resolve({
        write: (bytes) => socket.write(bytes),
        close: () => socket.destroy(),
        onData: (cb) =>
          socket.on('data', (data) => cb(typeof data === 'string' ? new TextEncoder().encode(data) : data)),
        onClose: (cb) => {
          socket.on('error', (err) => cb(err));
          socket.on('close', () => cb());
        },
      });
    });
    socket.once('error', onConnectError);
  });
