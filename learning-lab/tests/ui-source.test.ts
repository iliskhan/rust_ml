import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;
const source = new URL('../src/', import.meta.url);
const attribute = (tag: Opening, name: string) => tag.attributes.properties.find(item => item.name?.getText() === name);
const spread = (tag: Opening) => tag.attributes.properties.some(ts.isJsxSpreadAttribute);

/** Visit every JSX element of src with the class names of its ancestors in the same file. */
function visitJsx(check: (tag: Opening, name: string, where: string, node: ts.Node) => void) {
  for (const file of readdirSync(source, { recursive: true }).map(name => String(name).replaceAll('\\', '/')).filter(name => name.endsWith('.tsx'))) {
    const tree = ts.createSourceFile(file, readFileSync(new URL(file, source), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node: ts.Node) => {
      const tag = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
      if (tag) check(tag, tag.tagName.getText(), `${file}:${tree.getLineAndCharacterOfPosition(tag.getStart()).line + 1}`, node);
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
}

test('a name on a plain div, p or span needs a role, or assistive technology ignores it', () => {
  const wrong: string[] = [];
  visitJsx((tag, name, where) => { if (['div', 'p', 'span'].includes(name) && attribute(tag, 'aria-label') && !attribute(tag, 'role') && !spread(tag)) wrong.push(where); });
  assert.deepEqual(wrong, []);
});

test('table headers have a scope and tables have a caption', () => {
  const wrong: string[] = [];
  visitJsx((tag, name, where, node) => {
    if (name === 'th' && !attribute(tag, 'scope') && !spread(tag)) wrong.push(`${where} th without scope`);
    // A table that renders {children} gets its caption from the caller.
    if (name === 'table' && !/<caption|\{(props\.)?children\}/.test(node.getText())) wrong.push(`${where} table without caption`);
  });
  assert.deepEqual(wrong, []);
});

test('a container that scrolls a table can be focused from the keyboard', () => {
  const wrong: string[] = [];
  visitJsx((tag, name, where, node) => {
    if (name === 'div' && /scroll|wrap|overflowX/i.test(`${attribute(tag, 'className')?.getText()} ${attribute(tag, 'style')?.getText()}`) && /<table|\{(props\.)?children\}/.test(node.getText()) && !attribute(tag, 'tabIndex') && !spread(tag)) wrong.push(where);
  });
  assert.deepEqual(wrong, [], 'use TableScroll from ui.tsx');
});
