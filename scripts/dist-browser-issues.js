/**
 * Finds what the browsers in build.target (Safari 14, Chrome 87, Firefox 78,
 * Edge 88) lack and Vite does not lower: regex lookbehind, inline modifiers,
 * duplicate group names, the regex `v` and `d` flags, and built-ins newer
 * than those browsers. Vite lowers syntax only, so a dependency update can
 * bring these into the bundle while the build passes.
 */
import { parseAst } from 'vite';

// Called as methods: `x.toSorted()`. The receiver's type is unknown in the bundle.
const METHODS = new Set([
  'at',
  'findLast',
  'findLastIndex',
  'toSorted',
  'toReversed',
  'toSpliced',
  'with',
  'isWellFormed',
  'toWellFormed',
  'union',
  'intersection',
  'difference',
  'symmetricDifference',
  'isSubsetOf',
  'isSupersetOf',
  'isDisjointFrom',
]);

const STATIC_METHODS = new Set([
  'Object.hasOwn',
  'Object.groupBy',
  'Map.groupBy',
  'Promise.any',
  'Promise.withResolvers',
  'Promise.try',
  'Array.fromAsync',
  'AbortSignal.timeout',
  'AbortSignal.any',
  'URL.canParse',
  'URL.parse',
  'RegExp.escape',
  'Uint8Array.fromBase64',
  'Uint8Array.fromHex',
  'crypto.randomUUID',
]);

// Called or constructed by name.
const GLOBALS = new Set([
  'structuredClone',
  'AggregateError',
  'WeakRef',
  'FinalizationRegistry',
]);

const GLOBAL_OBJECTS = new Set(['globalThis', 'window', 'self']);

const UNSUPPORTED_FLAGS = { v: 'the regex v flag', d: 'the regex d flag' };

/**
 * Returns what `pattern` uses that the target's regex engines reject.
 */
const patternFeatures = (pattern) => {
  const features = new Set();
  const names = new Set();
  let inClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '\\') {
      i++;
    } else if (inClass) {
      inClass = c !== ']';
    } else if (c === '[') {
      inClass = true;
    } else if (c === '(' && pattern[i + 1] === '?') {
      const rest = pattern.slice(i + 2);
      if (rest.startsWith('<=') || rest.startsWith('<!')) {
        features.add('regex lookbehind');
      } else if (/^[imsx]*(?:-[imsx]+)?:/.test(rest) && rest[0] !== ':') {
        features.add('regex modifiers');
      } else {
        const name = /^<([^>]+)>/.exec(rest)?.[1];
        if (name !== undefined) {
          if (names.has(name)) features.add('duplicate regex group names');
          names.add(name);
        }
      }
    }
  }
  return [...features];
};

// Only strings made of flag letters count, since a variable's candidates can
// be any string assigned to that name.
const flagFeatures = (flags) =>
  !/^[dgimsuvy]+$/.test(flags)
    ? []
    : Object.entries(UNSUPPORTED_FLAGS)
        .filter(([flag]) => flags.includes(flag))
        .map(([, feature]) => feature);

// `typeof X` or `typeof A.b`, as the name the guard covers.
const typeofSubject = (node) => {
  if (node.type !== 'UnaryExpression' || node.operator !== 'typeof') {
    return null;
  }
  const arg = node.argument;
  if (arg.type === 'Identifier') return arg.name;
  if (
    arg.type === 'MemberExpression' &&
    !arg.computed &&
    arg.object.type === 'Identifier'
  ) {
    return `${arg.object.name}.${arg.property.name}`;
  }
  return null;
};

const stringValue = (node) => {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
};

// String fragments known at build time; `null` stands for a computed part.
const fragments = (node) => {
  const value = stringValue(node);
  if (value !== null) return [value];
  if (node.type === 'TemplateLiteral') {
    return node.quasis.flatMap((q, i) =>
      i < node.expressions.length ? [q.value.cooked, null] : [q.value.cooked],
    );
  }
  if (node.type === 'BinaryExpression' && node.operator === '+') {
    return [...fragments(node.left), ...fragments(node.right)];
  }
  return [null];
};

// The operator with its operands swapped: `"u" > typeof X` is `typeof X < "u"`.
const SWAPPED = {
  '<': '>',
  '>': '<',
  '==': '==',
  '===': '===',
  '!=': '!=',
  '!==': '!==',
};
const NEGATED = { '!=': '==', '!==': '===' };

/**
 * Names a test proves defined when it is true (`yes`) and when it is false
 * (`no`). Minifiers write `typeof X < "u"` for "X is defined".
 */
const guardsOf = (test) => {
  const none = { yes: [], no: [] };
  if (test.type === 'UnaryExpression' && test.operator === '!') {
    const inner = guardsOf(test.argument);
    return { yes: inner.no, no: inner.yes };
  }
  if (test.type === 'LogicalExpression') {
    const left = guardsOf(test.left);
    const right = guardsOf(test.right);
    if (test.operator === '&&')
      return { yes: [...left.yes, ...right.yes], no: [] };
    if (test.operator === '||')
      return { yes: [], no: [...left.no, ...right.no] };
    return none;
  }
  if (test.type !== 'BinaryExpression') return none;
  let { operator } = test;
  let subject = typeofSubject(test.left);
  let value = stringValue(test.right);
  if (subject === null) {
    subject = typeofSubject(test.right);
    value = stringValue(test.left);
    operator = SWAPPED[operator] ?? operator;
  }
  if (subject === null || value === null) return none;
  const negated = operator in NEGATED;
  const equality = NEGATED[operator] ?? operator;
  const undef = value === 'undefined' || value === 'u';
  let defined;
  if (equality === '==' || equality === '===') {
    defined = undef ? negated : !negated;
  } else if (value === 'u' && (operator === '<' || operator === '>')) {
    defined = operator === '<';
  } else {
    return none;
  }
  return defined ? { yes: [subject], no: [] } : { yes: [], no: [subject] };
};

const memberName = (node) => {
  if (node.type !== 'MemberExpression') return null;
  if (!node.computed) return node.property.name;
  return stringValue(node.property);
};

const FUNCTIONS = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
]);

// Nodes that scope `let`, `const`, classes and catch parameters.
const BLOCKS = new Set([
  'BlockStatement',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'SwitchStatement',
  'CatchClause',
  'StaticBlock',
]);

// The names a declaration or a parameter binds: `a`, `{ b, c: d }`, `[e = 1, ...f]`.
const patternNames = (node) => {
  if (!node) return [];
  switch (node.type) {
    case 'Identifier':
      return [node.name];
    case 'AssignmentPattern':
      return patternNames(node.left);
    case 'RestElement':
      return patternNames(node.argument);
    case 'ArrayPattern':
      return node.elements.flatMap(patternNames);
    case 'ObjectPattern':
      return node.properties.flatMap((p) =>
        patternNames(p.type === 'RestElement' ? p : p.value),
      );
    default:
      return [];
  }
};

const unwrapChain = (node) =>
  node.type === 'ChainExpression' ? node.expression : node;

/**
 * Returns the findings in `source`, each with its offset and message.
 */
export const findIssues = (source) => {
  const ast = parseAst(source);
  const issues = [];
  const report = (node, message) =>
    issues.push({ offset: node.start, message });

  // Minified code reuses short names in every function, so a variable is
  // looked up in the scope that declares it, not by name across the file:
  // `var` and parameters in their function, `let`, `const`, classes and
  // catch parameters in their block.
  const declared = new Map([[ast, new Set()]]);
  const bind = (scope, names) => {
    for (const name of names) declared.get(scope).add(name);
  };
  const declare = (node, fn, block) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) declare(child, fn, block);
      return;
    }
    if (FUNCTIONS.has(node.type)) {
      if (node.type === 'FunctionDeclaration' && node.id) {
        bind(block, [node.id.name]);
      }
      declared.set(node, new Set(node.params.flatMap(patternNames)));
      declare(node.params, node, node);
      declare(node.body, node, node);
      return;
    }
    let inner = block;
    if (BLOCKS.has(node.type)) {
      declared.set(node, new Set());
      inner = node;
      if (node.type === 'CatchClause') bind(node, patternNames(node.param));
    }
    if (node.type === 'VariableDeclaration') {
      const names = node.declarations.flatMap((d) => patternNames(d.id));
      bind(node.kind === 'var' ? fn : block, names);
    }
    if (node.type === 'ClassDeclaration' && node.id)
      bind(block, [node.id.name]);
    for (const [key, value] of Object.entries(node)) {
      if (key !== 'type' && value && typeof value === 'object') {
        declare(value, fn, inner);
      }
    }
  };

  // The scope each identifier resolves to, and what is assigned (`=` or `+=`)
  // to each variable.
  const scopeOf = new WeakMap();
  const scopeIds = new Map();
  const assigned = new Map();
  const variable = (identifier) => {
    const scope = scopeOf.get(identifier);
    if (!scopeIds.has(scope)) scopeIds.set(scope, scopeIds.size);
    return `${identifier.name}@${scopeIds.get(scope)}`;
  };
  const addAssigned = (identifier, node) => {
    const key = variable(identifier);
    if (!assigned.has(key)) assigned.set(key, []);
    assigned.get(key).push(node);
  };
  const resolve = (node, chain) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) resolve(child, chain);
      return;
    }
    if (node.type === 'Identifier') {
      const scope = chain.findLast((s) => declared.get(s)?.has(node.name));
      scopeOf.set(node, scope ?? ast);
      return;
    }
    const inner = declared.has(node) ? [...chain, node] : chain;
    for (const [key, value] of Object.entries(node)) {
      if (key !== 'type' && value && typeof value === 'object') {
        resolve(value, inner);
      }
    }
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') {
      if (node.init) addAssigned(node.id, node.init);
    }
    // A parameter or destructuring default: `function f(n = "gv")`.
    if (node.type === 'AssignmentPattern' && node.left.type === 'Identifier') {
      addAssigned(node.left, node.right);
    }
    if (
      node.type === 'AssignmentExpression' &&
      (node.operator === '=' || node.operator === '+=') &&
      node.left.type === 'Identifier'
    ) {
      addAssigned(node.left, node.right);
    }
  };

  // Every string the argument may be: its own fragments, the strings in a
  // conditional, and the strings assigned to a variable it names.
  const candidates = (node, seen = new Set()) => {
    if (node.type === 'Identifier') {
      const key = variable(node);
      if (seen.has(key)) return [];
      seen.add(key);
      return (assigned.get(key) ?? []).flatMap((n) => candidates(n, seen));
    }
    if (
      node.type === 'ConditionalExpression' ||
      node.type === 'LogicalExpression'
    ) {
      const branches =
        node.type === 'ConditionalExpression'
          ? [node.consequent, node.alternate]
          : [node.left, node.right];
      return branches.flatMap((b) => candidates(b, seen));
    }
    if (node.type === 'BinaryExpression' && node.operator === '+') {
      return [...candidates(node.left, seen), ...candidates(node.right, seen)];
    }
    if (node.type === 'TemplateLiteral') {
      return [
        ...node.quasis.map((q) => q.value.cooked),
        ...node.expressions.flatMap((e) => candidates(e, seen)),
      ];
    }
    const value = stringValue(node);
    return value === null ? [] : [value];
  };

  const render = (node) => {
    const shown = fragments(node).filter((p) => p !== '');
    return shown.length === 0
      ? '""'
      : shown.map((p) => (p === null ? '…' : JSON.stringify(p))).join(' + ');
  };

  const isRegExp = (callee) => {
    if (callee.type === 'Identifier') return callee.name === 'RegExp';
    const member = unwrapChain(callee);
    return (
      memberName(member) === 'RegExp' &&
      member.object.type === 'Identifier' &&
      GLOBAL_OBJECTS.has(member.object.name)
    );
  };

  const checkRegExp = (node) => {
    const [patternArg, flagsArg] = node.arguments;
    if (!patternArg) return;
    const shown = `RegExp(${[patternArg, flagsArg].filter(Boolean).map(render).join(', ')})`;
    const features = new Set([
      ...candidates(patternArg).flatMap(patternFeatures),
      ...(flagsArg ? candidates(flagsArg).flatMap(flagFeatures) : []),
    ]);
    for (const feature of features) report(node, `${shown} uses ${feature}`);
  };

  const checkCall = (node, guarded) => {
    const callee = unwrapChain(node.callee);
    if (isRegExp(callee)) {
      checkRegExp(node);
      return;
    }
    if (callee.type === 'Identifier') {
      if (GLOBALS.has(callee.name) && !guarded.has(callee.name)) {
        report(node, `${callee.name} is not in every browser of build.target`);
      }
      return;
    }
    const name = memberName(callee);
    if (name === null) return;
    const object = unwrapChain(callee.object);
    if (object.type === 'Identifier') {
      if (GLOBAL_OBJECTS.has(object.name) && GLOBALS.has(name)) {
        if (!guarded.has(name)) {
          report(node, `${name} is not in every browser of build.target`);
        }
        return;
      }
      const qualified = `${object.name}.${name}`;
      if (STATIC_METHODS.has(qualified)) {
        if (!guarded.has(qualified)) {
          report(
            callee.property,
            `${qualified}() is not in every browser of build.target`,
          );
        }
        return;
      }
    }
    if (METHODS.has(name)) {
      report(
        callee.property,
        `.${name}() is not in every browser of build.target`,
      );
      return;
    }
    // `Array.prototype.toSorted.call(a)`
    const borrowed = memberName(object);
    if (
      ['call', 'apply', 'bind'].includes(name) &&
      METHODS.has(borrowed) &&
      memberName(unwrapChain(object.object)) === 'prototype'
    ) {
      report(
        object.property,
        `.${borrowed}() is not in every browser of build.target`,
      );
    }
  };

  const walk = (node, guarded) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const child of node) walk(child, guarded);
      return;
    }
    if (node.type === 'Literal' && node.regex) {
      const { pattern, flags } = node.regex;
      for (const feature of [
        ...patternFeatures(pattern),
        ...flagFeatures(flags),
      ]) {
        report(node, `/${pattern}/${flags} uses ${feature}`);
      }
      return;
    }
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      checkCall(node, guarded);
    }
    const extend = (names) => new Set([...guarded, ...names]);
    if (node.type === 'ConditionalExpression' || node.type === 'IfStatement') {
      const { yes, no } = guardsOf(node.test);
      walk(node.test, guarded);
      walk(node.consequent, extend(yes));
      walk(node.alternate, extend(no));
      return;
    }
    if (node.type === 'LogicalExpression' && node.operator !== '??') {
      const { yes, no } = guardsOf(node.left);
      walk(node.left, guarded);
      walk(node.right, extend(node.operator === '&&' ? yes : no));
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key !== 'type' && value && typeof value === 'object') {
        walk(value, guarded);
      }
    }
  };

  declare(ast, ast, ast);
  resolve(ast, [ast]);
  walk(ast, new Set());
  return issues.sort((a, b) => a.offset - b.offset);
};
