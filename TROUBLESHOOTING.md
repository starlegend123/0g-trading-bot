# 🔧 故障排除指南

## 常见错误及解决方案

---

## ❌ 错误: "NetworkError when attempting to fetch resource"

### 问题描述
在使用交易机器人时出现网络错误提示：
```
错误: NetworkError when attempting to fetch resource.
```

### 原因分析
这个错误通常是由以下原因造成的：

1. **网络限制**：币安 API 在某些地区可能被墙或限制访问
2. **CORS 跨域限制**：浏览器的跨域资源共享限制
3. **网络连接问题**：本地网络连接不稳定
4. **防火墙拦截**：公司或学校网络的防火墙规则

---

## ✅ 解决方案

### 方案 1：使用手动价格模式（推荐）⭐

这是**最简单快速**的解决方案！

#### 步骤：

1. **进入交易机器人页面**

2. **找到"价格获取模式"面板**

3. **点击"✏️ 切换到手动输入"按钮**

4. **输入 BTC 当前价格**
   - 打开 [币安价格页面](https://www.binance.com/zh-CN/price/bitcoin)
   - 或访问 [CoinMarketCap](https://coinmarketcap.com/currencies/bitcoin/)
   - 复制当前 BTC 价格（例如：95000）
   - 粘贴到输入框中

5. **开始使用**
   - 现在可以正常使用自动模式或手动提问
   - 机器人会使用您输入的价格进行分析

#### 界面示意：

```
┌─────────────────────────────────────────────┐
│ 💵 价格获取模式                              │
│                                              │
│ [✏️ 切换到手动输入]                         │
│                                              │
│ BTC 价格: [95000] USDT  [📊 查看实时价格]  │
│                                              │
│ ℹ️ 手动价格模式：当自动获取价格失败时...    │
└─────────────────────────────────────────────┘
```

---

### 方案 2：自动获取会尝试多个数据源

应用已内置多个备用数据源，会自动尝试：

1. **币安期货 API** - https://fapi.binance.com
2. **币安现货 API** - https://api.binance.com
3. **CoinGecko API** - https://api.coingecko.com
4. **Blockchain.com API** - https://blockchain.info

如果某个数据源失败，会自动尝试下一个。

**查看日志：**
打开浏览器控制台（F12），查看尝试的数据源：
```
尝试从 Binance 获取价格...
Binance API 失败: NetworkError
尝试从 CoinGecko 获取价格...
✅ 成功从 CoinGecko 获取价格: 95234
```

---

### 方案 3：使用 VPN 或代理

如果您在中国大陆或其他限制地区：

#### 选项 A：使用 VPN
1. 连接到可靠的 VPN 服务
2. 确保 VPN 已连接
3. 刷新页面重试

#### 选项 B：使用浏览器代理
1. 安装浏览器代理插件（如 Proxy SwitchyOmega）
2. 配置 HTTP/HTTPS 代理
3. 启用代理后刷新页面

---

### 方案 4：修改浏览器设置

#### 禁用 CORS 限制（仅用于开发测试）⚠️

**警告：这会降低浏览器安全性，仅在开发环境使用！**

##### Chrome：
1. 关闭所有 Chrome 窗口
2. 使用以下命令启动：

**Windows:**
```cmd
chrome.exe --user-data-dir="C:/Chrome dev session" --disable-web-security
```

**Mac:**
```bash
open -n -a /Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --args --user-data-dir="/tmp/chrome_dev_test" --disable-web-security
```

**Linux:**
```bash
google-chrome --disable-web-security --user-data-dir="/tmp/chrome_dev"
```

---

### 方案 5：使用本地代理服务器

如果您是开发者，可以创建本地代理：

#### 创建代理文件 `proxy-server.js`：

```javascript
const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(cors());

app.get('/api/price', async (req, res) => {
  try {
    const response = await fetch('https://fapi.binance.com/fapi/v1/ticker/price?symbol=BTCUSDT');
    const data = await response.json();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3001, () => {
  console.log('代理服务器运行在 http://localhost:3001');
});
```

#### 修改 `TradingBot.tsx`：
```typescript
// 在 apiSources 数组最前面添加
{
  name: "Local Proxy",
  url: "http://localhost:3001/api/price",
  parser: (data: any) => data.price
}
```

---

## 🔍 如何诊断问题

### 1. 打开浏览器控制台
按 `F12` 或右键选择"检查"，切换到"Console"标签

### 2. 查看错误详情
寻找以下信息：
- `NetworkError`: 网络被阻止
- `CORS error`: 跨域限制
- `Failed to fetch`: 一般网络错误
- `ERR_NAME_NOT_RESOLVED`: DNS 解析失败

### 3. 测试网络连接
在浏览器中直接访问：
```
https://fapi.binance.com/fapi/v1/ticker/price?symbol=BTCUSDT
```

**预期结果：**
```json
{"symbol":"BTCUSDT","price":"95234.50"}
```

**如果无法访问，说明是网络限制问题，请使用方案 1（手动价格模式）。**

---

## 💡 最佳实践

### 日常使用建议

1. **优先使用手动价格模式**
   - 简单可靠，不受网络限制
   - 适合网络环境不稳定的用户

2. **定期更新价格**
   - 手动模式下，建议每 5-10 分钟更新一次价格
   - 价格变化大时及时更新

3. **结合多个价格源**
   - 从多个交易平台查看价格
   - 取平均值更准确

### 价格来源推荐

| 平台 | 链接 | 备注 |
|------|------|------|
| 币安 | https://www.binance.com/zh-CN/price/bitcoin | 官方价格 |
| CoinMarketCap | https://coinmarketcap.com/currencies/bitcoin/ | 综合多个交易所 |
| CoinGecko | https://www.coingecko.com/zh/数字货币/bitcoin | 全球价格 |
| OKX | https://www.okx.com/trade-spot/btc-usdt | 另一大交易所 |

---

## 🆘 仍然无法解决？

### 检查清单

- [ ] 已尝试手动价格模式
- [ ] 已检查浏览器控制台错误
- [ ] 已测试网络连接
- [ ] 已尝试刷新页面
- [ ] 已检查钱包连接
- [ ] 已确认 Provider 已选择

### 获取帮助

如果以上方法都无法解决，请：

1. **查看完整日志**
   - 打开浏览器控制台（F12）
   - 复制所有错误信息

2. **提供详细信息**
   - 操作系统和浏览器版本
   - 网络环境（国内/国外）
   - 具体错误截图
   - 已尝试的解决方案

3. **联系支持**
   - GitHub Issues: 提交详细问题
   - Discord: 社区技术支持
   - 文档: 查看 [完整使用文档](./TRADING_BOT_GUIDE.md)

---

## 📝 其他常见问题

### Q: 为什么有时候能获取，有时候不能？
A: 可能是网络不稳定或 API 限流。应用会自动尝试多个数据源，但偶尔都会失败。建议启用手动价格模式。

### Q: 手动价格模式是否影响功能？
A: 不影响。AI 建议的质量取决于价格的准确性，手动输入准确价格一样有效。

### Q: 多久需要更新一次手动价格？
A: 建议：
- 自动模式：每次运行前更新
- 手动提问：每 5-10 分钟更新一次
- 价格波动大时：随时更新

### Q: 可以使用其他币种吗？
A: 当前版本仅支持 BTC。如需其他币种，需要修改代码中的数据源配置。

---

## 🎯 快速命令参考

### 查看网络状态
```bash
# Windows
ping fapi.binance.com

# Mac/Linux
curl https://fapi.binance.com/fapi/v1/ticker/price?symbol=BTCUSDT
```

### 清除浏览器缓存
- Chrome: `Ctrl + Shift + Delete` (Windows) 或 `Cmd + Shift + Delete` (Mac)
- 选择"缓存的图片和文件"
- 点击"清除数据"

### 重启应用
```bash
# 停止开发服务器（Ctrl + C）
# 然后重新启动
npm run dev
```

---

**最后更新**：2025-11-30  
**适用版本**：v1.0.0+

如有问题，请查看 [完整使用文档](./TRADING_BOT_GUIDE.md) 或 [快速开始指南](./QUICKSTART.md)。

