import { jsxDEV as _jsxDEV, Fragment as _Fragment } from "react/jsx-dev-runtime";
/* Booth Goals — one shared screen used by The Crooked Acorn, Hen House and Timber & Twine.
   The same file is copied into all three repos, so the layout is identical everywhere.
   Usage: React.createElement(window.BoothGoals, { app: "ca" | "hh" | "tt" })
     ca = The Crooked Acorn: shows every product; Jen's and Alison's counters both work.
     hh = Hen House (Jen):   hides Alison-only products; only Jen's counter works.
     tt = Timber & Twine (Alison): hides Jen-only products; only Alison's counter works.
   Data: product list and Jen's counts live in Hen House's DB (KV hhc_ca_goals, hhc_ca_goal_counts);
   Alison's counts live in Timber & Twine's DB (/goal-counts). */
(function () {
  const {
    useState,
    useEffect,
    useCallback
  } = React;
  const HH = "https://hen-house-proxy.jengrovdahl.workers.dev";
  const TT = "https://timber-twine-proxy.jengrovdahl.workers.dev";
  const GK = "hhc_ca_goals",
    JK = "hhc_ca_goal_counts";
  const DEFAULT = {
    events: [{
      id: "mcff-2027",
      name: "Mower County Free Fair (MCFF)",
      items: []
    }]
  };
  async function getJSON(url, opt) {
    const r = await fetch(url, opt);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }
  const kvGet = async k => (await getJSON(`${HH}/kv?key=${k}`)).data;
  const kvPut = (k, data) => getJSON(`${HH}/kv?key=${k}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      data
    })
  });
  const LS = {
    get(k, d) {
      try {
        const v = localStorage.getItem("bg_" + k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem("bg_" + k, JSON.stringify(v));
      } catch (e) {}
    }
  };
  const money = n => "$" + (+n || 0).toFixed(2);
  const rid = () => Math.random().toString(36).slice(2, 8);
  const slug = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || rid();
  const key = (e, i, s) => `${e}|${i}|${s}`;
  // A size with no price of its own uses its product's price.
  const rows = i => i.sizes && i.sizes.length ? i.sizes.map(s => ({
    ...s,
    price: +s.price || +i.price || 0
  })) : [{
    id: "_",
    label: "",
    goal: +i.goal || 0,
    price: +i.price || 0,
    whole: true
  }];
  const ownerOf = i => i.owner === "jen" || i.owner === "alison" ? i.owner : "joint";
  const OWNER_LABEL = {
    joint: "Joint",
    jen: "Jen only",
    alison: "Alison only"
  };
  const int0 = v => Math.max(0, Math.floor(+v || 0));
  const cents = v => Math.max(0, Math.round((+v || 0) * 100) / 100);
  const SORTS = [["added", "Order added"], ["az", "A–Z"], ["za", "Z–A"], ["left", "Most left to make"], ["sizes", "Sizes last"]];
  const CSS = `
.bgz{--ink:#2a241e;--mut:#7a6a52;--line:#e5dccb;--cream:#f7f1e6;--card:#fff;--wal:#5a3e2b;--jen:#2d5c1a;--ali:#b8677e;--joint:#b9a17e;--red:#a33;
  font-family:inherit;color:var(--ink);padding:16px;box-sizing:border-box;flex:1;overflow:auto;width:100%}
.bgz *{box-sizing:border-box}
.bgz h2{margin:0 0 10px;font-size:22px}
.bgz .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.bgz input,.bgz select,.bgz textarea{font:inherit;font-size:14px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink)}
.bgz .btn{font:inherit;font-size:13px;font-weight:700;padding:7px 12px;border-radius:8px;border:1px solid var(--wal);background:#fff;color:var(--wal);cursor:pointer}
.bgz .btn.pri{background:var(--wal);color:#fff}
.bgz .btn:disabled{opacity:.45;cursor:default}
.bgz .lnk{font:inherit;background:none;border:none;color:var(--mut);text-decoration:underline;cursor:pointer;font-size:13px;padding:2px 4px}
.bgz .search{flex:1;min-width:200px}
.bgz .hint{color:var(--mut);font-size:13px;margin:0 0 10px}
.bgz .err{color:var(--red);font-size:13px;margin:0 0 10px}
.bgz .sum{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:12px}
.bgz .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.bgz .cards>div{background:var(--cream);border-radius:10px;padding:10px 12px}
.bgz .cards span{display:block;font-size:12px;color:var(--mut)}
.bgz .cards b{display:block;font-size:22px}
.bgz .cards small{display:block;font-size:12px;color:var(--mut)}
.bgz .tbl{overflow-x:auto}
.bgz table{width:100%;border-collapse:collapse;font-size:14px;margin-top:10px}
.bgz th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:var(--mut);padding:4px 6px;border-bottom:1.5px solid var(--line);white-space:nowrap}
.bgz td{padding:5px 6px;border-bottom:1px solid var(--line)}
.bgz tr.done td{color:var(--jen)}
.bgz tfoot td{font-weight:800;border-top:1.5px solid var(--line);border-bottom:none}
.bgz .sort{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px;font-size:13px;color:var(--mut)}
.bgz .sort button{font:inherit;font-size:12px;padding:5px 10px;border-radius:16px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}
.bgz .sort button.on{background:var(--wal);border-color:var(--wal);color:#fff}
.bgz .cat{font-weight:800;font-size:17px;margin:14px 0 8px}
.bgz .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.bgz .wide{grid-column:1/-1;background:var(--card);border:2px solid var(--wal);border-radius:12px;padding:12px 14px}
.bgz .tile{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--joint);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.bgz .tile.jen{border-top-color:var(--jen)} .bgz .tile.alison{border-top-color:var(--ali)}
.bgz .th{display:flex;align-items:flex-start;gap:4px}
.bgz .th>div{flex:1}
.bgz .th b{display:block;font-size:15px;line-height:1.25}
.bgz .own{display:inline-block;margin-top:3px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;background:#f1ebdf;color:var(--mut)}
.bgz .own.jen{background:#e6efdf;color:var(--jen)} .bgz .own.alison{background:#f6e4ea;color:#9b4a63}
.bgz .ico{width:30px;height:30px;flex:none;border:1px solid var(--line);background:#fff;border-radius:8px;cursor:pointer;font-size:14px;padding:0}
.bgz .row{border-top:1px dashed var(--line);padding-top:6px}
.bgz .row.first{border-top:none;padding-top:0}
.bgz .size{font-weight:700;font-size:13px;margin-bottom:2px}
.bgz .nums{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;align-items:end}
.bgz .nums label,.bgz .nums div{display:flex;flex-direction:column;font-size:10px;text-transform:uppercase;letter-spacing:.03em;color:var(--mut)}
.bgz .nums input{width:100%;padding:4px 6px;font-size:15px;font-weight:700}
.bgz .nums b{font-size:17px;color:var(--ink);line-height:30px;text-transform:none}
.bgz .nums .ok b{color:var(--jen)}
.bgz .prog{height:6px;background:#efe7d8;border-radius:4px;overflow:hidden;margin-top:6px}
.bgz .prog div{height:100%;background:var(--wal)}
.bgz .cnt{display:flex;align-items:center;gap:6px;margin-top:5px}
.bgz .cnt span{flex:1;font-size:13px;color:var(--mut)}
.bgz .cnt button{width:30px;height:30px;padding:0;border-radius:8px;border:1.5px solid var(--wal);background:#fff;color:var(--wal);font-size:17px;font-weight:800;cursor:pointer}
.bgz .cnt button:disabled{border-color:var(--line);color:#c9bda8;cursor:default}
.bgz .cnt b{min-width:24px;text-align:center;font-size:16px}
.bgz .val{font-size:11px;color:var(--mut);margin-top:2px}
.bgz .note{font:inherit;background:none;border:none;text-align:left;font-size:12px;color:var(--mut);cursor:pointer;padding:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bgz textarea.notes{width:100%;font-size:13px}
.bgz .swap{display:flex;flex-wrap:wrap;gap:4px;border-top:1px solid var(--line);padding-top:6px}
.bgz .swap button{font:inherit;font-size:11px;padding:4px 8px;border-radius:7px;border:1px solid var(--line);background:#fff;color:var(--wal);cursor:pointer}
.bgz .form .line{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.bgz .form label{display:flex;gap:6px;align-items:center;color:var(--mut);font-size:13px}
.bgz .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;z-index:9999}
@media (max-width:640px){.bgz .cards{grid-template-columns:1fr}}
`;
  function Note({
    value,
    onSave
  }) {
    const [open, setOpen] = useState(false);
    if (!open) return /*#__PURE__*/_jsxDEV("button", {
      className: "note",
      onClick: () => setOpen(true),
      children: value ? `📝 ${value}` : "📝 Add note"
    }, void 0, false);
    return /*#__PURE__*/_jsxDEV("textarea", {
      className: "notes",
      autoFocus: true,
      defaultValue: value,
      rows: 3,
      placeholder: "Notes (pattern, colors, who's making what…)",
      onBlur: e => {
        const v = e.target.value.trim();
        setOpen(false);
        if (v !== value) onSave(v);
      }
    }, void 0, false);
  }
  function Summary({
    ev,
    items,
    jen,
    ali
  }) {
    const lines = [];
    items.forEach(i => rows(i).forEach(s => {
      const k = key(ev.id, i.id, s.id),
        j = jen[k] || 0,
        a = ali[k] || 0;
      lines.push({
        k,
        name: i.name + (s.whole ? "" : ` – ${s.label}`),
        owner: ownerOf(i),
        goal: +s.goal || 0,
        made: j + a,
        j,
        a,
        price: +s.price || 0
      });
    }));
    if (!lines.length) return null;
    const sum = f => lines.reduce((t, x) => t + f(x), 0);
    const T = {
      goal: sum(x => x.goal),
      made: sum(x => x.made),
      plan: sum(x => x.goal * x.price),
      val: sum(x => x.made * x.price),
      a: sum(x => x.a),
      j: sum(x => x.j),
      aVal: sum(x => x.a * x.price),
      jVal: sum(x => x.j * x.price)
    };
    return /*#__PURE__*/_jsxDEV("div", {
      className: "sum",
      children: [/*#__PURE__*/_jsxDEV("div", {
        className: "cards",
        children: [["Alison", T.aVal, `${T.a} made`], ["Jen", T.jVal, `${T.j} made`], ["Total made", T.val, `${T.made} of ${T.goal} goal · ${money(T.plan)} planned`]].map(([l, v, s]) => /*#__PURE__*/_jsxDEV("div", {
          children: [/*#__PURE__*/_jsxDEV("span", {
            children: l
          }, void 0, false), /*#__PURE__*/_jsxDEV("b", {
            children: money(v)
          }, void 0, false), /*#__PURE__*/_jsxDEV("small", {
            children: s
          }, void 0, false)]
        }, l, true))
      }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
        className: "tbl",
        children: /*#__PURE__*/_jsxDEV("table", {
          children: [/*#__PURE__*/_jsxDEV("thead", {
            children: /*#__PURE__*/_jsxDEV("tr", {
              children: ["Product", "Owner", "Goal", "Made", "Left", "Price", "Planned value", "Made value"].map(h => /*#__PURE__*/_jsxDEV("th", {
                children: h
              }, h, false))
            }, void 0, false)
          }, void 0, false), /*#__PURE__*/_jsxDEV("tbody", {
            children: lines.map(l => /*#__PURE__*/_jsxDEV("tr", {
              className: l.goal && l.made >= l.goal ? "done" : "",
              children: [/*#__PURE__*/_jsxDEV("td", {
                children: l.name
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: OWNER_LABEL[l.owner]
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.goal || "—"
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.made
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.goal ? l.made >= l.goal ? "✓" : l.goal - l.made : "—"
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.price ? money(l.price) : "—"
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.price && l.goal ? money(l.goal * l.price) : "—"
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: l.price && l.made ? money(l.made * l.price) : "—"
              }, void 0, false)]
            }, l.k, true))
          }, void 0, false), /*#__PURE__*/_jsxDEV("tfoot", {
            children: /*#__PURE__*/_jsxDEV("tr", {
              children: [/*#__PURE__*/_jsxDEV("td", {
                children: "Total"
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {}, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: T.goal
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: T.made
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: Math.max(0, T.goal - T.made)
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {}, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: money(T.plan)
              }, void 0, false), /*#__PURE__*/_jsxDEV("td", {
                children: money(T.val)
              }, void 0, false)]
            }, void 0, true)
          }, void 0, false)]
        }, void 0, true)
      }, void 0, false)]
    }, void 0, true);
  }
  function BoothGoals({
    app
  }) {
    const canJen = app !== "tt",
      canAli = app !== "hh";
    const hide = app === "hh" ? "alison" : app === "tt" ? "jen" : null;
    const [goals, setGoals] = useState(() => LS.get("goals", null));
    const [jen, setJen] = useState(() => LS.get("jen", {}));
    const [ali, setAli] = useState(() => LS.get("ali", {}));
    const [loaded, setLoaded] = useState(false);
    const [evId, setEvId] = useState(() => LS.get("ev_" + app, null));
    const [err, setErr] = useState("");
    const [msg, setMsg] = useState("");
    const [newEv, setNewEv] = useState(null);
    const [q, setQ] = useState("");
    const [sortBy, setSortBy] = useState(() => LS.get("sort_" + app, "added"));
    const [ed, setEd] = useState(null);
    const toast = m => {
      setMsg(m);
      clearTimeout(toast.t);
      toast.t = setTimeout(() => setMsg(""), 3000);
    };
    const load = useCallback(async () => {
      const bad = [];
      try {
        const g = await kvGet(GK);
        const v = g && g.events ? g : DEFAULT;
        setGoals(v);
        LS.set("goals", v);
        setLoaded(true);
      } catch (e) {
        bad.push("the product list");
      }
      try {
        const c = (await kvGet(JK)) || {};
        setJen(c);
        LS.set("jen", c);
      } catch (e) {
        bad.push("Jen's counts");
      }
      try {
        const c = (await getJSON(`${TT}/goal-counts`)).counts || {};
        setAli(c);
        LS.set("ali", c);
      } catch (e) {
        bad.push("Alison's counts");
      }
      setErr(bad.length ? `Couldn't load ${bad.join(", ")}. Showing the last copy on this device.` : "");
    }, []);
    useEffect(() => {
      load();
      const t = setInterval(load, 60000);
      return () => clearInterval(t);
    }, [load]);
    const g = goals || DEFAULT;
    const ev = g.events.find(e => e.id === evId) || g.events[0];
    const pickEv = id => {
      setEvId(id);
      LS.set("ev_" + app, id);
    };

    // Re-read the shared list right before every save, so an edit made in another app isn't lost.
    async function saveAll(fn) {
      if (!loaded) {
        toast("Still loading the saved list. Try again in a moment.");
        return false;
      }
      try {
        const cur = await kvGet(GK);
        const base = cur && cur.events ? cur : g;
        const next = fn(base);
        await kvPut(GK, next);
        setGoals(next);
        LS.set("goals", next);
        return true;
      } catch (e) {
        toast("Couldn't save. Check signal and try again.");
        return false;
      }
    }
    const saveEv = fn => saveAll(b => ({
      ...b,
      events: b.events.map(e => e.id === ev.id ? fn(e) : e)
    }));
    const updItem = (id, fn) => saveEv(e => ({
      ...e,
      items: e.items.map(i => i.id === id ? fn(i) : i)
    }));
    async function bump(who, k, v) {
      v = int0(v);
      if (who === "jen") {
        setJen(p => ({
          ...p,
          [k]: v
        }));
        try {
          const cur = (await kvGet(JK)) || {};
          cur[k] = v;
          await kvPut(JK, cur);
          LS.set("jen", cur);
        } catch (e) {
          toast("Couldn't save Jen's count. Try again.");
          load();
        }
      } else {
        setAli(p => ({
          ...p,
          [k]: v
        }));
        try {
          await getJSON(`${TT}/goal-counts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              key: k,
              count: v
            })
          });
        } catch (e) {
          toast("Couldn't save Alison's count. Try again.");
          load();
        }
      }
    }
    async function addEvent() {
      const name = (newEv || "").trim();
      if (!name) return;
      const id = slug(name) + "-" + rid().slice(0, 4);
      setNewEv(null);
      if (await saveAll(b => ({
        ...b,
        events: [...b.events, {
          id,
          name,
          items: []
        }]
      }))) pickEv(id);
    }
    const style = /*#__PURE__*/_jsxDEV("style", {
      children: CSS
    }, void 0, false);
    if (!ev) return /*#__PURE__*/_jsxDEV("div", {
      className: "bgz",
      children: [style, /*#__PURE__*/_jsxDEV("p", {
        className: "hint",
        children: "No events yet."
      }, void 0, false)]
    }, void 0, true);
    const items = ev.items.filter(i => ownerOf(i) !== hide);
    const qq = q.trim().toLowerCase();
    const shown = !qq ? items : items.filter(i => [i.name, i.category, i.notes, OWNER_LABEL[ownerOf(i)], ...(i.sizes || []).map(s => s.label)].join(" ").toLowerCase().includes(qq));
    const leftOf = i => rows(i).reduce((t, s) => {
      const k = key(ev.id, i.id, s.id);
      return t + Math.max(0, (+s.goal || 0) - (jen[k] || 0) - (ali[k] || 0));
    }, 0);
    const sorted = [...shown];
    if (sortBy === "az") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "za") sorted.sort((a, b) => b.name.localeCompare(a.name));
    if (sortBy === "left") sorted.sort((a, b) => leftOf(b) - leftOf(a));
    if (sortBy === "sizes") sorted.sort((a, b) => ((a.sizes || []).length > 0) - ((b.sizes || []).length > 0));
    const cats = [...new Set(sorted.map(i => i.category || "Other"))];
    const editForm = () => {
      const e = ed,
        hasSizes = e.sizes.length > 0;
      const setSz = (n, patch) => setEd({
        ...e,
        sizes: e.sizes.map((z, m) => m === n ? {
          ...z,
          ...patch
        } : z)
      });
      const save = () => {
        const {
          isNew,
          ...it
        } = e;
        const item = {
          ...it,
          name: e.name.trim(),
          category: e.category.trim() || "Other",
          sizes: e.sizes.map(s => ({
            ...s,
            label: s.label.trim()
          }))
        };
        setEd(null);
        saveEv(x => ({
          ...x,
          items: isNew ? [...x.items, item] : x.items.map(i => i.id === item.id ? item : i)
        }));
      };
      return /*#__PURE__*/_jsxDEV("div", {
        className: "form",
        children: [e.isNew && /*#__PURE__*/_jsxDEV("div", {
          style: {
            fontWeight: 800,
            marginBottom: 8
          },
          children: "New product"
        }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
          className: "line",
          children: [/*#__PURE__*/_jsxDEV("input", {
            autoFocus: e.isNew,
            value: e.name,
            onChange: v => setEd({
              ...e,
              name: v.target.value
            }),
            placeholder: "Product name",
            style: {
              flex: 1,
              minWidth: 160
            }
          }, void 0, false), /*#__PURE__*/_jsxDEV("input", {
            value: e.category,
            onChange: v => setEd({
              ...e,
              category: v.target.value
            }),
            placeholder: "Type, e.g. Crochet",
            style: {
              width: 150
            }
          }, void 0, false), /*#__PURE__*/_jsxDEV("select", {
            value: ownerOf(e),
            onChange: v => setEd({
              ...e,
              owner: v.target.value
            }),
            children: [/*#__PURE__*/_jsxDEV("option", {
              value: "joint",
              children: "Joint (both of us)"
            }, void 0, false), /*#__PURE__*/_jsxDEV("option", {
              value: "jen",
              children: "Jen only"
            }, void 0, false), /*#__PURE__*/_jsxDEV("option", {
              value: "alison",
              children: "Alison only"
            }, void 0, false)]
          }, void 0, true), !hasSizes && /*#__PURE__*/_jsxDEV("label", {
            children: ["Total goal", /*#__PURE__*/_jsxDEV("input", {
              type: "number",
              min: "0",
              value: e.goal || "",
              placeholder: "0",
              style: {
                width: 80
              },
              onChange: v => setEd({
                ...e,
                goal: int0(v.target.value)
              })
            }, void 0, false)]
          }, void 0, true), !hasSizes && /*#__PURE__*/_jsxDEV("label", {
            children: ["Price $", /*#__PURE__*/_jsxDEV("input", {
              type: "number",
              min: "0",
              step: "0.5",
              value: e.price || "",
              placeholder: "0",
              style: {
                width: 80
              },
              onChange: v => setEd({
                ...e,
                price: cents(v.target.value)
              })
            }, void 0, false)]
          }, void 0, true)]
        }, void 0, true), e.sizes.map((s, n) => /*#__PURE__*/_jsxDEV("div", {
          className: "line",
          children: [/*#__PURE__*/_jsxDEV("input", {
            value: s.label,
            onChange: v => setSz(n, {
              label: v.target.value
            }),
            placeholder: "Size name",
            style: {
              width: 150
            }
          }, void 0, false), /*#__PURE__*/_jsxDEV("label", {
            children: ["Goal", /*#__PURE__*/_jsxDEV("input", {
              type: "number",
              min: "0",
              value: s.goal || "",
              placeholder: "0",
              style: {
                width: 80
              },
              onChange: v => setSz(n, {
                goal: int0(v.target.value)
              })
            }, void 0, false)]
          }, void 0, true), /*#__PURE__*/_jsxDEV("label", {
            children: ["Price $", /*#__PURE__*/_jsxDEV("input", {
              type: "number",
              min: "0",
              step: "0.5",
              value: s.price || "",
              placeholder: "0",
              style: {
                width: 80
              },
              onChange: v => setSz(n, {
                price: cents(v.target.value)
              })
            }, void 0, false)]
          }, void 0, true), /*#__PURE__*/_jsxDEV("button", {
            className: "lnk",
            disabled: n === 0,
            onClick: () => {
              const a = [...e.sizes];
              [a[n - 1], a[n]] = [a[n], a[n - 1]];
              setEd({
                ...e,
                sizes: a
              });
            },
            children: "↑"
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "lnk",
            disabled: n === e.sizes.length - 1,
            onClick: () => {
              const a = [...e.sizes];
              [a[n + 1], a[n]] = [a[n], a[n + 1]];
              setEd({
                ...e,
                sizes: a
              });
            },
            children: "↓"
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "lnk",
            style: {
              color: "var(--red)"
            },
            onClick: () => setEd({
              ...e,
              sizes: e.sizes.filter((z, m) => m !== n)
            }),
            children: "Remove size"
          }, void 0, false)]
        }, s.id, true)), /*#__PURE__*/_jsxDEV("button", {
          className: "lnk",
          onClick: () => setEd({
            ...e,
            sizes: [...e.sizes, {
              id: "size-" + rid(),
              label: "",
              goal: 0
            }]
          }),
          children: hasSizes ? "+ Add size" : "+ Split into sizes (optional)"
        }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
          className: "line",
          style: {
            marginTop: 8,
            marginBottom: 0
          },
          children: [/*#__PURE__*/_jsxDEV("button", {
            className: "btn pri",
            disabled: !e.name.trim() || e.sizes.some(s => !s.label.trim()),
            onClick: save,
            children: "Save"
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "lnk",
            onClick: () => setEd(null),
            children: "Cancel"
          }, void 0, false)]
        }, void 0, true)]
      }, void 0, true);
    };
    const counter = (who, name, k, n, can) => /*#__PURE__*/_jsxDEV("div", {
      className: "cnt",
      children: [/*#__PURE__*/_jsxDEV("span", {
        children: name
      }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
        disabled: !can,
        title: can ? "" : `${name} counts in her own app`,
        onClick: () => bump(who, k, n - 1),
        children: "−"
      }, void 0, false), /*#__PURE__*/_jsxDEV("b", {
        children: n
      }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
        disabled: !can,
        title: can ? "" : `${name} counts in her own app`,
        onClick: () => bump(who, k, n + 1),
        children: "+"
      }, void 0, false)]
    }, who, true);
    const tile = i => {
      const own = ownerOf(i);
      if (ed && !ed.isNew && ed.id === i.id) return /*#__PURE__*/_jsxDEV("div", {
        className: "wide",
        children: editForm()
      }, i.id, false);
      return /*#__PURE__*/_jsxDEV("div", {
        className: "tile " + own,
        children: [/*#__PURE__*/_jsxDEV("div", {
          className: "th",
          children: [/*#__PURE__*/_jsxDEV("div", {
            children: [/*#__PURE__*/_jsxDEV("b", {
              children: i.name
            }, void 0, false), /*#__PURE__*/_jsxDEV("span", {
              className: "own " + own,
              children: OWNER_LABEL[own]
            }, void 0, false)]
          }, void 0, true), /*#__PURE__*/_jsxDEV("button", {
            className: "ico",
            title: "Edit",
            onClick: () => setEd(JSON.parse(JSON.stringify({
              ...i,
              category: i.category || "",
              goal: +i.goal || 0,
              price: +i.price || 0,
              sizes: i.sizes || []
            }))),
            children: "✎"
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "ico",
            title: "Delete",
            onClick: () => {
              if (window.confirm(`Remove ${i.name} from the goals?`)) saveEv(x => ({
                ...x,
                items: x.items.filter(it => it.id !== i.id)
              }));
            },
            children: "🗑"
          }, void 0, false)]
        }, void 0, true), rows(i).map((s, n) => {
          const k = key(ev.id, i.id, s.id),
            j = jen[k] || 0,
            a = ali[k] || 0,
            made = j + a,
            goal = +s.goal || 0,
            done = goal && made >= goal;
          const field = (name, val, ph, step) => /*#__PURE__*/_jsxDEV("input", {
            type: "number",
            min: "0",
            step: step || 1,
            defaultValue: val || "",
            placeholder: ph,
            onKeyDown: e => {
              if (e.key === "Enter") e.target.blur();
            },
            onBlur: e => {
              const v = name === "price" ? cents(e.target.value) : int0(e.target.value);
              if (v === (+val || 0)) return;
              updItem(i.id, it => s.whole ? {
                ...it,
                [name]: v
              } : {
                ...it,
                sizes: it.sizes.map(z => z.id === s.id ? {
                  ...z,
                  [name]: v
                } : z)
              });
            }
          }, k + name + val, false);
          return /*#__PURE__*/_jsxDEV("div", {
            className: "row" + (n ? "" : " first"),
            children: [!s.whole && /*#__PURE__*/_jsxDEV("div", {
              className: "size",
              children: s.label
            }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
              className: "nums",
              children: [/*#__PURE__*/_jsxDEV("label", {
                children: ["Goal", field("goal", goal, "0")]
              }, void 0, true), /*#__PURE__*/_jsxDEV("label", {
                children: ["Price", field("price", s.price, "$", 0.5)]
              }, void 0, true), /*#__PURE__*/_jsxDEV("div", {
                children: [/*#__PURE__*/_jsxDEV("span", {
                  children: "Made"
                }, void 0, false), /*#__PURE__*/_jsxDEV("b", {
                  children: made
                }, void 0, false)]
              }, void 0, true), /*#__PURE__*/_jsxDEV("div", {
                className: done ? "ok" : "",
                children: [/*#__PURE__*/_jsxDEV("span", {
                  children: "Left"
                }, void 0, false), /*#__PURE__*/_jsxDEV("b", {
                  children: goal ? done ? "✓" : goal - made : "—"
                }, void 0, false)]
              }, void 0, true)]
            }, void 0, true), /*#__PURE__*/_jsxDEV("div", {
              className: "prog",
              children: /*#__PURE__*/_jsxDEV("div", {
                style: {
                  width: `${goal ? Math.min(100, made / goal * 100) : 0}%`
                }
              }, void 0, false)
            }, void 0, false), own !== "jen" && counter("ali", "Alison", k, a, canAli), own !== "alison" && counter("jen", "Jen", k, j, canJen), +s.price > 0 && goal > 0 && /*#__PURE__*/_jsxDEV("div", {
              className: "val",
              children: ["Goal value ", money(goal * s.price)]
            }, void 0, true)]
          }, s.id, true);
        }), /*#__PURE__*/_jsxDEV(Note, {
          value: i.notes || "",
          onSave: v => updItem(i.id, it => ({
            ...it,
            notes: v
          }))
        }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
          className: "swap",
          children: [["joint", "Joint"], ["jen", "Switch to Jen only"], ["alison", "Switch to Alison only"]].filter(([o]) => o !== own).map(([o, l]) => /*#__PURE__*/_jsxDEV("button", {
            onClick: async () => {
              if ((await updItem(i.id, it => ({
                ...it,
                owner: o
              }))) && o === hide) toast(`${i.name} moved to ${o === "jen" ? "Jen's" : "Alison's"} app.`);
            },
            children: l
          }, o, false))
        }, void 0, false)]
      }, i.id, true);
    };
    return /*#__PURE__*/_jsxDEV("div", {
      className: "bgz",
      children: [style, /*#__PURE__*/_jsxDEV("h2", {
        children: "🎯 Booth Goals"
      }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
        className: "bar",
        children: [/*#__PURE__*/_jsxDEV("select", {
          value: ev.id,
          onChange: e => pickEv(e.target.value),
          children: g.events.map(e => /*#__PURE__*/_jsxDEV("option", {
            value: e.id,
            children: e.name
          }, e.id, false))
        }, void 0, false), newEv === null ? /*#__PURE__*/_jsxDEV("button", {
          className: "btn",
          onClick: () => setNewEv(""),
          children: "+ Event"
        }, void 0, false) : /*#__PURE__*/_jsxDEV(_Fragment, {
          children: [/*#__PURE__*/_jsxDEV("input", {
            autoFocus: true,
            value: newEv,
            onChange: e => setNewEv(e.target.value),
            placeholder: "Event name",
            onKeyDown: e => {
              if (e.key === "Enter") addEvent();
              if (e.key === "Escape") setNewEv(null);
            }
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "btn pri",
            disabled: !newEv.trim(),
            onClick: addEvent,
            children: "Add"
          }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
            className: "lnk",
            onClick: () => setNewEv(null),
            children: "Cancel"
          }, void 0, false)]
        }, void 0, true), /*#__PURE__*/_jsxDEV("button", {
          className: "btn pri",
          onClick: () => setEd({
            isNew: true,
            id: "item-" + rid(),
            name: "",
            category: "Crochet",
            owner: "joint",
            goal: 0,
            price: 0,
            sizes: []
          }),
          children: "+ Add product"
        }, void 0, false), /*#__PURE__*/_jsxDEV("button", {
          className: "btn",
          onClick: load,
          children: "↻ Refresh"
        }, void 0, false)]
      }, void 0, true), /*#__PURE__*/_jsxDEV("div", {
        className: "bar",
        children: /*#__PURE__*/_jsxDEV("input", {
          className: "search",
          type: "search",
          value: q,
          onChange: e => setQ(e.target.value),
          placeholder: "🔍 Search products, notes…"
        }, void 0, false)
      }, void 0, false), ed && ed.isNew && /*#__PURE__*/_jsxDEV("div", {
        className: "wide",
        style: {
          marginBottom: 12
        },
        children: editForm()
      }, void 0, false), /*#__PURE__*/_jsxDEV("p", {
        className: "hint",
        children: "Tap + or − to count what you've made. Jen counts in Hen House, Alison counts in Timber & Twine, and all three apps share the same list."
      }, void 0, false), err && /*#__PURE__*/_jsxDEV("p", {
        className: "err",
        children: err
      }, void 0, false), /*#__PURE__*/_jsxDEV(Summary, {
        ev: ev,
        items: items,
        jen: jen,
        ali: ali
      }, void 0, false), items.length > 1 && /*#__PURE__*/_jsxDEV("div", {
        className: "sort",
        children: ["Sort:", SORTS.map(([v, l]) => /*#__PURE__*/_jsxDEV("button", {
          className: sortBy === v ? "on" : "",
          onClick: () => {
            setSortBy(v);
            LS.set("sort_" + app, v);
          },
          children: l
        }, v, false))]
      }, void 0, true), qq && !shown.length && /*#__PURE__*/_jsxDEV("p", {
        className: "hint",
        children: ["No products match “", q, "”."]
      }, void 0, true), !items.length && /*#__PURE__*/_jsxDEV("p", {
        className: "hint",
        children: "No products yet. Tap + Add product to start."
      }, void 0, false), cats.map(c => /*#__PURE__*/_jsxDEV("div", {
        children: [/*#__PURE__*/_jsxDEV("div", {
          className: "cat",
          children: c
        }, void 0, false), /*#__PURE__*/_jsxDEV("div", {
          className: "tiles",
          children: sorted.filter(i => (i.category || "Other") === c).map(tile)
        }, void 0, false)]
      }, c, true)), msg && /*#__PURE__*/_jsxDEV("div", {
        className: "toast",
        children: msg
      }, void 0, false)]
    }, void 0, true);
  }
  window.BoothGoals = BoothGoals;
})();