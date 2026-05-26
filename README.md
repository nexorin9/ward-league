# Ward-League 科室运营赛季保级隐喻床位调度节奏看板

将临床科室床位周转效率包装为「赛季积分+保级区预警」形式，每周自动计算各科室「基础分+周转效率分+保级风险分」，输出可打印的「科室运营赛季报告单」供科主任在科务会上汇报。穿插赛季/保级隐喻让数据自己说话，不用「有罪推定」叙事。

## 核心功能

- **M/M/c 排队论引擎**：基于经典排队论模型计算各科室床位周转效率
- **赛季积分引擎**：基础分 + 周转效率分 + 保级风险分三维评估
- **保级区预警**：绿/黄/红三色风险等级实时显示
- **企业微信推送**：自动推送赛季报告单到科室负责人
- **可打印报告单**：HTML/PDF 双格式导出，符合中式 B 端习惯
- **React 可视化看板**：积分排行榜、趋势图、科室详情页
- **CLI 客户端**：命令行查询赛季状态和排队态势 ASCII 图

## 技术栈

- **后端**：Node.js + TypeScript + Express
- **前端**：React 18 + TypeScript + Vite + Ant Design + Recharts
- **引擎**：排队论（M/M/c）数学模型
- **存储**：JSON 文件持久化（无数据库依赖）
- **PDF**：pdfkit
- **CLI**：commander.js

## 目录结构

```
ward-league/
├── src/
│   ├── server/          # Express API 服务
│   ├── client/          # React 前端
│   ├── engine/          # 排队论引擎 + 赛季积分引擎
│   ├── cli/             # 命令行客户端
│   ├── push/            # 企业微信推送
│   ├── report/          # 报告单生成器
│   ├── data/            # 数据采集层
│   ├── types/           # TypeScript 类型定义
│   └── utils/           # 工具函数
├── data/
│   ├── sample-bed-data.csv      # 示例床位数据
│   ├── sample-surgery-data.csv  # 示例手术数据
│   └── seasons/                 # 赛季数据持久化
├── dist/                # TypeScript 编译输出
├── package.json
├── tsconfig.json
└── README.md
```

## 快速开始

```bash
# 安装依赖
npm install

# 开发模式启动（API 服务）
npm run dev

# CLI 查询示例
npm run cli -- status
npm run cli -- score 内分泌科
npm run cli -- queue-viz 内分泌科

# 构建生产版本
npm run build

# 运行测试
npm test

# 代码检查
npm run lint
```

## 赛季积分规则

| 积分维度 | 计算方式 | 权重 |
|---------|---------|------|
| 基础分 | 床位使用率 × 40 | 40% |
| 周转效率分 | M/M/c 效率指标 × 40 | 40% |
| 保级风险分 | 占用率过高或过低 × 20 | 20% |

**保级风险等级**：
- 🟢 安全（绿）：综合积分前 60%
- 🟡 关注（黄）：综合积分 40%–60%
- 🔴 危险（红）：综合积分后 40%（保级区）

## API 接口

| 方法 | 路径 | 说明 |
|-----|------|------|
| GET | /api/beds | 床位数据查询 |
| GET | /api/surgeries | 手术接台数据 |
| GET | /api/departments | 科室列表 |
| GET | /api/season/score | 当前赛季积分和排名 |
| GET | /api/season/report/:deptId | 单个科室赛季报告单 |
| GET | /api/season/leaderboard | 全院赛季排行榜 |
| POST | /api/push | 触发企业微信推送 |

## CLI 命令

```bash
ward-league status              # 查看赛季状态（积分榜前3+保级区）
ward-league score <deptId>      # 查看指定科室积分详情
ward-league report <deptId>     # 生成并打印指定科室赛季报告单
ward-league push                # 推送本周赛季报告单到企业微信
ward-league queue-viz <deptId>  # ASCII 排队态势图
```

## 应用场景

- **科务会**：科主任汇报本科室赛季表现
- **医务科**：全院床位调度节奏监控
- **信息科**：床位管理系统数据可视化
- **等级评审**：运营效率数据台账

## 常见问题（FAQ）

**Q：数据来源是什么？**
A：默认使用 `data/sample-bed-data.csv` 和 `data/sample-surgery-data.csv` 示例数据。如需对接真实 HIS/手术麻醉系统，请在 `src/data/` 中修改对应采集器。

**Q：如何配置赛季周期？**
A：在 `src/client/pages/Settings.tsx` 页面或直接编辑 `config/season-config.json` 文件。

**Q：保级区是如何计算的？**
A：综合积分排名后 40% 的科室进入保级区（危险区），40%–60% 为关注区，前 60% 为安全区。

**Q：企业微信推送需要配置什么？**
A：在 `.env` 文件中配置 `WECHAT_CORP_ID`、`WECHAT_CORP_SECRET`、`WECHAT_AGENT_ID`（参考 `.env.example`）。未配置时自动使用 mock 模式。

**Q：PDF 报告单如何生成？**
A：调用 `GET /api/season/report/:deptId` 接口，服务器端使用 pdfkit 生成 PDF。也可在浏览器中点击「打印」按钮导出。

**Q：排队论 M/M/c 模型是什么？**
A：一种多通道排队模型，适用于多床位（如 c 张床位）的医院场景。系统假设患者到达为泊松过程，服务时间为指数分布。

**Q：如何查看各科室排队态势？**
A：使用 CLI 命令 `npm run cli -- queue-viz <科室名>` 查看 ASCII 态势力图。

**Q：赛季积分可以自定义权重吗？**
A：可以。在赛季配置页面或 `config/season-config.json` 中调整基础分、周转效率分、保级风险分的权重（建议三者之和为 100）。

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8qaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |