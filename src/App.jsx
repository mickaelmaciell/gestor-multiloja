import { useEffect, useState } from "react";

/** =========================
 *  Config
 * ========================= */
const N8N_BASE = "https://suporten2.app.n8n.cloud/webhook";
const URLS = {
  LIST_ORDERS: `${N8N_BASE}/api/orders`,
  REGISTER: `${N8N_BASE}/api/stores/register`,
  ACCEPT: `${N8N_BASE}/api/orders/accept`,
};
const POLL_MS = 8000;

/** =========================
 *  Utils
 * ========================= */
async function fetchJSON(url, opts = {}) {
  const res = await fetch(url, {
    method: "GET",
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  const ct = res.headers.get("content-type") || "";
  if (!res.ok) throw new Error(text || `${res.status} ${res.statusText}`);
  if (!text) return null;
  if (ct.includes("application/json")) {
    try {
      return JSON.parse(text);
    } catch {
      throw new Error("Resposta não é JSON válido: " + text);
    }
  }
  return text;
}
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR") : "-");
const isConfirmed = (s) => String(s || "").toUpperCase() === "CONFIRMED";
const getOrderId = (o) =>
  String(o?.order_id ?? o?.id ?? o?.raw?.orderId ?? o?.raw?.id ?? "").trim();
const getMerchantId = (o) => {
  for (const c of [
    o?.merchant_id,
    o?.merchantId,
    o?.store_id,
    o?.storeId,
    o?.raw?.merchant_id,
    o?.raw?.merchantId,
  ]) {
    if (c != null && String(c).trim() !== "") return String(c).trim();
  }
  return "";
};

/** =========================
 *  App
 * ========================= */
export default function App() {
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null); // {title, msg, type}
  const [debug, setDebug] = useState({ resp: null, err: null });

  const [store, setStore] = useState({
    merchant_id: "",
    name: "",
    base_url: "https://integracao.sandbox.cardapioweb.com/api/open_delivery",
    client_id: "",
    client_secret: "",
  });

  // Tema (dark/light)
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  // Toast auto-hide
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  // Poll de pedidos
  useEffect(() => {
    loadOrders();
    const id = setInterval(loadOrders, POLL_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadOrders() {
    setLoadingOrders(true);
    try {
      const data = await fetchJSON(URLS.LIST_ORDERS);
      setOrders(Array.isArray(data) ? data : data?.data ?? []);
      setDebug({ resp: data, err: null });
    } catch (e) {
      setDebug({ resp: null, err: String(e?.message || e) });
      setToast({
        title: "Erro",
        msg: "Falha ao carregar pedidos.",
        type: "error",
      });
    } finally {
      setLoadingOrders(false);
    }
  }

  async function acceptOrder(orderId) {
    if (!orderId) {
      setToast({
        title: "Erro",
        msg: "Pedido sem ID do Open Delivery",
        type: "error",
      });
      return;
    }
    const order = orders.find((o) => getOrderId(o) === orderId);
    const merchantId = getMerchantId(order);
    const payload = merchantId
      ? { order_id: orderId, merchant_id: merchantId }
      : { order_id: orderId };

    try {
      const res = await fetchJSON(URLS.ACCEPT, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res && res.ok === false)
        throw new Error(res?.message || "Falha ao confirmar.");
      setDebug({ resp: res, err: null });
      setToast({
        title: "Sucesso",
        msg: res?.message || `Pedido ${orderId} confirmado!`,
        type: "success",
      });
      await loadOrders();
    } catch (e) {
      setDebug({ resp: null, err: String(e?.message || e) });
      setToast({
        title: "Erro",
        msg: "Falha ao aceitar pedido.",
        type: "error",
      });
    }
  }

  async function submitStore(e) {
    e.preventDefault();
    setSaving(true);
    try {
      for (const [k, v] of Object.entries(store)) {
        if (!v || !String(v).trim()) throw new Error(`Campo obrigatório: ${k}`);
      }
      const data = await fetchJSON(URLS.REGISTER, {
        method: "POST",
        body: JSON.stringify(store),
      });
      setDebug({ resp: data, err: null });
      setToast({
        title: "Sucesso",
        msg: data?.message || "Loja registrada!",
        type: "success",
      });
      setStore((s) => ({ ...s, client_id: "", client_secret: "" })); // limpa sensíveis
    } catch (e) {
      setDebug({ resp: null, err: String(e?.message || e) });
      setToast({
        title: "Erro",
        msg: "Erro ao registrar loja.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 grid place-items-center shadow">
            <svg
              className="w-7 h-7 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
              Gestor Multiloja
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Supabase + n8n + Open Delivery (Cardápio Web)
            </p>
          </div>
        </div>

        <button
          onClick={() => setDark((d) => !d)}
          className="rounded-lg px-3 py-2 bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 transition text-gray-900 dark:text-gray-100"
          title="Alternar tema"
        >
          <span className="hidden dark:inline">🌙</span>
          <span className="inline dark:hidden">☀️</span>
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 pb-12">
        {/* Cadastrar Loja */}
        <section className="rounded-2xl border border-gray-200/70 dark:border-gray-800/70 bg-white/80 dark:bg-gray-900/60 backdrop-blur p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 grid place-items-center">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 6v12m6-6H6"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              Cadastrar nova loja
            </h2>
          </div>

          <form
            onSubmit={submitStore}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                ID do estabelecimento no outro sistema *
              </span>
              <input
                className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                value={store.merchant_id}
                onChange={(e) =>
                  setStore((s) => ({ ...s, merchant_id: e.target.value }))
                }
                placeholder="4000"
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Nome da loja *
              </span>
              <input
                className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                value={store.name}
                onChange={(e) =>
                  setStore((s) => ({ ...s, name: e.target.value }))
                }
                placeholder="NBS BURGUER"
                required
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Base URL *
              </span>
              <input
                type="url"
                className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                value={store.base_url}
                onChange={(e) =>
                  setStore((s) => ({ ...s, base_url: e.target.value }))
                }
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                ID do estabelecimento: *
              </span>
              <input
                className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                value={store.client_id}
                onChange={(e) =>
                  setStore((s) => ({ ...s, client_id: e.target.value }))
                }
                placeholder="c165c173-..."
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Segredo do estabelecimento: *
              </span>
              <input
                type="password"
                className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-gray-100 placeholder-gray-400"
                value={store.client_secret}
                onChange={(e) =>
                  setStore((s) => ({ ...s, client_secret: e.target.value }))
                }
                placeholder="dab066c0-..."
                required
              />
            </label>

            <div className="sm:col-span-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 font-medium text-white shadow hover:from-indigo-700 hover:to-violet-700 transition disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
                    Enviando…
                  </>
                ) : (
                  <>Cadastrar loja</>
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Pedidos */}
        <section className="rounded-2xl border border-gray-200/70 dark:border-gray-800/70 bg-white/80 dark:bg-gray-900/60 backdrop-blur p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 grid place-items-center">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                  />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Gestão de pedidos
              </h2>
            </div>
            <button
              onClick={loadOrders}
              disabled={loadingOrders}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 text-white font-medium hover:from-emerald-600 hover:to-teal-700 transition disabled:opacity-60"
            >
              {loadingOrders && (
                <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              {loadingOrders ? "Atualizando…" : "Atualizar"}
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-800/60">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    ID (OD)
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    Loja
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    Cliente
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    Criado
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500 dark:text-gray-400"
                    >
                      {loadingOrders
                        ? "Carregando pedidos…"
                        : "Nenhum pedido encontrado"}
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => {
                    const id = getOrderId(o);
                    const ok = isConfirmed(o.status);
                    const badge = ok
                      ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                      : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
                    return (
                      <tr
                        key={id || o.id}
                        className="border-t border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40"
                      >
                        <td className="px-4 py-3 font-mono text-gray-900 dark:text-gray-100">
                          {id || "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                          {o.merchant_name ||
                            o.store_name ||
                            o.merchant_id ||
                            "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                          {o.customer_name || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${badge}`}
                          >
                            {o.status || "PLACED"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                          {fmt(o.created_at || o.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => acceptOrder(id)}
                            disabled={ok}
                            title={
                              ok ? "Pedido já confirmado" : "Confirmar pedido"
                            }
                            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                              ok
                                ? "bg-gray-300 text-gray-600 dark:bg-gray-700 dark:text-gray-300 cursor-not-allowed"
                                : "bg-emerald-600 text-white hover:bg-emerald-700"
                            }`}
                          >
                            {ok ? "Confirmado" : "Aceitar"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Debug */}
        <section className="rounded-2xl border border-gray-200/70 dark:border-gray-800/70 bg-white/80 dark:bg-gray-900/60 backdrop-blur p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
            Monitor
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                Última resposta
              </h3>
              <pre className="h-40 overflow-auto rounded-lg bg-gray-900 text-green-400 p-3 text-xs">
                {debug.resp ? JSON.stringify(debug.resp, null, 2) : "--"}
              </pre>
            </div>
            <div className={debug.err ? "block" : "hidden"}>
              <h3 className="text-xs font-semibold text-red-600 dark:text-red-400 mb-1">
                Erro
              </h3>
              <div className="rounded-lg border border-red-300/50 dark:border-red-800/60 bg-red-50/70 dark:bg-red-900/20 p-3 text-sm text-red-700 dark:text-red-300">
                {debug.err}
              </div>
            </div>
          </div>
        </section>

        {/* Endpoints */}
        <section className="text-xs text-gray-600 dark:text-gray-400">
          <div className="font-medium mb-1">Endpoints</div>
          <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-gray-900/60 backdrop-blur p-3 font-mono space-y-1">
            <div>GET {URLS.LIST_ORDERS}</div>
            <div>POST {URLS.REGISTER}</div>
            <div>POST {URLS.ACCEPT}</div>
          </div>
        </section>
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50">
          <div className="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-lg px-4 py-3 flex items-start gap-3">
            <div className="text-xl leading-none">
              {toast.type === "success"
                ? "✅"
                : toast.type === "error"
                ? "⛔"
                : "ℹ"}
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                {toast.title}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {toast.msg}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
