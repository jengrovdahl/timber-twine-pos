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
    whole: true,
    jenId: i.jenId || "",
    aliId: i.aliId || "",
    jenAt: i.jenAt,
    aliAt: i.aliAt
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
.bgz .countdown{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#fff;border:2px solid var(--wal);border-radius:12px;padding:10px 14px;margin:0 0 10px}
.bgz .cdnum{font-size:34px;font-weight:900;line-height:1;color:var(--wal);min-width:56px;text-align:center}
.bgz .cdsub{font-weight:800;font-size:15px}
.bgz .cddate{display:flex;flex-direction:column;font-size:11px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.03em}
.bgz .cddate input{font:inherit;font-size:14px;text-transform:none;letter-spacing:0;color:inherit;padding:5px 8px;border:1px solid #ccc;border-radius:8px;margin-top:2px}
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
.bgz tr.grp{cursor:pointer;font-weight:700}
.bgz tr.grp:hover td{background:#faf6ee}
.bgz .caret{display:inline-block;width:16px;color:var(--wal)}
.bgz .nsz{font-size:11px;font-weight:400;color:var(--mut)}
.bgz tr.hid td{color:var(--mut);font-style:italic;background:#faf6ee}
.bgz tr.sub td{font-size:13px;background:#fcfaf5}
.bgz tr.sub td:first-child{padding-left:28px}
.bgz .sumtools{display:flex;gap:10px;justify-content:flex-end;margin-top:6px}
.bgz tfoot td{font-weight:800;border-top:1.5px solid var(--line);border-bottom:none}
.bgz .sort{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px;font-size:13px;color:var(--mut)}
.bgz .sort button{font:inherit;font-size:12px;padding:5px 10px;border-radius:16px;border:1px solid var(--line);background:#fff;color:var(--ink);cursor:pointer}
.bgz .sort button.on{background:var(--wal);border-color:var(--wal);color:#fff}
.bgz .cat{font-weight:800;font-size:17px;margin:14px 0 8px}
.bgz .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;align-items:start}
.bgz .wide{grid-column:1/-1;background:var(--card);border:2px solid var(--wal);border-radius:12px;padding:12px 14px}
.bgz .tile{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--joint);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.bgz .tile.jen{border-top-color:var(--jen)} .bgz .tile.alison{border-top-color:var(--ali)}
.bgz .th{display:flex;align-items:flex-start;gap:4px}
.bgz .th>div{flex:1}
.bgz .th b{display:block;font-size:15px;line-height:1.25}
.bgz .own{display:inline-block;margin-top:3px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:10px;background:#f1ebdf;color:var(--mut)}
.bgz .own.jen{background:#e6efdf;color:var(--jen)} .bgz .own.alison{background:#f6e4ea;color:#9b4a63}
.bgz .ico{width:30px;height:30px;flex:none;border:1px solid var(--line);background:#fff;border-radius:8px;cursor:pointer;font-size:14px;padding:0}
.bgz .row{display:block;grid-template-columns:none;gap:0;border-top:2px solid #b9a17e;margin-top:10px;padding-top:10px}
.bgz .row.first{border-top:none;padding-top:0;margin-top:0}
.bgz .size{font-weight:700;font-size:13px;margin-bottom:2px;display:flex;align-items:center;gap:6px}
.bgz .grip{cursor:grab;touch-action:none;user-select:none;color:var(--mut);font-size:16px;line-height:1;padding:2px 4px;border-radius:6px}
.bgz .grip:hover{background:#f1ebdf}
.bgz .row.dragging{opacity:.4}
.bgz .row.drop-above{box-shadow:0 -3px 0 var(--wal)}
.bgz .row.drop-below{box-shadow:0 3px 0 var(--wal)}
.bgz .nums{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;align-items:end}
.bgz .nums label,.bgz .nums div{display:flex;flex-direction:column;font-size:10px;text-transform:uppercase;letter-spacing:.03em;color:var(--mut)}
.bgz .nums input{width:100%;padding:4px 4px;font-size:14px;font-weight:700}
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
.bgz .plink{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0 4px;font-size:12px}
.bgz .plink a{color:var(--wal);font-weight:700;text-decoration:none;border-bottom:1px solid var(--line)}
.bgz .plink a:hover{border-bottom-color:var(--wal)}
.bgz .plink .pe{border:none;background:none;cursor:pointer;color:var(--mut);font-size:12px;padding:0 2px}
.bgz .plink .padd{border:1px dashed var(--line);background:none;cursor:pointer;color:var(--mut);font-size:11px;border-radius:7px;padding:2px 8px}
.bgz .plink.edit input{flex:1;min-width:140px;font-size:12px;padding:4px 6px}
.bgz .plink.edit .btn{padding:4px 10px;font-size:12px}
.bgz .val{font-size:11px;color:var(--mut);margin-top:2px}
.bgz .pid{display:flex;flex-wrap:wrap;gap:2px 10px;font-size:10px;color:var(--mut);margin-top:3px}
.bgz .pid code{font-family:ui-monospace,Menlo,monospace;font-size:10px;user-select:all;word-break:break-all}
.bgz small.pid{display:block;font-family:ui-monospace,Menlo,monospace}
.bgz .note{font:inherit;background:none;border:none;text-align:left;font-size:12px;color:var(--mut);cursor:pointer;padding:2px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bgz textarea.notes{width:100%;font-size:13px}
.bgz .swap{display:flex;flex-wrap:wrap;gap:4px;border-top:1px solid var(--line);padding-top:6px}
.bgz .swap button{font:inherit;font-size:11px;padding:4px 8px;border-radius:7px;border:1px solid var(--line);background:#fff;color:var(--wal);cursor:pointer}
.bgz .form .line{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.bgz .form label{display:flex;gap:6px;align-items:center;color:var(--mut);font-size:13px}
.bgz .modalbg{position:fixed;inset:0;background:rgba(42,36,30,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px}
.bgz .modal{background:var(--card);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.25);width:100%;max-width:760px;max-height:90vh;overflow:auto;padding:16px 18px}
.bgz .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 16px;border-radius:10px;font-size:14px;z-index:9999}
@media (max-width:640px){.bgz .cards{grid-template-columns:1fr}}
`;

  // Pattern link (e.g. a Google Drive doc) for a product or a size.
  function PatternLink({
    url,
    onSave,
    label
  }) {
    const [ed, setEdit] = useState(false);
    const [v, setV] = useState(url || "");
    const ok = s => /^https?:\/\/\S+$/i.test(s.trim());
    if (ed) return /*#__PURE__*/React.createElement("div", {
      className: "plink edit"
    }, /*#__PURE__*/React.createElement("input", {
      autoFocus: true,
      type: "url",
      value: v,
      placeholder: "Paste the Google Drive link",
      onChange: e => setV(e.target.value),
      onKeyDown: e => {
        if (e.key === "Enter" && (ok(v) || !v.trim())) {
          setEdit(false);
          onSave(v.trim());
        }
        if (e.key === "Escape") setEdit(false);
      }
    }), /*#__PURE__*/React.createElement("button", {
      className: "btn pri",
      disabled: !!v.trim() && !ok(v),
      onClick: () => {
        setEdit(false);
        onSave(v.trim());
      }
    }, "Save"), url && /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      style: {
        color: "var(--red)"
      },
      onClick: () => {
        setEdit(false);
        setV("");
        onSave("");
      }
    }, "Remove"), /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => {
        setEdit(false);
        setV(url || "");
      }
    }, "Cancel"));
    return url ? /*#__PURE__*/React.createElement("div", {
      className: "plink"
    }, /*#__PURE__*/React.createElement("a", {
      href: url,
      target: "_blank",
      rel: "noopener noreferrer"
    }, "📄 ", label || "Pattern"), /*#__PURE__*/React.createElement("button", {
      className: "pe",
      title: "Change link",
      onClick: () => {
        setV(url);
        setEdit(true);
      }
    }, "✎")) : /*#__PURE__*/React.createElement("div", {
      className: "plink"
    }, /*#__PURE__*/React.createElement("button", {
      className: "padd",
      onClick: () => setEdit(true)
    }, "+ ", label || "Pattern", " link"));
  }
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

  // Hen House and Timber & Twine: just this person's share. The Crooked Acorn uses Summary (everyone).
  function MySummary({
    ev,
    items,
    me,
    stat
  }) {
    const [open, setOpen] = useState({});
    const name = me === "jen" ? "Jen" : "Alison";
    const groups = items.map(i => {
      const own = ownerOf(i);
      const lines = rows(i).map(s => {
        const st = stat(key(ev.id, i.id, s.id), s),
          goal = share(+s.goal || 0, own, me === "jen" ? "jen" : "alison");
        const made = me === "jen" ? st.j : st.a,
          sold = me === "jen" ? st.js : st.as;
        return {
          k: key(ev.id, i.id, s.id),
          name: s.whole ? i.name : s.label,
          goal,
          made,
          sold,
          price: st.price
        };
      });
      return {
        id: i.id,
        name: i.name,
        owner: own,
        sized: !!(i.sizes && i.sizes.length),
        lines
      };
    });
    const all = groups.flatMap(g => g.lines);
    if (!all.length) return null;
    const sumOf = (ls, f) => ls.reduce((t, x) => t + f(x), 0);
    const tot = ls => ({
      goal: sumOf(ls, x => x.goal),
      made: sumOf(ls, x => x.made),
      sold: ls.some(x => x.sold != null) ? sumOf(ls, x => x.sold || 0) : null,
      left: sumOf(ls, x => Math.max(0, x.goal - x.made)),
      plan: sumOf(ls, x => x.goal * x.price),
      val: sumOf(ls, x => x.made * x.price),
      lo: Math.min(...ls.map(x => x.price)),
      hi: Math.max(...ls.map(x => x.price))
    });
    const T = tot(all);
    const priceText = t => !t.hi ? "—" : t.lo === t.hi ? money(t.lo) : `${money(t.lo)}–${money(t.hi)}`;
    const cells = (t, price) => [/*#__PURE__*/React.createElement("td", {
      key: "g"
    }, t.goal || "—"), /*#__PURE__*/React.createElement("td", {
      key: "m"
    }, t.made), /*#__PURE__*/React.createElement("td", {
      key: "s"
    }, t.sold == null ? "—" : t.sold), /*#__PURE__*/React.createElement("td", {
      key: "l"
    }, t.goal ? t.made >= t.goal ? "✓" : t.goal - t.made : "—"), /*#__PURE__*/React.createElement("td", {
      key: "p"
    }, price), /*#__PURE__*/React.createElement("td", {
      key: "pv"
    }, t.plan ? money(t.plan) : "—"), /*#__PURE__*/React.createElement("td", {
      key: "mv"
    }, t.val ? money(t.val) : "—")];
    const done = t => t.goal && t.made >= t.goal ? " done" : "";
    return /*#__PURE__*/React.createElement("div", {
      className: "sum"
    }, /*#__PURE__*/React.createElement("div", {
      className: "cards"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, name, " made"), /*#__PURE__*/React.createElement("b", null, money(T.val)), /*#__PURE__*/React.createElement("small", null, T.made, " made · ", T.sold || 0, " sold")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Left to make"), /*#__PURE__*/React.createElement("b", null, T.left), /*#__PURE__*/React.createElement("small", null, "of ", name, "'s goal of ", T.goal)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, name, "'s planned value"), /*#__PURE__*/React.createElement("b", null, money(T.plan)), /*#__PURE__*/React.createElement("small", null, "if ", name, "'s share of every goal sells"))), /*#__PURE__*/React.createElement("div", {
      className: "tbl"
    }, /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Product", "Owner", `${name}'s goal`, "Made", "Sold", "Left", "Price", "Planned value", "Made value"].map(h => /*#__PURE__*/React.createElement("th", {
      key: h
    }, h)))), /*#__PURE__*/React.createElement("tbody", null, groups.map(g => {
      if (!g.sized) {
        const l = g.lines[0],
          t = {
            ...l,
            plan: l.goal * l.price,
            val: l.made * l.price
          };
        return /*#__PURE__*/React.createElement("tr", {
          key: g.id,
          className: done(t).trim()
        }, /*#__PURE__*/React.createElement("td", null, g.name), /*#__PURE__*/React.createElement("td", null, OWNER_LABEL[g.owner]), cells(t, l.price ? money(l.price) : "—"));
      }
      const t = tot(g.lines),
        isOpen = !!open[g.id];
      return [/*#__PURE__*/React.createElement("tr", {
        key: g.id,
        className: "grp" + done(t),
        onClick: () => setOpen(o => ({
          ...o,
          [g.id]: !o[g.id]
        }))
      }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
        className: "caret"
      }, isOpen ? "▾" : "▸"), g.name, " ", /*#__PURE__*/React.createElement("span", {
        className: "nsz"
      }, g.lines.length, " sizes")), /*#__PURE__*/React.createElement("td", null, OWNER_LABEL[g.owner]), cells(t, priceText(t))), ...(isOpen ? g.lines.map(l => {
        const lt = {
          ...l,
          plan: l.goal * l.price,
          val: l.made * l.price
        };
        return /*#__PURE__*/React.createElement("tr", {
          key: l.k,
          className: "sub" + done(lt)
        }, /*#__PURE__*/React.createElement("td", null, l.name), /*#__PURE__*/React.createElement("td", null), cells(lt, l.price ? money(l.price) : "—"));
      }) : [])];
    })), /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Total"), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, T.goal), /*#__PURE__*/React.createElement("td", null, T.made), /*#__PURE__*/React.createElement("td", null, T.sold || 0), /*#__PURE__*/React.createElement("td", null, T.left), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, money(T.plan)), /*#__PURE__*/React.createElement("td", null, money(T.val)))))), /*#__PURE__*/React.createElement("div", {
      className: "sumtools"
    }, /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => setOpen(Object.fromEntries(groups.filter(g => g.sized).map(g => [g.id, true])))
    }, "Expand all"), /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => setOpen({})
    }, "Collapse all")));
  }
  function Summary({
    ev,
    items,
    hiddenItems = [],
    hiddenWho,
    stat
  }) {
    const [open, setOpen] = useState({}); // products with sizes start collapsed
    const groups = [];
    const build = i => {
      const own = ownerOf(i),
        lines = [];
      rows(i).forEach(s => {
        const k = key(ev.id, i.id, s.id),
          st = stat(k, s),
          j = st.j,
          a = st.a;
        const goal = +s.goal || 0,
          jg = share(goal, own, "jen"),
          ag = share(goal, own, "alison");
        lines.push({
          k,
          name: s.whole ? i.name : s.label,
          owner: own,
          goal,
          made: j + a,
          j,
          a,
          sold: st.sold,
          price: st.price,
          jLeft: jg ? Math.max(0, jg - j) : null,
          aLeft: ag ? Math.max(0, ag - a) : null
        });
      });
      return {
        id: i.id,
        name: i.name,
        owner: own,
        sized: !!(i.sizes && i.sizes.length),
        lines
      };
    };
    items.forEach(i => groups.push(build(i)));
    // The other person's solo products are hidden as tiles in this app, but still count in every total,
    // so all three apps show the same numbers.
    const hidden = hiddenItems.map(build),
      hiddenLines = hidden.flatMap(g => g.lines);
    const all = [...groups.flatMap(g => g.lines), ...hiddenLines];
    if (!all.length) return null;
    const sumOf = (ls, f) => ls.reduce((t, x) => t + f(x), 0);
    const tot = ls => ({
      goal: sumOf(ls, x => x.goal),
      made: sumOf(ls, x => x.made),
      sold: ls.some(x => x.sold != null) ? sumOf(ls, x => x.sold || 0) : null,
      jLeft: ls.some(x => x.jLeft != null) ? sumOf(ls, x => x.jLeft || 0) : null,
      aLeft: ls.some(x => x.aLeft != null) ? sumOf(ls, x => x.aLeft || 0) : null,
      plan: sumOf(ls, x => x.goal * x.price),
      val: sumOf(ls, x => x.made * x.price),
      lo: Math.min(...ls.map(x => x.price)),
      hi: Math.max(...ls.map(x => x.price)),
      a: sumOf(ls, x => x.a),
      j: sumOf(ls, x => x.j),
      aVal: sumOf(ls, x => x.a * x.price),
      jVal: sumOf(ls, x => x.j * x.price)
    });
    const T = tot(all);
    const left = (goal, made) => goal ? made >= goal ? "✓" : goal - made : "—";
    const cells = (t, price) => [/*#__PURE__*/React.createElement("td", {
      key: "g"
    }, t.goal || "—"), /*#__PURE__*/React.createElement("td", {
      key: "m"
    }, t.made), /*#__PURE__*/React.createElement("td", {
      key: "s"
    }, t.sold == null ? "—" : t.sold), /*#__PURE__*/React.createElement("td", {
      key: "l"
    }, left(t.goal, t.made)), /*#__PURE__*/React.createElement("td", {
      key: "jl"
    }, t.jLeft == null ? "—" : t.jLeft || "✓"), /*#__PURE__*/React.createElement("td", {
      key: "al"
    }, t.aLeft == null ? "—" : t.aLeft || "✓"), /*#__PURE__*/React.createElement("td", {
      key: "p"
    }, price), /*#__PURE__*/React.createElement("td", {
      key: "pv"
    }, t.plan ? money(t.plan) : "—"), /*#__PURE__*/React.createElement("td", {
      key: "mv"
    }, t.val ? money(t.val) : "—")];
    const priceText = t => !t.hi ? "—" : t.lo === t.hi ? money(t.lo) : `${money(t.lo)}–${money(t.hi)}`;
    return /*#__PURE__*/React.createElement("div", {
      className: "sum"
    }, /*#__PURE__*/React.createElement("div", {
      className: "cards"
    }, [["Alison", T.aVal, `${T.a} made · ${T.aLeft || 0} left to make`], ["Jen", T.jVal, `${T.j} made · ${T.jLeft || 0} left to make`], ["Total made", T.val, `${T.made} of ${T.goal} goal · ${T.sold || 0} sold · ${money(T.plan)} planned`]].map(([l, v, s]) => /*#__PURE__*/React.createElement("div", {
      key: l
    }, /*#__PURE__*/React.createElement("span", null, l), /*#__PURE__*/React.createElement("b", null, money(v)), /*#__PURE__*/React.createElement("small", null, s)))), /*#__PURE__*/React.createElement("div", {
      className: "tbl"
    }, /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, ["Product", "Owner", "Goal", "Made", "Sold", "Left", "Jen left", "Alison left", "Price", "Planned value", "Made value"].map(h => /*#__PURE__*/React.createElement("th", {
      key: h
    }, h)))), /*#__PURE__*/React.createElement("tbody", null, groups.map(g => {
      if (!g.sized) {
        const l = g.lines[0];
        return /*#__PURE__*/React.createElement("tr", {
          key: g.id,
          className: l.goal && l.made >= l.goal ? "done" : ""
        }, /*#__PURE__*/React.createElement("td", null, g.name), /*#__PURE__*/React.createElement("td", null, OWNER_LABEL[g.owner]), cells({
          ...l,
          plan: l.goal * l.price,
          val: l.made * l.price
        }, l.price ? money(l.price) : "—"));
      }
      const t = tot(g.lines),
        isOpen = !!open[g.id];
      return [/*#__PURE__*/React.createElement("tr", {
        key: g.id,
        className: "grp" + (t.goal && t.made >= t.goal ? " done" : ""),
        onClick: () => setOpen(o => ({
          ...o,
          [g.id]: !o[g.id]
        }))
      }, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
        className: "caret"
      }, isOpen ? "▾" : "▸"), g.name, " ", /*#__PURE__*/React.createElement("span", {
        className: "nsz"
      }, g.lines.length, " sizes")), /*#__PURE__*/React.createElement("td", null, OWNER_LABEL[g.owner]), cells(t, priceText(t))), ...(isOpen ? g.lines.map(l => /*#__PURE__*/React.createElement("tr", {
        key: l.k,
        className: "sub" + (l.goal && l.made >= l.goal ? " done" : "")
      }, /*#__PURE__*/React.createElement("td", null, l.name), /*#__PURE__*/React.createElement("td", null), cells({
        ...l,
        plan: l.goal * l.price,
        val: l.made * l.price
      }, l.price ? money(l.price) : "—"))) : [])];
    }), hiddenLines.length > 0 && (() => {
      const t = tot(hiddenLines);
      return /*#__PURE__*/React.createElement("tr", {
        className: "hid"
      }, /*#__PURE__*/React.createElement("td", null, hiddenWho === "jen" ? "Jen" : "Alison", "-only products (", hidden.length, "), shown in ", hiddenWho === "jen" ? "Hen House" : "Timber & Twine"), /*#__PURE__*/React.createElement("td", null, hiddenWho === "jen" ? "Jen only" : "Alison only"), cells(t, priceText(t)));
    })()), /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Total"), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, T.goal), /*#__PURE__*/React.createElement("td", null, T.made), /*#__PURE__*/React.createElement("td", null, T.sold || 0), /*#__PURE__*/React.createElement("td", null, Math.max(0, T.goal - T.made)), /*#__PURE__*/React.createElement("td", null, T.jLeft || 0), /*#__PURE__*/React.createElement("td", null, T.aLeft || 0), /*#__PURE__*/React.createElement("td", null), /*#__PURE__*/React.createElement("td", null, money(T.plan)), /*#__PURE__*/React.createElement("td", null, money(T.val)))))), /*#__PURE__*/React.createElement("div", {
      className: "sumtools"
    }, /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => setOpen(Object.fromEntries(groups.filter(g => g.sized).map(g => [g.id, true])))
    }, "Expand all"), /*#__PURE__*/React.createElement("button", {
      className: "lnk",
      onClick: () => setOpen({})
    }, "Collapse all")));
  }

  // Name matching for "Add from catalog": "Leggy Frogs" and "leggy frog" are the same product.
  const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(w => w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w).join(" ");
  const localDay = iso => {
    const d = iso ? new Date(iso) : new Date();
    return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const NEW = "__new__";

  /* hh (Hen House app only): { products, setProducts, sales } — the app's own live lists, so a stock change made here
     goes through the app and isn't overwritten by it. onTtChange (Timber & Twine app only): reload its product grid. */
  // Date box that keeps what you pick/type on screen and saves once it's a full date
  // (the box sends blanks while you're mid-typing, which used to wipe it).
  function DateBox({
    value,
    onSave
  }) {
    const [v, setV] = useState(value);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
      if (!busy) setV(value);
    }, [value]);
    // Chrome reports a "full" date while you're still typing the year (0002, 0020…), so only real years count,
    // and it waits a moment after the last keystroke.
    const ok = nv => {
      const y = +String(nv).slice(0, 4);
      return /^\d{4}-\d{2}-\d{2}$/.test(nv) && y >= 2000 && y <= 2100;
    };
    const commit = async nv => {
      if (nv === value || busy) return;
      setBusy(true);
      await onSave(nv);
      setBusy(false);
    };
    return /*#__PURE__*/React.createElement("span", {
      style: {
        display: "flex",
        alignItems: "center",
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("input", {
      type: "date",
      value: v,
      onClick: e => {
        try {
          e.target.showPicker && e.target.showPicker();
        } catch (x) {}
      },
      onChange: e => {
        const nv = e.target.value;
        setV(nv);
        clearTimeout(window.__bgDateT);
        if (ok(nv)) window.__bgDateT = setTimeout(() => commit(nv), 900);
      },
      onBlur: e => {
        const nv = e.target.value;
        clearTimeout(window.__bgDateT);
        if (!nv && value) commit("");else if (ok(nv)) commit(nv);
      }
    }), busy && /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11
      }
    }, "Saving…"));
  }
  function BoothGoals({
    app,
    hh,
    onTtChange
  }) {
    const canJen = app !== "tt",
      canAli = app !== "hh";
    const hide = app === "hh" ? "alison" : app === "tt" ? "jen" : null;
    const [goals, setGoals] = useState(() => LS.get("goals", null));
    const [jen, setJen] = useState(() => LS.get("jen", {}));
    const [ali, setAli] = useState(() => LS.get("ali", {}));
    const [hhP, setHhP] = useState(() => LS.get("hh_prods", []));
    const [hhS, setHhS] = useState([]);
    const [ttP, setTtP] = useState(() => LS.get("tt_prods", []));
    const [ttSold, setTtSold] = useState({});
    const [loaded, setLoaded] = useState(false);
    const [evId, setEvId] = useState(() => LS.get("ev_" + app, null));
    const [err, setErr] = useState("");
    const [msg, setMsg] = useState("");
    const [newEv, setNewEv] = useState(null);
    const [q, setQ] = useState("");
    const [sortBy, setSortBy] = useState(() => LS.get("sort_" + app, "added"));
    const [ed, setEd] = useState(null);
    const [cat, setCat] = useState(null); // "Add from catalog" panel search text, or null when closed
    const [catType, setCatType] = useState("Crochet");
    const [busy, setBusy] = useState(false);
    const [drag, setDrag] = useState(null); // { itemId, from, over } while a size is being dragged

    const toast = m => {
      setMsg(m);
      clearTimeout(toast.t);
      toast.t = setTimeout(() => setMsg(""), 3500);
    };
    const hhProds = hh ? hh.products || [] : hhP;
    const hhSales = hh ? hh.sales || [] : hhS;
    const loadSold = async g0 => {
      const want = [];
      (g0 && g0.events ? g0.events : []).forEach(e => e.items.forEach(i => rows(i).forEach(s => {
        if (s.aliId) want.push({
          id: s.aliId,
          since: s.aliAt || "1970-01-01"
        });
      })));
      if (!want.length) {
        setTtSold({});
        return;
      }
      try {
        const r = await getJSON(`${TT}/sold`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            items: want
          })
        });
        setTtSold(r.sold || {});
      } catch (e) {}
    };
    const loadTT = async () => {
      const p = (await getJSON(`${TT}/products`)).products || [];
      setTtP(p);
      LS.set("tt_prods", p);
      return p;
    };
    const load = useCallback(async () => {
      const bad = [];
      let g0 = null;
      try {
        const g = await kvGet(GK);
        g0 = g && g.events ? g : DEFAULT;
        setGoals(g0);
        LS.set("goals", g0);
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
      if (!hh) {
        try {
          const p = await kvGet("hhc_prods");
          if (Array.isArray(p)) {
            setHhP(p);
            LS.set("hh_prods", p);
          }
        } catch (e) {
          bad.push("Hen House inventory");
        }
        try {
          const s = await kvGet("hhc_sales");
          if (Array.isArray(s)) setHhS(s);
        } catch (e) {}
      }
      try {
        await loadTT();
      } catch (e) {
        bad.push("Timber & Twine inventory");
      }
      await loadSold(g0);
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

    /* ---------- inventory: read stock, change stock, count sales ---------- */
    const hhById = id => hhProds.find(p => p.id === id);
    const ttById = id => ttP.find(p => p.id === id);
    // Made = what's on hand. Linked rows read the linked product's stock; unlinked rows use the old manual count.
    const stat = (k, s) => {
      const jp = s.jenId && hhById(s.jenId),
        ap = s.aliId && ttById(s.aliId);
      const j = s.jenId ? jp ? Math.max(0, +jp.stock || 0) : 0 : jen[k] || 0;
      const a = s.aliId ? ap ? Math.max(0, +ap.stock || 0) : 0 : ali[k] || 0;
      let js = null,
        as = null;
      if (s.jenId) {
        const since = localDay(s.jenAt);
        js = hhSales.reduce((t, sale) => String(sale.date || "") >= since ? t + (sale.items || []).filter(it => it.id === s.jenId).reduce((u, it) => u + (+it.qty || 0), 0) : t, 0);
      }
      if (s.aliId) as = ttSold[s.aliId] || 0;
      // Linked rows take their price from the product (Jen's first), so goal and catalog never disagree.
      const price = jp ? +jp.price || 0 : ap ? +ap.price || 0 : +s.price || 0;
      const priceNote = jp && ap && Math.abs((+jp.price || 0) - (+ap.price || 0)) > 0.001 ? `Alison's price is ${money(ap.price)}` : "";
      return {
        j,
        a,
        js,
        as,
        price,
        priceNote,
        sold: js == null && as == null ? null : (js || 0) + (as || 0),
        jLinked: !!s.jenId,
        aLinked: !!s.aliId,
        jMissing: !!s.jenId && !jp,
        aMissing: !!s.aliId && !ap
      };
    };
    async function adjHH(id, delta) {
      if (!delta) return;
      if (hh) {
        hh.setProducts(prev => prev.map(p => p.id === id ? {
          ...p,
          stock: Math.max(0, (+p.stock || 0) + delta)
        } : p));
        return;
      }
      const cur = await kvGet("hhc_prods");
      if (!Array.isArray(cur)) throw new Error("no products");
      const next = cur.map(p => p.id === id ? {
        ...p,
        stock: Math.max(0, (+p.stock || 0) + delta)
      } : p);
      await kvPut("hhc_prods", next);
      setHhP(next);
      LS.set("hh_prods", next);
    }
    async function adjTT(id, delta) {
      if (!delta) return;
      const r = await getJSON(`${TT}/stock-adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          id,
          delta
        })
      });
      setTtP(prev => prev.map(p => p.id === id ? {
        ...p,
        stock: r.stock,
        trackStock: true
      } : p));
      if (onTtChange) onTtChange();
    }
    async function setManual(who, k, v) {
      v = int0(v);
      if (who === "jen") {
        setJen(p => ({
          ...p,
          [k]: v
        }));
        const cur = (await kvGet(JK)) || {};
        cur[k] = v;
        await kvPut(JK, cur);
        LS.set("jen", cur);
      } else {
        setAli(p => ({
          ...p,
          [k]: v
        }));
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
      }
    }
    async function bump(who, k, s, delta) {
      try {
        if (who === "jen" && s.jenId) await adjHH(s.jenId, delta);else if (who === "ali" && s.aliId) await adjTT(s.aliId, delta);else await setManual(who, k, ((who === "jen" ? jen[k] : ali[k]) || 0) + delta);
      } catch (e) {
        toast(`Couldn't save ${who === "jen" ? "Jen's" : "Alison's"} count. Try again.`);
        load();
      }
    }
    async function createHH(name, category, price, grp, sizeLabel) {
      const like = hhProds.find(p => (p.cat || "") === category);
      const p = {
        id: Math.random().toString(36).slice(2, 10),
        name,
        cat: category || "Crochet",
        price: +price || 0,
        cost: 0,
        taxable: like ? !!like.taxable : true,
        stock: 0,
        emoji: "🧶",
        salePrice: "",
        saleStart: "",
        saleEnd: "",
        grp: grp || "",
        sizeLabel: sizeLabel || ""
      };
      if (hh) hh.setProducts(prev => [...prev, p]);else {
        const cur = await kvGet("hhc_prods");
        if (!Array.isArray(cur)) throw new Error("no products");
        const next = [...cur, p];
        await kvPut("hhc_prods", next);
        setHhP(next);
        LS.set("hh_prods", next);
      }
      return p.id;
    }
    async function createTT(name, category, price) {
      const r = await getJSON(`${TT}/products`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name,
          category: category || "Crochet",
          price: +price || 0,
          stock: 0,
          trackStock: true,
          variablePrice: false
        })
      });
      await loadTT();
      if (onTtChange) onTtChange();
      return r.id;
    }
    async function priceHH(id, price) {
      if (hh) {
        hh.setProducts(prev => prev.map(p => p.id === id ? {
          ...p,
          price
        } : p));
        return;
      }
      const cur = await kvGet("hhc_prods");
      if (!Array.isArray(cur)) throw new Error("no products");
      const next = cur.map(p => p.id === id ? {
        ...p,
        price
      } : p);
      await kvPut("hhc_prods", next);
      setHhP(next);
      LS.set("hh_prods", next);
    }
    async function priceTT(id, price) {
      await getJSON(`${TT}/price`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          id,
          price
        })
      });
      setTtP(prev => prev.map(p => p.id === id ? {
        ...p,
        price
      } : p));
      if (onTtChange) onTtChange();
    }
    // Price typed in Booth Goals goes to the goal and to every linked product.
    async function pushPrice(row, price) {
      if (row.jenId && hhById(row.jenId)) await priceHH(row.jenId, price);
      if (row.aliId && ttById(row.aliId)) await priceTT(row.aliId, price);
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
    const style = /*#__PURE__*/React.createElement("style", null, CSS + YCSS);
    if (!ev) return /*#__PURE__*/React.createElement("div", {
      className: "bgz"
    }, style, /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "No events yet."));
    const items = ev.items.filter(i => ownerOf(i) !== hide);
    const qq = q.trim().toLowerCase();
    const shown = !qq ? items : items.filter(i => [i.name, i.category, i.notes, OWNER_LABEL[ownerOf(i)], ...(i.sizes || []).map(s => s.label)].join(" ").toLowerCase().includes(qq));
    const leftOf = i => rows(i).reduce((t, s) => {
      const st = stat(key(ev.id, i.id, s.id), s);
      return t + Math.max(0, (+s.goal || 0) - st.j - st.a);
    }, 0);
    const sorted = [...shown];
    if (sortBy === "az") sorted.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "za") sorted.sort((a, b) => b.name.localeCompare(a.name));
    if (sortBy === "left") sorted.sort((a, b) => leftOf(b) - leftOf(a));
    if (sortBy === "sizes") sorted.sort((a, b) => ((a.sizes || []).length > 0) - ((b.sizes || []).length > 0));
    const cats = [...new Set(sorted.map(i => i.category || "Other"))];
    const linkedIds = new Set();
    ev.items.forEach(i => rows(i).forEach(s => {
      if (s.jenId) linkedIds.add("h:" + s.jenId);
      if (s.aliId) linkedIds.add("t:" + s.aliId);
    }));

    /* ---------- edit form, with inventory links per row ---------- */
    // Only offer products of the goal's own type (e.g. Crochet), so honey and breads stay out of the list.
    const sameType = (c, goalType) => {
      const a = String(c || "").trim().toLowerCase(),
        b = String(goalType || "").trim().toLowerCase() || "crochet";
      return a === b || b.includes("croch") && a.includes("croch");
    };
    const pickList = (prods, want) => {
      const w = norm(want).split(" ").filter(Boolean);
      const score = p => {
        const n = norm(p.name);
        return w.filter(t => n.includes(t)).length;
      };
      return [...prods].sort((a, b) => score(b) - score(a) || String(a.name).localeCompare(String(b.name)));
    };
    const editForm = () => {
      const e = ed,
        hasSizes = e.sizes.length > 0,
        own = ownerOf(e);
      const setSz = (n, patch) => setEd({
        ...e,
        sizes: e.sizes.map((z, m) => m === n ? {
          ...z,
          ...patch
        } : z)
      });
      const linkRow = (row, label, set) => {
        const want = e.name + (label ? " " + label : "");
        return /*#__PURE__*/React.createElement("div", {
          className: "line",
          style: {
            marginTop: -2
          }
        }, own !== "alison" && /*#__PURE__*/React.createElement("label", {
          className: "fld",
          style: {
            flex: 1,
            minWidth: 220
          }
        }, label ? `${label}: ` : "", "Jen's product (Hen House inventory)", /*#__PURE__*/React.createElement("select", {
          value: row.jenId || "",
          onChange: v => set({
            jenId: v.target.value || ""
          })
        }, /*#__PURE__*/React.createElement("option", {
          value: ""
        }, "Not linked"), /*#__PURE__*/React.createElement("option", {
          value: NEW
        }, "➕ Create “", want, "” in Hen House"), pickList(hhProds.filter(p => sameType(p.cat, e.category) || p.id === row.jenId), want).map(p => /*#__PURE__*/React.createElement("option", {
          key: p.id,
          value: p.id
        }, p.name, p.sizeLabel ? ` – ${p.sizeLabel}` : "", " · ", +p.stock || 0, " in stock · ID ", p.id, linkedIds.has("h:" + p.id) && p.id !== row.jenId ? " · used by another goal" : "")))), own !== "jen" && /*#__PURE__*/React.createElement("label", {
          className: "fld",
          style: {
            flex: 1,
            minWidth: 220
          }
        }, label ? `${label}: ` : "", "Alison's product (Timber & Twine inventory)", /*#__PURE__*/React.createElement("select", {
          value: row.aliId || "",
          onChange: v => set({
            aliId: v.target.value || ""
          })
        }, /*#__PURE__*/React.createElement("option", {
          value: ""
        }, "Not linked"), /*#__PURE__*/React.createElement("option", {
          value: NEW
        }, "➕ Create “", want, "” in Timber & Twine"), pickList(ttP.filter(p => sameType(p.category, e.category) || p.id === row.aliId), want).map(p => /*#__PURE__*/React.createElement("option", {
          key: p.id,
          value: p.id
        }, p.name, " · ", +p.stock || 0, " in stock · ID ", p.id, linkedIds.has("t:" + p.id) && p.id !== row.aliId ? " · used by another goal" : "")))));
      };
      const save = async () => {
        if (busy) return;
        setBusy(true);
        try {
          const {
            isNew,
            ...it
          } = e;
          const old = isNew ? null : ev.items.find(i => i.id === e.id);
          const name = e.name.trim(),
            category = e.category.trim() || "Other";
          const now = new Date().toISOString();
          // Work out each row's links: create new products, move existing counts into stock, keep counts on unlink.
          const fix = async (row, oldRow, sizeLabel, price, k) => {
            const out = {
              ...row
            };
            for (const who of ["jen", "ali"]) {
              const f = who === "jen" ? "jenId" : "aliId",
                at = who === "jen" ? "jenAt" : "aliAt";
              const allowed = who === "jen" ? ownerOf(e) !== "alison" : ownerOf(e) !== "jen";
              let id = allowed ? row[f] || "" : "";
              const was = oldRow && oldRow[f] || "";
              if (id === NEW) id = who === "jen" ? await createHH(sizeLabel ? `${name} – ${sizeLabel}` : name, category, price, sizeLabel ? name : "", sizeLabel || "") : await createTT(sizeLabel ? `${name} – ${sizeLabel}` : name, category, price);
              if (id !== was) {
                const manual = (who === "jen" ? jen[k] : ali[k]) || 0;
                if (id && !was && manual > 0) {
                  if (who === "jen") await adjHH(id, manual);else await adjTT(id, manual);
                  await setManual(who, k, 0);
                }
                if (!id && was) {
                  const p = who === "jen" ? hhById(was) : ttById(was);
                  if (p) await setManual(who, k, +p.stock || 0);
                }
                out[at] = id ? now : "";
              }
              out[f] = id;
              if (!id) delete out[at];
            }
            return out;
          };
          let item = {
            ...it,
            name,
            category,
            sizes: e.sizes.map(s => ({
              ...s,
              label: s.label.trim()
            }))
          };
          if (item.sizes.length) {
            const sizes = [];
            for (const s of item.sizes) sizes.push(await fix(s, old && (old.sizes || []).find(z => z.id === s.id), s.label, +s.price || +item.price || 0, key(ev.id, item.id, s.id)));
            item.sizes = sizes;
            delete item.jenId;
            delete item.aliId;
            delete item.jenAt;
            delete item.aliAt;
          } else item = await fix(item, old && !(old.sizes || []).length ? old : null, "", item.price, key(ev.id, item.id, "_"));
          // Prices changed in the form go to the linked products too.
          const oldRows = old ? rows(old) : [];
          for (const r of rows(item)) {
            const before = oldRows.find(z => z.id === r.id),
              stEff = stat(key(ev.id, item.id, r.id), before || {});
            const typed = +r.price || 0,
              was = before ? stEff.price : null;
            if (typed > 0 && typed !== was) await pushPrice(r, typed);
          }
          setEd(null);
          await saveEv(x => ({
            ...x,
            items: isNew ? [...x.items, item] : x.items.map(i => i.id === item.id ? item : i)
          }));
          await loadSold(null);
        } catch (er) {
          toast("Couldn't update inventory. Check signal and try again.");
        }
        setBusy(false);
        load();
      };
      return /*#__PURE__*/React.createElement("div", {
        className: "form"
      }, /*#__PURE__*/React.createElement("div", {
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
        value: own,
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
      }))), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, /*#__PURE__*/React.createElement("label", {
        className: "fld",
        style: {
          flex: 1
        }
      }, hasSizes ? "Pattern link (all sizes)" : "Pattern link", /*#__PURE__*/React.createElement("input", {
        type: "url",
        value: e.pattern || "",
        placeholder: "https://docs.google.com/…",
        onChange: v => setEd({
          ...e,
          pattern: v.target.value.trim()
        })
      }))), !hasSizes && linkRow(e, "", patch => setEd({
        ...e,
        ...patch
      })), e.sizes.map((s, n) => /*#__PURE__*/React.createElement("div", {
        key: s.id,
        style: {
          borderTop: "1px dashed var(--line)",
          paddingTop: 8,
          marginTop: 4
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "line"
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
      }, "Remove size")), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, /*#__PURE__*/React.createElement("label", {
        className: "fld",
        style: {
          flex: 1
        }
      }, (s.label || `Size ${n + 1}`) + " pattern link (optional)", /*#__PURE__*/React.createElement("input", {
        type: "url",
        value: s.pattern || "",
        placeholder: "https://docs.google.com/…",
        onChange: v => setSz(n, {
          pattern: v.target.value.trim()
        })
      }))), linkRow(s, s.label || `Size ${n + 1}`, patch => setSz(n, patch)))), /*#__PURE__*/React.createElement("button", {
        className: "btn",
        style: {
          marginTop: 8
        },
        onClick: () => setEd({
          ...e,
          sizes: [...e.sizes, {
            id: "size-" + rid(),
            label: "",
            goal: 0,
            price: hasSizes ? 0 : e.price || 0
          }]
        })
      }, hasSizes ? "+ Add another size" : "+ Add sizes"), /*#__PURE__*/React.createElement("p", {
        className: "hint",
        style: {
          margin: "8px 0 0"
        }
      }, "Linked products: tapping + adds to that inventory, and selling it takes it out. Counts already entered move into stock when you link. Removing a goal or a link never deletes the product."), /*#__PURE__*/React.createElement("div", {
        className: "line",
        style: {
          marginTop: 8,
          marginBottom: 0
        }
      }, /*#__PURE__*/React.createElement("button", {
        className: "btn pri",
        disabled: busy || !e.name.trim() || e.sizes.some(s => !s.label.trim()),
        onClick: save
      }, busy ? "Saving…" : "Save"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        onClick: () => setEd(null)
      }, "Cancel")));
    };

    /* ---------- "Add from catalog": both catalogs side by side, matched by name ---------- */
    // "Leggy Frog - Giant" → base "Leggy Frog", size "Giant". Hen House's own size groups (grp/sizeLabel) win.
    const split = (name, grp, sizeLabel) => {
      if ((grp || "").trim()) return [grp.trim(), (sizeLabel || name || "").trim()];
      const m = String(name || "").match(/^(.*\S)\s+[-–]\s+(\S.*)$/);
      return m ? [m[1], m[2]] : [String(name || "").trim(), ""];
    };
    // Link one goal row to a product. Counts already typed in for that row move into the product's stock.
    async function attach(item, row, who, prodId, now) {
      const f = who === "jen" ? "jenId" : "aliId",
        at = who === "jen" ? "jenAt" : "aliAt";
      if (row[f]) return row;
      const k = key(ev.id, item.id, row.id),
        manual = (who === "jen" ? jen[k] : ali[k]) || 0;
      if (manual > 0) {
        if (who === "jen") await adjHH(prodId, manual);else await adjTT(prodId, manual);
        await setManual(who, k, 0);
      }
      return {
        ...row,
        [f]: prodId,
        [at]: now
      };
    }
    const catalogPanel = () => {
      const groups = {};
      const put = (who, p, nm, grp, sl, c) => {
        const [base, label] = split(nm, grp, sl),
          k = norm(base);
        const x = groups[k] = groups[k] || {
          key: k,
          name: base,
          cat: c,
          jen: [],
          ali: []
        };
        x.cat = x.cat || c;
        x[who].push({
          p,
          label
        });
      };
      hhProds.filter(p => p.active !== false && !linkedIds.has("h:" + p.id)).forEach(p => put("jen", p, p.name, p.grp, p.sizeLabel, p.cat));
      ttP.filter(p => !linkedIds.has("t:" + p.id)).forEach(p => put("ali", p, p.name, "", "", p.category));
      const t = (cat || "").trim().toLowerCase();
      const types = [...new Set(Object.values(groups).map(x => x.cat || "Other"))].sort();
      const tp = types.includes(catType) ? catType : "";
      const goalFor = x => ev.items.find(i => norm(i.name) === x.key);
      const list = Object.values(groups).filter(x => !tp || (x.cat || "Other") === tp).filter(x => !t || [x.name, x.cat].join(" ").toLowerCase().includes(t)).filter(x => app === "hh" ? x.jen.length : app === "tt" ? x.ali.length : true).sort((a, b) => !!(b.jen.length && b.ali.length) - !!(a.jen.length && a.ali.length) || a.name.localeCompare(b.name));
      // Rows for a set of products: one row per size name; a product with no size becomes "Regular" when the other side has sizes.
      const plan = x => {
        const sized = [...x.jen, ...x.ali].some(r => r.label);
        const byLabel = {};
        ["jen", "ali"].forEach(who => x[who].forEach(r => {
          const l = r.label || (sized ? "Regular" : "");
          const k2 = norm(l);
          (byLabel[k2] = byLabel[k2] || {
            label: l
          })[who] = byLabel[k2][who] || r.p;
        }));
        return {
          sized,
          rows: Object.values(byLabel)
        };
      };
      const add = async x => {
        if (busy) return;
        setBusy(true);
        try {
          const now = new Date().toISOString(),
            {
              sized,
              rows: pr
            } = plan(x),
            existing = goalFor(x);
          if (existing) {
            let item = JSON.parse(JSON.stringify(existing));
            if (!sized && !(item.sizes || []).length) {
              let row = {
                id: "_",
                jenId: item.jenId,
                aliId: item.aliId,
                jenAt: item.jenAt,
                aliAt: item.aliAt
              };
              if (pr[0].jen && ownerOf(item) !== "alison") row = await attach(item, row, "jen", pr[0].jen.id, now);
              if (pr[0].ali && ownerOf(item) !== "jen") row = await attach(item, row, "ali", pr[0].ali.id, now);
              item = {
                ...item,
                jenId: row.jenId,
                aliId: row.aliId,
                jenAt: row.jenAt,
                aliAt: row.aliAt
              };
            } else if (!(item.sizes || []).length) {
              toast(`${item.name} has no sizes yet. Use ✎ to split it into sizes first, then link each one.`);
              setBusy(false);
              return;
            } else if (!sized) {
              toast(`${item.name} has sizes but this product doesn't. Use ✎ on the tile to pick which size it belongs to.`);
              setBusy(false);
              return;
            } else {
              const sizes = [...item.sizes];
              for (const r of pr) {
                let n = sizes.findIndex(z => norm(z.label) === norm(r.label));
                if (n < 0) {
                  sizes.push({
                    id: "size-" + rid(),
                    label: r.label || "Regular",
                    goal: 0,
                    price: +(r.jen || r.ali).price || 0
                  });
                  n = sizes.length - 1;
                }
                if (r.jen) sizes[n] = await attach(item, sizes[n], "jen", r.jen.id, now);
                if (r.ali) sizes[n] = await attach(item, sizes[n], "ali", r.ali.id, now);
              }
              item.sizes = sizes;
            }
            const hasJ = rows(item).some(z => z.jenId),
              hasA = rows(item).some(z => z.aliId);
            if (ownerOf(item) !== "joint" && hasJ && hasA) item.owner = "joint";
            if (await updItem(item.id, () => item)) toast(`Linked ${item.name} to inventory.`);
          } else {
            const hasJ = x.jen.length > 0,
              hasA = x.ali.length > 0;
            const item = {
              id: "item-" + rid(),
              name: x.name,
              category: x.cat || "Other",
              owner: hasJ && hasA ? "joint" : hasJ ? "jen" : "alison",
              goal: 0,
              price: 0,
              sizes: []
            };
            if (sized) item.sizes = pr.map(r => ({
              id: "size-" + rid(),
              label: r.label,
              goal: 0,
              price: +(r.jen || r.ali).price || 0,
              ...(r.jen ? {
                jenId: r.jen.id,
                jenAt: now
              } : {}),
              ...(r.ali ? {
                aliId: r.ali.id,
                aliAt: now
              } : {})
            }));else {
              const r = pr[0];
              item.price = +(r.jen || r.ali).price || 0;
              if (r.jen) {
                item.jenId = r.jen.id;
                item.jenAt = now;
              }
              if (r.ali) {
                item.aliId = r.ali.id;
                item.aliAt = now;
              }
            }
            if (await saveEv(e => ({
              ...e,
              items: [...e.items, item]
            }))) toast(`${x.name} added. Set its goal on the tile.`);
          }
          await loadSold(null);
        } catch (er) {
          toast("Couldn't update inventory. Check signal and try again.");
        }
        setBusy(false);
        load();
      };
      return /*#__PURE__*/React.createElement("div", {
        className: "wide",
        style: {
          marginBottom: 12
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "line",
        style: {
          justifyContent: "space-between"
        }
      }, /*#__PURE__*/React.createElement("b", null, "Add from catalog"), /*#__PURE__*/React.createElement("button", {
        className: "lnk",
        onClick: () => setCat(null)
      }, "Close")), /*#__PURE__*/React.createElement("p", {
        className: "hint"
      }, "Products from both catalogs, grouped by name with their sizes. If it's already a goal, “Link to goal” connects it instead of adding a second one. Only what you add here shows in Booth Goals."), /*#__PURE__*/React.createElement("div", {
        className: "line"
      }, /*#__PURE__*/React.createElement("select", {
        value: tp,
        onChange: e => setCatType(e.target.value)
      }, /*#__PURE__*/React.createElement("option", {
        value: ""
      }, "All types"), types.map(c => /*#__PURE__*/React.createElement("option", {
        key: c,
        value: c
      }, c))), /*#__PURE__*/React.createElement("input", {
        className: "search",
        type: "search",
        autoFocus: true,
        value: cat,
        onChange: e => setCat(e.target.value),
        placeholder: "🔍 Search both catalogs…"
      })), /*#__PURE__*/React.createElement("div", {
        className: "ylist",
        style: {
          maxHeight: 380,
          overflow: "auto"
        }
      }, !list.length && /*#__PURE__*/React.createElement("p", {
        className: "hint",
        style: {
          padding: "10px 0"
        }
      }, "Nothing left to add", t ? " that matches" : "", "."), list.slice(0, 200).map(x => {
        const gl = goalFor(x),
          sz = who => x[who].map(r => r.label).filter(Boolean);
        return /*#__PURE__*/React.createElement("div", {
          className: "yrow",
          key: x.key
        }, /*#__PURE__*/React.createElement("div", {
          className: "what"
        }, /*#__PURE__*/React.createElement("b", null, x.name), /*#__PURE__*/React.createElement("small", null, x.cat || "Other", gl ? ` · already a goal: ${gl.name}` : ""), /*#__PURE__*/React.createElement("small", {
          className: "pid"
        }, [...x.jen.map(r => `Jen ${r.label ? r.label + " " : ""}ID ${r.p.id}`), ...x.ali.map(r => `Alison ${r.label ? r.label + " " : ""}ID ${r.p.id}`)].join(" · "))), x.jen.length > 0 && /*#__PURE__*/React.createElement("span", {
          className: "chip jen"
        }, "Jen ✓", sz("jen").length ? ` · ${sz("jen").join(", ")}` : ""), x.ali.length > 0 && /*#__PURE__*/React.createElement("span", {
          className: "chip alison"
        }, "Alison ✓", sz("ali").length ? ` · ${sz("ali").join(", ")}` : ""), /*#__PURE__*/React.createElement("button", {
          className: "btn",
          disabled: busy,
          onClick: () => add(x)
        }, gl ? "🔗 Link to goal" : "+ Add"));
      })));
    };

    // Drag a size by its ⠿ handle to reorder it inside its tile. Pointer events, so it works with touch and mouse.
    const startDrag = (e, item, from) => {
      e.preventDefault();
      const tileEl = e.currentTarget.closest(".tile"),
        handle = e.currentTarget;
      const rects = () => [...tileEl.querySelectorAll(":scope > .row")].map(r => r.getBoundingClientRect());
      let over = from;
      setDrag({
        itemId: item.id,
        from,
        over
      });
      try {
        handle.setPointerCapture(e.pointerId);
      } catch (er) {}
      const move = ev => {
        const rs = rects();
        let n = rs.findIndex(r => ev.clientY < r.top + r.height / 2);
        if (n < 0) n = rs.length - 1;
        if (n !== over) {
          over = n;
          setDrag({
            itemId: item.id,
            from,
            over
          });
        }
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        setDrag(null);
        if (over !== from) updItem(item.id, it => {
          const a = [...(it.sizes || [])];
          const [m] = a.splice(from, 1);
          a.splice(over, 0, m);
          return {
            ...it,
            sizes: a
          };
        });
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    };
    const counter = (who, name, k, s, n, can, mine, linked, missing) => /*#__PURE__*/React.createElement("div", {
      className: "cnt",
      key: who
    }, /*#__PURE__*/React.createElement("span", null, name, linked ? " 🔗" : "", missing ? /*#__PURE__*/React.createElement("small", {
      style: {
        color: "var(--red)"
      }
    }, "linked product was deleted") : mine > 0 && /*#__PURE__*/React.createElement("small", null, n >= mine ? `${mine} of ${mine} ✓` : `of ${mine} · ${mine - n} left`)), /*#__PURE__*/React.createElement("button", {
      disabled: !can || n <= 0,
      title: can ? "" : `${name} counts in her own app`,
      onClick: () => bump(who, k, s, -1)
    }, "−"), /*#__PURE__*/React.createElement("b", null, n), /*#__PURE__*/React.createElement("button", {
      disabled: !can || missing,
      title: can ? "" : `${name} counts in her own app`,
      onClick: () => bump(who, k, s, 1)
    }, "+"));
    const tile = i => {
      const own = ownerOf(i);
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
        onClick: () => {
          const c = JSON.parse(JSON.stringify({
            ...i,
            category: i.category || "",
            goal: +i.goal || 0,
            price: +i.price || 0,
            sizes: i.sizes || []
          }));
          const eff = r => stat(key(ev.id, i.id, r.id), r).price;
          if (c.sizes.length) c.sizes = c.sizes.map(z => ({
            ...z,
            price: eff(rows(i).find(r => r.id === z.id))
          }));else c.price = eff(rows(i)[0]);
          setEd(c);
        }
      }, "✎"), /*#__PURE__*/React.createElement("button", {
        className: "ico",
        title: "Delete",
        onClick: () => {
          if (window.confirm(`Remove ${i.name} from the goals? Its inventory products stay as they are.`)) saveEv(x => ({
            ...x,
            items: x.items.filter(it => it.id !== i.id)
          }));
        }
      }, "🗑")), /*#__PURE__*/React.createElement(PatternLink, {
        url: i.pattern,
        label: (i.sizes || []).length ? "Pattern (all sizes)" : "Pattern",
        onSave: v => updItem(i.id, it => ({
          ...it,
          pattern: v
        }))
      }), rows(i).map((s, n) => {
        const k = key(ev.id, i.id, s.id),
          st = stat(k, s),
          made = st.j + st.a,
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
          onBlur: async e => {
            const v = name === "price" ? cents(e.target.value) : int0(e.target.value);
            if (v === (+val || 0)) return;
            if (name === "price") {
              try {
                await pushPrice(s, v);
              } catch (er) {
                toast("Couldn't update the product price. Try again.");
                return;
              }
            }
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
          className: "row" + (n ? "" : " first") + (drag && drag.itemId === i.id ? (drag.from === n ? " dragging" : "") + (drag.over === n && drag.from !== n ? drag.over < drag.from ? " drop-above" : " drop-below" : "") : ""),
          key: s.id
        }, !s.whole && /*#__PURE__*/React.createElement("div", {
          className: "size"
        }, (i.sizes || []).length > 1 && /*#__PURE__*/React.createElement("span", {
          className: "grip",
          title: "Drag to reorder",
          onPointerDown: e => startDrag(e, i, n)
        }, "⠿"), s.label), !s.whole && /*#__PURE__*/React.createElement(PatternLink, {
          url: s.pattern,
          label: `${s.label} pattern`,
          onSave: v => updItem(i.id, it => ({
            ...it,
            sizes: it.sizes.map(z => z.id === s.id ? {
              ...z,
              pattern: v
            } : z)
          }))
        }), /*#__PURE__*/React.createElement("div", {
          className: "nums"
        }, /*#__PURE__*/React.createElement("label", null, "Goal", field("goal", goal, "0")), /*#__PURE__*/React.createElement("label", null, "Price", field("price", st.price, "$", 0.5)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Made"), /*#__PURE__*/React.createElement("b", null, made)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "Sold"), /*#__PURE__*/React.createElement("b", null, st.sold == null ? "—" : st.sold)), /*#__PURE__*/React.createElement("div", {
          className: done ? "ok" : ""
        }, /*#__PURE__*/React.createElement("span", null, "Left"), /*#__PURE__*/React.createElement("b", null, goal ? done ? "✓" : goal - made : "—"))), /*#__PURE__*/React.createElement("div", {
          className: "prog"
        }, /*#__PURE__*/React.createElement("div", {
          style: {
            width: `${goal ? Math.min(100, made / goal * 100) : 0}%`
          }
        })), own !== "jen" && counter("ali", "Alison", k, s, st.a, canAli, share(goal, own, "alison"), st.aLinked, st.aMissing), own !== "alison" && counter("jen", "Jen", k, s, st.j, canJen, share(goal, own, "jen"), st.jLinked, st.jMissing), st.price > 0 && goal > 0 && /*#__PURE__*/React.createElement("div", {
          className: "val"
        }, "Goal value ", money(goal * st.price)), st.priceNote && /*#__PURE__*/React.createElement("div", {
          className: "val",
          style: {
            color: "var(--red)"
          }
        }, st.priceNote, ". Retype the price to set both."), /*#__PURE__*/React.createElement("div", {
          className: "pid"
        }, own !== "alison" && /*#__PURE__*/React.createElement("span", null, "Jen: ", s.jenId ? /*#__PURE__*/React.createElement("code", null, s.jenId) : "not linked"), own !== "jen" && /*#__PURE__*/React.createElement("span", null, "Alison: ", s.aliId ? /*#__PURE__*/React.createElement("code", null, s.aliId) : "not linked")));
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
      onClick: () => setCat(cat === null ? "" : null)
    }, "📦 Add from catalog"), /*#__PURE__*/React.createElement("button", {
      className: "btn",
      onClick: load
    }, "↻ Refresh")), (() => {
      // Day counter for this event. The date is saved with the event, so it's the same in all three apps.
      const d = ev.date ? new Date(ev.date + "T00:00:00") : null;
      const t0 = new Date();
      t0.setHours(0, 0, 0, 0);
      const n = d ? Math.round((d - t0) / 86400000) : null;
      const big = n === null ? "—" : n > 0 ? n : n === 0 ? "Today!" : Math.abs(n);
      const sub = n === null ? "Set the event date to start the countdown" : n > 1 ? "days to go" : n === 1 ? "day to go" : n === 0 ? "the event starts today" : (n === -1 ? "day" : "days") + " since it started";
      return /*#__PURE__*/React.createElement("div", {
        className: "countdown"
      }, /*#__PURE__*/React.createElement("div", {
        className: "cdnum"
      }, big), /*#__PURE__*/React.createElement("div", {
        style: {
          flex: 1,
          minWidth: 0
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "cdsub"
      }, sub), d && /*#__PURE__*/React.createElement("div", {
        className: "hint",
        style: {
          margin: 0
        }
      }, ev.name, " · ", d.toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
      }))), /*#__PURE__*/React.createElement("label", {
        className: "cddate"
      }, "Event date", /*#__PURE__*/React.createElement(DateBox, {
        key: ev.id,
        value: ev.date || "",
        onSave: v => saveEv(x => ({
          ...x,
          date: v || undefined
        }))
      })));
    })(), /*#__PURE__*/React.createElement("div", {
      className: "bar"
    }, /*#__PURE__*/React.createElement("input", {
      className: "search",
      type: "search",
      value: q,
      onChange: e => setQ(e.target.value),
      placeholder: "🔍 Search products, notes…"
    })), cat !== null && catalogPanel(), ed && /*#__PURE__*/React.createElement("div", {
      className: "modalbg",
      onMouseDown: e => {
        if (e.target === e.currentTarget && !busy) setEd(null);
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "modal",
      role: "dialog",
      "aria-label": ed.isNew ? "New product" : `Edit ${ed.name}`
    }, /*#__PURE__*/React.createElement("div", {
      className: "line",
      style: {
        justifyContent: "space-between",
        marginBottom: 10
      }
    }, /*#__PURE__*/React.createElement("b", {
      style: {
        fontSize: 17
      }
    }, ed.isNew ? "New product" : `Edit ${ed.name || "product"}`), /*#__PURE__*/React.createElement("button", {
      className: "ico",
      title: "Close",
      disabled: busy,
      onClick: () => setEd(null)
    }, "✕")), editForm())), /*#__PURE__*/React.createElement("p", {
      className: "hint"
    }, "Tap + or − to count what you've made. 🔗 means it's linked to that person's inventory: + adds to stock and sales take it out, so Made is what's on hand. Jen counts in Hen House, Alison in Timber & Twine."), err && /*#__PURE__*/React.createElement("p", {
      className: "err"
    }, err), app === "ca" ? /*#__PURE__*/React.createElement(Summary, {
      ev: ev,
      items: items,
      stat: stat
    }) : /*#__PURE__*/React.createElement(MySummary, {
      ev: ev,
      items: items,
      me: app === "hh" ? "jen" : "alison",
      stat: stat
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
    }, "No products yet. Tap + Add product or 📦 Add from catalog to start."), cats.map(c => /*#__PURE__*/React.createElement("div", {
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