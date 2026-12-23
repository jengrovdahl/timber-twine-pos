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
  // Joint goals split evenly; Jen takes the extra one on odd numbers. Solo products: the owner has the whole goal.
  const share = (goal, owner, who) => owner === "joint" ? who === "jen" ? Math.ceil(goal / 2) : Math.floor(goal / 2) : owner === who ? goal : 0;
  const SORTS = [["added", "Order added"], ["az", "A–Z"], ["za", "Z–A"], ["left", "Most left to make"], ["sizes", "Sizes last"]];
  const CSS = `
.bgz{--ink:#2a241e;--mut:#7a6a52;--line:#e5dccb;--cream:#f7f1e6;--card:#fff;--wal:#5a3e2b;--jen:#2d5c1a;--ali:#b8677e;--joint:#b9a17e;--red:#a33;
  font-family:inherit;color:var(--ink);padding:16px;box-sizing:border-box;flex:1;overflow:auto;width:100%}
.bgz *{box-sizing:border-box}
.bgz label{text-align:left;text-transform:none;letter-spacing:normal;font-weight:400;margin:0}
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
.bgz .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;align-items:start}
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
.bgz .cnt small{display:block;font-size:11px;color:var(--mut);line-height:1.2}
.bgz .cnt span{line-height:1.2}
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
    if (!open) return /*#__PURE__*/React.createElement("button", {
      className: "note",
      onClick: () => setOpen(true)
    }, value ? `📝 ${value}` : "📝 Add note");
    return /*#__PURE__*/React.createElement("textarea", {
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
    });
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
      const own = ownerOf(i),
        goal = +s.goal || 0,
        jg = share(goal, own, "jen"),
        ag = share(goal, own, "alison");
      lines.push({
        k,
        name: i.name + (s.whole ? "" : ` – ${s.label}`),
        owner: own,
        goal,
        made: j + a,
        j,
        a,
        price: +s.price || 0,
        jLeft: jg ? Math.max(0, jg - j) : null,
        aLeft: ag ? Math.max(0, ag - a) : null
      });
    }));
    if (!lines.length) return null;
    const sum = f => lines.reduce((t, x) => t + f(x), 0);
    const T = {
      jLeft: sum(x => x.jLeft || 0),
      aLeft: sum(x => x.aLeft || 0),
      goal: sum(x => x.goal),
      made: sum(x => x.made),
      plan: sum(x => x.goal * x.price),
      val: sum(x => x.made * x.price),
      a: sum(x => x.a),
      j: sum(x => x.j),
      aVal: sum(x => x.a * x.price),
      jVal: sum(x => x.j * x.price)
    };
    return /*#__PURE__*/React.createElement("div", {
      className: "sum"
    }, /*#__PURE__*/React.createElement("div", {
      className: "cards"
    }, [["Alison", T.aVal, `${T.a} made · ${T.aLeft} left to make`], ["Jen", T.jVal, `${T.j} made · ${T.jLeft} left to make`], ["Total made", T.val, `${T.made} of ${T.goal} goal · ${money(T.plan)} planned`]].map(([l, v, s]) => /*#__PURE__*/React.createElement("div", {
      key: l
    }, /*#__PURE__*/React.createElement("span", null, l), /*#__PURE__*/React.createElement("b", null, money(v)), /*#__PURE__*/React.createElement("small", null, s)))), /*#__PURE__*/React.createElement("div", {
      className: "tbl"
    }, /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Product", "Owner", "Goal", "Made", "Left", "Jen left", "Alison left", "Price", "Planned value", "Made value"].map(h => /*#__PURE__*/React.createElement("th", {
      key: h
    }, h)))), /*#__PURE__*/React.createElement("tbody", null, lines.map(l => /*#__PURE__*/React.createElement("tr", {
      key: l.k,
      className: l.goal && l.made >= l.goal ? "done" : ""
    }, /*#__PURE__*/React.createElement("td", null, l.name), /*#__PURE__*/React.createElement("td", null, OWNER_LABEL[l.owner]), /*#__PURE__*/React.createElement("td", null, l.goal || "—"), /*#__PURE__*/React.createElement("td", null, l.made), /*#__PURE__*/React.createElement("td", null, l.goal ? l.made >= l.goal ? "✓" : l.goal - l.made : "—"), /*#__PURE__*/React.createElement("td", null, l.jLeft == null ? "—" : l.jLeft || "✓"), /*#__PURE__*/React.createElement("td", null, l.aLeft == null ? "—" : l.aLeft || "✓"), /*#__PURE__*/React.createElement("td", null, l.price ? money(l.price) : "—"), /*#__PURE__*/React.createElement("td", null, l.price && l.goal ? money(l.goal * l.price) : "—"), /*#__PURE__*/React.createElement("td", null, l.price && l.made ? money(l.made * l.price) : "—")))), /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Total"), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, T.goal), /*#__PURE__*/React.createElement("td", null, T.made), /*#__PURE__*/React.createElement("td", null, Math.max(0, T.goal - T.made)), /*#__PURE__*/React.createElement("td", null, T.jLeft), /*#__PURE__*/React.createElement("td", null, T.aLeft), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, money(T.plan)), /*#__PURE__*/React.createElement("td", null, money(T.val)))))));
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
    const style = /*#__PURE__*/React.createElement("style", null, CSS);
    if (!ev) return /*#__PURE__*/React.createElement("div", {
      className: "bgz"
    }, style, /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "No events yet."));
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
      return /*#__PURE__*/React.createElement("div", {
        className: "form"
      }, e.isNew && /*#__PURE__*/React.createElement("div", {
        style: {
          fontWeight: 800,
          marginBottom: 8
        }
      }, "New product"), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, /*#__PURE__*/React.createElement("input", {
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
      }), /*#__PURE__*/React.createElement("input", {
        value: e.category,
        onChange: v => setEd({
          ...e,
          category: v.target.value
        }),
        placeholder: "Type, e.g. Crochet",
        style: {
          width: 150
        }
      }), /*#__PURE__*/React.createElement("select", {
        value: ownerOf(e),
        onChange: v => setEd({
          ...e,
          owner: v.target.value
        })
      }, /*#__PURE__*/React.createElement("option", {
        value: "joint"
      }, "Joint (both of us)"), /*#__PURE__*/React.createElement("option", {
        value: "jen"
      }, "Jen only"), /*#__PURE__*/React.createElement("option", {
        value: "alison"
      }, "Alison only")), !hasSizes && /*#__PURE__*/React.createElement("label", null, "Total goal", /*#__PURE__*/React.createElement("input", {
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
      })), !hasSizes && /*#__PURE__*/React.createElement("label", null, "Price $", /*#__PURE__*/React.createElement("input", {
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
      }))), e.sizes.map((s, n) => /*#__PURE__*/React.createElement("div", {
        className: "line",
        key: s.id
      }, /*#__PURE__*/React.createElement("input", {
        value: s.label,
        onChange: v => setSz(n, {
          label: v.target.value
        }),
        placeholder: "Size name",
        style: {
          width: 150
        }
      }), /*#__PURE__*/React.createElement("label", null, "Goal", /*#__PURE__*/React.createElement("input", {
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
      })), /*#__PURE__*/React.createElement("label", null, "Price $", /*#__PURE__*/React.createElement("input", {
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
      })), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        disabled: n === 0,
        onClick: () => {
          const a = [...e.sizes];
          [a[n - 1], a[n]] = [a[n], a[n - 1]];
          setEd({
            ...e,
            sizes: a
          });
        }
      }, "↑"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        disabled: n === e.sizes.length - 1,
        onClick: () => {
          const a = [...e.sizes];
          [a[n + 1], a[n]] = [a[n], a[n + 1]];
          setEd({
            ...e,
            sizes: a
          });
        }
      }, "↓"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        style: {
          color: "var(--red)"
        },
        onClick: () => setEd({
          ...e,
          sizes: e.sizes.filter((z, m) => m !== n)
        })
      }, "Remove size"))), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        onClick: () => setEd({
          ...e,
          sizes: [...e.sizes, {
            id: "size-" + rid(),
            label: "",
            goal: 0
          }]
        })
      }, hasSizes ? "+ Add size" : "+ Split into sizes (optional)"), /*#__PURE__*/React.createElement("div", {
        className: "line",
        style: {
          marginTop: 8,
          marginBottom: 0
        }
      }, /*#__PURE__*/React.createElement("button", {
        className: "btn pri",
        disabled: !e.name.trim() || e.sizes.some(s => !s.label.trim()),
        onClick: save
      }, "Save"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        onClick: () => setEd(null)
      }, "Cancel")));
    };
    const counter = (who, name, k, n, can, mine) => /*#__PURE__*/React.createElement("div", {
      className: "cnt",
      key: who
    }, /*#__PURE__*/React.createElement("span", null, name, mine > 0 && /*#__PURE__*/React.createElement("small", null, n >= mine ? `${mine} of ${mine} ✓` : `of ${mine} · ${mine - n} left`)), /*#__PURE__*/React.createElement("button", {
      disabled: !can,
      title: can ? "" : `${name} counts in her own app`,
      onClick: () => bump(who, k, n - 1)
    }, "−"), /*#__PURE__*/React.createElement("b", null, n), /*#__PURE__*/React.createElement("button", {
      disabled: !can,
      title: can ? "" : `${name} counts in her own app`,
      onClick: () => bump(who, k, n + 1)
    }, "+"));
    const tile = i => {
      const own = ownerOf(i);
      if (ed && !ed.isNew && ed.id === i.id) return /*#__PURE__*/React.createElement("div", {
        className: "wide",
        key: i.id
      }, editForm());
      return /*#__PURE__*/React.createElement("div", {
        className: "tile " + own,
        key: i.id
      }, /*#__PURE__*/React.createElement("div", {
        className: "th"
      }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", null, i.name), /*#__PURE__*/React.createElement("span", {
        className: "own " + own
      }, OWNER_LABEL[own])), /*#__PURE__*/React.createElement("button", {
        className: "ico",
        title: "Edit",
        onClick: () => setEd(JSON.parse(JSON.stringify({
          ...i,
          category: i.category || "",
          goal: +i.goal || 0,
          price: +i.price || 0,
          sizes: i.sizes || []
        })))
      }, "✎"), /*#__PURE__*/React.createElement("button", {
        className: "ico",
        title: "Delete",
        onClick: () => {
          if (window.confirm(`Remove ${i.name} from the goals?`)) saveEv(x => ({
            ...x,
            items: x.items.filter(it => it.id !== i.id)
          }));
        }
      }, "🗑")), rows(i).map((s, n) => {
        const k = key(ev.id, i.id, s.id),
          j = jen[k] || 0,
          a = ali[k] || 0,
          made = j + a,
          goal = +s.goal || 0,
          done = goal && made >= goal;
        const field = (name, val, ph, step) => /*#__PURE__*/React.createElement("input", {
          key: k + name + val,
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
        });
        return /*#__PURE__*/React.createElement("div", {
          className: "row" + (n ? "" : " first"),
          key: s.id
        }, !s.whole && /*#__PURE__*/React.createElement("div", {
          className: "size"
        }, s.label), /*#__PURE__*/React.createElement("div", {
          className: "nums"
        }, /*#__PURE__*/React.createElement("label", null, "Goal", field("goal", goal, "0")), /*#__PURE__*/React.createElement("label", null, "Price", field("price", s.price, "$", 0.5)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Made"), /*#__PURE__*/React.createElement("b", null, made)), /*#__PURE__*/React.createElement("div", {
          className: done ? "ok" : ""
        }, /*#__PURE__*/React.createElement("span", null, "Left"), /*#__PURE__*/React.createElement("b", null, goal ? done ? "✓" : goal - made : "—"))), /*#__PURE__*/React.createElement("div", {
          className: "prog"
        }, /*#__PURE__*/React.createElement("div", {
          style: {
            width: `${goal ? Math.min(100, made / goal * 100) : 0}%`
          }
        })), own !== "jen" && counter("ali", "Alison", k, a, canAli, share(goal, own, "alison")), own !== "alison" && counter("jen", "Jen", k, j, canJen, share(goal, own, "jen")), +s.price > 0 && goal > 0 && /*#__PURE__*/React.createElement("div", {
          className: "val"
        }, "Goal value ", money(goal * s.price)));
      }), /*#__PURE__*/React.createElement(Note, {
        value: i.notes || "",
        onSave: v => updItem(i.id, it => ({
          ...it,
          notes: v
        }))
      }), /*#__PURE__*/React.createElement("div", {
        className: "swap"
      }, [["joint", "Joint"], ["jen", "Switch to Jen only"], ["alison", "Switch to Alison only"]].filter(([o]) => o !== own).map(([o, l]) => /*#__PURE__*/React.createElement("button", {
        key: o,
        onClick: async () => {
          if ((await updItem(i.id, it => ({
            ...it,
            owner: o
          }))) && o === hide) toast(`${i.name} moved to ${o === "jen" ? "Jen's" : "Alison's"} app.`);
        }
      }, l))));
    };
    return /*#__PURE__*/React.createElement("div", {
      className: "bgz"
    }, style, /*#__PURE__*/React.createElement("h2", null, "🎯 Booth Goals"), /*#__PURE__*/React.createElement("div", {
      className: "bar"
    }, /*#__PURE__*/React.createElement("select", {
      value: ev.id,
      onChange: e => pickEv(e.target.value)
    }, g.events.map(e => /*#__PURE__*/React.createElement("option", {
      key: e.id,
      value: e.id
    }, e.name))), newEv === null ? /*#__PURE__*/React.createElement("button", {
      className: "btn",
      onClick: () => setNewEv("")
    }, "+ Event") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("input", {
      autoFocus: true,
      value: newEv,
      onChange: e => setNewEv(e.target.value),
      placeholder: "Event name",
      onKeyDown: e => {
        if (e.key === "Enter") addEvent();
        if (e.key === "Escape") setNewEv(null);
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "btn pri",
      disabled: !newEv.trim(),
      onClick: addEvent
    }, "Add"), /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => setNewEv(null)
    }, "Cancel")), /*#__PURE__*/React.createElement("button", {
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
      })
    }, "+ Add product"), /*#__PURE__*/React.createElement("button", {
      className: "btn",
      onClick: load
    }, "↻ Refresh")), /*#__PURE__*/React.createElement("div", {
      className: "bar"
    }, /*#__PURE__*/React.createElement("input", {
      className: "search",
      type: "search",
      value: q,
      onChange: e => setQ(e.target.value),
      placeholder: "🔍 Search products, notes…"
    })), ed && ed.isNew && /*#__PURE__*/React.createElement("div", {
      className: "wide",
      style: {
        marginBottom: 12
      }
    }, editForm()), /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "Tap + or − to count what you've made. Jen counts in Hen House, Alison counts in Timber & Twine, and all three apps share the same list."), err && /*#__PURE__*/React.createElement("p", {
      className: "err"
    }, err), /*#__PURE__*/React.createElement(Summary, {
      ev: ev,
      items: items,
      jen: jen,
      ali: ali
    }), items.length > 1 && /*#__PURE__*/React.createElement("div", {
      className: "sort"
    }, "Sort:", SORTS.map(([v, l]) => /*#__PURE__*/React.createElement("button", {
      key: v,
      className: sortBy === v ? "on" : "",
      onClick: () => {
        setSortBy(v);
        LS.set("sort_" + app, v);
      }
    }, l))), qq && !shown.length && /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "No products match “", q, "”."), !items.length && /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "No products yet. Tap + Add product to start."), cats.map(c => /*#__PURE__*/React.createElement("div", {
      key: c
    }, /*#__PURE__*/React.createElement("div", {
      className: "cat"
    }, c), /*#__PURE__*/React.createElement("div", {
      className: "tiles"
    }, sorted.filter(i => (i.category || "Other") === c).map(tile)))), msg && /*#__PURE__*/React.createElement("div", {
      className: "toast"
    }, msg));
  }
  window.BoothGoals = BoothGoals;

  /* ---------- Yarn Consignment (shared by all three apps) ---------- */
  const YK = "hhc_ca_yarn";
  const NAME = {
    jen: "Jen",
    alison: "Alison"
  };
  const other = w => w === "jen" ? "alison" : "jen";
  const localDate = () => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const YCSS = `
.bgz .ycards{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}
.bgz .ycards>div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.bgz .ycards .net{background:var(--cream);border:2px solid var(--wal)}
.bgz .ycards span{display:block;font-size:12px;color:var(--mut)}
.bgz .ycards b{display:block;font-size:20px}
.bgz .ycards small{display:block;font-size:12px;color:var(--mut)}
.bgz .ylist{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:2px 12px}
.bgz .yrow{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line);flex-wrap:wrap}
.bgz .yrow:first-child{border-top:none}
.bgz .yrow .what{flex:2;min-width:200px}
.bgz .yrow .what small{display:block;font-size:12px;color:var(--mut)}
.bgz .chip{font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;background:#f1ebdf;color:var(--mut);white-space:nowrap}
.bgz .chip.jen{background:#e6efdf;color:var(--jen)} .bgz .chip.alison{background:#f6e4ea;color:#9b4a63}
.bgz .chip.owed{background:#f8e3d6;color:#9a4a1f} .bgz .chip.paid{background:#e6efdf;color:var(--jen)}
.bgz .yamt{min-width:70px;text-align:right;font-weight:800}
.bgz .form .fld{display:flex;flex-direction:column;align-items:stretch;gap:3px;flex:1;min-width:140px;font-size:12px;color:var(--mut)}
.bgz .form .fld input,.bgz .form .fld select{width:100%}
`;
  function BoothYarn({
    app
  }) {
    const [list, setList] = useState(() => LS.get("yarn", []));
    const [ok, setOk] = useState(false);
    const [err, setErr] = useState("");
    const [ed, setEd] = useState(null);
    const [show, setShow] = useState("all");
    const [msg, setMsg] = useState("");
    const toast = m => {
      setMsg(m);
      clearTimeout(toast.t);
      toast.t = setTimeout(() => setMsg(""), 3000);
    };
    const load = useCallback(async () => {
      try {
        const d = await kvGet(YK);
        const v = Array.isArray(d) ? d : [];
        setList(v);
        LS.set("yarn", v);
        setOk(true);
        setErr("");
      } catch (e) {
        setErr("Couldn't load the yarn list. Showing the last copy on this device.");
      }
    }, []);
    useEffect(() => {
      load();
    }, [load]);
    async function save(fn) {
      try {
        const cur = await kvGet(YK);
        const next = fn(Array.isArray(cur) ? cur : []);
        await kvPut(YK, next);
        setList(next);
        LS.set("yarn", next);
        setOk(true);
        toast("Saved");
        return true;
      } catch (e) {
        toast("Couldn't save. Check signal and try again.");
        return false;
      }
    }
    const from = r => r.from === "alison" ? "alison" : "jen";
    const tot = r => Math.round((+r.qty || 0) * (+r.each || 0) * 100) / 100;
    const sum = a => a.reduce((s, r) => s + tot(r), 0),
      sk = a => a.reduce((s, r) => s + (+r.qty || 0), 0);
    const owed = list.filter(r => r.given && !r.paid),
      paid = list.filter(r => r.paid),
      notGiven = list.filter(r => !r.given && !r.paid);
    const owedToJen = sum(owed.filter(r => from(r) === "jen")),
      owedToAli = sum(owed.filter(r => from(r) === "alison"));
    const net = Math.round((owedToJen - owedToAli) * 100) / 100;
    const netLine = net > 0 ? ["Alison owes Jen", net] : net < 0 ? ["Jen owes Alison", -net] : ["All square", 0];
    const rows = [...(show === "owed" ? owed : show === "paid" ? paid : show === "kept" ? notGiven : list)].sort((a, b) => (b.bought || "").localeCompare(a.bought || ""));
    const isOld = ed && list.some(r => r.id === ed.id);
    const blank = () => ({
      id: "y-" + Date.now() + "-" + rid(),
      from: app === "tt" ? "alison" : "jen",
      bought: localDate(),
      yarn: "",
      color: "",
      qty: "1",
      each: "",
      store: "",
      given: "",
      paid: "",
      paidFor: "",
      notes: ""
    });
    const open = r => setEd({
      ...r,
      from: from(r),
      qty: String(r.qty ?? ""),
      each: String(r.each ?? ""),
      color: r.color || "",
      store: r.store || "",
      given: r.given || "",
      paid: r.paid || "",
      paidFor: r.paidFor || "",
      notes: r.notes || ""
    });
    const fld = (k, label, props = {}) => /*#__PURE__*/React.createElement("label", {
      className: "fld",
      style: {
        flex: props.flex || 1,
        minWidth: props.min || 140
      }
    }, label, /*#__PURE__*/React.createElement("input", {
      type: props.type || "text",
      min: props.type === "number" ? 0 : undefined,
      step: props.step,
      placeholder: props.ph,
      value: ed[k] ?? "",
      onChange: e => setEd({
        ...ed,
        [k]: e.target.value
      })
    }));
    const formEl = () => {
      const f = ed.from;
      return /*#__PURE__*/React.createElement("div", {
        className: "wide form",
        style: {
          margin: "8px 0"
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          fontWeight: 800,
          marginBottom: 8
        }
      }, isOld ? "Edit yarn" : "Add yarn"), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, /*#__PURE__*/React.createElement("label", {
        className: "fld",
        style: {
          flex: 2,
          minWidth: 220
        }
      }, "Transfer", /*#__PURE__*/React.createElement("select", {
        value: f,
        onChange: e => setEd({
          ...ed,
          from: e.target.value
        })
      }, /*#__PURE__*/React.createElement("option", {
        value: "jen"
      }, "From Jen to Alison"), /*#__PURE__*/React.createElement("option", {
        value: "alison"
      }, "From Alison to Jen")))), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, fld("yarn", "Yarn", {
        flex: 2,
        min: 180,
        ph: "e.g. Bernat Blanket"
      }), fld("color", "Color", {
        ph: "e.g. Vintage White"
      }), fld("store", "Bought at", {
        ph: "e.g. Michaels"
      })), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, fld("qty", "Skeins", {
        type: "number",
        step: 1,
        min: 90
      }), fld("each", "Cost per skein ($)", {
        type: "number",
        step: 0.01,
        min: 120
      }), fld("bought", "Date originally bought", {
        type: "date"
      }), fld("given", "Date transferred", {
        type: "date"
      })), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, fld("paid", "Date reimbursed", {
        type: "date"
      }), fld("paidFor", "Reimbursed in settle-up", {
        flex: 2,
        min: 180,
        ph: "e.g. MCFF 2027 settle-up"
      })), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, fld("notes", "Notes", {
        flex: 3,
        min: 220,
        ph: "Optional, e.g. for the leggy frogs"
      })), /*#__PURE__*/React.createElement("p", {
        className: "hint",
        style: {
          margin: "0 0 8px"
        }
      }, "Total: ", /*#__PURE__*/React.createElement("b", {
        style: {
          color: "var(--ink)"
        }
      }, money(tot(ed))), ". Leave “Date transferred” blank until the yarn is transferred, and “Date reimbursed” blank until it is settled."), /*#__PURE__*/React.createElement("div", {
        className: "line",
        style: {
          marginBottom: 0
        }
      }, /*#__PURE__*/React.createElement("button", {
        className: "btn pri",
        disabled: !ed.yarn.trim() || !(+ed.qty > 0),
        onClick: () => {
          const e = {
            ...ed,
            yarn: ed.yarn.trim(),
            color: ed.color.trim(),
            store: ed.store.trim(),
            notes: ed.notes.trim(),
            paidFor: ed.paidFor.trim(),
            qty: +ed.qty || 0,
            each: +ed.each || 0
          };
          setEd(null);
          save(a => a.some(r => r.id === e.id) ? a.map(r => r.id === e.id ? e : r) : [...a, e]);
        }
      }, "Save"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        onClick: () => setEd(null)
      }, "Cancel"), isOld && /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        style: {
          color: "var(--red)"
        },
        onClick: () => {
          if (window.confirm("Delete this yarn entry?")) {
            const id = ed.id;
            setEd(null);
            save(a => a.filter(r => r.id !== id));
          }
        }
      }, "Delete")));
    };
    return /*#__PURE__*/React.createElement("div", {
      className: "bgz"
    }, /*#__PURE__*/React.createElement("style", null, CSS + YCSS), /*#__PURE__*/React.createElement("h2", null, "🧶 Yarn Consignment"), /*#__PURE__*/React.createElement("div", {
      className: "bar"
    }, /*#__PURE__*/React.createElement("button", {
      className: "btn pri",
      onClick: () => setEd(blank())
    }, "+ Add yarn"), /*#__PURE__*/React.createElement("button", {
      className: "btn",
      onClick: load
    }, "↻ Refresh")), /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "Yarn transferred from one person's stash to the other. Mark it reimbursed when you settle up. The same list shows in all three apps."), err && /*#__PURE__*/React.createElement("p", {
      className: "err"
    }, err), /*#__PURE__*/React.createElement("div", {
      className: "ycards"
    }, /*#__PURE__*/React.createElement("div", {
      className: "net"
    }, /*#__PURE__*/React.createElement("span", null, "Net owed"), /*#__PURE__*/React.createElement("b", null, netLine[1] ? money(netLine[1]) : "$0.00"), /*#__PURE__*/React.createElement("small", null, netLine[0])), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Alison owes Jen"), /*#__PURE__*/React.createElement("b", null, money(owedToJen)), /*#__PURE__*/React.createElement("small", null, sk(owed.filter(r => from(r) === "jen")), " skeins not reimbursed")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Jen owes Alison"), /*#__PURE__*/React.createElement("b", null, money(owedToAli)), /*#__PURE__*/React.createElement("small", null, sk(owed.filter(r => from(r) === "alison")), " skeins not reimbursed")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Reimbursed"), /*#__PURE__*/React.createElement("b", null, money(sum(paid))), /*#__PURE__*/React.createElement("small", null, paid.length, " entries")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Not transferred yet"), /*#__PURE__*/React.createElement("b", null, money(sum(notGiven))), /*#__PURE__*/React.createElement("small", null, notGiven.length, " entries"))), ed && !isOld && formEl(), /*#__PURE__*/React.createElement("div", {
      className: "sort"
    }, [["all", "All"], ["owed", "Still owed"], ["paid", "Reimbursed"], ["kept", "Not transferred yet"]].map(([k, l]) => /*#__PURE__*/React.createElement("button", {
      key: k,
      className: show === k ? "on" : "",
      onClick: () => setShow(k)
    }, l))), /*#__PURE__*/React.createElement("div", {
      className: "ylist"
    }, !rows.length && /*#__PURE__*/React.createElement("p", {
      className: "hint",
      style: {
        padding: "10px 0"
      }
    }, ok ? "No yarn here yet. Tap + Add yarn." : "Loading…"), rows.map(r => {
      if (ed && ed.id === r.id) return /*#__PURE__*/React.createElement("div", {
        key: r.id
      }, formEl());
      const f = from(r),
        t = other(f);
      return /*#__PURE__*/React.createElement("div", {
        className: "yrow",
        key: r.id
      }, /*#__PURE__*/React.createElement("div", {
        className: "what"
      }, /*#__PURE__*/React.createElement("b", null, r.yarn), r.color && /*#__PURE__*/React.createElement("span", {
        className: "hint"
      }, " · ", r.color), /*#__PURE__*/React.createElement("small", null, r.qty, " skein", r.qty == 1 ? "" : "s", " × ", money(r.each), r.store ? ` · ${r.store}` : "", " · bought ", r.bought || "?", r.notes ? ` · ${r.notes}` : "")), /*#__PURE__*/React.createElement("span", {
        className: "chip " + f
      }, NAME[f], " → ", NAME[t]), /*#__PURE__*/React.createElement("span", {
        className: "chip " + (r.paid ? "paid" : r.given ? "owed" : "")
      }, r.paid ? `Reimbursed ${r.paid}${r.paidFor ? " · " + r.paidFor : ""}` : r.given ? `${NAME[t]} owes · transferred ${r.given}` : "Not transferred yet"), /*#__PURE__*/React.createElement("span", {
        className: "yamt"
      }, money(tot(r))), !r.paid && /*#__PURE__*/React.createElement("button", {
        className: "btn",
        onClick: () => save(a => a.map(x => x.id === r.id ? {
          ...x,
          paid: localDate()
        } : x))
      }, "✓ Mark reimbursed"), /*#__PURE__*/React.createElement("button", {
        className: "btn",
        onClick: () => open(r)
      }, "✎ Edit"));
    })), msg && /*#__PURE__*/React.createElement("div", {
      className: "toast"
    }, msg));
  }
  window.BoothYarn = BoothYarn;
})();