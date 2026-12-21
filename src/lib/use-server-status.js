import { useEffect, useState } from 'react';

const api = window.carrot;

// Pings every saved server now and once a minute while the page is open.
export function useServerStatus(servers, nonce = 0) {
  const [status, setStatus] = useState({});
  const key = servers.map(server => server.id + server.address).join('|') + '#' + nonce;
  useEffect(() => {
    let alive = true;
    const pingAll = () => servers.forEach(server => {
      setStatus(current => ({ ...current, [server.id]: { ...current[server.id], loading: true } }));
      api.pingServer(server.address).then(result => {
        if (alive) setStatus(current => ({ ...current, [server.id]: result }));
      });
    });
    pingAll();
    const timer = setInterval(pingAll, 60000);
    return () => { alive = false; clearInterval(timer); };
  }, [key]);
  return status;
}
