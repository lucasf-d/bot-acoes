import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 🔑 Chaves e configurações
const TELEGRAM_BOT_TOKEN = '8398735302:AAEoCaitWCHN5PC3LT1JR8r6MjfzccLa8pE';
const TELEGRAM_CHAT_ID = '6361226416';
const API_KEY = 'd4dfac16b5b147d1ab4ebe8c7e4680d4';

// 🎯 Ações monitoradas
const WATCHLIST = ['AAPL', 'MSFT', 'NVDA']; // Reduzido para evitar rate limit

// 🔁 Histórico de alertas para evitar duplicacao
const alertedSymbols = new Set();

const fetchHistoricalData = async (symbol) => {
  try {
    const url = `https://api.twelvedata.com/time_series?symbol=${symbol}&interval=1day&outputsize=15&apikey=${API_KEY}`;
    const response = await axios.get(url);
    const data = response.data;

    if (data.status === 'error' || !data.values) {
      console.warn(`⚠️ API retornou erro para ${symbol}:`, data.message || 'sem dados');
      return [];
    }

    return data.values.reverse();
  } catch (err) {
    console.error(`❌ Erro real ao buscar dados para ${symbol}:`, err.message);
    return [];
  }
};

const sendTelegramAlert = async (message) => {
  try {
    await axios.post(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
    });
    console.log('📩 Alerta enviado:', message);
  } catch (err) {
    console.error('❌ Erro ao enviar alerta Telegram:', err.message);
  }
};

const analyzeStock = (history) => {
  if (!history || history.length < 4) return null;

  const priceToday = parseFloat(history[history.length - 1].close);
  const price3DaysAgo = parseFloat(history[history.length - 4].close);
  const variation = ((priceToday - price3DaysAgo) / price3DaysAgo) * 100;

  if (variation >= 6) return { action: '📤 VENDER', variation: variation.toFixed(2) };
  if (variation <= -6) return { action: '📥 COMPRAR', variation: variation.toFixed(2) };
  return null;
};

export function StockBotDashboard() {
  const [stocks, setStocks] = useState([]);

  useEffect(() => {
  const loadAll = async () => {
    const results = [];
    

    for (const symbol of WATCHLIST) {
      await delay(1500);

      const history = await fetchHistoricalData(symbol);
      if (!history.length) {
        console.warn(`⚠️ Sem dados para ${symbol}`);
        results.push({ symbol, history: [], analysis: null });
        continue;
      }

      const analysis = analyzeStock(history);

      if (analysis && !alertedSymbols.has(symbol)) {
        const message = `📊 ${symbol} sugerido para ${analysis.action} (variação: ${analysis.variation}%)`;
        await sendTelegramAlert(message);
        alertedSymbols.add(symbol);
      }

      results.push({ symbol, history, analysis });
    }

    setStocks(results);
  };

  loadAll();
}, []);


  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">📈 Painel de Ações com Alertas</h1>

      {stocks.map(({ symbol, history, analysis }) => (
        <div key={symbol} className="bg-white p-4 rounded-xl shadow">
          <h2 className="text-xl font-semibold mb-2">{symbol}</h2>

          {analysis ? (
            <p className="mb-2">
              Sugestão: <strong>{analysis.action}</strong> (variação: {analysis.variation}%)
            </p>
          ) : (
            <p className="mb-2 text-gray-500">Sem sugestão no momento.</p>
          )}

          {history.length === 0 ? (
            <p className="text-sm text-red-500">⚠️ Dados indisponíveis para este papel.</p>
          ) : (
            <>
              <p className="text-sm text-gray-400 mb-1">
                Último dado: {history[history.length - 1].datetime}
              </p>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="datetime" />
                  <YAxis domain={['auto', 'auto']} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="close"
                    stroke="#8884d8"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
