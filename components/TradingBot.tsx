
import { useState, useEffect } from 'react';

interface TradingBotProps {
  broker: any;
  selectedProvider: any;
  message: string;
  setMessage: (message: string) => void;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  id?: string;
  verified?: boolean;
  verifyError?: boolean;
  price?: string;
  isAuto?: boolean; // 标记是否为自动运行
  timestamp?: Date;
}

export default function TradingBot({ 
  broker, 
  selectedProvider, 
  message, 
  setMessage 
}: TradingBotProps) {

  const [messages, setMessages] = useState<Message[]>([]);
  const [userQuestion, setUserQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifyingMessageId, setVerifyingMessageId] = useState<string | null>(null);
  const [currentPrice, setCurrentPrice] = useState<string>("");
  
  // 自动模式相关状态
  const [autoMode, setAutoMode] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState(5);
  const [nextRunTime, setNextRunTime] = useState<Date | null>(null);
  
  // 手动价格输入模式
  const [manualPriceMode, setManualPriceMode] = useState(false);
  const [manualPrice, setManualPrice] = useState("");
  
  // 账户状态
  const [accountStatus, setAccountStatus] = useState<{
    mainBalance?: string;
    subBalance?: string;
    checking?: boolean;
  }>({});

  // 重置消息历史
  useEffect(() => {
    if (selectedProvider) {
      setMessages([]);
      setCurrentPrice("");
      setAutoMode(false); // 切换 Provider 时关闭自动模式
      setNextRunTime(null);
    }
  }, [selectedProvider]);

  // 自动模式定时器
  useEffect(() => {
    // 仅在 Broker 和 Provider 准备好，且启用自动模式后启动 Bot
    if (broker && selectedProvider && autoMode) {
      console.log(`🤖 自动模式已启动，每 ${intervalMinutes} 分钟获取一次建议`);
      
      // 立即运行一次
      const runBotWithDefaultQuestion = () => {
        const defaultQuestion = "根据当前市场价格，请给出交易建议（买入/卖出/持有）以及理由。";
        handleGetAdvice(defaultQuestion, true); // true 表示自动运行
        // 设置下次运行时间
        const nextTime = new Date(Date.now() + intervalMinutes * 60 * 1000);
        setNextRunTime(nextTime);
      };

      runBotWithDefaultQuestion();

      // 设置定时任务
      const intervalId = setInterval(() => {
        runBotWithDefaultQuestion();
      }, intervalMinutes * 60 * 1000);

      // 组件卸载或依赖项变化时清除定时器
      return () => {
        console.log("🛑 自动模式已停止");
        clearInterval(intervalId);
        setNextRunTime(null);
      };
    } else {
      setNextRunTime(null);
    }
  }, [broker, selectedProvider, autoMode, intervalMinutes]); // 依赖项：确保在这些状态变化时重新启动 Bot

  // 显示消息提示
  const showMessage = (msg: string, type: 'loading' | 'success' | 'error' = 'loading') => {
    setMessage(msg);
    if (type === 'success' || type === 'error') {
      setTimeout(() => setMessage(""), 3000);
    }
  };

  // 检查账户余额
  const checkAccountBalance = async () => {
    if (!broker || !selectedProvider) return;
    
    setAccountStatus({ checking: true });
    
    try {
      // 检查主账户余额
      const { ledgerInfo } = await broker.ledger.ledger.getLedgerWithDetail();
      const mainBalanceInA0GI = Number(ledgerInfo.balance) / 1e18;
      console.log("主账户余额:", mainBalanceInA0GI, "A0GI");
      
      // 检查子账户余额
      let subBalanceInA0GI = 0;
      try {
        const account = await broker.inference.getAccount(selectedProvider.address);
        subBalanceInA0GI = Number(account.balance) / 1e18;
        console.log("子账户余额:", subBalanceInA0GI, "A0GI");
      } catch (error) {
        console.log("子账户尚未创建");
      }
      
      setAccountStatus({
        mainBalance: mainBalanceInA0GI.toFixed(4),
        subBalance: subBalanceInA0GI.toFixed(4),
        checking: false
      });
      
      // 检查余额是否充足
      if (mainBalanceInA0GI < 0.5) {
        showMessage("⚠️ 警告：主账户余额不足 0.5 A0GI，请先充值主账户！", "error");
      } else if (subBalanceInA0GI < 0.1 && subBalanceInA0GI > 0) {
        showMessage("提示：子账户余额较低，建议充值", "loading");
      } else if (mainBalanceInA0GI >= 0.5 && subBalanceInA0GI >= 0.1) {
        showMessage("✅ 账户余额正常", "success");
      }
    } catch (error) {
      console.error("检查账户余额失败:", error);
      setAccountStatus({ checking: false });
      showMessage("检查账户余额失败: " + (error instanceof Error ? error.message : String(error)), "error");
    }
  };

  // 获取 BTC 价格（支持多个数据源）
  const fetchBTCPrice = async (): Promise<string> => {
    // 如果启用手动价格模式，直接返回手动输入的价格
    if (manualPriceMode && manualPrice) {
      return manualPrice;
    }

    // 定义多个 API 数据源
    const apiSources = [
      {
        name: "Binance",
        url: "https://fapi.binance.com/fapi/v1/ticker/price?symbol=BTCUSDT",
        parser: (data: any) => data.price
      },
      {
        name: "Binance Spot",
        url: "https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT",
        parser: (data: any) => data.price
      },
      {
        name: "CoinGecko",
        url: "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd",
        parser: (data: any) => data.bitcoin.usd.toString()
      },
      {
        name: "Blockchain.com",
        url: "https://blockchain.info/ticker",
        parser: (data: any) => data.USD.last.toString()
      }
    ];

    // 尝试每个数据源
    for (const source of apiSources) {
      try {
        console.log(`尝试从 ${source.name} 获取价格...`);
        const response = await fetch(source.url, {
          method: 'GET',
          mode: 'cors',
          cache: 'no-cache'
        });
        
        if (!response.ok) {
          console.warn(`${source.name} API 返回错误: ${response.status}`);
          continue;
        }

        const data = await response.json();
        const price = source.parser(data);
        
        if (price && !isNaN(Number(price))) {
          console.log(`✅ 成功从 ${source.name} 获取价格: ${price}`);
          return price;
        }
      } catch (error) {
        console.warn(`${source.name} API 失败:`, error);
        continue;
      }
    }

    // 所有数据源都失败
    throw new Error("所有价格数据源都无法访问。请检查网络连接或启用手动价格模式。");
  };

  // 核心函数：获取交易建议
  const handleGetAdvice = async (userInput: string, isAutoRun: boolean = false) => {
    if (!broker || !selectedProvider) {
      showMessage("错误：Broker 或 Provider 未就绪", "error");
      return;
    }

    if (!userInput.trim()) {
      showMessage("错误：请输入您的问题", "error");
      return;
    }

    // 添加用户消息到聊天历史（仅在手动模式下显示用户消息）
    if (!isAutoRun) {
      const userMsg: Message = { 
        role: "user", 
        content: userInput,
        timestamp: new Date()
      };
      setMessages((prev) => [...prev, userMsg]);
      setUserQuestion("");
    }
    
    setLoading(true);

    try {
      // 1. 获取 BTC 实时价格（支持多个数据源）
      showMessage("正在获取市场价格...", "loading");
      
      let btcPrice: string;
      try {
        btcPrice = await fetchBTCPrice();
      } catch (priceError) {
        const errorMsg = priceError instanceof Error ? priceError.message : String(priceError);
        showMessage(`价格获取失败: ${errorMsg}`, "error");
        
        // 提示用户启用手动价格模式
        if (!manualPriceMode) {
          showMessage("💡 提示：您可以启用手动价格模式继续使用", "error");
        }
        setLoading(false);
        return;
      }

      setCurrentPrice(btcPrice);
      console.log("当前 BTC 价格:", btcPrice);

      // 2. 构建包含数据的提示词 (Prompt)
      const systemMessage = "你是一个专业的加密货币交易机器人，请根据用户提供的信息给出简短的交易建议（买入/卖出/持有）。";
      const userPrompt = `当前 BTCUSDT 的实时价格是 ${btcPrice} USDT。用户问题：${userInput}。请根据这个价格和你的市场分析，给出明确的交易建议和简短的理由。`;
      
      // 3. 构建 Inference 请求负载 (Payload)
      showMessage("正在准备请求数据...", "loading");

      // 获取 Provider 元数据
      let metadata;
      try {
        console.log("正在获取 Provider 元数据，地址:", selectedProvider.address);
        metadata = await broker.inference.getServiceMetadata(selectedProvider.address);
        console.log("✅ Provider 元数据:", metadata);
        
        if (!metadata || !metadata.endpoint || !metadata.model) {
          throw new Error("Provider 元数据不完整，请重新选择 Provider");
        }
      } catch (metadataError) {
        console.error("❌ 获取 Provider 元数据失败:", metadataError);
        throw new Error(`获取 Provider 信息失败: ${metadataError instanceof Error ? metadataError.message : String(metadataError)}`);
      }

      // 检查并充值子账户余额（在获取 headers 之前）
      showMessage("正在检查账户余额...", "loading");
      let account;
      try {
        account = await broker.inference.getAccount(selectedProvider.address);
        console.log("✅ 子账户信息:", {
          address: account.address || "N/A",
          balance: account.balance ? account.balance.toString() : "0",
          balanceInA0GI: account.balance ? Number(account.balance) / 1e18 : 0
        });
        
        const balanceInA0GI = Number(account.balance) / 1e18;
        if (account.balance <= BigInt(1.5e18)) {
          console.log(`⚠️ 子账户余额不足 (${balanceInA0GI.toFixed(2)} A0GI)，正在充值...`);
          showMessage(`子账户余额不足 (${balanceInA0GI.toFixed(2)} A0GI)，正在充值 2 A0GI...`, "loading");
          
          try {
            await broker.ledger.transferFund(
              selectedProvider.address,
              "inference",
              BigInt(2e18)
            );
            console.log("✅ 充值成功！");
            showMessage("充值成功！", "success");
          } catch (transferError) {
            console.error("❌ 充值失败:", transferError);
            throw new Error(`充值失败: ${transferError instanceof Error ? transferError.message : String(transferError)}。请检查主账户余额是否充足。`);
          }
        } else {
          console.log(`✅ 子账户余额充足 (${balanceInA0GI.toFixed(2)} A0GI)`);
        }
      } catch (error) {
        console.log("⚠️ 子账户不存在，正在创建并充值...");
        showMessage("正在创建子账户并充值 2 A0GI...", "loading");
        
        try {
          await broker.ledger.transferFund(
            selectedProvider.address,
            "inference",
            BigInt(2e18)
          );
          console.log("✅ 子账户创建并充值成功！");
          showMessage("子账户创建成功！", "success");
        } catch (transferError) {
          console.error("❌ 创建子账户失败:", transferError);
          throw new Error(`创建子账户失败: ${transferError instanceof Error ? transferError.message : String(transferError)}。请确保：1) 主账户已充值 2) 网络连接正常 3) Provider 地址正确`);
        }
      }

      // 获取包含用户签名的 Header
      showMessage("正在生成请求签名...", "loading");
      let headers;
      try {
        headers = await broker.inference.getRequestHeaders(
          selectedProvider.address,
          JSON.stringify([{ role: "system", content: systemMessage }, { role: "user", content: userPrompt }])
        );
        console.log("✅ 请求签名生成成功");
      } catch (headerError) {
        console.error("❌ 生成请求签名失败:", headerError);
        throw new Error(`生成请求签名失败: ${headerError instanceof Error ? headerError.message : String(headerError)}`);
      }

      const requestBody = {
        model: metadata.model, // 使用 Provider 提供的模型
        messages: [
          { role: "system", content: systemMessage },
          { role: "user", content: userPrompt }
        ],
        stream: false
      };
      
      // 4. 发送请求到 Inference Provider
      showMessage("正在发送请求到 Compute Network Provider...", "loading");
      
      const apiUrl = `${metadata.endpoint}/chat/completions`;
      console.log("发送请求到:", apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          ...headers, // 传入签名 Header
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`API 请求失败: ${response.status} ${response.statusText}`);
      }

      // 5. 处理响应
      const responseJson = await response.json();
      console.log("收到响应:", responseJson);
      
      const adviceText = responseJson.choices[0].message.content;
      const responseId = responseJson.id;

      // 添加 AI 回复到消息列表
      const aiMsg: Message = {
        role: "assistant",
        content: adviceText,
        id: responseId,
        verified: false,
        price: btcPrice,
        isAuto: isAutoRun,
        timestamp: new Date()
      };
      
      setMessages((prev) => [...prev, aiMsg]);

      // 6. 验签：确保建议来源于可信 Provider
      if (responseId) {
        setVerifyingMessageId(responseId);
        showMessage("交易建议已接收，正在进行验签...", "loading");

        try {
          console.log("开始验签，responseId:", responseId);
          await broker.inference.processResponse(
            selectedProvider.address,
            adviceText,
            responseId
          );

          // 更新消息验证状态
          setMessages((prev) => 
            prev.map(msg => 
              msg.id === responseId 
                ? { ...msg, verified: true }
                : msg
            )
          );
          
          console.log("✅ 验签成功！");
          showMessage("验签成功！交易建议已确认。", "success");
        } catch (verifyErr) {
          console.error("❌ 验签失败:", verifyErr);
          const errorMsg = verifyErr instanceof Error ? verifyErr.message : String(verifyErr);
          
          // 检查是否是余额不足的错误
          if (errorMsg.includes("insufficient") || errorMsg.includes("balance") || errorMsg.includes("revert")) {
            showMessage("验签失败: 可能是余额不足或链上交易失败。建议检查主账户余额并重试。", "error");
          } else {
            showMessage("验签失败: " + errorMsg, "error");
          }
          
          // 标记验证失败
          setMessages((prev) => 
            prev.map(msg => 
              msg.id === responseId 
                ? { ...msg, verified: false, verifyError: true }
                : msg
            )
          );
        } finally {
          setVerifyingMessageId(null);
        }
      }

    } catch (error) {
      console.error("交易机器人运行失败:", error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      showMessage("交易机器人运行失败: " + errorMsg, "error");
      
      setMessages((prev) => [...prev, { 
        role: "assistant", 
        content: "错误: " + errorMsg
      }]);
    } finally {
      setLoading(false);
    }
  };

  if (!selectedProvider) {
    return (
      <div>
        <h2 style={{ marginBottom: "15px", fontSize: "24px", fontWeight: "bold" }}>
          🤖 加密货币交易机器人
        </h2>
        <div style={{ 
          padding: "20px", 
          background: "#fff3cd", 
          border: "1px solid #ffc107",
          borderRadius: "5px",
          color: "#856404"
        }}>
          ⚠️ 请先在"服务"标签中选择并验证一个 AI Provider
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ marginBottom: "10px", fontSize: "24px", fontWeight: "bold" }}>
        🤖 加密货币交易机器人
      </h2>
      
      {/* Provider 和账户信息 */}
      <div style={{ 
        marginBottom: "15px", 
        padding: "15px",
        background: "#e7f3ff",
        borderRadius: "5px",
        fontSize: "14px"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <div>
            <strong>当前服务:</strong> {selectedProvider.name} - {selectedProvider.model}
          </div>
          <button
            onClick={checkAccountBalance}
            disabled={accountStatus.checking || loading}
            style={{
              padding: "5px 12px",
              background: "#007bff",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: (accountStatus.checking || loading) ? "not-allowed" : "pointer",
              fontSize: "12px",
              fontWeight: "bold"
            }}
          >
            {accountStatus.checking ? "检查中..." : "🔍 检查余额"}
          </button>
        </div>
        
        {(accountStatus.mainBalance || accountStatus.subBalance) && (
          <div style={{ 
            padding: "8px",
            background: "white",
            borderRadius: "4px",
            fontSize: "13px",
            marginBottom: "8px"
          }}>
            <div style={{ display: "flex", gap: "20px" }}>
              <div>
                <span style={{ color: "#666" }}>💳 主账户:</span>{" "}
                <strong style={{ color: Number(accountStatus.mainBalance) < 0.5 ? "#dc3545" : "#28a745" }}>
                  {accountStatus.mainBalance} A0GI
                </strong>
              </div>
              <div>
                <span style={{ color: "#666" }}>👤 子账户:</span>{" "}
                <strong style={{ color: Number(accountStatus.subBalance) < 0.1 ? "#ffc107" : "#28a745" }}>
                  {accountStatus.subBalance} A0GI
                </strong>
              </div>
            </div>
          </div>
        )}
        
        {currentPrice && (
          <div style={{ color: "#28a745", fontWeight: "bold" }}>
            💰 当前 BTC 价格: ${parseFloat(currentPrice).toLocaleString()} USDT
            {manualPriceMode && <span style={{ marginLeft: "10px", fontSize: "12px" }}>(手动输入)</span>}
          </div>
        )}
      </div>

      {/* 手动价格模式 */}
      <div style={{ 
        marginBottom: "15px", 
        padding: "15px",
        background: manualPriceMode ? "#fff3cd" : "#f8f9fa",
        borderRadius: "5px",
        border: manualPriceMode ? "2px solid #ffc107" : "1px solid #ddd"
      }}>
        <div style={{ 
          fontSize: "16px", 
          fontWeight: "bold", 
          marginBottom: "10px",
          color: manualPriceMode ? "#856404" : "#666"
        }}>
          💵 价格获取模式
        </div>
        
        <div style={{ display: "flex", gap: "15px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => {
              setManualPriceMode(!manualPriceMode);
              if (manualPriceMode) {
                setManualPrice("");
              }
            }}
            disabled={loading || autoMode}
            style={{ 
              padding: "8px 16px",
              background: manualPriceMode ? "#6c757d" : "#ffc107",
              color: "white",
              border: "none",
              borderRadius: "5px",
              cursor: (loading || autoMode) ? "not-allowed" : "pointer",
              fontWeight: "bold",
              fontSize: "14px"
            }}
          >
            {manualPriceMode ? "🔄 切换到自动获取" : "✏️ 切换到手动输入"}
          </button>

          {manualPriceMode && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                <label style={{ fontSize: "14px", color: "#666" }}>BTC 价格:</label>
                <input
                  type="number"
                  value={manualPrice}
                  onChange={(e) => setManualPrice(e.target.value)}
                  placeholder="例如: 95000"
                  disabled={loading || autoMode}
                  style={{ 
                    padding: "6px 10px",
                    borderRadius: "5px",
                    border: "1px solid #ddd",
                    fontSize: "14px",
                    width: "150px"
                  }}
                />
                <span style={{ fontSize: "12px", color: "#666" }}>USDT</span>
              </div>
              <a 
                href="https://www.binance.com/zh-CN/price/bitcoin" 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ 
                  fontSize: "12px", 
                  color: "#007bff",
                  textDecoration: "underline"
                }}
              >
                📊 查看实时价格
              </a>
            </>
          )}
        </div>

        {manualPriceMode && (
          <div style={{ 
            marginTop: "10px",
            padding: "8px",
            background: "#fff3cd",
            borderRadius: "4px",
            fontSize: "12px",
            color: "#856404"
          }}>
            ℹ️ 手动价格模式：当自动获取价格失败时，您可以手动输入 BTC 价格。建议从其他交易平台查看实时价格后输入。
          </div>
        )}

        {!manualPriceMode && (
          <div style={{ 
            marginTop: "10px",
            padding: "8px",
            background: "#d4edda",
            borderRadius: "4px",
            fontSize: "12px",
            color: "#155724"
          }}>
            ✅ 自动价格模式：将自动尝试从多个数据源获取实时价格（币安、CoinGecko、Blockchain.com 等）
          </div>
        )}
      </div>

      {/* 自动模式控制面板 */}
      <div style={{ 
        marginBottom: "15px", 
        padding: "15px",
        background: autoMode ? "#d4edda" : "#f8f9fa",
        borderRadius: "5px",
        border: autoMode ? "2px solid #28a745" : "1px solid #ddd"
      }}>
        <div style={{ 
          fontSize: "16px", 
          fontWeight: "bold", 
          marginBottom: "10px",
          color: autoMode ? "#28a745" : "#666"
        }}>
          🤖 自动模式 {autoMode ? "(已启用)" : "(已关闭)"}
        </div>
        
        <div style={{ display: "flex", gap: "15px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => setAutoMode(!autoMode)}
            disabled={loading || (manualPriceMode && !manualPrice)}
            style={{ 
              padding: "8px 16px",
              background: (loading || (manualPriceMode && !manualPrice)) ? "#ccc" : 
                         (autoMode ? "#dc3545" : "#28a745"),
              color: "white",
              border: "none",
              borderRadius: "5px",
              cursor: (loading || (manualPriceMode && !manualPrice)) ? "not-allowed" : "pointer",
              fontWeight: "bold",
              fontSize: "14px"
            }}
          >
            {autoMode ? "⏸️ 停止自动模式" : "▶️ 启动自动模式"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <label style={{ fontSize: "14px", color: "#666" }}>时间间隔:</label>
            <select
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(Number(e.target.value))}
              disabled={autoMode || loading}
              style={{ 
                padding: "6px 10px",
                borderRadius: "5px",
                border: "1px solid #ddd",
                fontSize: "14px"
              }}
            >
              <option value={1}>1 分钟</option>
              <option value={3}>3 分钟</option>
              <option value={5}>5 分钟</option>
              <option value={10}>10 分钟</option>
              <option value={15}>15 分钟</option>
              <option value={30}>30 分钟</option>
            </select>
          </div>

          {nextRunTime && (
            <div style={{ 
              fontSize: "13px", 
              color: "#666",
              fontStyle: "italic"
            }}>
              ⏱️ 下次运行: {nextRunTime.toLocaleTimeString('zh-CN')}
            </div>
          )}
        </div>

        {autoMode && (
          <div style={{ 
            marginTop: "10px",
            padding: "8px",
            background: "#fff3cd",
            borderRadius: "4px",
            fontSize: "12px",
            color: "#856404"
          }}>
            ⚠️ 自动模式已启用，机器人将每 {intervalMinutes} 分钟自动获取交易建议。您仍可以手动提问。
          </div>
        )}
        
        {manualPriceMode && !manualPrice && !autoMode && (
          <div style={{ 
            marginTop: "10px",
            padding: "8px",
            background: "#f8d7da",
            borderRadius: "4px",
            fontSize: "12px",
            color: "#721c24"
          }}>
            ⚠️ 请先输入 BTC 价格，才能启动自动模式或获取建议。
          </div>
        )}
      </div>

      {/* 使用说明 */}
      <div style={{ 
        marginBottom: "15px", 
        padding: "10px",
        background: "#f8f9fa",
        borderRadius: "5px",
        fontSize: "13px",
        color: "#666"
      }}>
        💡 <strong>使用说明:</strong> 
        <ul style={{ margin: "5px 0 0 20px", padding: 0 }}>
          <li>启用自动模式后，机器人将定时获取 BTC 价格并自动生成交易建议</li>
          <li>您也可以随时手动输入问题获取即时建议</li>
          <li>所有建议都会经过 0G Network 验签确保可信度</li>
        </ul>
      </div>

      {/* 消息历史 */}
      <div
        style={{
          height: "350px",
          overflowY: "auto",
          border: "1px solid #ddd",
          borderRadius: "5px",
          padding: "15px",
          marginBottom: "15px",
          background: "#fafafa"
        }}
      >
        {messages.length === 0 ? (
          <div style={{ 
            color: "#999", 
            fontStyle: "italic",
            textAlign: "center",
            paddingTop: "50px"
          }}>
            👋 开始提问，获取专业的交易建议...
          </div>
        ) : (
          messages.map((msg, i) => (
            <div 
              key={i} 
              style={{ 
                marginBottom: "15px",
                padding: "10px",
                background: msg.role === "user" ? "#e3f2fd" : msg.isAuto ? "#f0f9ff" : "#ffffff",
                borderRadius: "8px",
                border: msg.role === "user" ? "1px solid #90caf9" : 
                        msg.isAuto ? "2px solid #17a2b8" : "1px solid #e0e0e0"
              }}
            >
              <div style={{ 
                marginBottom: "5px", 
                display: "flex", 
                justifyContent: "space-between",
                alignItems: "center"
              }}>
                <div>
                  <strong style={{ 
                    color: msg.role === "user" ? "#1976d2" : "#f57c00" 
                  }}>
                    {msg.role === "user" ? "👤 你" : "🤖 交易机器人"}
                  </strong>
                  {msg.isAuto && (
                    <span style={{ 
                      marginLeft: "8px",
                      padding: "2px 8px",
                      background: "#17a2b8",
                      color: "white",
                      borderRadius: "10px",
                      fontSize: "11px",
                      fontWeight: "bold"
                    }}>
                      自动
                    </span>
                  )}
                </div>
                {msg.timestamp && (
                  <span style={{ fontSize: "11px", color: "#999" }}>
                    {msg.timestamp.toLocaleTimeString('zh-CN')}
                  </span>
                )}
              </div>
              <div style={{ marginLeft: "25px", whiteSpace: "pre-wrap" }}>
                {msg.content}
              </div>
              
              {/* 价格标签 */}
              {msg.price && (
                <div style={{ 
                  marginTop: "8px",
                  marginLeft: "25px",
                  fontSize: "12px",
                  color: "#666",
                  fontStyle: "italic"
                }}>
                  📊 基于价格: ${parseFloat(msg.price).toLocaleString()} USDT
                </div>
              )}
              
              {/* 验证状态 */}
              {msg.role === "assistant" && msg.id && (
                <div style={{ 
                  marginTop: "8px",
                  marginLeft: "25px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  color: msg.verifyError ? "#dc3545" : 
                         msg.verified ? "#28a745" : 
                         verifyingMessageId === msg.id ? "#ffc107" : "#6c757d"
                }}>
                  {msg.verifyError ? "❌ 验证失败" :
                   msg.verified ? "✅ 已验证（可信）" : 
                   verifyingMessageId === msg.id ? "⏳ 验证中..." : "⚠️ 未验证"}
                </div>
              )}
            </div>
          ))
        )}
        
        {/* 加载指示器 */}
        {loading && (
          <div style={{ 
            textAlign: "center", 
            color: "#007bff",
            fontStyle: "italic"
          }}>
            ⏳ 正在分析市场并生成建议...
          </div>
        )}
      </div>

      {/* 手动输入区域 */}
      <div>
        <div style={{ 
          fontSize: "14px", 
          fontWeight: "bold", 
          marginBottom: "8px",
          color: "#666"
        }}>
          💬 手动提问
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <input
            type="text"
            value={userQuestion}
            onChange={(e) => setUserQuestion(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && handleGetAdvice(userQuestion, false)}
            placeholder="例如：现在适合买入吗？"
            style={{ 
              flex: 1, 
              padding: "10px", 
              borderRadius: "5px",
              border: "1px solid #ddd",
              fontSize: "14px"
            }}
          />
          <button
            onClick={() => handleGetAdvice(userQuestion, false)}
            disabled={loading || !userQuestion.trim()}
            style={{ 
              padding: "10px 20px",
              background: loading || !userQuestion.trim() ? "#ccc" : "#007bff",
              color: "white",
              border: "none",
              borderRadius: "5px",
              cursor: loading || !userQuestion.trim() ? "not-allowed" : "pointer",
              fontWeight: "bold",
              fontSize: "14px"
            }}
          >
            {loading ? "分析中..." : "📤 发送"}
          </button>
        </div>
      </div>
    </div>
  );
}

