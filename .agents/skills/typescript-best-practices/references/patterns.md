# TypeScript 代码模式示例

以下为 `SKILL.md` 中各项规则对应的代码示例。背后的设计原则与具体语言无关，详见 **type-system-discipline** 与 **boundary-discipline** 原则技能。

## 标签化基础类型

为基础类型打上区分标签，防止彼此混用。在系统边界处校验一次，下游代码直接信任该类型。

```ts
type AgentId = string & { readonly __brand: "AgentId" };

function isAgentId(input: string): input is AgentId {
  return isUUID(input);
}

function parseAgentId(input: string): AgentId {
  if (!isAgentId(input)) throw new Error(`Invalid agent id: ${input}`);
  return input;
}

function focusAgent(id: AgentId): void {
  /* 输入已可信 */
}
```

统一遵循 `readonly __brand: 'X'` 的写法，不要另造新约定。

## 可辨识联合类型

用字面量判别字段为不同分支建模。每个分支共享同一个判别字段名，且各自拥有唯一的字面量值，从而在类型层面杜绝互相矛盾的非法组合。

```ts
// 反例：布尔值加可选字段会放任自相矛盾的状态并存
type DiffState = { loading: boolean; diff?: GitDiff; error?: string };

// 正例：只允许合法状态存在
type DiffState =
  | { kind: "loading" }
  | { kind: "ready"; diff: GitDiff }
  | { kind: "error"; error: string };
```

选定一个判别字段名（`kind`、`type` 或 `tag`）并在全项目中保持统一。

## 构造式建模

用本身全部合法的组成部分拼出目标类型，而不是先定义宽泛类型再靠运行时检查去堵漏。

用可变元组表示非空数组：

```ts
type NonEmpty<T> = [T, ...T[]];

// 反例：使用普通 T[]，每个调用方都得重复检查数组长度
function pickWinner(entries: string[]): string {
  if (entries.length === 0) throw new Error("no entries");
  return entries[Math.floor(Math.random() * entries.length)];
}

// 正例：该类型从根源上不存在空数组值
function pickWinner(entries: NonEmpty<string>): string {
  return entries[Math.floor(Math.random() * entries.length)];
}
```

当外部传入普通 `T[]` 时，用类型守卫收窄一次，此后“非空”这一事实就会随类型一路传递：

```ts
const isNonEmpty = <T>(arr: T[]): arr is NonEmpty<T> => arr.length > 0;
```

用成对元组数组表示偶数长度：

```ts
type Pairs<T> = [T, T][];
```

用起点加持续时长表示时间区间：

```ts
// 反例：靠注释维持不变量约束
type TimeRange = { start: Date; end: Date }; // 要求 start <= end

// 正例：无法写出起止倒置的负区间，需要结束时间时按需推算
type TimeRange = { start: Date; durationMs: number };
```

让 `durationMs` 保持普通 `number` 即可。只有当裸数字确实可能与持续时长混淆误传时，才按“标签化基础类型”规则给它打标签，不要机械套用。先选定能让非法状态根本构造不出来的表示形式，再在上面封装所需的读取辅助方法（如 `pairs.flat()` 或 `rangeEnd()` 辅助函数）。

## 最简全函数类型

不要把所有类型都盲目收紧。只要针对数组的所有操作在任意输入下都有合法结果，就继续用普通的 `T[]`：

```ts
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0); // 空数组 [] 求和结果为 0，完全合法
```

只有当宽泛类型迫使使用方对编译器撒谎时，才收紧类型。常见信号包括非空断言 `!`、`arr[0] as T` 强转，以及抛出“绝不可能发生”的异常：

```ts
// 反例：用非空断言把偏函数风险瞒过编译器
function newestSession(sessions: Session[]): Session {
  return sessions.at(0)!;
}

// 正例：收紧输入类型，非空断言自然消失
function newestSession(sessions: NonEmpty<Session>): Session {
  return sessions[0];
}
```

把返回值放宽为 `Session | undefined` 是使函数成为全函数的另一种签名写法。

## 用 `unknown` 替代 `any`

外部数据一律标为 `unknown`，收窄类型后再使用。

```ts
// 反例
function handle(input: any) {
  return input.foo.bar;
}

// 正例
function handle(input: unknown) {
  if (typeof input === "object" && input !== null && "foo" in input) {
    // 已完成类型收窄，由编译器校验属性访问
  }
}
```

外部数据源包括 RPC 载荷、`JSON.parse`、`postMessage`、IPC、文件内容、环境变量以及数据库查询结果。

## 优先用 Schema 而非手写守卫

在为外部数据手写逐字段检查的类型守卫前，先查找仓库现有的运行时 Schema 库与已有 Schema。让单一 Schema 统一负责运行时校验，并直接从中推导出 TypeScript 类型。不要同时维护 Schema、重复的 `interface` 和手写类型守卫，否则三者迟早会脱节不一致。

```ts
import { z } from "zod";

const UserSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["admin", "member"]),
});

type User = z.infer<typeof UserSchema>;

function parseUser(input: unknown): User {
  return UserSchema.parse(input);
}
```

当校验失败属于正常预期分支时，改用 `safeParse`。若仓库采用其他 Schema 库，使用该库对应的类型推导工具。不要为了写一个类型守卫而专门引入新的 Schema 依赖库，本规则优先沿用代码库已经采信的 Schema 体系。

## 禁止 `as` 强转

每一处 `as` 都是潜在的运行时崩溃点。只允许在类型系统已经证实该结论的前提下做转换。

```ts
import { z } from "zod";

// 反例
const user = data as User;

// 反例
function isUser(data: unknown): data is User {
  return typeof data === "object" && data !== null && "id" in data;
}

// 正例
const userSchema = z.object({ id: z.string(), name: z.string() });
type User = z.infer<typeof userSchema>;

function parseUser(data: unknown): User {
  return userSchema.parse(data);
}
```

如果业务上先定义了类型，就把该类型显式标注到校验器上，用来约束校验器必须完整证明该类型。这样一旦校验器漏验了字段，编译器就会直接报错拒绝；例如把下方对象里的 `name` 删掉，赋值就会立刻编译失败。

```ts
type User = { id: string; name: string };

const userSchema: z.ZodType<User> = z.object({ id: z.string(), name: z.string() });
```

重构老代码、清理存量 `as` 时，先查明 TypeScript 无法自动推导的原因：

- **缺少判别字段。** 补上判别字段，改造成可辨识联合类型。
- **源类型过于宽泛（如 `Record<string, unknown>`）。** 先做类型收窄。
- **边界缺少类型解析。** 用掌管该数据结构的 Schema 完成解析；只有在尚无现成 Schema 时才新建一个。
- **确实无法直接用类型表达。** 改用标签化基础类型或 `satisfies`。

## 类型收窄优先级

按推荐程度从最优做法到万不得已的手段依次排列：

1. **可辨识联合类型的 `switch` / `if`。** 编译器自动完成收窄。
2. **`in` 运算符。** `"key" in obj` 会自动收窄到包含该属性名的分支。
3. **`typeof` / `instanceof`。** 适用于原始类型与类实例。
4. **自定义类型守卫。** 当上述内置手段都不够用时采用。
5. **`as` 强转。** 仅在已完成真实校验后作为最后手段使用。

```ts
function area(s: Shape): number {
  if ("radius" in s) return Math.PI * s.radius ** 2; // 收窄为圆形分支
  return s.width * s.height; // 收窄为矩形分支
}
```

## 类型守卫必须名副其实

类型守卫必须真正校验它所声称的条件。名不副实的假守卫比 `as` 危害更大。

```ts
function isCircle(s: Shape): s is Shape & { kind: "circle" } {
  return s.kind === "circle";
}
```

能靠判别字段直接收窄时，优先使用判别字段收窄。

## 穷尽性检查

在 `default` 分支中，将判别对象赋给一个类型为 `never` 的局部变量。

```ts
// 有返回值的 switch
function area(s: Shape): number {
  switch (s.kind) {
    case "circle":
      return Math.PI * s.radius ** 2;
    case "rect":
      return s.width * s.height;
    default: {
      const _exhaustive: never = s;
      return _exhaustive;
    }
  }
}

// 无返回值的语句型 switch
function handle(s: Shape): void {
  switch (s.kind) {
    case "circle":
      drawCircle(s);
      break;
    case "rect":
      drawRect(s);
      break;
    default: {
      const _exhaustive: never = s;
      void _exhaustive;
    }
  }
}
```

有返回值的 `switch` 直接 `return _exhaustive`；不返回值的语句型 `switch` 使用 `void _exhaustive`。

## 用 `satisfies` 替代 `as`

`satisfies` 能在校验类型匹配的同时，保留具体的字面量类型不被宽化。

```ts
// 反例：类型被宽化，丢失了字面量类型
const config = { theme: "dark", cols: 3 } as Config;

// 正例：既完成类型校验，又保留了字面量类型
const config = { theme: "dark", cols: 3 } satisfies Config;
// config.theme 的类型仍是字面量 "dark"，而不是宽泛的 string
```

## 边界校验

在数据跨入系统边界时集中校验一次，系统内部直接信任类型定义。详见 **boundary-discipline** 原则技能。

- **网络传输格式（如 proto、JSON-RPC）。** 解析时开启 `ignoreUnknownFields`，避免向前兼容的新增字段破坏旧版客户端。
- **持久化 JSON 数据。** 采用带版本号的数据结构，并在解析外层包裹 `try/catch`。
- **不要在调用链深处重复校验。**

## 从已有类型派生

当 `.proto`、OpenAPI 规范、GraphQL Schema 或数据库迁移文件已经定义了数据结构时，直接从自动生成的类型派生，不要手抄一份重复结构。

```ts
// 反例：手抄重复结构，Schema 变更后极易脱节
type CheckSummary = {
  totalCount: number;
  checks: { name: string; status: string }[];
};
function renderChecks(s: CheckSummary) {
  /* ... */
}

// 正例：直接从生成的 Schema 类型按需派生
import type { ChecksMessage } from "<generated module>";
function renderChecks(s: Pick<ChecksMessage, "totalCount" | "checks">) {
  /* ... */
}
```

动手编写新 `interface` 前，优先使用 `Pick`、`Omit`、`Parameters`、`ReturnType`、`Awaited`、`typeof`。

## 对象参数

```ts
// 反例：调换两个参数顺序仍可能通过编译
openFile(uri, {
  startLineNumber: 10,
  startColumn: 1,
  endLineNumber: 10,
  endColumn: 1,
});

// 正例：与传参顺序无关，字段名即文档
openFile({
  uri,
  selection: {
    startLineNumber: 10,
    startColumn: 1,
    endLineNumber: 10,
    endColumn: 1,
  },
});
```

在高频热点路径上跳过此规则，例如逐帧渲染、分词器、语法解析器，以及任何对对象分配开销敏感的紧凑循环内部。
