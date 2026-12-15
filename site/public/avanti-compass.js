// Apenas o funil de aquisição. Nunca exporta respostas, query completa ou identificadores de conta.
(() => {
  const host = location.hostname,
    app = host === "app.avantiperformance.com.br";
  if (
    ![
      "avantiperformance.com.br",
      "www.avantiperformance.com.br",
      "bio.avantiperformance.com.br",
      "app.avantiperformance.com.br",
    ].includes(host) ||
    navigator.globalPrivacyControl
  )
    return;
  const project = "avanti",
    endpoint = "https://qr-dinamico.qr-codes.workers.dev/collect";
  const routes = [
    "/",
    "/app",
    "/links",
    "/educacao",
    "/trilha",
    "/welcome",
    "/lp-1",
    "/lp-3",
    "/onboarding",
  ];
  const path = () => location.pathname.replace(/\/$/, "") || "/";
  const eventNames =
    /^(page_view|trilha_etapa_[1-5]|trilha_(envio|gerada|erro|resultado)|ver_planos|onboarding_etapa_[1-9]|onboarding_complete|checkout|paywall|paywall_cta|whatsapp|app_store|google_play|tally_enviado|planos)$/;
  const get = (k) =>
    document.cookie
      .split("; ")
      .find((x) => x.startsWith(k + "="))
      ?.slice(k.length + 1);
  const set = (k, v, age) => {
    document.cookie =
      k +
      "=" +
      v +
      "; Max-Age=" +
      age +
      "; Domain=avantiperformance.com.br; Path=/; Secure; SameSite=Lax";
  };
  const uuid = (x) => /^[0-9a-f-]{36}$/.test(x || "");
  let last = "",
    state,
    queue = [],
    asking = false;
  function init() {
    const q = new URLSearchParams(location.search),
      click = q.get("bc_visit"),
      visitor = get("av_bc_user"),
      visit = get("av_bc_visit");
    const tags = {};
    for (const k of ["source", "medium", "campaign", "content", "term"]) {
      const v = q.get("utm_" + k);
      if (v && /^[\p{L}\d ._-]{1,100}$/u.test(v) && !/[0-9]{8}/.test(v))
        tags[k] = v;
    }
    state = {
      project,
      visitor: uuid(visitor) ? visitor : crypto.randomUUID(),
      visit: uuid(click)
        ? click
        : uuid(visit) && !Object.keys(tags).length
          ? visit
          : crypto.randomUUID(),
      ...tags,
    };
    try {
      const ref = new URL(document.referrer).hostname;
      if (!ref.endsWith("avantiperformance.com.br")) state.ref = ref;
    } catch {}
    set("av_bc_user", state.visitor, 7776000);
    if (click) {
      const u = new URL(location.href);
      u.searchParams.delete("bc_visit");
      history.replaceState(history.state, "", u);
    }
  }
  function send(kind) {
    try {
      if (!eventNames.test(kind)) return;
      const page = path();
      if (kind === "page_view") {
        if (last === page) return;
        last = page;
        if (!routes.includes(page) || (app && page === "/")) return;
      }
      const consent = get("av_bc_ok");
      if (consent === "no") return;
      if (consent !== "yes") {
        if (!routes.includes(page) || (app && page === "/")) return;
        if (kind === "page_view") queue = ["page_view"];
        if (/^trilha_etapa_|^onboarding_etapa_/.test(kind))
          queue = ["page_view", kind];
        if (asking) return;
        asking = true;
        const panel = document.createElement("aside");
        panel.setAttribute("aria-label", "Preferências de métricas");
        panel.style.cssText =
          "position:fixed;z-index:9999;left:12px;bottom:max(12px,env(safe-area-inset-bottom));max-width:min(380px,calc(100vw - 24px));background:#172021;color:white;padding:16px;border-radius:18px;font:14px/1.45 system-ui;box-shadow:0 8px 35px #0003";
        panel.textContent =
          "Podemos usar cookies para medir visitas e etapas de cadastro entre o site e o app da Avanti? As respostas do quiz ficam fora dessas métricas.";
        const bar = document.createElement("div");
        bar.style.cssText = "display:flex;gap:8px;margin-top:12px";
        for (const [label, v] of [
          ["Recusar", "no"],
          ["Aceitar", "yes"],
        ]) {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = label;
          b.style.cssText =
            "flex:1;background:white;color:#172021;border-radius:12px;min-height:44px;font-weight:600";
          b.onclick = () => {
            panel.remove();
            set("av_bc_ok", v, 7776000);
            if (v === "yes" && get("av_bc_ok") === "yes") {
              last = "";
              queue.forEach(send);
            }
          };
          bar.append(b);
        }
        panel.append(bar);
        document.body.append(panel);
        return;
      }
      if (!state || get("av_bc_visit") !== state.visit) init();
      set("av_bc_visit", state.visit, 1800);
      fetch(endpoint, {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        body: JSON.stringify({
          ...state,
          path: routes.includes(page) ? page : "/app",
          kind,
        }),
      }).catch(() => {});
    } catch {
      /* Métricas nunca bloqueiam a navegação. */
    }
  }
  window.addEventListener("avanti:metric", (e) => send(e.detail));
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a) return;
      const kind = {
        "wa.me": "whatsapp",
        "apps.apple.com": "app_store",
        "play.google.com": "google_play",
        "pay.cakto.com.br": "checkout",
      }[a.hostname];
      if (kind) send(kind);
      else if (a.hash === "#planos") send("planos");
    },
    true,
  );
  send("page_view");
})();
