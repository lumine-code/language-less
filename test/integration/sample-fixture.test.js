const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

describe("Less Tree-sitter grammar", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-less");
  });

  it("selects the Wasm grammar and passes the shared grammar checks", async () => {
    const grammar = lumine.grammars.grammarForScopeName("source.css.less");
    assert.equal(grammar.constructor.name, "TreeSitterGrammar");
    assert.deepEqual(grammar.fileTypes, ["less"]);

    await runGrammarTests(path.join(__dirname, "../../spec/fixtures", "grammar.less"), /\/\//);
  });

  it("opens the representative sample and provides structural editing", async () => {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.less"),
    );
    await editor.languageMode.ready;

    assert.equal(editor.getGrammar().constructor.name, "TreeSitterGrammar");
    assert.equal(editor.getGrammar().scopeName, "source.css.less");

    editor.setText(".card {\n  color: red;\n}\n");
    await editor.languageMode.ready;
    assert.equal(editor.isFoldableAtBufferRow(0), true);
    assert.equal(editor.suggestedIndentForBufferRow(1), 1);
  });

  it("highlights Less variables, selectors, mixins, functions, and properties", async () => {
    const editor = await lumine.workspace.open();
    const text = `@tone: #fff;
.rounded(@radius) { border-radius: @radius; }
.card { color: darken(@tone, 10%); }`;
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.css.less"));
    editor.setText(text);
    await editor.languageMode.ready;

    const scopesAt = (needle, offset = 0) => {
      const index = text.indexOf(needle) + offset;
      const point = editor.getBuffer().positionForCharacterIndex(index);
      return editor.scopeDescriptorForBufferPosition(point).getScopesArray();
    };

    assert.ok(scopesAt("@tone").includes("variable.other.less"));
    assert.ok(scopesAt(".rounded", 1).includes("entity.name.function.mixin.less"));
    assert.ok(scopesAt("border-radius").includes("support.type.property-name.less"));
    assert.ok(scopesAt(".card", 1).includes("entity.other.attribute-name.class.less"));
    assert.ok(scopesAt("darken").includes("support.function.misc.less"));
  });

  it("combines static comment annotations with descendant-based url() content", async () => {
    const fs = require("fs");
    for (const name of ["language-hyperlink", "language-todo"]) {
      const sibling = path.resolve(__dirname, "../../..", name);
      await lumine.packages.activatePackage(fs.existsSync(sibling) ? sibling : name);
    }
    const editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.css.less"));
    editor.setText(
      "// TODO visit https://example.com/docs\n" +
        ".card { background: URL(https://example.com/theme.css); }\n" +
        "// ordinary comment\n",
    );
    await editor.languageMode.ready;
    await editor.languageMode.atGrammarSettlement();
    const layers = editor.languageMode.getAllInjectionLayers();
    assert.equal(layers.filter((layer) => layer.grammar.scopeName === "text.todo").length, 1);
    assert.equal(layers.filter((layer) => layer.grammar.scopeName === "text.hyperlink").length, 2);
    const urlLayer = layers.find((layer) => layer.getCurrentRanges()[0]?.start.row === 1);
    assert.deepEqual(
      urlLayer.getCurrentRanges().map((range) => editor.getTextInBufferRange(range)),
      ["https://example.com/theme.css"],
    );
    editor.destroy();
  });
});
