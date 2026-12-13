/*
 * docs.verifrax.net: what this host does.
 *
 * It lets the reference be read. It lists the reference documents of this repository and the proof format
 * the verifier uses, finds one by its words, and shows it as written.
 * It is documentation. It is never the current truth of record, and it verifies, issues and publishes nothing.
 */
import { start } from "../system/system.js";

const R = "assets/instrument/records/";
const SOURCE = "https://github.com/Verifrax/VERIFRAX-DOCS/blob/main/";
const DOCS = [
  ["what-is-verifrax", "WHAT_IS_VERIFRAX.md"], ["how-verification-works", "HOW_VERIFICATION_WORKS.md"], ["trust-model", "TRUST_MODEL.md"],
  ["why-not-blockchain", "WHY_NOT_BLOCKCHAIN.md"], ["faq", "FAQ.md"], ["index", "docs/index.md"], ["governance", "GOVERNANCE.md"], ["security", "SECURITY.md"]
];
const SCHEMA = "assets/system/proof.schema.json";

start({
  name: "docs.verifrax.net",
  role: "docs",
  async instrument({ ui, controls }) {
    const { h } = ui;

    /* Inline Markdown as these documents use it: bold, code, links and bare addresses. Everything else is shown as written. */
    function inline(text) {
      const out = [];
      const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)<>]+[^\s)<>.,;:])/g;
      let last = 0;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        if (m.index > last) out.push(text.slice(last, m.index));
        if (m[1]) out.push(h("b", {}, m[1]));
        else if (m[2]) out.push(h("code", {}, m[2]));
        else if (m[3]) out.push(h("a", { href: m[4], rel: "noopener" }, m[3]));
        else out.push(h("a", { href: m[5], rel: "noopener" }, m[5].replace(/^https?:\/\//, "")));
        last = m.index + m[0].length;
      }
      if (last < text.length) out.push(text.slice(last));
      return out;
    }
    /* Block Markdown as these documents use it: headings, lists, fenced code and paragraphs. */
    function render(markdown) {
      const box = h("div", { class: "prose" });
      let list = null;
      let para = [];
      let fence = null;
      const flush = () => { if (para.length) { box.append(h("p", {}, ...inline(para.join(" ")))); para = []; } };
      for (const line of markdown.split("\n")) {
        if (fence !== null) {
          if (/^```/.test(line)) { box.append(ui.code(fence.join("\n"))); fence = null; } else fence.push(line);
          continue;
        }
        if (/^```/.test(line)) { flush(); list = null; fence = []; continue; }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line);
        const item = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(line);
        if (heading) { flush(); list = null; box.append(h("h3", {}, ...inline(heading[2]))); }
        else if (item) { flush(); if (!list) { list = h("ul", {}); box.append(list); } list.append(h("li", {}, ...inline(item[1]))); }
        else if (!line.trim()) { flush(); list = null; }
        else { list = null; para.push(line.trim()); }
      }
      if (fence !== null) box.append(ui.code(fence.join("\n")));
      flush();
      return box;
    }

    const files = await Promise.all(DOCS.map(async ([id, source]) => ({ id, source, text: (await ui.readOwn(`${R}${id}.md`)).text })));
    const entries = files.map(({ id, source, text }) => {
      const lines = text.split("\n");
      const title = ((lines.find((l) => /^#\s+/.test(l)) || `# ${source}`).replace(/^#\s+/, "")).trim();
      const first = (lines.find((l) => l.trim() && !/^#/.test(l)) || "").replace(/[*`]/g, "").trim();
      return {
        id, kind: "document", title, summary: first.slice(0, 110), search: text,
        view: () => ({
          verdict: { kicker: "Reference document", word: title.toUpperCase(), tone: "none", line: `${source}, ${lines.filter((l) => l.trim()).length} lines, shown as written.` },
          body: [render(text)],
          source: SOURCE + source,
          report: { title, source, bytes: text.length }
        })
      };
    });

    /* The proof format is documented from the schema the verifier itself uses, so the two cannot disagree. */
    const schema = (await ui.readJson(SCHEMA)).json;
    const fields = [];
    const walk = (node, path) => {
      for (const [key, value] of Object.entries(node.properties || {})) {
        const name = [...path, key].join(".");
        const required = (node.required || []).includes(key);
        const kind = value.const ? `always "${value.const}"` : value.enum ? `one of ${value.enum.join(", ")}` : value.type || "";
        fields.push([name, `${required ? "Required" : "Optional"}${kind ? `, ${kind}` : ""}.${value.description ? ` ${value.description}` : ""}`]);
        if (value.type === "object") walk(value, [...path, key]);
      }
    };
    walk(schema, []);
    entries.unshift({
      id: "proof-format", kind: "format", title: `The proof format: ${schema.title}`, summary: String(schema.description || "").split(". ")[0] + ".", search: JSON.stringify(schema),
      view: () => ({
        verdict: { kicker: "Format reference", word: String(schema.title).toUpperCase(), tone: "none", line: schema.description },
        facts: fields.map(([name, text]) => [h("span", { class: "mono" }, name), text]),
        related: [{ label: "Make one", href: "https://www.verifrax.net/next/#seal" }, { label: "Read one", href: "https://proof.verifrax.net/" }, { label: "Verify one", href: "https://verify.verifrax.net/" }],
        raw: schema, source: SCHEMA,
        report: { title: schema.title, fields: fields.length }
      })
    });

    ui.catalog({ controls, entries, label: "Search the reference", placeholder: "Search the reference" });
    controls.append(ui.note(String(entries.length), " documents. Documentation describes; it is never the truth of record."));
  }
});
