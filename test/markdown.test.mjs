import assert from "node:assert/strict";
import test from "node:test";
import { createJiti } from "jiti";
import { hyperlink, stripTerminalSequences } from "@earendil-works/pi-tui";
import { createHarness } from "./helpers.mjs";
import { checkMessage } from "./session.mjs";
const { markdownLayout } = await createJiti(import.meta.url).import("../markdown.ts");

function setup(t, source, width = 72) {
  const h = createHarness();
  t.after(() => h.stop());
  h.terminal.columns = width;
  h.latest.updateContent(h.message(source));
  const md = h.latest.markdownSlots.find(slot => slot.kind === "text").markdown;
  const layout = () => markdownLayout(md, source, h.terminal.columns - 1, () => md.render(h.terminal.columns - 1));
  return { h, md, layout };
}

test("Clickable path decorations preserve block and word selection and original quotes", async t => {
  const source = "Open `report.md`.\n\nOpen `report.md` again.";
  const { h, layout } = setup(t, source);
  const link = hyperlink("report.md", "file:///example/report.md");
  h.latest.markdownTransformers.push(text => text.split("\n").map(line =>
    line.includes("`report.md`") ? line.replace("`report.md`", "`" + link + "`") + "\u00a0" : line).join("\n"));
  h.latest.invalidate();
  const { lines, cells } = layout();
  assert.ok(lines.some(line => line.includes("file:///example/report.md")));
  for (const start of [source.indexOf("report.md"), source.lastIndexOf("report.md")])
    assert.ok(cells.some(cell => cell.start === start));
  assert.equal(await checkMessage(h, h.message(source)), 2);
});

test("Large tables and surrounding paragraphs remain selectable as blocks", async t => {
  const table = ["| Item | Description | Value |", "|---|---|---|",
    ...Array.from({ length: 80 }, (_, i) => `| Item ${i} | A longer example description | ${i} |`)].join("\n");
  const source = `Opening words.\n\n${table}\n\nClosing words.`;
  const { h } = setup(t, source, 165);
  assert.equal(await checkMessage(h, h.message(source)), 3);
});

test("Tab selects table rows, including the full text of a wrapped row", async t => {
  const row = "| One | Start of a description that wraps across several lines. Finish. |";
  const table = ["| Item | Description |", "|---|---|", row, "| Two | Neighbor |"].join("\n");
  const { h } = setup(t, table, 34);
  const status = () => h.widgets.render(140).map(stripTerminalSequences).join("\n");
  const before = h.latest.render(33);
  await h.commands.get("quote").handler("", h.ctx);
  h.input("\r");
  h.input("\t");
  assert.match(status(), /Table row 1\/3/);
  h.input("j");
  h.input("\x1b[106;1:3u");
  assert.match(status(), /Table row 2\/3/);
  const selected = h.latest.render(33);
  const lineWith = text => before.findIndex(line => stripTerminalSequences(line).includes(text));
  const first = lineWith("Start"), last = lineWith("Finish."), neighbor = lineWith("Neighbor");
  assert.ok(first >= 0 && last > first && neighbor > last);
  assert.notEqual(selected[first], before[first]);
  assert.notEqual(selected[last], before[last]);
  assert.equal(selected[neighbor], before[neighbor]);
  h.input("j");
  assert.match(status(), /Table row 3\/3/);
  h.input("h");
  h.input("\x1b[Z");
  assert.match(status(), /Block 1\/1/);
  h.input("\t");
  h.input("\r");
  assert.equal(h.editor.getText(), `> ${row}\n\n`);
});

test("An exhausted diff preserves whole-block selection without swallowing other blocks", async t => {
  const middle = `[label](https://example.com/${"x".repeat(10000)})`;
  const source = `Opening.\n\n${middle}\n\nClosing.`;
  const { h, layout } = setup(t, source);
  const start = source.indexOf(middle), end = start + middle.length;
  const cells = layout().cells.filter(cell => cell.start >= start && cell.start < end);
  assert.ok(cells.length);
  assert.ok(cells.every(cell => cell.start === start && cell.end === end));
  assert.equal(await checkMessage(h, h.message(source)), 3);
});

test("Duplicate headings keep distinct positions through cache reuse, loss, and resize", t => {
  const source = "# Same\nFirst paragraph.\n\n# Same\n\nSecond paragraph.";
  const { h, md, layout } = setup(t, source);
  const first = layout();
  assert.deepEqual(layout(), first);
  md.cachedTokens = undefined;
  md.blocks = undefined;
  assert.deepEqual(layout(), first);
  h.terminal.columns = 40;
  const resized = layout();
  const rows = resized.lines.flatMap((line, row) => stripTerminalSequences(line).includes("Same") ? [row] : []);
  const starts = [source.indexOf("Same"), source.lastIndexOf("Same")];
  assert.deepEqual(starts.map(start => resized.cells.find(cell => cell.start === start).row), rows);
});

test("Omitted definitions and newline normalization preserve the visible sentence's original offsets", async t => {
  const prefix = '[docs]: /first\r\n[DOCS]: /second\r\n  "title"\r\n\r\n\tcode\r\n\r\n';
  const sentence = "Read the [documentation][docs].";
  const source = prefix + sentence;
  const { h, layout } = setup(t, source);
  const { cells, lines } = layout();
  const cell = cells.find(cell => cell.start === prefix.length);
  assert.ok(cell);
  assert.ok(stripTerminalSequences(lines[cell.row]).trimStart().startsWith("Read"));
  assert.ok(cells.some(cell => cell.start === source.indexOf("code")));
  assert.equal(await checkMessage(h, h.message(source)), 2);
});
