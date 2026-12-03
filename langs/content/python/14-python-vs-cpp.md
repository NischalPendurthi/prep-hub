---
title: Why Python is slower than C++
part: Part H · Comparisons
lede: "Why is Python slower than C++?" is one of the most common interview openers, and most answers stop at "because it's interpreted". This chapter gives the full answer: what CPython actually is, when types get resolved, why a variable has no type, how the 3.11 specialiser and JITs narrow the gap, and what type hints do and don't do. It ends with a 30-second spoken answer and drills on the misconceptions people get wrong most often.
desc: Interpreter vs AOT, dynamic typing, boxing, refcounts, dict lookups, GIL, JIT, type hints
hours: 1.5
prereqs: Chapters 1, 3, 4 and 11
---

## The short answer {#ch14-short .th}

C++ decides almost everything **once, at compile time**, and turns it into a few machine instructions. Python decides almost everything **at run time, every time a line runs**. Nearly every cause of the slowdown comes back to that difference. Everything below describes **CPython**, the reference implementation.

| Cause | Python (CPython) | C++ |
|---|---|---|
| Execution | Bytecode run by an interpreter loop, with dispatch overhead per opcode | Machine code compiled ahead of time |
| Types | Checked at run time on every operation | Resolved once, at compile time |
| Data | Everything is a heap object (an `int` is 28 bytes), ints are bignums | Raw values (an `int` is 4 bytes), often held in registers |
| Memory layout | A `list` is an array of pointers, so cache misses and no SIMD | A `vector` is contiguous, cache-friendly and vectorisable |
| Memory management | Reference count update on every reference change, plus the cyclic GC | RAII, no run-time bookkeeping |
| Lookups | Attributes and globals go through dicts, and everything is late-bound | Fixed offsets, a vtable at most |
| Calls | Frame setup and argument handling, no inlining | A few instructions, often inlined away |
| Optimiser | Almost none, because the code is too dynamic to prove anything | Aggressive at `-O2`/`-O3` |
| Threads | The GIL lets one thread run bytecode at a time | True parallelism |

**Typical gap:** 10–100× for pure-Python numeric loops; small for I/O-bound code, where both spend most of their time waiting.

## The causes in detail {#ch14-causes .th}

### 1. Interpreted bytecode vs native code

`a + b` on ints in C++ compiles to one `add` instruction. CPython compiles it to the generic `BINARY_OP` bytecode, and the eval loop has to fetch, decode and dispatch that instruction every time it runs ([Chapter 3](#ch03)). The dispatch costs tens of machine instructions plus a hard-to-predict indirect jump, which is often more than the work itself.

### 2. Dynamic typing: a type check on every operation

`BINARY_OP` does not know what `a` and `b` are. Each time it executes, it reads the left operand's type pointer, finds that type's add slot (`nb_add`), calls it, and tries the right operand's reflected method if the first returns `NotImplemented`. In a loop that runs a million times, this happens a million times.

### 3. Everything is a boxed heap object

```python run=c14-sizes
import sys
print(sys.getsizeof(5), sys.getsizeof(2**100), sys.getsizeof(1.0))
print(sys.getsizeof([1, 2, 3]))
```

A Python `int` carries a reference count, a type pointer, a size and its digits, and it lives on the heap. `x = x + 1` can allocate a new object and free the old one; the small-int cache (−5 to 256) and free lists only soften this ([Chapter 4](#ch04)). Ints are also arbitrary precision, so every arithmetic operation checks whether it needs more digits.

### 4. Memory layout and the cache

`std::vector<int>` stores its values next to each other, so the prefetcher streams them through the cache and the compiler can add 8 of them in one AVX instruction. A Python `list` stores **pointers** to objects scattered across the heap ([Chapter 5](#ch05)). Each element access follows a pointer to a different place in memory, and one cache miss costs about 100 cycles or more.

### 5. Reference counting and the GC

Every time a reference is created or dropped (assignment, argument passing, returning, putting something in a list), CPython writes to the object's reference count. Even code that only reads data dirties cache lines this way. The cyclic garbage collector adds occasional pauses on top. C++ frees memory with RAII at points known at compile time, at no run-time cost.

### 6. Dictionary lookups and late binding

`obj.field` in C++ is a fixed offset from a pointer. In Python, `obj.attr` checks the type's MRO for data descriptors, then the instance `__dict__`, then the classes ([Chapter 8](#ch08)). A global name is a dict lookup in globals, then in builtins. Anything can be monkey-patched at run time, so very little can be cached safely. That's why copying a global into a local inside a hot loop is a known micro-optimisation.

### 7. Expensive calls, no inlining

A Python call sets up a frame and binds positional, keyword, default and `*args`/`**kwargs` arguments. Frames got much cheaper in 3.11, but a small Python function still costs tens of nanoseconds to call, while an inlined C++ call costs nothing.

### 8. Almost no compiler optimisation

At `-O3`, a C++ compiler inlines functions, propagates constants, removes dead code, unrolls and vectorises loops, and allocates registers. It can do this because it can **prove** things: "this is always an `int`", "these pointers never alias". CPython's compiler does little beyond constant folding, because `len` could be rebound and `__add__` could be overridden, so there is nothing it can prove.

### 9. The GIL

Only one thread runs Python bytecode at a time, so CPU-bound threads don't scale ([Chapter 11](#ch11)). `multiprocessing` works around it but pays for process start-up and pickling. The free-threaded build (PEP 703, 3.13+) removes the GIL, but it is opt-in.

### 10. Loops use the iterator protocol

`for i in range(n)` calls `__next__` on every pass, may create a new `int` object each time, and runs several bytecodes before the loop body even starts. In C++, `for (int i = 0; i < n; ++i)` is an increment, a compare and a branch, all in registers.

## What CPython actually is {#ch14-cpython .th}

"Python is a wrapper around C" is a common but wrong way to put it. **Python is a language. CPython is one program, written in C, that implements it.** That program has four parts:

```text
python my_script.py
        │
┌──────────────────────── CPython (one binary, written in C) ────────────────────────┐
│ 1. Compiler     source → tokens → AST → bytecode       (cached in __pycache__/.pyc) │
│ 2. Interpreter  eval loop in ceval.c runs the bytecode; 3.11 specialiser; 3.13 JIT  │
│ 3. Runtime      PyObject model, refcounting, cyclic GC, GIL, allocator              │
│ 4. Stdlib       built-in modules, many of them written in C                         │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

People call the whole thing "the interpreter" because you give it source and it runs. Strictly, only part 2 interprets. Java makes the split visible (`javac` compiles to bytecode, the JVM runs it); CPython does both inside one process, so you never see a separate compile step.

Other implementations exist: **PyPy** (written in RPython, with a tracing JIT) and **Jython** (on the JVM). What *is* true about "wrapping C" is that libraries such as NumPy and PyTorch are thin Python layers over C, C++ and CUDA code. That's exactly why they're fast.

## When are types resolved? {#ch14-types .th}

### Python has types, just not on variables

Python is **strongly typed** (`"a" + 5` raises `TypeError`) and **dynamically typed**. The type belongs to the **object** (its `ob_type` header field) and never changes. A **variable is only a name** bound to an object. It is a pointer, not a typed box.

```python run=c14-rebind
x = 5
print(type(x).__name__, id(x) == id(5))
x = "hi"
print(type(x).__name__)
```

```text
Before:  x ──► [ type: int | refcnt | 5    ]
After:   x ──► [ type: str | refcnt | "hi" ]     (the int was not converted; x was rebound)
```

A C++ variable is a typed box: `int x = 5;` reserves 4 bytes that will hold an `int` forever. A Python name can be rebound to an object of any type at any time.

### The compile step is type-blind

```python run=c14-dis
import dis

def add(a, b):
    return a + b

dis.dis(add)
```

`BINARY_OP 0 (+)` means "add whatever these turn out to be". CPython's compiler does build a **symbol table**, but only to classify names as local, global or free ([Chapter 2](#ch02)). It records no types.

### Types are resolved each time the opcode runs

Every execution of `BINARY_OP` pops two objects, reads the left one's type pointer, finds its add slot and calls it. It has to look every time, because the same name may point to an object of a different type on the next iteration.

Since 3.11 the **specialising adaptive interpreter** (PEP 659) learns from what it sees. After a short warm-up it rewrites the instruction in place to a typed version such as `BINARY_OP_ADD_INT`, protected by a cheap **guard** ("are both still exact ints?"). If the guard fails, it falls back and may re-specialise later:

```python run=c14-adaptive
import dis

def add(a, b):
    return a + b

for _ in range(100):
    add(1, 2)
dis.dis(add, adaptive=True)
```

So the type is still checked on every execution, but for stable types the check becomes a fast guard. **No machine code is produced**: this is still interpretation, just of better bytecode.

### "But the C++ compiler also looks up types"

It does: it builds a symbol table and type-checks every expression. The difference is **how often**:

| | C++ | Python |
|---|---|---|
| Symbol table and type lookup | At compile time | Compiler has a symbol table for **scope only**, with no types |
| How many times | Once per **occurrence in the source** | Once per **execution** at run time |
| What's left in the output | Plain machine code, with no types or names | Bytecode plus objects that carry their types |
| Who pays | The build (that's why C++ builds are slow) | The running program, every time |

C++ is like translating a book once and printing the translation. Python is like having an interpreter translate it aloud every time someone reads it. C++ does do some type work at run time, but only where you ask for it and at a fixed, small cost: **virtual calls** (one vtable load plus an indirect call) and **RTTI** (`dynamic_cast`, `typeid`).

## JIT compilation {#ch14-jit .th}

A JIT does **not** turn source into bytecode. That step is always done first by the normal compiler. A JIT starts from bytecode that is already running:

```text
source ──① compile (no types, once, at import)──► bytecode
bytecode ──② interpret + PROFILE (record observed types)──► hot code found
hot code ──③ JIT ──► machine code specialised for the observed types, with guards
guard fails ──④ DEOPTIMISE ──► back to the interpreter
```

| Mechanism | Produces machine code? | What it does |
|---|---|---|
| Specialising interpreter (CPython 3.11+) | No | Rewrites bytecode into typed bytecode such as `BINARY_OP_ADD_INT` |
| CPython JIT (3.13+, experimental) | Yes | A copy-and-patch JIT: stitches pre-built machine-code templates for hot traces |
| PyPy | Yes | A tracing JIT: records a hot loop with its types and compiles it to optimised machine code |

PyPy runs the same dynamic language, often several times faster than CPython. That shows dynamic typing doesn't *force* interpretation. It makes ahead-of-time compilation hard, because the compiler can't know the types. A JIT gets around this by observing the types at run time.

Key words to use in an interview: **profiling, specialisation, guard, deoptimisation**.

## Type hints don't declare anything {#ch14-hints .th}

`int x = 5` is a `SyntaxError`. Python has no variable declarations. The closest you can write is an **annotation**:

```python run=c14-hints
x: int = 5
x = "hello"          # no error: the hint is not enforced
y: int = "hi"        # no error either
print(x, y, __annotations__)
```

- The interpreter **does not enforce** annotations. It stores module- and class-level ones in `__annotations__`, and simply drops local-variable hints inside functions.
- Hints give **no speed-up**: CPython ignores them when executing.
- They are checked by **external tools** such as mypy and pyright, before the code runs, and used by IDEs. Libraries such as Pydantic and FastAPI read them to validate data at run time, but through their own code, not the interpreter.
- `x = int("5")` is not a declaration either. It calls the `int` constructor to convert a value.

## Closing the gap in practice {#ch14-gap .th}

- **Push hot loops into C.** NumPy, pandas and PyTorch run vectorised C, C++ or CUDA kernels on contiguous buffers. One Python call triggers millions of native operations, so the interpreter overhead is paid once.
- **Use a faster CPython.** 3.11 made Python about 1.25× faster on average (specialisation, cheaper frames). 3.13 added an experimental JIT and the free-threaded build.
- **Use other tools.** PyPy for pure-Python loops, Cython or Numba to compile hot functions, and pybind11 to call your own C++.
- **Ask whether it matters at all.** For I/O-bound work (web servers, database calls, network clients) the program mostly waits, and the gap between the languages is small.

```python run=c14-timing nondet
import timeit
loop = timeit.timeit("s = 0\nfor i in range(100_000): s += i", number=20)
builtin = timeit.timeit("sum(range(100_000))", number=20)
print(f"python loop {loop:.3f}s   sum() in C {builtin:.3f}s   ratio {loop / builtin:.1f}x")
```

## The 30-second spoken answer {#ch14-spoken .th}

:::key Say this out loud until it flows
"C++ is compiled ahead of time to machine code, with types fixed at compile time, so `a + b` is a single instruction. CPython compiles Python to bytecode and interprets it. Python is dynamically typed: types live on objects, not names, so every operation checks the type at run time. Everything is a heap object with a reference count, lists hold pointers so caching is poor, lookups go through dicts, and the GIL blocks parallel threads. Since 3.11, specialisation and an experimental JIT narrow the gap, and in practice we push hot loops into C through NumPy or PyTorch."
:::

| Don't say | Say instead |
|---|---|
| "Python is a wrapper around C" | "CPython is implemented in C" |
| "Python doesn't have types" | "Python is dynamically typed: types belong to objects" |
| "The variable's type changes" | "The name is rebound to an object of a different type" |
| "The JIT compiles Python to bytecode" | "The JIT compiles hot bytecode to machine code using observed types" |
| "Type hints make Python typed" | "Type hints are annotations for tools like mypy; CPython doesn't enforce them" |

## Concept and tricky questions {#ch14-concept .dr}

:::drill concept
Is Python a wrapper around C?
---
**Answer.** No. Python is a language. CPython is the reference *implementation*, written in C, and it contains a compiler (source to bytecode), an interpreter loop, and the runtime (objects, refcounting, GC, GIL). PyPy and Jython implement the same language without CPython's C code. Libraries like NumPy are Python wrappers around C.
:::

:::drill tricky
"Python is interpreted because it has no types." What's wrong with this sentence?
---
**Answer.** Two things. Python has types: it is strongly and dynamically typed, and the types live on objects. And dynamic typing doesn't force interpretation. It makes ahead-of-time compilation to fast machine code hard, because the compiler can't know the types. PyPy runs the same language with a JIT that compiles after observing types. Also, CPython *does* compile, just to bytecode.
:::

:::drill concept
When does CPython resolve the type of the operands in `a + b`?
---
**Answer.** At run time, every time `BINARY_OP` executes: it reads the left object's `ob_type`, finds the `nb_add` slot and calls it, falling back to the right operand's `__radd__`. The compile step is type-blind. Since 3.11, after a warm-up, the instruction is specialised (for example `BINARY_OP_ADD_INT`) behind a cheap type guard, so the check is still made on every execution but costs much less.
:::

:::drill tricky
The C++ compiler also keeps a symbol table and looks up every variable's type. So why doesn't C++ pay the same cost?
---
**Answer.** It pays it once per occurrence in the source, at compile time, and then throws the symbol table away: the binary is plain machine code with no type information left. Python pays it once per *execution*, so a hot loop pays it millions of times. C++ only does type work at run time for virtual calls (vtable) and RTTI (`dynamic_cast`, `typeid`).
:::

:::drill concept
After `x = 5; x = "hi"`, has the variable's type changed?
---
**Answer.** No. The name `x` was rebound from an `int` object to a `str` object. Objects never change type, and names don't have types. The `int` 5's reference count dropped (it's a cached small int, so it stays alive).
:::

:::drill concept
Does a JIT compile Python source to bytecode?
---
**Answer.** No. The normal compiler always does that first, at import. A JIT profiles bytecode that is already running, then compiles hot paths to machine code specialised for the observed types, guarded so it can deoptimise back to the interpreter if a different type appears.
:::

:::drill tricky
Is CPython 3.11's specialising interpreter a JIT?
---
**Answer.** No. It rewrites bytecode into type-specialised bytecode (`BINARY_OP_ADD_INT`, `LOAD_ATTR_INSTANCE_VALUE`) and still interprets it. No machine code is generated. The experimental JIT in 3.13 is the part that produces machine code.
:::

:::drill output
What happens?

```python run=c14-drill-hint
def f(n: int) -> int:
    return n * 2

print(f("ab"))
```
---
**Answer.** It prints `abab`. Annotations are not enforced, and `str * int` is repetition. mypy would flag the call before the code runs.
:::

:::drill concept
Why is `sum(range(n))` so much faster than a `for` loop that adds the same numbers?
---
**Answer.** `sum` runs its loop in C. It skips the per-iteration bytecode dispatch, the name lookups and the frame work, and for small ints it keeps a C-level running total instead of allocating a new `int` object per step. The `for` loop runs several bytecodes per iteration and creates and destroys `int` objects as it goes.
:::

:::drill concept
Your ML training code is written in Python. Why isn't it 50× slower than C++?
---
**Answer.** Python only orchestrates. Each PyTorch or NumPy call hands a large tensor to a C++/CUDA kernel that works on contiguous memory, often on the GPU. The interpreter overhead is paid per call, not per element, so it becomes a tiny fraction of the total time.
:::
