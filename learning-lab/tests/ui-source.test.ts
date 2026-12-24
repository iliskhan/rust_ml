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

test('only TableScroll makes a named Tab stop, so a table that fits its place is not one', () => {
  const wrong: string[] = [];
  visitJsx((_, attributes, where) => {
    // A region with tabIndex={-1} only receives focus from a link. The explorer footer scrolls two hints, not a table.
    if (attributes.get('role') === 'role="region"' && attributes.has('tabIndex') && attributes.get('tabIndex') !== 'tabIndex={-1}' && !attributes.get('className')?.includes('explorer-footer') && !where.startsWith('ui.tsx')) wrong.push(where);
  });
  assert.deepEqual(wrong, [], 'use TableScroll from ui.tsx');
});

test('a link to another site opens a new tab, so the numbers of the lesson stay', () => {
  const wrong: string[] = [];
  let links = 0;
  visitJsx((name, attributes, where) => {
    if (name !== 'a' || !/^href=(?:\{\s*)?["'`]https?:/.test(attributes.get('href') ?? '')) return;
    links++;
    if (attributes.get('target') !== 'target="_blank"' || attributes.get('rel') !== 'rel="noreferrer"') wrong.push(where);
  });
  assert.ok(links > 0, 'no external link was found');
  assert.deepEqual(wrong, []);
});

test('a flow diagram is one named group', () => {
  const wrong: string[] = [];
  let diagrams = 0;
  visitJsx((_, attributes, where) => {
    if (!/(?<![\w-])(?:vg|dc|tc)-flow(?![\w-])/.test(attributes.get('className') ?? '')) return;
    diagrams++;
    if (!attributes.has('role') || !attributes.has('aria-label')) wrong.push(where);
  });
  assert.ok(diagrams > 0, 'no flow diagram was found');
  assert.deepEqual(wrong, []);
});

test('a button that is pressed up to a limit keeps the keyboard focus there', () => {
  const wrong: string[] = [];
  visitJsx((name, attributes, where) => {
    const disabled = attributes.get('disabled') ?? '';
    // Chapter and section buttons move the focus to the new heading; the update button of NetworkFlow3D turns into the next one.
    if (name !== 'button' || !disabled || /^disabled=\{(?:chapter|section|waiting) /.test(disabled)) return;
    if (/^(?:HeadGeometryLab|TransformerHeadLab|TinyTransformerLab|Word2vecLab)\.tsx/.test(where) || /(?:>=|===) (?:\d|count\b|depth\b)|(?<!\.)\b(?:atLimit|stopped|finished|blocked)\b/.test(disabled)) wrong.push(where);
  });
  assert.deepEqual(wrong, [], 'use aria-disabled and return from the handler at the limit');
});

test('the unit of a loss is written in Russian: нат', () => {
  for (const file of ['TinyTransformerLab.tsx', 'TransformerHeadLab.tsx', 'Word2vecLab.tsx']) assert.doesNotMatch(readFileSync(new URL(file, source), 'utf8'), /\bnat\b/, file);
});
