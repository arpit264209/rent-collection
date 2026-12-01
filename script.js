const $ = (s) => document.querySelector(s);
let D = null;
try {
  D = JSON.parse(localStorage.getItem("rh") || "null");
} catch (e) {}
D = D || {
  s: { upi: "", name: "Rent Collection", rate: 8 },
  rooms: Array.from({ length: 15 }, (_, i) => ({
    n: "Room " + (i + 1),
    t: "",
    ph: "",
    rent: 3000,
    prev: 0,
  })),
  bills: {},
};
if (D.s.name === "Ramrishi House") D.s.name = "Rent Collection";
const save = () => {
  try {
    localStorage.setItem("rh", JSON.stringify(D));
  } catch (e) {}
};
let M = new Date().toISOString().slice(0, 7),
  cur = null,
  inst = null;
const R = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const prevM = (m) => {
  let [y, o] = m.split("-").map(Number);
  o--;
  if (!o) {
    o = 12;
    y--;
  }
  return y + "-" + String(o).padStart(2, "0");
};
function bill(i) {
  const b = (D.bills[M] || {})[i] || {},
    pb = (D.bills[prevM(M)] || {})[i],
    r = D.rooms[i];
  const prev = b.prev != null ? b.prev : pb && pb.cur != null ? pb.cur : r.prev;
  const c = b.cur != null ? b.cur : prev,
    units = Math.max(0, c - prev),
    elec = Math.round(units * D.s.rate);
  const water = b.water || 0,
    other = b.other || 0,
    total = r.rent + elec + water + other,
    paid = b.paid || 0;
  return {
    prev,
    cur: c,
    units,
    elec,
    water,
    other,
    total,
    paid,
    due: total - paid,
    rent: r.rent,
  };
}
function render() {
  let t = 0,
    p = 0;
  $("#list").innerHTML = D.rooms
    .map((r, i) => {
      const b = bill(i);
      let st, cl;
      if (!r.t) {
        st = "Khali";
        cl = "vac";
      } else {
        t += b.total;
        p += Math.min(b.paid, b.total);
        if (b.due <= 0) {
          st = "Mila";
          cl = "paid";
        } else if (b.paid > 0) {
          st = "Aadha";
          cl = "due";
        } else {
          st = "Baaki";
          cl = "due";
        }
      }
      return `<button class="room" onclick="openRoom(${i})"><span class="n">${esc(r.n)}</span><span class="t">${r.t ? esc(r.t) : "—"}</span><span class="a">${r.t ? `<b>${R(b.total)}</b>` : ""}<span class="tag ${cl}">${st}${r.t && b.due > 0 && b.paid > 0 ? " " + R(b.due) : ""}</span></span></button>`;
    })
    .join("");
  $("#s1").textContent = R(t);
  $("#s2").textContent = R(p);
  $("#s3").textContent = R(t - p);
}
function toast(m) {
  const e = $("#toast");
  e.textContent = m;
  e.style.display = "block";
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (e.style.display = "none"), 3500);
}
function notify(t, b) {
  toast(t + " – " + b);
  try {
    if ("Notification" in window && Notification.permission === "granted")
      new Notification(t, { body: b });
  } catch (e) {}
}
function closeS() {
  $("#sh").classList.remove("on");
}
function open_(h) {
  $("#pn").innerHTML = h;
  $("#sh").classList.add("on");
}
function openRoom(i) {
  cur = i;
  const r = D.rooms[i],
    b = bill(i);
  open_(`<h2>${esc(r.n)} · ${M}</h2>
 <label>Kirayedaar ka naam</label><input id="f_t" value="${esc(r.t)}">
 <div class="g2"><div><label>Mobile number</label><input id="f_ph" type="tel" inputmode="numeric" value="${esc(r.ph)}"></div><div><label>Kiraya (₹)</label><input id="f_rent" type="number" inputmode="numeric" value="${r.rent}"></div></div>
 <div class="g2"><div><label>Pichhla meter</label><input id="f_prev" type="number" inputmode="decimal" value="${b.prev}"></div><div><label>Abhi ka meter</label><input id="f_cur" type="number" inputmode="decimal" value="${b.cur}"></div></div>
 <div class="g2"><div><label>Paani/other bill (₹)</label><input id="f_w" type="number" inputmode="numeric" value="${b.water}"></div><div><label>Extra charge (₹)</label><input id="f_o" type="number" inputmode="numeric" value="${b.other}"></div></div>
 <div class="calc" id="calc"></div>
 <div id="qr"></div>
 <div class="btns"><button class="btn p" onclick="saveRoom(true)">Hisaab save karo</button>
 <a class="btn" id="a_wa" target="_blank" rel="noopener" onclick="return go(event)">WhatsApp pe payment request</a>
 <a class="btn" id="a_sms" target="_blank" rel="noopener" onclick="return go(event)">SMS se payment request</a>
 <label>Kitna payment mila (₹)</label><input id="f_recv" type="number" inputmode="numeric" value="${Math.max(0, b.due)}">
 <button class="btn" onclick="received()">Payment mil gaya (UPI/cash)</button>
 <button class="btn" onclick="closeS()">Band karo</button></div>`);
  ["f_prev", "f_cur", "f_w", "f_o", "f_rent", "f_t", "f_ph"].forEach(
    (id) =>
      ($("#" + id).oninput = () => {
        calc();
        links();
      }),
  );
  calc();
  links();
}
function vals() {
  const n = (id) => parseFloat($("#" + id).value) || 0;
  return {
    prev: n("f_prev"),
    cur: n("f_cur"),
    w: n("f_w"),
    o: n("f_o"),
    rent: n("f_rent"),
  };
}
function calc() {
  const v = vals(),
    u = Math.max(0, v.cur - v.prev),
    e = Math.round(u * D.s.rate),
    tot = v.rent + e + v.w + v.o,
    p = bill(cur).paid;
  $("#calc").innerHTML =
    `<div><span>Kiraya</span><span>${R(v.rent)}</span></div><div><span>Bijli ${u} unit × ₹${D.s.rate}</span><span>${R(e)}</span></div><div><span>Paani/other</span><span>${R(v.w)}</span></div><div><span>Extra</span><span>${R(v.o)}</span></div><div class="tot"><span>Kul</span><span>${R(tot)}</span></div><div><span>Mila</span><span>${R(p)}</span></div><div class="tot"><span>Baaki</span><span>${R(tot - p)}</span></div>`;
}
function saveRoom(close) {
  const r = D.rooms[cur],
    v = vals();
  r.t = $("#f_t").value.trim();
  r.ph = $("#f_ph").value.replace(/\D/g, "").slice(-10);
  r.rent = v.rent;
  D.bills[M] = D.bills[M] || {};
  const o = D.bills[M][cur] || {};
  D.bills[M][cur] = { ...o, prev: v.prev, cur: v.cur, water: v.w, other: v.o };
  save();
  render();
  if (close) {
    closeS();
    toast("Save ho gaya");
  }
}
function msg() {
  const r = Object.assign({}, D.rooms[cur], { t: $("#f_t").value.trim() }),
    s = D.s,
    v = vals(),
    u = Math.max(0, v.cur - v.prev),
    e = Math.round(u * s.rate),
    b = {
      rent: v.rent,
      units: u,
      elec: e,
      water: v.w,
      other: v.o,
      total: v.rent + e + v.w + v.o,
      paid: bill(cur).paid,
    };
  b.due = b.total - b.paid;
  let m = `Namaste ${r.t || ""},\n${s.name} – ${r.n}, ${M} ka hisaab:\nKiraya ${R(b.rent)}\nBijli ${b.units} unit = ${R(b.elec)}\nPaani/other ${R(b.water)}\nExtra ${R(b.other)}\nKul ${R(b.total)}`;
  if (b.paid) m += `\nMila ${R(b.paid)}`;
  m += `\n*Baaki: ${R(b.due)}*`;
  if (s.upi)
    m += `\n\nUPI ID: ${s.upi}\nPay link: upi://pay?pa=${encodeURIComponent(s.upi)}&pn=${encodeURIComponent(s.name)}&am=${b.due}&cu=INR&tn=${encodeURIComponent(r.n + " " + M)}`;
  return m + "\nPayment ke baad screenshot bhej dena. Dhanyavaad.";
}
function qr() {
  const el = $("#qr");
  if (!el) return;
  el.innerHTML = "";
  const s = D.s,
    v = vals(),
    tot = v.rent + Math.round(Math.max(0, v.cur - v.prev) * s.rate) + v.w + v.o,
    due = tot - bill(cur).paid;
  if (!s.upi) {
    el.innerHTML = '<p class="note">QR ke liye Settings me apna UPI ID daalo.</p>';
    return;
  }
  if (due <= 0) {
    el.innerHTML = '<p class="note">Kuch baaki nahi hai.</p>';
    return;
  }
  const u = `upi://pay?pa=${encodeURIComponent(s.upi)}&pn=${encodeURIComponent(s.name)}&am=${due}&cu=INR&tn=${encodeURIComponent(D.rooms[cur].n + " " + M)}`;
  try {
    new QRCode(el, {
      text: u,
      width: 200,
      height: 200,
      correctLevel: QRCode.CorrectLevel.M,
    });
  } catch (e) {
    el.textContent = "QR nahi ban paaya";
  }
  el.insertAdjacentHTML(
    "beforeend",
    `<p class="note">Scan karke ${R(due)} pay karo<br>${esc(s.upi)}</p>`,
  );
}
function links() {
  qr();
  const ph = $("#f_ph").value.replace(/\D/g, "").slice(-10),
    t = encodeURIComponent(msg());
  $("#a_wa").href = ph.length === 10 ? `https://wa.me/91${ph}?text=${t}` : "#";
  $("#a_sms").href = ph.length === 10 ? `sms:+91${ph}?&body=${t}` : "#";
}
function go(ev) {
  const ph = $("#f_ph").value.replace(/\D/g, "");
  if (ph.length < 10) {
    toast("Pehle 10 digit ka mobile number daalo");
    return false;
  }
  saveRoom(false);
  if (!D.s.upi) toast("Settings me UPI ID daalo to pay link judega");
  return true;
}
function received() {
  saveRoom(false);
  const b = bill(cur);
  if (b.due <= 0) return toast("Pura paid hai");
  const a = parseFloat($("#f_recv").value);
  if (!a || a <= 0) return toast("Kitna mila wo daalo");
  D.bills[M][cur].paid = (b.paid || 0) + a;
  save();
  render();
  closeS();
  const nb = bill(cur);
  notify(
    "Payment mila",
    `${D.rooms[cur].n} ${D.rooms[cur].t}: ${R(a)}` +
      (nb.due > 0 ? ` · baaki ${R(nb.due)}` : " · pura paid"),
  );
}
function openSet() {
  const s = D.s;
  open_(`<h2>Settings</h2><label>Ghar ka naam</label><input id="s_n" value="${esc(s.name)}">
 <label>Aapka UPI ID (jaise 9876543210@upi)</label><input id="s_u" value="${esc(s.upi)}" autocapitalize="off">
 <label>Bijli rate (₹ per unit)</label><input id="s_r" type="number" inputmode="decimal" value="${s.rate}">
 <div class="btns"><button class="btn p" onclick="saveSet()">Save karo</button>
 <button class="btn" onclick="askNotif()">Notification chalu karo</button>
 <button class="btn" id="ib" onclick="doInstall()">Phone pe install karo</button>
 <button class="btn" onclick="closeS()">Band karo</button></div>
 <p class="note">Data sirf is phone ke browser me save hota hai. Phone badalne se pehle Room ki details note kar lo.</p>
 <p class="note">UPI payment ka automatic alert bank/UPI app hi deta hai. Yahan “Payment mil gaya” dabate hi hisaab update hoga aur notification aayega.</p>`);
}
function saveSet() {
  D.s = {
    name: $("#s_n").value.trim() || "Rent Collection",
    upi: $("#s_u").value.trim(),
    rate: parseFloat($("#s_r").value) || 0,
  };
  save();
  document.querySelector("h1").textContent = D.s.name;
  render();
  closeS();
  toast("Settings save");
}
function askNotif() {
  if (!("Notification" in window)) return toast("Is browser me notification nahi hai");
  Notification.requestPermission().then((p) =>
    toast(
      p === "granted"
        ? "Notification chalu"
        : "Notification band hai – browser settings me allow karo",
    ),
  );
}
addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  inst = e;
});
function doInstall() {
  if (inst) {
    inst.prompt();
    inst = null;
  } else
    alert(
      "Chrome menu (⋮) → “Add to Home screen” / “Install app”.\niPhone Safari: Share → “Add to Home Screen”.",
    );
}
$("#mon").value = M;
$("#mon").onchange = (e) => {
  if (e.target.value) {
    M = e.target.value;
    render();
  }
};
document.querySelector("h1").textContent = D.s.name;
render();
