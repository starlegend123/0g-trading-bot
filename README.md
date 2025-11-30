# 🤖 0G 加密货币交易机器人

这是一个基于 **0G Compute Network** 构建的去中心化 AI 交易机器人应用，展示如何将实时市场数据与去中心化 AI 服务结合。

## ✨ 核心特性

### 基础功能（0G Broker Starter Kit）

1. **Broker 实例构建** - 创建和初始化 broker 连接
2. **账户充值** - 管理账本和充值 A0GI 代币
3. **服务验证** - 验证 AI 服务提供者
4. **Chat 对话** - 与 AI 模型进行交互
5. **内容验证** - 验证 AI 回复的真实性

### 🆕 交易机器人功能

6. **实时价格获取** - 自动获取币安 BTCUSDT 实时价格
7. **自动定时运行** - 支持 1-30 分钟的定时自动交易建议
8. **手动提问模式** - 随时提问获取即时交易建议
9. **链上验签** - 所有 AI 建议经过区块链验证确保可信
10. **双模式并行** - 自动模式和手动模式可同时使用
11. **智能充值** - 子账户余额不足时自动充值

## 核心概念

### 1. Broker 实例
```typescript
import { createZGComputeNetworkBroker } from '@0glabs/0g-serving-broker';

// 使用钱包签名者创建 broker
const broker = await createZGComputeNetworkBroker(signer);
```

### 2. 账本管理
```typescript
// 创建账本并充值
await broker.ledger.addLedger(amount);

// 为已有账本充值
await broker.ledger.depositFund(amount);

// 查询账本信息
const { ledgerInfo } = await broker.ledger.ledger.getLedgerWithDetail();
```

### 3. 服务验证
```typescript
// 获取服务元数据
const metadata = await broker.inference.getServiceMetadata(providerAddress);

// 验证服务（acknowledge）
await broker.inference.acknowledge(providerAddress);

// 检查是否已验证
const isAcknowledged = await broker.inference.userAcknowledged(providerAddress);
```

### 4. Chat 对话
```typescript
// 获取请求头（包含认证信息）
const headers = await broker.inference.getRequestHeaders(
  providerAddress,
  JSON.stringify(messages)
);

// 发送请求到 AI 服务
const response = await fetch(`${endpoint}/chat/completions`, {
  method: 'POST',
  headers: { ...headers },
  body: JSON.stringify({ messages, model, stream: true })
});
```

### 5. 内容验证
```typescript
// 处理响应并验证内容
const isValid = await broker.inference.processResponse(
  providerAddress,
  responseContent,
  chatId
);
```

## 快速开始

### 安装依赖
```bash
pnpm install
```

### 配置项目

1. 在 `pages/_app.tsx` 中设置 WalletConnect Project ID：
```typescript
const config = getDefaultConfig({
  appName: '0G Broker Starter Kit',
  projectId: 'YOUR_PROJECT_ID', // 从 https://cloud.walletconnect.com 获取
  chains: [zgTestnet], // 0G 测试网
  ssr: true,
});
```

### 运行项目
```bash
pnpm run dev
```

访问 http://localhost:3000

## 🚀 5 分钟快速开始

### 1️⃣ 连接钱包
使用 MetaMask 连接到 0G 测试网

### 2️⃣ 充值账户
在"账户"标签充值 2-5 A0GI

### 3️⃣ 选择 AI Provider
在"服务"标签选择并验证 Provider

### 4️⃣ 启动交易机器人
进入"交易机器人"标签：
- 🤖 **自动模式**：设置时间间隔，点击"启动自动模式"
- 💬 **手动提问**：直接输入问题获取建议

详细步骤查看：[快速开始指南](./QUICKSTART.md) | [完整使用文档](./TRADING_BOT_GUIDE.md)

**⚠️ 常见问题快速修复：**
- 🌐 NetworkError（网络错误）→ [快速修复](./NETWORK_ERROR_FIX.md)
- ⛓️ missing revert data（链上错误）→ [快速修复](./MISSING_REVERT_DATA_FIX.md)
- 📖 其他问题 → [完整故障排除](./TROUBLESHOOTING.md)

## 📱 使用流程

### 基础功能
1. **连接钱包** - 使用 MetaMask 或其他钱包连接到 0G 测试网
2. **创建账本** - 在"账户"标签页创建账本并充值 A0GI
3. **验证服务** - 在"服务"标签页选择并验证 AI 服务提供者
4. **开始对话** - 在"聊天"标签页与 AI 进行交互

### 🆕 交易机器人
5. **启动机器人** - 在"交易机器人"标签页启动自动或手动模式
6. **获取建议** - 机器人实时获取 BTC 价格并生成交易建议
7. **查看验证** - 所有建议都经过链上验签，显示验证状态

## 📁 项目结构

```
compute-web-demo/
├── components/              # React 组件
│   ├── AccountTab.tsx       # 账户管理组件
│   ├── ServiceTab.tsx       # 服务验证组件
│   ├── ChatTab.tsx          # Chat 对话组件
│   └── TradingBot.tsx       # 🆕 交易机器人组件
├── pages/                   # Next.js 页面
│   ├── _app.tsx             # 应用配置（RainbowKit + Wagmi）
│   └── index.tsx            # 主页（标签导航）
├── styles/                  # 样式文件
│   └── globals.css          # 全局样式
├── demo-snippets/           # 演示代码片段
├── TRADING_BOT_GUIDE.md     # 🆕 完整使用文档
├── QUICKSTART.md            # 🆕 快速开始指南
└── README.md                # 项目说明
```

## 🎯 交易机器人使用示例

### 自动模式
```typescript
// 1. 启用自动模式
setAutoMode(true);

// 2. 设置 5 分钟间隔
setIntervalMinutes(5);

// 3. 机器人自动运行
// - 立即获取一次 BTC 价格和交易建议
// - 之后每 5 分钟自动运行一次
// - 显示下次运行时间
```

### 手动提问
```typescript
// 用户提问
"现在适合买入吗？"

// 机器人响应
// 1. 获取实时 BTC 价格
// 2. 构建包含价格的提示词
// 3. 通过 0G Network 获取 AI 建议
// 4. 链上验签确保可信
// 5. 显示建议和验证状态
```

## 🎨 界面预览

```
┌─────────────────────────────────────────────┐
│ 🤖 加密货币交易机器人                      │
├─────────────────────────────────────────────┤
│ 当前服务: Provider - Model                  │
│ 💰 当前 BTC 价格: $95,234 USDT             │
├─────────────────────────────────────────────┤
│ 🤖 自动模式 (已启用)                        │
│ [⏸️ 停止自动模式] 时间间隔: [5分钟▼]       │
│ ⏱️ 下次运行: 14:35:20                      │
├─────────────────────────────────────────────┤
│ 📜 消息历史                                  │
│ 🤖 [自动] 建议: 持有 ✅ 已验证             │
│ 👤 你: 现在适合买入吗？                     │
│ 🤖 建议: 买入 ✅ 已验证                    │
├─────────────────────────────────────────────┤
│ 💬 手动提问                                  │
│ [输入您的问题...] [📤 发送]                 │
└─────────────────────────────────────────────┘
```

## 📚 相关资源

### 文档
- 📖 [快速开始指南](./QUICKSTART.md) - 5 分钟上手
- 📖 [完整使用文档](./TRADING_BOT_GUIDE.md) - 详细功能说明
- 🌐 [0G Labs 官方文档](https://docs.0g.ai)
- 📦 [0G Serving Broker NPM](https://www.npmjs.com/package/@0glabs/0g-serving-broker)

### 工具
- 🔗 [WalletConnect](https://cloud.walletconnect.com)
- 📊 [币安 API 文档](https://binance-docs.github.io/apidocs/)

### 社区
- 💬 [Discord 社区](https://discord.gg/0glabs)
- 🐦 [Twitter](https://twitter.com/0G_labs)
- 📱 [Telegram](https://t.me/web3_0glabs)

## ⚠️ 免责声明

**重要提示**：
- 本应用仅用于教育和演示目的
- AI 生成的交易建议仅供参考，不构成任何投资建议
- 用户应自行承担使用本应用产生的所有风险和责任
- 加密货币投资有风险，请谨慎决策
- 建议结合多个信息源和专业建议做出投资决策

## 📄 许可证

MIT License

---

**最后更新**：2025-11-30  
**版本**：v1.0.0 (包含交易机器人功能)
