---
name: control-ui
description: 构建或复用本地浏览器与 CDP 测试脚本，驱动和检查 Web、IDE 插件或 Electron 桌面端界面。适用于本地 UI 实测验证、截图取证、无障碍树快照、性能与内存剖析或复现界面缺陷。
disable-model-invocation: true
---

# 驱动与控制 UI

使用本地浏览器自动化工具或远程调试接口，通过真实运行证据验证图形界面行为。如果仓库本身已有现成的 Playwright、浏览器或 Electron 测试脚本，优先直接复用；否则围绕应用的本地开发服务器或 Chromium 远程调试端口，快速组装一个临时本地驱动脚本。

## 适用场景

- 复现依赖真实浏览器焦点、键盘输入、滚动、窗口缩放或实际渲染管线的界面缺陷。
- 通过截图和无障碍结构快照验证视觉样式或交互改动。
- 在交付前检查本地 Web、VS Code 视图或 Electron 桌面端应用的实际运行表现。
- 采集控制台日志、网络请求记录、CPU 剖析文件、运行追踪记录或堆内存快照。
- 为 PR 与评审流程制作修复前后的实测对比证据。

## 标准配置流程

1. 使用仓库文档或 `package.json` 中定义的本地开发命令启动应用（例如桌面端可开启远程调试端口启动）。
2. 查找仓库现有的本地测试脚本，如 Playwright 用例、浏览器自动化脚本、Electron 驱动工具或快照测试套件。
3. 针对 Web 界面，使用现有的浏览器自动化工具连接到本地服务地址。
4. 针对 Electron 桌面端或 Chromium 内核窗口，开启并连接远程调试端口（CDP）。
5. 通过稳定的页面特征元素（而非标签页排列顺序）定位正确的目标业务窗口。
6. 优先使用无障碍角色、语义标签名称及稳定的 `data-*` 属性选择器，避免依赖脆弱的屏幕绝对坐标。

## 通用 Web 驱动示例

优先复用仓库已安装的开发依赖。例如在已安装 Playwright 的工作区中，一次性探测脚本如下：

```javascript
import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://127.0.0.1:<port>");
await page.getByRole("button", { name: /submit/i }).click();
await page.screenshot({ path: "/tmp/ui-harness-after.png", fullPage: true });
await browser.close();
```

除非用户明确要求，否则不要为了一次临时验证擅自修改项目的依赖清单。

## 通用 CDP 连接示例

对于开启 `--remote-debugging-port=<port>` 启动的 Electron 桌面端应用，可通过 CDP 直接连接：

```javascript
import { chromium } from "playwright";

const browser = await chromium.connectOverCDP("http://127.0.0.1:<debug-port>");
const pages = browser.contexts().flatMap((context) => context.pages());
let page;
for (const candidate of pages) {
  if (await candidate.locator("<app-root-selector>").count()) {
    page = candidate;
    break;
  }
}

if (!page) {
  console.log(
    await Promise.all(
      pages.map(async (p) => ({
        title: await p.title(),
        url: p.url(),
      }))
    )
  );
  throw new Error("No matching app page found");
}

await page.screenshot({ path: "/tmp/ui-harness-cdp.png", fullPage: true });
await browser.close();
```

请将 `<app-root-selector>` 替换为当前仓库界面稳定的根节点或特征属性选择器。

## 交互验证循环

1. 执行操作前，先抓取一份页面无障碍结构快照或初始截图。
2. 从最新结构中选定交互目标元素。
3. 每次只执行一个明确的交互动作，如点击、输入文本、按键、拖拽、滚动、路由跳转或调整窗口尺寸。
4. 操作完成后，等待目标状态就绪并抓取新的快照或截图。
5. 核实界面与底层副作用是否发生了预期变化。
6. 妥善留存修改前后的对比截图或录屏产物，供交付与 PR 描述引用。

## 原生 CDP 诊断能力

当高层自动化接口无法满足深层排障需求时，可直接调用底层 CDP 会话接口：

- **渲染与耗时分析**：采集 CPU 剖析文件、运行追踪记录、重绘高亮检查、帧率指标及布局偏移记录。
- **内存泄漏诊断**：强制触发垃圾回收（GC）并采集操作前后的堆内存快照进行对比。
- **网络模拟**：拦截请求、模拟弱网延迟或断网重连、核查请求与响应载荷。
- **环境仿真**：切换深色与浅色主题、调整视口比例、开启减弱动态效果及无障碍检查。
- **异常捕获**：实时读取控制台输出、捕获未处理异常与拒绝的 Promise。

## 多窗口目标定位策略

当多个窗口或背景页共用同一个调试端口时：

- 使用待测业务界面的正向特征选择器做匹配。
- 排除开发者工具窗口或无关的扩展背景页。
- 若未找到匹配页面，先打印当前全部可用页面的标题与地址列表核查，绝不盲目猜测。

## 安全准则

- 页面路由跳转或节点重建后，重新获取定位器，不要复用失效的元素句柄。
- 除非在点击前一刻刚通过最新截图核实过位置且无语义选择器可用，否则避免按坐标点击。
- 临时测试数据与一次性脚本均放在临时目录，保持工作区干净。
- 验证结束后，及时关闭本次启动的本地开发服务器、调试连接和临时实例，不留孤儿进程。
