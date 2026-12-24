import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parseSync, Visitor, type ESTree } from 'vite';

const source = new URL('../src/', import.meta.url);

/** Visit every JSX element of src: tag name, attributes as source text by name ('...' is a spread), place, source text. */
function visitJsx(check: (name: string, attributes: Map<string, string>, where: string, text: string) => void) {
  let visited = 0;
  for (const file of readdirSync(source, { recursive: true }).map(name => String(name).replaceAll('\\', '/')).filter(name => name.endsWith('.tsx'))) {
    const code = readFileSync(new URL(file, source), 'utf8');
    const text = (node: ESTree.Span) => code.slice(node.start, node.end);
    const { program, errors } = parseSync(file, code);
    assert.deepEqual(errors, [], `${file} was not parsed, so nothing in it is checked`);
    new Visitor({
      JSXElement(node) {
        const { name, attributes } = node.openingElement;
        visited++;
        check(text(name), new Map(attributes.map(item => [item.type === 'JSXSpreadAttribute' ? '...' : text(item.name), text(item)])), `${file}:${code.slice(0, node.start).split('\n').length}`, text(node));
      },
    }).visit(program);
  }
  assert.ok(visited > 0, 'no JSX element was visited');
}

test('a name on a plain div, p or span needs a role, or assistive technology ignores it', () => {
  const wrong: string[] = [];
  visitJsx((name, attributes, where) => { if (['div', 'p', 'span'].includes(name) && attributes.has('aria-label') && !attributes.has('role') && !attributes.has('...')) wrong.push(where); });
  assert.deepEqual(wrong, []);
});

test('table headers have a scope and tables have a caption', () => {
  const wrong: string[] = [];
  visitJsx((name, attributes, where, text) => {
    if (name === 'th' && !attributes.has('scope') && !attributes.has('...')) wrong.push(`${where} th without scope`);
    // A table that renders {children} gets its caption from the caller.
    if (name === 'table' && !/<caption|\{(props\.)?children\}/.test(text)) wrong.push(`${where} table without caption`);
  });
  assert.deepEqual(wrong, []);
});

test('a container that scrolls a table can be focused from the keyboard', () => {
  const wrong: string[] = [];
  visitJsx((name, attributes, where, text) => {
    if (name === 'div' && /scroll|wrap|overflowX/i.test(`${attributes.get('className')} ${attributes.get('style')}`) && /<table|\{(props\.)?children\}/.test(text) && !attributes.has('tabIndex') && !attributes.has('...')) wrong.push(where);
  });
  assert.deepEqual(wrong, [], 'use TableScroll from ui.tsx');
});
