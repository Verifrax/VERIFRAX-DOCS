/* docs.verifrax.net: what only this host can check about itself. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function check({ page, ok, at, base, root }) {
  const titles = await page.evaluate(() => { const more = document.querySelector(".register-more"); if (more) more.click(); return [...document.querySelectorAll(".register-item b")].map((b) => b.textContent); });
  ok(`${at}: the proof format and the eight reference documents are listed by their own titles`, titles.length === 9 && titles[0] === "The proof format: verifrax.proof.v1" && titles.includes("How Verification Works") && titles.includes("FAQ"), titles.join(" | "));
  await page.fill("#lookup", "blockchain");
  const hits = await page.evaluate(() => [...document.querySelectorAll(".register-item b")].map((b) => b.textContent));
  ok(`${at}: searching looks inside the documents, not only at their titles`, hits.length >= 2 && hits.some((t) => /FAQ/.test(t)), hits.join(" | "));
  await page.goto(`${base}/#id=how-verification-works`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true" && window.verifrax.result() !== null, null, { timeout: 90000 });
  const source = await readFile(join(root, "HOW_VERIFICATION_WORKS.md"), "utf8");
  const shown = await page.evaluate(() => ({ report: window.verifrax.result(), text: document.querySelector("#result .prose").textContent, items: document.querySelectorAll("#result .prose li").length, link: document.getElementById("record-source").href }));
  const words = source.replace(/^#.*$/gm, "").replace(/^\s*[-*]\s+/gm, "").split(/\s+/).filter(Boolean);
  ok(`${at}: a document is shown as written, word for word`, words.every((w) => shown.text.includes(w.replace(/[*`]/g, ""))) && shown.items === (source.match(/^\s*[-*]\s+/gm) || []).length, `${shown.items} items`);
  ok(`${at}: the document links to its source in the repository`, shown.link === "https://github.com/Verifrax/VERIFRAX-DOCS/blob/main/HOW_VERIFICATION_WORKS.md", shown.link);
  await page.goto(`${base}/#id=proof-format`, { waitUntil: "domcontentloaded" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true" && window.verifrax.result() !== null, null, { timeout: 90000 });
  const schema = JSON.parse(await readFile(join(root, "assets/system/proof.schema.json"), "utf8"));
  const format = await page.evaluate(() => ({ report: window.verifrax.result(), names: [...document.querySelectorAll("#result .facts dt")].map((d) => d.textContent) }));
  ok(`${at}: the proof format is documented from the schema itself, field by field`, format.report.title === schema.title && ["schema", "artifact.sha256", "claim.created_at", "signer.key_id", "signature"].every((n) => format.names.includes(n)) && format.report.fields === format.names.length, format.names.join(", "));
}
