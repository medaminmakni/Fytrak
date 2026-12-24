/**
 * Every control must say what it is to a screen reader.
 *
 * 1. A pressable has an accessibilityRole (or is explicitly `accessible={false}`,
 *    for a backdrop that only repeats a visible close button).
 * 2. A pressable with no text inside it has an accessibilityLabel, otherwise
 *    TalkBack reads "unlabelled".
 * 3. A text field has an accessibilityLabel.
 * 4. No text style goes below the 12px floor in theme/tokens.ts.
 *
 * Run: node scripts/verifyAccessibility.cjs
 */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = path.join(__dirname, "..", "src");
const PRESSABLES = new Set(["Pressable", "PressableScale", "AnimatedPressable", "TouchableOpacity", "TouchableWithoutFeedback"]);
const TEXTS = new Set(["Text", "Typography", "Animated.Text"]);
/** SetInput hands its label to the TextInput inside it. */
const INPUTS = new Set(["TextInput", "SetInput"]);
/** Wrappers that pass the caller's props through. */
const PASS_THROUGH = new Set(["components/PressableScale.tsx", "components/WorkoutSetRow.tsx"]);
/** Numerals inside a fixed-size pill, and chart axes: glyphs, not reading text. */
const SMALL_TEXT_OK = new Set(["navigation/FytrakTabBar.tsx:badgeText"]);

const problems = [];
const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".tsx")) files.push(full);
  }
})(root);

for (const file of files) {
  const rel = path.relative(root, file).replace(/\\/g, "/");
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const report = (node, message) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    problems.push(`${rel}:${line + 1} ${message}`);
  };
  const attributes = (opening) => {
    const found = new Map();
    for (const attribute of opening.attributes.properties) {
      if (ts.isJsxAttribute(attribute)) found.set(attribute.name.getText(), attribute.initializer?.getText() ?? "true");
    }
    return found;
  };
  const hasText = (node) => {
    let found = false;
    const look = (child) => {
      if (found) return;
      if ((ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) && TEXTS.has(child.tagName.getText())) { found = true; return; }
      ts.forEachChild(child, look);
    };
    ts.forEachChild(node, look);
    return found;
  };
  const visit = (node) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening) {
      const tag = opening.tagName.getText();
      const attrs = attributes(opening);
      if (PRESSABLES.has(tag) && rel !== "components/PressableScale.tsx" && attrs.get("accessible") !== "{false}") {
        if (!attrs.has("accessibilityRole")) report(opening, `<${tag}> has no accessibilityRole`);
        if (!attrs.has("accessibilityLabel") && !hasText(node)) report(opening, `<${tag}> has no text and no accessibilityLabel`);
      }
      if (INPUTS.has(tag) && !(tag === "TextInput" && PASS_THROUGH.has(rel)) && !attrs.has("accessibilityLabel")) report(opening, `<${tag}> has no accessibilityLabel`);
    }
    if (ts.isPropertyAssignment(node) && node.name.getText() === "fontSize" && ts.isNumericLiteral(node.initializer) && Number(node.initializer.text) < 12) {
      const owner = node.parent?.parent && ts.isPropertyAssignment(node.parent.parent) ? node.parent.parent.name.getText() : "";
      if (!SMALL_TEXT_OK.has(`${rel}:${owner}`)) report(node, `text at ${node.initializer.text}px, below the 12px floor`);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} accessibility problems.`);
  process.exit(1);
}
console.log(`Accessibility checks passed (${files.length} files).`);
