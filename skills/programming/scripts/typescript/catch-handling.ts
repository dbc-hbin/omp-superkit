import type * as ast from "typescript/unstable/ast"
import type { Checker } from "typescript/unstable/async"

const conversions = ["errorMessage", "toError"]
const fileGuards = ["isFsError", "hasFsCode", "isEnoent", "isEnotdir", "isEacces", "isEexist", "isEisdir", "isEnotempty"]
const helpers: Readonly<Record<string, readonly string[]>> = {
  "@oh-my-pi/pi-utils/type-guards": conversions,
  "@oh-my-pi/pi-utils/fs-error": fileGuards,
  "@oh-my-pi/pi-utils": [...conversions, ...fileGuards],
}

/** Resolve both ends of a check in one compiler query per file, including aliased and shadowed imports. */
export async function handledCatches(ts: typeof ast, checker: Checker, file: ast.SourceFile): Promise<Set<number>> {
  const bindings = new Map<string, { readonly name: ast.Identifier; readonly members?: readonly string[] }>()
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    const module = statement.moduleSpecifier.text
    if (!Object.hasOwn(helpers, module)) continue
    const names = helpers[module]
    const clause = statement.importClause
    const imports = clause?.namedBindings
    if (!imports || clause.phaseModifier === ts.SyntaxKind.TypeKeyword) continue
    if (ts.isNamespaceImport(imports)) bindings.set(imports.name.text, { name: imports.name, members: names })
    else for (const spec of imports.elements) {
      if (!spec.isTypeOnly && names.includes((spec.propertyName ?? spec.name).text))
        bindings.set(spec.name.text, { name: spec.name })
    }
  }

  const handled = new Set<number>()
  const identifiers: ast.Identifier[] = []
  const uses: { readonly pos: number; readonly index: number; readonly kind: "check" | "sdk" | "write" }[] = []
  function discarded(call: ast.CallExpression): boolean {
    let expression: ast.Node = call
    while (ts.isOuterExpression(expression.parent) || ts.isPrefixUnaryExpression(expression.parent))
      expression = expression.parent
    const parent = expression.parent
    return ts.isExpressionStatement(parent) || ts.isVoidExpression(parent)
      || (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.CommaToken && parent.left === expression)
  }
  function visit(node: ast.Node, owner?: ast.CatchClause): void {
    if (ts.isCatchClause(node)) owner = node
    else if (ts.isFunctionLikeDeclaration(node) || ts.isClassLikeDeclaration(node)) owner = undefined
    const caught = owner?.variableDeclaration?.name
    if (owner && caught && ts.isIdentifier(caught)) {
      const clause = owner
      const record = (operand: ast.Node, use: "check" | "write" | { readonly helper: ast.Identifier; readonly imported: ast.Identifier }) => {
        const value = ts.skipOuterExpressions(operand)
        if (!ts.isIdentifier(value) || value.text !== caught.text) return
        const index = identifiers.length
        identifiers.push(caught, value)
        if (typeof use !== "string") identifiers.push(use.helper, use.imported)
        uses.push({ pos: clause.pos, index, kind: typeof use === "string" ? use : "sdk" })
      }
      if (ts.isThrowStatement(node) && node.expression) {
        if (ts.isNewExpression(ts.skipOuterExpressions(node.expression))) handled.add(clause.pos)
        else record(node.expression, "check")
      } else if (ts.isBinaryExpression(node)) {
        if (node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) record(node.left, "check")
        else if (ts.isAssignmentOperator(node.operatorToken.kind)) {
          // The RHS can still convert the original value before the assignment takes effect.
          node.forEachChild(child => visit(child, owner))
          record(node.left, "write")
          return
        }
      } else if (ts.isCallExpression(node) && node.arguments.length && !discarded(node)) {
        const target = ts.skipOuterExpressions(node.expression)
        const access = ts.isPropertyAccessExpression(target) ? target : undefined
        const callee = access ? ts.skipOuterExpressions(access.expression) : target
        if (ts.isIdentifier(callee)) {
          const binding = bindings.get(callee.text)
          if (binding && (access ? binding.members?.includes(access.name.text) : !binding.members))
            record(node.arguments[0], { helper: callee, imported: binding.name })
        }
      }
    }
    node.forEachChild(child => visit(child, owner))
  }
  visit(file)
  const symbols = identifiers.length ? await checker.getSymbolAtLocation(identifiers) : []
  const replaced = new Set<number>()
  for (const { pos, index, kind } of uses) {
    const binding = symbols[index]
    if (!binding || binding.id !== symbols[index + 1]?.id) continue
    if (kind === "write") replaced.add(pos)
    else if (!replaced.has(pos)) {
      if (kind === "sdk" && (!symbols[index + 2] || symbols[index + 2]?.id !== symbols[index + 3]?.id)) continue
      handled.add(pos)
    }
  }
  return handled
}
