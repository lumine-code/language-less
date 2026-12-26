const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("language-less indentation boundaries", () => {
  let editor;
  beforeEach(async (t) => {
    editor = await globalThis.grammarFixtures.open(t, "language-less", "source.css.less");
    editor.update({ tabLength: 4, softTabs: true });
    await editor.whenGrammarSettled();
  });

  it("preserves an open block after variable interpolation", async () => {
    editor.setText(".a { color: @{value};\n}");
    await editor.whenGrammarSettled();
    editor.setCursorBufferPosition([0, Infinity]);
    editor.insertText("\n", { autoIndent: true, autoIndentNewline: true });
    await editor.whenGrammarSettled();
    assert.equal(editor.lineTextForBufferRow(1), " ".repeat(4));
    assert.equal(editor.getCursorBufferPosition().column, 4);
  });

  it("preserves an open block after property interpolation", async () => {
    editor.setText(".a { color: ${value};\n}");
    await editor.whenGrammarSettled();
    editor.setCursorBufferPosition([0, Infinity]);
    editor.insertText("\n", { autoIndent: true, autoIndentNewline: true });
    await editor.whenGrammarSettled();
    assert.equal(editor.lineTextForBufferRow(1), " ".repeat(4));
    assert.equal(editor.getCursorBufferPosition().column, 4);
  });

  it("still indents block braces", async () => {
    editor.setText(".a {\n}");
    await editor.whenGrammarSettled();
    editor.setCursorBufferPosition([0, Infinity]);
    editor.insertText("\n", { autoIndent: true, autoIndentNewline: true });
    await editor.whenGrammarSettled();
    assert.equal(editor.lineTextForBufferRow(1), " ".repeat(4));
    assert.equal(editor.getCursorBufferPosition().column, 4);
  });
});
