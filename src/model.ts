export const W = 1440,
  H = 1920;
export const id = () => crypto.randomUUID();
export const fonts = [
  "Source Serif 4",
  "IBM Plex Sans",
  "Noto Serif Bengali",
  "Noto Sans Meetei Mayek",
  "SHREE-MAN7-0550",
  "SHREE-MAN7-0552",
  "Ratha",
  "Arial",
  "Times New Roman",
  "Georgia",
  "Nirmala UI",
];
export const base = {
  font: fonts[0],
  size: 12,
  leading: 1.14,
  bold: false,
  italic: false,
  tracking: 0,
  align: "justify",
  ink: "#151921",
};
export type Style = typeof base;
export const styles: Record<string, Style> = {
  Body: base,
  Headline: { ...base, size: 27, bold: true, align: "center", leading: 1.05 },
  Deck: { ...base, size: 17, italic: true, align: "center" },
  Byline: { ...base, size: 11, bold: true, font: fonts[1], align: "left" },
  Caption: { ...base, size: 10, italic: true, align: "center" },
  Furniture: {
    ...base,
    font: fonts[1],
    size: 11,
    bold: true,
    align: "center",
    tracking: 1,
  },
};
export type Mark = {
  start: number;
  end: number;
  type: "paragraph" | "character";
  name: string;
};
export type Format = Partial<Style> & {
  indent?: number;
  after?: number;
  underline?: boolean;
};
export type Frame = Style & {
  drop?: boolean;
  kern?: boolean;
  opacity?: number;
  blend?: string;
  shadow?: boolean;
  layer?: string;
  optical?: boolean;
  avoidSingles?: boolean;
  group?: string;
  rotation?: number;
  composeMode?: "pretty" | "auto";
  hyphenate?: boolean;
  keep?: boolean;
  lastLine?: "auto" | "justify" | "center";
  imageFx?: {
    light: number;
    contrast: number;
    saturation: number;
    mask: string;
    points: string;
  };
  gridStyle?: {
    headers: number;
    band: boolean;
    head: string;
    line: string;
    pad: number;
    weights: number[];
    align: string[];
    merges: Record<string, number>;
  };
  gain?: number[];
  directCMYK?: boolean;
  balanceColumns?: boolean;
  wordSpace?: number;
  balance?: boolean;
  strictBreak?: boolean;
  shape?: string;
  gradient?: string;
  path?: number[][];
  stroke?: number;
  spot?: string;
  overprint?: boolean;
  marks?: Mark[];
  script?: "mni-Beng" | "mni-Mtei" | "auto";
  processInk?: number[];
  processFill?: number[];
  id: string;
  kind: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cols: number;
  text: string;
  locked: boolean;
  border: number;
  fill: string;
  wrap: boolean;
  gutter?: number;
  wrapMode?: string;
  black?: boolean;
  masterItem?: boolean;
  photo: string;
  crop: number;
  px: number;
  py: number;
  fit: string;
  next: string;
  iw: number;
  ih: number;
};
export type Page = {
  master?: string;
  owner?: string;
  sealed?: boolean;
  stage?: string;
  note?: string;
  id: string;
  label: string;
  frames: Frame[];
};
export type Booking = {
  id: string;
  client: string;
  date: string;
  reference: string;
  cols: number;
  cm: number;
  rate: number;
  paid: number;
  frame?: string;
};
export type Issue = {
  guides6?: { x: number[]; y: number[] };
  presets?: Record<string, Partial<Frame>>;
  screen?: typeof import("./copydesk").screenDefaults;
  rasterDpi?: number;
  trap?: number;
  queue?: {
    id: string;
    title: string;
    body: string;
    state: string;
    author: string;
    deadline?: string;
    category?: string;
  }[];
  dictionary?: string;
  rules?: string;
  bpc?: boolean;
  version: 1;
  width?: number;
  height?: number;
  bookings?: Booking[];
  paragraphs?: Record<string, Format>;
  characters?: Record<string, Format>;
  pressOptions?: {
    bleed: number;
    book: boolean;
    marks: boolean;
    controls?: boolean;
    signature?: number;
  };
  intent?: number;
  blackNeutrals?: boolean;
  lineGrid?: number;
  minimumDpi?: number;
  inkLimit?: number;
  jumps?: boolean;
  strict?: boolean;
  masters?: Page[];
  title: string;
  date: string;
  edition: string;
  margin: number;
  gap: number;
  columns: number;
  pages: Page[];
  styles: Record<string, Style>;
  assets: Record<string, string>;
};
export function frame(
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: Partial<Frame> = {},
): Frame {
  return {
    ...base,
    id: id(),
    kind,
    label: kind,
    x,
    y,
    w,
    h,
    cols: 1,
    text: "",
    locked: false,
    border: 0,
    fill: "transparent",
    wrap: true,
    photo: "",
    crop: 1,
    px: 50,
    py: 50,
    fit: "cover",
    next: "",
    iw: 0,
    ih: 0,
    ...opts,
  };
}
const copy = [
  "Every edition begins with a conversation at the news desk. Editors compare the reports that came in overnight, check the names and places, and decide which stories readers need first. A pencil sketch on a sheet of paper helps the team see how those stories will fit together.",
  "The first draft of a page leaves room for change. A photograph may arrive late, or a short dispatch may grow into a longer account after another interview. The page designer keeps the columns aligned while making space for the new material.",
  "A good caption tells the reader something the picture alone cannot convey. Before the page goes to press, the desk checks the spelling of each name against the original notes and confirms when and where the photograph was taken.",
  "Reporters read their work again in the narrow columns of the printed page. A sentence that looked short on a wide screen can take up several lines. Careful editing gives the reader a clearer story and leaves a little more space for the next report.",
  "At the final reading, a second editor checks the headline against the account below it. The last few minutes belong to small details, from a date in the running header to the page number at the end of a continuing story.",
];
export function template(type: string, d: Issue, demo = false): Page {
  const W = d.width || 1440,
    H = d.height || 1920;
  const f: Frame[] = [],
    m = d.margin,
    g = d.gap,
    span = W - 2 * m,
    c = (span + g) / 7,
    X = (i: number) => m + i * c,
    B = (n: number) => n * c - g;
  const yScale = (H - 2 * m) / 1760,
    Y = (y: number) => m + y * yScale;
  function add(
    k: string,
    col: number,
    n: number,
    y: number,
    h: number,
    o: Partial<Frame>,
  ) {
    f.push(frame(k, X(col), Y(y), B(n), h * yScale, o));
  }
  function text(
    col: number,
    n: number,
    y: number,
    h: number,
    label: string,
    t: string,
    s = "Body",
    o: Partial<Frame> = {},
  ) {
    add("Text", col, n, y, h, { ...styles[s], label, text: t, ...o });
  }
  function photo(col: number, n: number, y: number, h: number, i: number) {
    add("Photo", col, n, y, h, {
      label: "Photograph",
      photo: "",
      iw: 0,
      ih: 0,
    });
  }
  const rule = (y: number, color = "#171b21", h = 2, col = 0, n = 7) =>
    add("Rule", col, n, y, h, { fill: color, label: "Horizontal rule" });
  function story(
    col: number,
    n: number,
    y: number,
    h: number,
    headline: string,
    lines: number,
    index: number,
    count: number,
    color = "#121921",
    size = 23,
  ) {
    const th = lines * size * 1.5 + 7;
    text(
      col,
      n,
      y,
      th,
      "Headline",
      demo ? headline : n === 1 ? "News" : "Story headline",
      "Headline",
      { size, ink: color },
    );
    text(
      col,
      n,
      y + th,
      h - th,
      "Article",
      demo
        ? Array.from(
            { length: count },
            (_, j) => copy[(j + index) % copy.length],
          ).join("\n") +
            (n === 1
              ? "\nThe press team reviews each final page before the edition is printed and distributed."
              : n === 2 && h === 500
                ? "\nEach new page brings another opportunity to check the details."
                : n === 7
                  ? "\nThe finished pages go to the press together. Editors keep a copy of the issue to refer to when following up a story."
                  : "")
        : "Paste or type your article here.",
      "Body",
      { cols: n },
    );
  }
  if (type === "Front" || type === "Image masthead") {
    photo(0, 1, 0, 141, 0);
    photo(6, 1, 0, 141, 1);
    if (type === "Image masthead") {
      add("Photo", 1, 5, 0, 147, {
        label: "Image masthead",
        photo: "",
        fit: "contain",
      });
    } else {
      text(
        1,
        5,
        0,
        29,
        "Kicker",
        "IMPHAL     •     MANIPUR     •     DAILY",
        "Furniture",
        { ink: "#b02b30", size: 14, tracking: 3 },
      );
      text(
        1,
        5,
        24,
        101,
        "Masthead",
        demo ? "The Imphal Post" : "Newspaper Name",
        "Headline",
        { size: 63, ink: "#132742", tracking: -2 },
      );
      text(
        1,
        5,
        120,
        26,
        "Tagline",
        demo
          ? "An independent journal of local life"
          : "A Daily Local Newspaper",
        "Deck",
        { size: 13 },
      );
    }
    rule(152, "#16293f", 4);
    text(
      0,
      7,
      164,
      25,
      "Publication details",
      "{{edition}}        /        {{date}}        /        PAGE {{page}}",
      "Furniture",
    );
    rule(190);
    story(0, 1, 205, 590, "City desk", 1, 1, 2, "#00758e", 19);
    story(
      1,
      3,
      204,
      595,
      "Inside the newsroom as a new edition takes shape",
      2,
      0,
      5,
      "#00728d",
      29,
    );
    story(
      4,
      3,
      204,
      595,
      "The photographs that bring a story to life",
      2,
      2,
      5,
      "#bc3033",
      29,
    );
    photo(2, 2, 305, 190, 2);
    photo(5, 2, 305, 190, 3);
    rule(810);
    story(0, 2, 823, 500, "Notes from the local desk", 2, 3, 3);
    story(2, 2, 823, 500, "A second reading before press time", 2, 4, 3);
    story(4, 3, 823, 500, "A place for every story", 1, 1, 4);
    photo(4, 2, 873, 146, 4);
    rule(1335, "#b12f36", 5);
    story(
      0,
      7,
      1354,
      404,
      "From the first pencil sketch to the last page proof",
      1,
      2,
      8,
      "#151b26",
      31,
    );
    photo(2, 2, 1418, 233, 5);
  } else if (type === "Inside") {
    text(0, 1, 0, 50, "Folio", "{{page}}", "Headline", { align: "left" });
    text(
      1,
      5,
      0,
      55,
      "Running title",
      demo ? "THE IMPHAL POST" : "NEWSPAPER NAME",
      "Headline",
      { tracking: 4 },
    );
    text(6, 1, 10, 40, "Date", "{{date}}", "Furniture", {
      ink: "#ad3039",
      tracking: 0,
    });
    rule(57, "#171b22", 4);
    story(
      0,
      2,
      78,
      1110,
      "Editorial | The local voice",
      2,
      2,
      7,
      "#152e46",
      23,
    );
    story(2, 3, 78, 633, "How a page comes together", 1, 1, 6);
    photo(3, 2, 130, 212, 6);
    story(5, 2, 78, 633, "Life in the city", 1, 0, 4);
    rule(720, "#171b22", 2, 2, 5);
    story(2, 3, 736, 1010, "The value of a careful edit", 1, 4, 10);
    photo(2, 2, 794, 220, 8);
    story(5, 2, 736, 1010, "Dispatches from the news desk", 2, 2, 7);
    rule(1202, "#171b22", 2, 0, 2);
    story(0, 2, 1217, 529, "Local voices", 1, 3, 2);
    photo(0, 2, 1268, 190, 7);
  }
  return { id: id(), label: type, frames: f };
}
export function issue(demo = false): Issue {
  const d: Issue = {
    version: 1,
    jumps: true,
    title: demo ? "The Imphal Post — Sample" : "Untitled issue",
    edition: demo ? "SAMPLE EDITION" : "VOL 1 • NO 1",
    date: new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    margin: 56,
    gap: 14,
    columns: 7,
    pages: [],
    styles,
    assets: {},
  };
  d.pages = ["Front", "Inside"].map((t) => template(t, d, demo));
  return d;
}
export function serialize(d: Issue) {
  const assets: Issue["assets"] = {};
  for (const p of [...d.pages, ...(d.masters || [])])
    for (const f of p.frames) if (f.photo) assets[f.photo] = d.assets[f.photo];
  return JSON.stringify({ ...d, assets });
}
