const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "less-highlights.scm");

describe("Less Tree-sitter highlights", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-less");
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor = await lumine.workspace.open("highlights.less");
    editor.setText(text);
    await editor.getBuffer().languageMode.ready;
  }

  async function rawCaptures(startRow, endRow) {
    const query = await editor.getGrammar().getQuery("highlightsQuery");
    return query.captures(editor.languageMode.tree.rootNode, {
      startPosition: new Point(startRow, 0),
      endPosition: new Point(endRow, 0),
    });
  }

  it("preserves mixin argument and parameter scopes", async () => {
    const source = `.generated(@first, @second) {}
a { .generated(@first, @second); }`;
    await setUp(source);

    const scopesAt = (needle, occurrence = 0) => {
      let index = -1;
      for (let count = 0; count <= occurrence; count++) {
        index = source.indexOf(needle, index + 1);
      }
      const point = editor.getBuffer().positionForCharacterIndex(index);
      return editor.scopeDescriptorForBufferPosition(point).getScopesArray();
    };

    assert.ok(scopesAt("@first", 0).includes("variable.parameter.less"));
    assert.ok(scopesAt("@second", 0).includes("variable.parameter.less"));
    assert.ok(scopesAt("@first", 1).includes("variable.parameter.less"));
    assert.ok(scopesAt("@second", 1).includes("variable.parameter.less"));
  });

  it("keeps large argument and parameter parents leaf-rooted with local tile captures", async () => {
    const argumentsSource = ["a {", "  .generated("];
    for (let index = 0; index < 6000; index++) {
      argumentsSource.push(`    @value${index}${index < 5999 ? "," : ""}`);
    }
    argumentsSource.push("  );", "}");
    await setUp(argumentsSource.join("\r\n"));

    let captures = await rawCaptures(3000, 3006);
    assert.ok(captures.length <= 28);
    assert.equal(
      captures.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );

    const parametersSource = [".generated("];
    for (let index = 0; index < 6000; index++) {
      parametersSource.push(`  @value${index}${index < 5999 ? "," : ""}`);
    }
    parametersSource.push(") {}");
    editor.setText(parametersSource.join("\r\n"));
    await editor.getBuffer().languageMode.atTransactionEnd();

    captures = await rawCaptures(3000, 3006);
    assert.ok(captures.length <= 28);
    assert.equal(
      captures.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );

    const query = fs.readFileSync(HIGHLIGHTS_PATH, "utf8");
    assert.ok(query.includes('(#is? test.typeAt "parent.parent parameters")'));
    assert.ok(query.includes("(#is? test.childOfType arguments)"));
    assert.doesNotMatch(query, /\((?:arguments|parameters)\s+\(/);
  });
});
