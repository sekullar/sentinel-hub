import React, { useEffect, useRef } from 'react';
import './ecosystem/style.css';
import markup from './ecosystem/markup.html?raw';
import script from './ecosystem/script.js?raw';

// Ekosistem sayfası: onaylanan tasarım Hub'ın kendi sayfasının içinde (iframe ve Shadow DOM yok) çalışır.
// Prototip stilleri .eco altına kapsanmıştır, Hub'ın stilleri de .eco'nun içine girmez (styles.css @scope).
// Hub'ın gerçek verisi (kurulu uygulamalar, çalışan köprüler) ona akar; düğmeler Hub'ın işlevlerini çağırır.
const factory = new Function('root', 'hub', 'realDoc', script);

export default function Dashboard({ ctl, apps, version }) {
  const el = useRef(null);
  const api = useRef(null);
  const live = useRef({});
  live.current = { ctl, apps, version };
  const bridges = useRef([]);
  const liveData = useRef({ running: {} });
  const game = useRef(null);
  const refresh = useRef(() => {});
  const push = () => {
    if (api.current) api.current.update({ installed: live.current.ctl.installed, bridges: bridges.current, version: live.current.version, live: liveData.current, game: game.current });
  };

  useEffect(() => {
    const host = el.current;
    host.innerHTML = markup;
    const facade = {
      getElementById: (id) => host.querySelector('#' + id),
      querySelector: (q) => host.querySelector(q),
      querySelectorAll: (q) => host.querySelectorAll(q),
      host,
    };
    const action = (d) => {
      const { ctl: c, apps: a } = live.current;
      if (d.type === 'game') window.hub.toggleGame();
      else if (d.type === 'launch' && c.installed[d.id]) c.launch(d.id);
      else if (d.type === 'install') {
        const app = a.find((x) => x.id === d.id);
        if (app) (app.license === 'required' || app.ollama ? c.askInstall(app) : c.install(app.id));
      }
    };
    api.current = factory(facade, {
      onAction: action,
      live: () => bridges.current,
      sentinel: (p, body) => window.hub.liveSentinel(p, body).catch((e) => ({ ok: false, error: String(e) })),
      refresh: () => refresh.current(),
      rpc: (id, ch, args) => window.hub.bridgeRpc(id, ch, args).catch((e) => ({ ok: false, error: String(e) })),
    }, document);
    push();
    let off = false;
    const poll = () => window.hub.bridges().then((b) => {
      if (off) return;
      bridges.current = b.map((x) => (x.appId === 'spotlight' ? 'spotlight-clone' : x.appId));
      push();
    }).catch(() => {});
    poll();
    const probe = () => window.hub.liveProbe().then((r) => { if (!off) { liveData.current = r; push(); } }).catch(() => {});
    refresh.current = probe;
    probe();
    window.hub.getGame().then((g) => { if (!off) { game.current = g.status; push(); } }).catch(() => {});
    const offGame = window.hub.onGame((s) => { game.current = s; push(); });
    const i = setInterval(() => { if (document.hidden) return; poll(); probe(); }, 2500); // gizli pencerede sorgulama (tasklist) yok
    return () => { off = true; clearInterval(i); if (typeof offGame === 'function') offGame(); if (api.current) api.current.destroy(); api.current = null; host.innerHTML = ''; };
  }, []);

  useEffect(push, [ctl.installed, version]);

  return <div className="eco-host"><div ref={el} className="eco" /></div>;
}
