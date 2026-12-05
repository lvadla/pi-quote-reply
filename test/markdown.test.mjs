import assert from "node:assert/strict";
import test from "node:test";
import { hyperlink, stripTerminalSequences } from "@earendil-works/pi-tui";
import { createHarness } from "./helpers.mjs";
import { checkMessage } from "./session.mjs";

function setup(t, source, width = 72) {
  const h = createHarness();
  t.after(() => h.stop());
  h.terminal.columns = width;
  h.latest.updateContent(h.message(source));
  return h;
}

test("Clickable path decorations preserve block and word selection and original quotes", async t => {
  const source = "Open `report.md`.\n\nOpen `report.md` again.";
  const h = setup(t, source);
  const link = hyperlink("report.md", "file:///example/report.md");
  h.latest.markdownTransformers.push(text => text.split("\n").map(line =>
    line.includes("`report.md`") ? line.replace("`report.md`", "`" + link + "`") + "\u00a0" : line).join("\n"));
  h.latest.invalidate();
  assert.ok(h.latest.render(71).some(line => line.includes("file:///example/report.md")));
  assert.equal(await checkMessage(h, h.message(source)), 2);
});

test("Large tables and surrounding paragraphs remain selectable as blocks", async t => {
  const table = ["| Item | Description | Value |", "|---|---|---|",
    ...Array.from({ length: 80 }, (_, i) => `| Item ${i} | A longer example description | ${i} |`)].join("\n");
  const source = `Opening words.\n\n${table}\n\nClosing words.`;
  const h = setup(t, source, 165);
  assert.equal(await checkMessage(h, h.message(source)), 3);
});

test("Tab selects table rows, including the full text of a wrapped row", async t => {
  const row = "| One | Start of a description that wraps across several lines. Finish. |";
  const table = ["| Item | Description |", "|---|---|", row, "| Two | Neighbor |"].join("\n");
  const h = setup(t, table, 34);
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

test("A long link preserves whole-block selection without swallowing other blocks", async t => {
  const middle = `[label](https://example.com/${"x".repeat(10000)})`;
  const source = `Opening.\n\n${middle}\n\nClosing.`;
  const h = setup(t, source);
  assert.equal(await checkMessage(h, h.message(source)), 3);
});

test("Duplicate headings can be highlighted independently after resize", async t => {
  const source = "# Same\nFirst paragraph.\n\n# Same\n\nSecond paragraph.";
  const h = setup(t, source);
  const before = h.latest.render(39);
  const rows = before.flatMap((line, row) => stripTerminalSequences(line).includes("Same") ? [row] : []);
  assert.equal(rows.length, 2);
  await h.commands.get("quote").handler("", h.ctx);
  h.input("\r");
  h.terminal.columns = 40;
  h.tui.invalidate();
  h.tui.renderNow();
  const first = h.latest.render(39);
  assert.notEqual(first[rows[0]], before[rows[0]]);
  assert.equal(first[rows[1]], before[rows[1]]);
  h.input("l");
  h.input("l");
  h.input("\x1b[108;1:3u");
  const second = h.latest.render(39);
  assert.equal(second[rows[0]], before[rows[0]]);
  assert.notEqual(second[rows[1]], before[rows[1]]);
});

test("Link definitions and CRLF do not prevent quoting the visible blocks", async t => {
  const prefix = '[docs]: /first\r\n[DOCS]: /second\r\n  "title"\r\n\r\n\tcode\r\n\r\n';
  const sentence = "Read the [documentation][docs].";
  const source = prefix + sentence;
  const h = setup(t, source);
  const lines = h.latest.render(71).map(stripTerminalSequences);
  assert.ok(lines.some(line => line.trimStart().startsWith("Read")));
  assert.ok(lines.some(line => line.includes("code")));
  assert.equal(await checkMessage(h, h.message(source)), 2);
});
