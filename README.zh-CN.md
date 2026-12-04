# facadec

**MCP 门面编译器**：把臃肿的工具表编译成宿主只看见的三个工具——`search_tools` · `describe_tool` · `call_tool`。

```bash
npm i -g facadec
```

- GitHub：https://github.com/L00PLeGeNd/facadec  
- Gitee 镜像：https://gitee.com/loopisme/facadec  
- 在线 Playground：https://l00plegend.github.io/facadec/  
- npm：https://www.npmjs.com/package/facadec  

## 解决什么

MCP 好接，但也容易把整份 schema 塞进上下文：token 膨胀、同名工具打架、演示能跑真实库选错。facadec 当成 **编译器 + 运行时**：缩小模型看见的表面，上游工具仍可达，并能量化成本。

## 60 秒接入 Cursor

1. `npm i -g facadec`
2. 复制 [`examples/mcp.cursor.npm.json`](examples/mcp.cursor.npm.json)
3. 改成绝对路径，重启 MCP → 宿主应只列出 **三个** 工具
4. 让 Agent：search → describe → call

```bash
npm run verify:cursor
```

## 本地打开网页

```bash
npm install
npm run web:dev
```

打开 http://127.0.0.1:5173/

## 国内说明

| 场景 | 建议 |
| --- | --- |
| 安装 | npm 官方或淘宝/npmmirror |
| 读文档 / Issue | GitHub 或 [Gitee](https://gitee.com/loopisme/facadec) |
| 演示 | Playground 走 GitHub Pages |

完整英文说明与对比数据见 [README.md](README.md)。
