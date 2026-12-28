// Draws the README cards into cards/. Usage: GITHUB_TOKEN=... node scripts/cards.mjs
import { mkdir, writeFile } from "node:fs/promises";

const LOGIN = "takeanap1512";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const YEAR = new Date().getUTCFullYear();
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${token}`, "content-type": "application/json" },
  body: JSON.stringify({
    query: `query($login:String!, $from:DateTime!){ user(login:$login){
      avatarUrl(size:320)
      thisYear: contributionsCollection(from:$from){ contributionCalendar{ totalContributions } }
      contributionsCollection{
        commitContributionsByRepository(maxRepositories:100){ contributions{ totalCount } repository{
          name isPrivate languages(first:20){ totalSize edges{ size node{ name } } } } }
        contributionCalendar{
      totalContributions weeks{ contributionDays{ contributionCount weekday } } } } } }`,
    variables: { login: LOGIN, from: `${YEAR}-01-01T00:00:00Z` },
  }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
const calendar = json.data.user.contributionsCollection.contributionCalendar;
const thisYear = json.data.user.thisYear.contributionCalendar.totalContributions;

// Embedded, because images inside a README SVG cannot load other files.
const avatarRes = await fetch(json.data.user.avatarUrl);
if (!avatarRes.ok) throw new Error(`Avatar download failed: ${avatarRes.status}`);
const avatar = `data:${avatarRes.headers.get("content-type")};base64,${Buffer.from(await avatarRes.arrayBuffer()).toString("base64")}`;

const palette = {
  sky: ["#07060f", "#2b1b4d"], text: "#f3eeff", soft: "#b8abd8", orb: "#dccbff", glow: "#a678ff",
  ledge: "#05040b", fur: "#0c0a16", furEdge: "#594784", building: ["#0a0814", "#130f24"], unlit: "#261e42",
  lit: "#e9bdff", accent: "#b992ff", mint: "#6f49bd",
};
// Soft light, used only for the moon and lit windows.
const GLOW = 'filter="url(#glow)"';

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const text = (x, y, size, fill, s, extra = "") => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;
const lines = (x, y, size, fill, arr) => arr.map((s, i) => text(x, y + i * size * 1.45, size, fill, s)).join("");

function card(w, h, t, label, css, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient>
<filter id="glow" filterUnits="userSpaceOnUse" x="-200" y="-200" width="1300" height="700"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="card"><rect width="${w}" height="${h}" rx="22"/></clipPath></defs>
<style>text{font-family:${FONT}}${css}</style>
<g clip-path="url(#card)"><rect width="${w}" height="${h}" fill="url(#sky)"/>${body}</g><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="21" fill="none" stroke="${t.accent}" stroke-opacity=".2" stroke-width="1.5"/></svg>`;
}

function stars(t, points) {
  return points.map(([x, y, r], i) => `<circle class="star" style="animation-delay:${-i * 0.7}s" cx="${x}" cy="${y}" r="${r}" fill="#e9dcff"/>`).join("");
}
const STAR = "@keyframes tw{50%{opacity:.25}}.star{animation:tw 4.5s ease-in-out infinite}";

// Two rows of towers. Heights stay low behind the text and rise toward the middle.
function skyline(t) {
  let seed = 7, out = "";
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ceiling = (x) => (x < 380 ? 26 : x < 540 ? 128 : x < 640 ? 74 : 92);
  for (const [row, color] of ["#1d1537", t.building[0]].entries()) {
    for (let x = row ? -12 : -30; x < 900; ) {
      const w = 26 + Math.round(rnd() * 26), h = Math.round(ceiling(x) * (row ? 0.35 + rnd() * 0.4 : 0.6 + rnd() * 0.4)), y = 248 - h;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
      if (!row && h > 100) out += `<path d="M${x + w / 2} ${y}v-20" stroke="${color}" stroke-width="2"/><circle class="star" cx="${x + w / 2}" cy="${y - 20}" r="2" fill="#ff7ab8"/>`;
      for (let wy = y + 7; wy < 240; wy += 10) for (let wx = x + 5; wx < x + w - 6; wx += 8)
        if (rnd() < (row ? 0.3 : 0.24)) out += `<rect x="${wx}" y="${wy}" width="3.5" height="5" fill="${rnd() < 0.2 ? "#ff9fcf" : t.lit}" opacity="${row ? 0.85 : 0.5}"/>`;
      x += w + (row ? 3 + Math.round(rnd() * 12) : 0);
    }
  }
  return out;
}

function hero(t) {
  const css = `${STAR}
@keyframes breathe{50%{transform:scale(1.012,1.045)}}.body{transform-origin:735px 250px;animation:breathe 4.6s ease-in-out infinite}
@keyframes head{50%{transform:translateY(-2px)}}.head{animation:head 4.6s ease-in-out infinite}
@keyframes tail{0%,82%,100%{transform:rotate(0)}88%{transform:rotate(-5deg)}94%{transform:rotate(2deg)}}.tail{transform-origin:825px 236px;animation:tail 9s ease-in-out infinite}
@keyframes zz{0%{opacity:0;transform:translate(0,14px)}25%,65%{opacity:1}100%{opacity:0;transform:translate(-16px,-26px)}}.z{animation:zz 5.4s ease-in-out infinite both}`;
  const z = (x, y, s, d) => `<text class="z" style="animation-delay:${d}s" x="${x}" y="${y}" font-size="${s}" font-weight="700" fill="${t.accent}">z</text>`;
  return card(900, 300, t, "takeanap, full-stack developer", css, `
${stars(t, [[70, 48, 1.8], [190, 34, 1.2], [330, 60, 1.6], [452, 36, 2], [528, 96, 1.3], [566, 44, 1.7], [866, 52, 1.8], [876, 200, 1.2], [420, 176, 1.2]])}
<circle cx="735" cy="142" r="146" fill="${t.glow}" opacity=".09"/><circle cx="735" cy="142" r="126" fill="${t.glow}" opacity=".12"/>
<circle cx="735" cy="142" r="108" fill="${t.orb}" ${GLOW}/>
<clipPath id="moon"><circle cx="735" cy="142" r="103"/></clipPath><image href="${avatar}" x="632" y="39" width="206" height="206" preserveAspectRatio="xMidYMid slice" clip-path="url(#moon)"/>
${text(52, 116, 60, t.text, "takeanap", `font-weight="700" letter-spacing="-1.5"`)}
${text(54, 154, 23, t.accent, "Full-stack developer", 'font-weight="600"')}
${lines(54, 184, 16, t.soft, ["Web apps with TypeScript and Next.js.", "Desktop apps with Rust and Tauri."])}
${skyline(t)}
<rect y="248" width="900" height="52" fill="${t.ledge}"/>
<rect y="247" width="900" height="1.5" fill="${t.mint}"/>
<rect x="608" y="236" width="256" height="24" rx="12" fill="${t.mint}"/>
<g class="body"><path d="M640 242C632 190 676 148 742 148C808 148 846 192 836 242Z" fill="${t.fur}" stroke="${t.furEdge}" stroke-width="2"/>
<path d="M722 166C768 160 806 178 818 210" fill="none" stroke="${t.furEdge}" stroke-width="3" stroke-linecap="round"/></g>
<g class="tail"><path d="M824 232C800 247 756 246 716 238" fill="none" stroke="${t.fur}" stroke-width="19" stroke-linecap="round"/>
<path d="M824 223C796 236 760 236 722 229" fill="none" stroke="${t.furEdge}" stroke-width="2.5" stroke-linecap="round"/><circle cx="716" cy="238" r="9.5" fill="#f6f0ff"/></g>
<g class="head"><path d="M631 194L632 157L660 176ZM676 173L702 154L706 193Z" fill="${t.fur}" stroke="${t.furEdge}" stroke-width="2" stroke-linejoin="round"/><path d="M638 182L639 168L651 177ZM686 176L697 167L699 183Z" fill="#a97ad0"/>
<ellipse cx="668" cy="208" rx="43" ry="35" fill="${t.fur}" stroke="${t.furEdge}" stroke-width="2"/><path d="M668 184C672 202 696 208 694 224C690 238 646 238 642 224C640 208 664 202 668 184Z" fill="#f6f0ff"/>
<path d="M641 206q7 7 14 0M681 206q7 7 14 0" fill="none" stroke="#8d70c9" stroke-width="2.6" stroke-linecap="round"/>
<path d="M664 215h8l-4 5z" fill="#a97ad0"/><path d="M668 220q-4 6-9 3M668 220q4 6 9 3" fill="none" stroke="#3b2b5c" stroke-width="1.8" stroke-linecap="round"/></g>
${z(612, 160, 22, 0)}${z(594, 128, 30, 1.2)}${z(568, 92, 40, 2.4)}`);
}

function quant(t) {
  // Decorative candles as [open, close, high, low] in card y coordinates, not market data.
  const candles = [[158, 146, 138, 164], [146, 152, 140, 160], [152, 132, 126, 156], [132, 138, 124, 146], [138, 116, 108, 142], [116, 124, 110, 134], [124, 104, 96, 128], [104, 110, 92, 120], [110, 88, 80, 114], [88, 96, 78, 104], [96, 72, 62, 100]];
  const x = (i) => 606 + i * 21;
  const drawn = candles.map(([o, c, h, l], i) => {
    const color = c < o ? t.accent : t.mint;
    return `<path d="M${x(i)} ${h}V${l}" stroke="${color}" stroke-width="2"/><rect x="${x(i) - 6}" y="${Math.min(o, c)}" width="12" height="${Math.abs(o - c)}" rx="2" fill="${color}"/>`;
  }).join("");
  const grid = [60, 100, 140, 180].map((y) => `<path d="M590 ${y}H856" stroke="${t.soft}" stroke-opacity=".13"/>`).join("");
  const steps = [[0, 0], [14, -9], [27, -4], [41, -20], [55, -13], [70, -28], [85, -16], [100, 0]];
  const css = `${STAR}@keyframes price{${steps.map(([p, y]) => `${p}%{transform:translateY(${y}px)}`).join("")}}@keyframes candle{${steps.map(([p, y]) => `${p}%{transform:scaleY(${(12 - y) / 12})}`).join("")}}
.price{animation:price 9s ease-in-out infinite}.live{transform-origin:0 84px;animation:candle 9s ease-in-out infinite}`;
  return card(900, 220, t, "Quant System: a crypto paper-trading platform for people and bots", css, `
${stars(t, [[552, 40, 1.4], [872, 34, 1.6], [560, 188, 1.2]])}
${grid}${drawn}
<path d="M${x(11)} 48V92" stroke="${t.orb}" stroke-width="2" opacity=".6"/><rect class="live" x="${x(11) - 6}" y="72" width="12" height="12" fill="${t.orb}"/>
<g class="price"><path d="M590 72H856" stroke="${t.orb}" stroke-dasharray="4 5" stroke-opacity=".7"/><circle cx="856" cy="72" r="4.5" fill="${t.orb}"/></g>
${text(44, 70, 34, t.text, "Quant System", 'font-weight="700"')}
${lines(44, 106, 17, t.soft, ["A crypto paper-trading platform for people and bots:", "live prices, spot and futures, and its own matching engine."])}
${text(44, 182, 14, t.accent, "NestJS, Next.js, PostgreSQL, Redis, Docker", 'font-weight="600"')}`);
}

function bondly(t) {
  // A hexagonal ring with alternating double bonds and one side chain.
  const pt = (i, r) => [Math.cos((i * 60 - 90) * Math.PI / 180) * r, Math.sin((i * 60 - 90) * Math.PI / 180) * r].map((n) => +n.toFixed(1));
  const ring = [0, 1, 2, 3, 4, 5].map((i) => pt(i, 52));
  const inner = [0, 2, 4].map((i) => { const [a, b] = [pt(i, 39), pt(i + 1, 39)]; return `M${a}L${b}`; }).join("");
  const [ox, oy] = pt(1, 98);
  const mol = `<path d="M${ring.join("L")}Z${inner}M${ring[1]}L${ox} ${oy}" fill="none" stroke="${t.soft}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
${ring.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="${t.mint}"/><circle cx="${x - 4}" cy="${y - 4}" r="3.5" fill="#fff" opacity=".55"/>`).join("")}
<circle cx="${ox}" cy="${oy}" r="16" fill="${t.accent}"/><circle cx="${ox - 5}" cy="${oy - 5}" r="4" fill="#fff" opacity=".55"/>`;
  return card(900, 220, t, "Bondly: a life-chemistry chatbot with 3D molecules", `${STAR}@keyframes sway{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(13deg)}}.mol{animation:sway 11s ease-in-out infinite}`, `
${stars(t, [[560, 40, 1.5], [860, 46, 1.8], [610, 176, 1.3], [866, 170, 1.2]])}
${text(44, 70, 34, t.text, "Bondly", 'font-weight="700"')}
${lines(44, 106, 17, t.soft, ["A chemistry-of-life chatbot that shows its answers:", "3D molecules you can turn, and mechanisms step by step."])}
${text(44, 182, 14, t.accent, "Next.js, three.js, Express, Gemini, PubChem", 'font-weight="600"')}
<g transform="translate(726 112)"><g class="mol">${mol}</g></g>`);
}

function music(t) {
  const bars = [44, 78, 58, 100, 70, 116, 84, 62, 94, 50, 72, 38].map((h, i) => `<rect class="bar" style="animation-delay:${-i * 0.37}s" x="${622 + i * 18}" y="${168 - h}" width="11" height="${h}" rx="5.5" fill="${i % 2 ? t.accent : t.mint}"/>`).join("");
  return card(900, 220, t, "Music Player: YouTube and SoundCloud in a small Windows app", `${STAR}@keyframes eq{50%{transform:scaleY(.42)}}.bar{transform-box:fill-box;transform-origin:bottom;animation:eq 1.9s ease-in-out infinite}`, `
${stars(t, [[540, 48, 1.4], [596, 92, 1.2], [866, 40, 1.7]])}
${bars}${text(44, 70, 34, t.text, "Music Player", 'font-weight="700"')}
${lines(44, 106, 17, t.soft, ["YouTube and SoundCloud in one small Windows app", "that stays on top while you play games."])}
${text(44, 182, 14, t.accent, "Rust, Tauri", 'font-weight="600"')}`);
}

// Skills as a metro map. Each line has a track (SVG path) and its stations:
// [name, x, label side]. Lines meet where the tools really work together:
// Tauri apps use a React front end, and GitHub Actions runs the Playwright tests.
const METRO = [
  { name: "Web", color: "#b992ff", y: 100, track: "M150 100H822", stations: [["TypeScript", 150, "up"], ["Next.js", 234, "down"], ["React", 318, "up"], ["Angular", 402, "down"], ["NestJS", 486, "up"], ["Prisma", 570, "down"], ["PostgreSQL", 654, "up"], ["Tailwind", 738, "down"], ["Playwright", 822, "up"]] },
  { name: "Desktop", color: "#ff8fc7", y: 194, track: "M190 194H288Q318 194 318 164V100", stations: [["Rust", 190, "down"], ["Tauri", 268, "down"]] },
  { name: "Data & infra", color: "#7f92ff", y: 274, track: "M190 274H792Q822 274 822 244V100", stations: [["Python", 190, "down"], ["Jupyter", 284, "down"], ["scikit-learn", 384, "down"], ["Redis", 476, "down"], ["Docker", 562, "down"], ["GitHub Actions", 670, "up"]] },
  { name: "Workflow", color: "#f0d2ff", y: 354, track: "M190 354H640Q670 354 670 324V274", stations: [["Claude Code", 190, "down"], ["pnpm", 300, "down"], ["Figma", 420, "down"], ["Linear", 540, "down"]] },
];
const INTERCHANGES = ["React", "Playwright", "GitHub Actions"];

function skills(t) {
  // Trains loop: they slide into the big station at the end of the line and come
  // back out of the first one. Each route runs 120px past both ends of its track,
  // and a clip hides that part, so the train looks like it is in a tunnel.
  //
  // Timetable: all trains share a 22s cycle (Desktop runs twice in it) and wait in
  // the tunnel between runs, so two trains never reach the same big station at once.
  // `start` is when a run leaves, `run` how long it takes, `every` how often, in seconds.
  // Changing a track or a station position means checking these again.
  const CAR = 30, routes = [
    { cars: 3, start: 0, run: 17.6, every: 22, tail: "H942", clip: [150, 0] },
    { cars: 2, start: 5.2, run: 6.6, every: 11, tail: "V-20", clip: [190, 100] },
    { cars: 3, start: 8, run: 20.3, every: 22, tail: "V-20", clip: [190, 100] },
    { cars: 3, start: 17, run: 14.8, every: 22, tail: "V154", clip: [190, 274] },
  ];
  let css = "";
  const trains = METRO.map((l, i) => {
    const { cars, start, run, every, tail, clip } = routes[i], last = cars - 1, x0 = l.stations[0][1];
    const route = l.track.replace(`M${x0} ${l.y}`, `M${x0 - 120} ${l.y}`) + tail;
    css += `.t${i}{offset-path:path("${route}")}`;
    const body = Array.from({ length: cars }, (_, n) => {
      const id = `r${i}${n}`, front = n === last, back = n === 0;
      css += `@keyframes ${id}{0%{offset-distance:${76 - (last - n) * CAR}px}${(run / every * 100).toFixed(2)}%,100%{offset-distance:calc(100% - ${106 - n * CAR}px)}}.${id}{animation:${id} ${every}s linear ${(start - every).toFixed(1)}s infinite}`;
      const shell = front ? "M-14 -9H4Q14 -9 14 2V6Q14 9 11 9H-14Z" : back ? "M14 -9H-4Q-14 -9 -14 2V6Q-14 9 -11 9H14Z" : "M-14 -9H14V9H-14Z";
      return `<g class="t${i} ${id}">${front ? '<path d="M13 1L42 -9V13L13 7Z" fill="url(#beam)"/>' : ""}<path d="${shell}" fill="#f6f0ff" stroke="#0a0814" stroke-width="1.5" stroke-linejoin="round"/><path d="M${back ? -13 : -14} 1.5H${front ? 13 : 14}" stroke="${l.color}" stroke-width="3"/>
${[-9, -2.5, 4].map((x) => `<rect x="${x + (back ? 1.5 : 0)}" y="-6" width="5" height="5.5" rx="1.2" fill="#3a2766"/>`).join("")}${front ? '<circle cx="11" cy="5" r="1.8" fill="#ffd97a"/>' : ""}${back ? '<circle cx="-11" cy="5" r="1.8" fill="#ff5d7a"/>' : ""}</g>`;
    }).join("");
    const xMax = i === 0 ? 822 : 900;
    return `<clipPath id="route${i}"><rect x="${clip[0]}" y="${clip[1]}" width="${xMax - clip[0]}" height="${420 - clip[1]}"/></clipPath><g clip-path="url(#route${i})">${body}</g>`;
  }).join("");

  const beam = '<linearGradient id="beam"><stop stop-color="#ffe9a8" stop-opacity=".75"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient>';
  const tracks = METRO.map((l) => `<path d="${l.track}" fill="none" stroke="${l.color}" stroke-width="7" stroke-linecap="round"/>`).join("");
  // Big stations and line starts sit above the trains; the small stops sit below.
  let stops = "", portals = "", labels = "";
  for (const l of METRO) {
    l.stations.forEach(([name, x, side], n) => {
      const hub = INTERCHANGES.includes(name), portal = hub || n === 0;
      const dot = `<circle cx="${x}" cy="${l.y}" r="${hub ? 14 : portal ? 12 : 8}" fill="${t.sky[0]}" stroke="${hub ? "#fff" : l.color}" stroke-width="${hub ? 4 : 3.5}"/>`;
      if (portal) portals += dot; else stops += dot;
      labels += text(x, l.y + (side === "up" ? -26 : 34), 16, t.text, name, 'text-anchor="middle" font-weight="600"');
    });
    labels += text(36, l.y + 6, 16, l.color, l.name.replace("&", "&amp;"), 'font-weight="700"');
  }
  return card(900, 420, t, "Skills, drawn as a metro map. " + METRO.map((l) => `${l.name.replace("&", "and")}: ${l.stations.map((x) => x[0]).join(", ")}`).join(". "), css, beam + tracks + stops + trains + portals + labels);
}

// GitHub does not report languages per commit, so each public repo's language
// mix is weighted by how many commits went into it over the last 12 months.
function languageShare() {
  const sum = {};
  for (const { contributions, repository: repo } of json.data.user.contributionsCollection.commitContributionsByRepository) {
    if (repo.isPrivate || repo.name === LOGIN || !repo.languages.totalSize) continue;
    for (const { size, node } of repo.languages.edges) sum[node.name] = (sum[node.name] ?? 0) + contributions.totalCount * size / repo.languages.totalSize;
  }
  const total = Object.values(sum).reduce((x, y) => x + y, 0);
  const all = Object.entries(sum).map(([name, v]) => [name, v / total * 100]).sort((x, y) => y[1] - x[1]);
  const top = all.slice(0, 5), rest = all.slice(5).reduce((x, l) => x + l[1], 0);
  return rest ? [...top, ["Other", rest]] : top;
}

function languages(t) {
  const colors = ["#b992ff", "#e58ad0", "#6f7be8", "#f3d9ff", "#8a4fc4", "#5a4d7d"], langs = languageShare();
  let x = 52, bar = "", legend = "";
  langs.forEach(([name, pct], i) => {
    const w = pct / 100 * 796;
    bar += `<rect x="${x.toFixed(1)}" y="104" width="${Math.max(1, w - 2).toFixed(1)}" height="22" fill="${colors[i]}"/>`; x += w;
    const lx = 52 + (i % 3) * 270, ly = 166 + Math.floor(i / 3) * 34;
    legend += `<circle cx="${lx + 7}" cy="${ly - 6}" r="7" fill="${colors[i]}"/>` + text(lx + 24, ly, 17, t.text, `${name} <tspan fill="${t.soft}">${pct < 0.1 ? "&lt;0.1" : pct.toFixed(1)}%</tspan>`, 'font-weight="600"');
  });
  return card(900, 166 + Math.ceil(langs.length / 3) * 34, t, "Languages: " + langs.map(([n, p]) => `${n} ${p.toFixed(1)}%`).join(", "), "", `
${text(52, 52, 24, t.text, "Languages behind those lights", 'font-weight="700"')}
${text(52, 77, 15, t.soft, "From the public repos I committed to in the last 12 months, weighted by commits.")}
<clipPath id="bar"><rect x="52" y="104" width="794" height="22" rx="11"/></clipPath><g clip-path="url(#bar)">${bar}</g>${legend}`);
}

function town(t) {
  // One column per week, one window per day. Neighbouring weeks form buildings.
  const weeks = calendar.weeks.slice(-53);
  const max = Math.max(1, ...weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount)));
  const sizes = [4, 3, 5, 4, 3, 4, 5, 3, 4, 5, 4, 3, 6], lift = [8, 34, 0, 22, 44, 12, 30, 4, 38, 16, 48, 10, 26];
  let i = 0, out = "", glow = "", lit = 0;
  sizes.forEach((n, b) => {
    const group = weeks.slice(i, i + n); if (!group.length) return;
    const x = 52 + i * 15, top = 142 - lift[b];
    out += `<rect x="${x}" y="${top}" width="${group.length * 15}" height="${270 - top}" fill="${t.building[b % 2]}"/>`;
    group.forEach((w, c) => w.contributionDays.forEach((d) => {
      const on = d.contributionCount > 0;
      const a = on ? (0.5 + 0.5 * Math.sqrt(d.contributionCount / max)).toFixed(2) : 1;
      const flicker = on && lit++ % 9 === 4 ? ` class="star" style="animation-delay:${-(lit % 5)}s"` : "";
      const win = `<rect${flicker} x="${x + c * 15 + 3}" y="${top + 9 + d.weekday * 13}" width="9" height="9" rx="1.5" fill="${on ? t.lit : t.unlit}" fill-opacity="${a}"/>`;
      if (on) glow += win; else out += win;
    }));
    i += n;
  });
  return card(900, 270, t, `${thisYear} contributions in ${YEAR}, drawn as lit windows`, STAR, `
${stars(t, [[480, 34, 1.5], [590, 54, 1.8], [690, 28, 1.3], [790, 60, 1.7], [858, 32, 1.4]])}
${text(52, 52, 24, t.text, `${thisYear} contributions in ${YEAR}`, 'font-weight="700"')}
${text(52, 77, 15, t.soft, "Each window is a day from the last 12 months. The light is on if I was up coding.")}
${out}<g ${GLOW}>${glow}</g><rect y="256" width="900" height="14" fill="${t.ledge}"/><rect y="255" width="900" height="1.5" fill="${t.mint}"/>`);
}

await mkdir("cards", { recursive: true });
const cards = { hero, quant, bondly, music, skills, town, languages };
for (const [name, draw] of Object.entries(cards)) await writeFile(`cards/${name}.svg`, draw(palette));
console.log(`${Object.keys(cards).length} cards written, ${calendar.totalContributions} contributions`);
