import TcpSocket from 'react-native-tcp-socket';

import type { OpenTransport } from './connection';

/** TLS transport backed by react-native-tcp-socket; certificates are checked against the Android trust store. */
export const openTlsTransport: OpenTransport = (host, port) =>
  new Promise((resolve, reject) => {
    const socket = TcpSocket.connectTLS({ host, port }, () => {
      socket.off('error', reject);
      resolve({
        write: (bytes) => socket.write(bytes),
        close: () => socket.destroy(),
        onData: (cb) => socket.on('data', (data) => cb(typeof data === 'string' ? new TextEncoder().encode(data) : data)),
        onClose: (cb) => {
          socket.on('error', (err) => cb(err));
          socket.on('close', () => cb());
        },
      });
    });
    socket.once('error', reject);
  });
