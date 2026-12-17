"""Rebuild the offline section of algorithms.js from the Python teaching functions."""

import ast
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
import algorithms


ROOT = Path(__file__).resolve().parent
SOURCE = (ROOT / "algorithms.py").read_text(encoding="utf-8")
TARGET = ROOT / "algorithms.js"
START = "  // BEGIN GENERATED PYTHON"
END = "  // END GENERATED PYTHON"


# Translate only the Python constructs used by the teaching functions.
OPERATORS = {
    ast.Sub: "-", ast.Mult: "*", ast.Pow: "**", ast.BitXor: "^", ast.BitAnd: "&",
    ast.LShift: "<<", ast.RShift: ">>", ast.Lt: "<", ast.LtE: "<=", ast.Gt: ">",
    ast.GtE: ">=", ast.Is: "===", ast.IsNot: "!==", ast.Eq: "===", ast.NotEq: "!==",
}
BUILTINS = {
    "str": "String", "max": "Math.max", "abs": "Math.abs", "float": "py.number",
    "int": "py.int", "len": "py.len", "sum": "py.sum", "range": "py.range",
    "enumerate": "py.enumerate", "zip": "py.zip", "format": "py.format",
    "divmod": "py.divmod", "pow": "py.pow", "math.gcd": "py.gcd",
    "math.isqrt": "py.isqrt", "bytes": "py.bytes", "bytearray": "py.array",
    "decode_text": "text", "dict.fromkeys": "py.unique", "re.sub": "py.sub",
    "re.search": "py.search", "re.fullmatch": "py.fullmatch",
    "ValueError": "Error", "isinstance": "Array.isArray",
    "secrets.randbelow": "py.below", "secrets.token_hex": "py.token",
    "secrets.token_bytes": "nativeRandom", "secrets.SystemRandom().sample": "py.sample",
    "rsa_pair": "generateRSA", "next": "py.first",
}
METHODS = {
    "upper": "toUpperCase", "strip": "trim", "index": "indexOf",
    "replace": "replaceAll", "reverse": "reverse", "append": "push",
}


def binary(a, op, b):
    if isinstance(op, (ast.Eq, ast.NotEq)):
        return ("!" if isinstance(op, ast.NotEq) else "") + f"py.equal({a},{b})"
    if isinstance(op, ast.Add):
        return f"py.add({a},{b})"
    if isinstance(op, ast.FloorDiv):
        return f"Math.floor({a}/{b})"
    if isinstance(op, ast.Mod):
        return f"py.mod({a},{b})"
    if isinstance(op, (ast.In, ast.NotIn)):
        return ("!" if isinstance(op, ast.NotIn) else "") + f"{b}.includes({a})"
    return f"({a}{OPERATORS[type(op)]}{b})"


def call(node):
    name = ast.unparse(node.func)
    args = [expr(a) for a in node.args] + [expr(k.value) for k in node.keywords]
    if name == "isinstance":
        args = args[:1]
    if name in BUILTINS:
        fn = BUILTINS[name]
    elif isinstance(node.func, ast.Attribute):
        method = node.func.attr
        owner = expr(node.func.value)
        if method in METHODS:
            fn = owner + "." + METHODS[method]
        else:
            fn = "py." + method
            args.insert(0, owner)
    else:
        fn = "$" + name
    return fn + "(" + ",".join(args) + ")"


def expr(node):
    if isinstance(node, ast.Name):
        return "$" + node.id
    if isinstance(node, ast.Constant):
        return json.dumps(node.value.decode() if isinstance(node.value, bytes) else node.value)
    if isinstance(node, ast.Attribute):
        return json.dumps(getattr(algorithms.string, node.attr))
    if isinstance(node, (ast.Tuple, ast.List)):
        return "[" + ",".join(map(expr, node.elts)) + "]"
    if isinstance(node, ast.Dict):
        items = [(expr(k) + ":" if k else "...") + expr(v) for k, v in zip(node.keys, node.values)]
        return "{" + ",".join(items) + "}"
    if isinstance(node, ast.Subscript):
        obj, index = expr(node.value), node.slice
        if isinstance(index, ast.Slice):
            if index.step:
                return f"py.slice({obj},{bounds(index)},{expr(index.step)})"
            return f"{obj}.slice({bounds(index)})"
        if isinstance(index, ast.UnaryOp) and not isinstance(node.ctx, ast.Store):
            return f"{obj}.at({expr(index)})"
        return f"{obj}[{expr(index)}]"
    if isinstance(node, ast.Call):
        return call(node)
    if isinstance(node, ast.JoinedStr):
        field = node.values[0]
        width = int(field.format_spec.values[0].value[:-1])
        return f"py.format({expr(field.value)},'b').padStart({width},'0')"
    if isinstance(node, ast.UnaryOp):
        value = expr(node.operand)
        return f"(!py.truth({value}))" if isinstance(node.op, ast.Not) else f"(-{value})"
    if isinstance(node, ast.BinOp):
        a, b = expr(node.left), expr(node.right)
        if isinstance(node.op, ast.Mult):
            return f"py.mul({a},{b})"
        if isinstance(node.op, ast.Mod) and isinstance(node.left, ast.BinOp) and isinstance(node.left.op, ast.Mult):
            return f"py.mulMod({expr(node.left.left)},{expr(node.left.right)},{b})"
        return binary(a, node.op, b)
    if isinstance(node, ast.Compare):
        terms = [expr(node.left)] + list(map(expr, node.comparators))
        return "(" + "&&".join(binary(a, op, b) for a, op, b in zip(terms, node.ops, terms[1:])) + ")"
    if isinstance(node, ast.BoolOp):
        return "(" + ("&&" if isinstance(node.op, ast.And) else "||").join(map(expr, node.values)) + ")"
    if isinstance(node, ast.IfExp):
        return f"({expr(node.test)}?{expr(node.body)}:{expr(node.orelse)})"
    if isinstance(node, (ast.ListComp, ast.GeneratorExp)):
        gen, = node.generators
        arg = "(" + expr(gen.target) + ")"
        result = f"Array.from({expr(gen.iter)})"
        for condition in gen.ifs:
            result += f".filter({arg}=>{expr(condition)})"
        return result + f".map({arg}=>{expr(node.elt)})"
    raise ValueError(ast.dump(node))


def bounds(s):
    end = "," + expr(s.upper) if s.upper else ""
    return (expr(s.lower) if s.lower else "0") + end


def function(node):
    args = ["$" + arg.arg for arg in node.args.args]
    locals_ = {n.id for n in ast.walk(node) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
    for item in ast.walk(node):
        if isinstance(item, ast.Nonlocal) and item in node.body:
            locals_.difference_update(item.names)
    names = sorted({"$" + name for name in locals_} - set(args))
    for i, default in enumerate(node.args.defaults, -len(node.args.defaults)):
        args[i] += "=" + expr(default)
    declaration = "let " + ",".join(names) + ";" if names else ""
    return "function $" + node.name + "(" + ",".join(args) + "){" + declaration + statements(node.body) + "}"


def statement(node):
    if isinstance(node, ast.FunctionDef):
        return function(node)
    if isinstance(node, ast.Nonlocal):
        return ""
    if isinstance(node, ast.Try):
        return "try{" + statements(node.body) + "}catch{" + statements(node.handlers[0].body) + "}"
    if isinstance(node, ast.Assign):
        target = node.targets[0]
        if isinstance(target, ast.Subscript) and isinstance(target.slice, ast.Slice):
            return f"py.setSlice({expr(target.value)},{bounds(target.slice)},{expr(target.slice.step)},{expr(node.value)});"
        return "=".join(map(expr,node.targets)) + "=" + expr(node.value) + ";"
    if isinstance(node, ast.AugAssign):
        target = expr(node.target)
        return target + "=" + binary(target, node.op, expr(node.value)) + ";"
    if isinstance(node, ast.Expr):
        return "" if ast.unparse(node.value) == "require_crypto()" else expr(node.value) + ";"
    if isinstance(node, ast.Return):
        return "return " + expr(node.value) + ";"
    if isinstance(node, ast.Raise):
        return "throw new " + expr(node.exc) + ";"
    if isinstance(node, ast.Delete):
        value = node.targets[0]
        return f"{expr(value.value)}.splice({expr(value.slice.lower)});"
    if isinstance(node, ast.If):
        tail = "else{" + statements(node.orelse) + "}" if node.orelse else ""
        return f"if({expr(node.test)})" + "{" + statements(node.body) + "}" + tail
    if isinstance(node, ast.While):
        return f"while({expr(node.test)})" + "{" + statements(node.body) + "}"
    if isinstance(node, ast.For):
        return f"for({expr(node.target)} of {expr(node.iter)})" + "{" + statements(node.body) + "}"
    raise ValueError(ast.dump(node))


def statements(nodes):
    return "".join(map(statement, nodes))


def compile_lesson():
    lines = []
    enabled = False
    for node in ast.parse(SOURCE).body:
        if isinstance(node, ast.Assign):
            name = node.targets[0].id
            if name in ("MAX_STEPS", "ALPHABET") or name.startswith(("AES_", "DES_")):
                value = json.dumps(getattr(algorithms, name), default=list, separators=(",", ":"))
                lines.append("const $" + name + "=" + value + ";")
        if isinstance(node, ast.FunctionDef):
            if node.name == "latin_letters":
                enabled = True
            if node.name == "require_crypto":
                enabled = False
            if enabled or node.name == "generate":
                lines.append(function(node))
    return "\n".join("    " + line for line in lines)


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Fail on stale generated JavaScript")
    options = parser.parse_args()
    before, rest = TARGET.read_text(encoding="utf-8").split(START)
    _, after = rest.split(END)
    bundle = before + START + "\n" + compile_lesson() + "\n" + END + after
    if options.check:
        if TARGET.read_text(encoding="utf-8") != bundle:
            raise SystemExit("Generated code is stale. Run python build_browser.py")
        print("Generated section matches algorithms.py")
    else:
        TARGET.write_text(bundle, encoding="utf-8", newline="\n")
