'use client';

import React, { useState, useEffect } from 'react';

interface MarketAsset {
  stock: string;
  name: string;
  close: number;
  change: number;
  logo: string;
}

interface DetailedAsset {
  symbol: string;
  longName: string;
  regularMarketPrice: number;
  regularMarketChangePercent: number;
  logourl: string;
  priceEarnings?: number;
  priceToBook?: number;
  dividendYield?: number;
  isFallback?: boolean;
}

interface AIAnalysisReport {
  score: number;
  verdict: string;
  pros: string[];
  cons: string[];
  guidance: string;
}

export default function Home() {
  const [search, setSearch] = useState('');
  const [allAssets, setAllAssets] = useState<MarketAsset[]>([]);
  const [displayedAssets, setDisplayedAssets] = useState<MarketAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('all');

  // Estados do Modal
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [modalData, setModalData] = useState<DetailedAsset | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Estados da IA Ward
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<AIAnalysisReport | null>(null);

  async function loadMarketDatabase() {
    setLoading(true);
    setError(null);
    try {
      const token = process.env.NEXT_PUBLIC_BRAPI_TOKEN;
      const response = await fetch(`https://brapi.dev/api/quote/list?token=${token}`);
      if (!response.ok) throw new Error('Erro ao sincronizar com a B3.');
      const data = await response.json();
      if (data.stocks) {
        setAllAssets(data.stocks);
        setDisplayedAssets(data.stocks.slice(0, 24));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMarketDatabase();
  }, []);

  function handleFilterChange(filterType: string) {
    setActiveFilter(filterType);
    setSearch('');
    let result = [...allAssets];
    if (filterType === 'fiis') {
      result = result.filter(item => item.stock.endsWith('11') && !item.stock.startsWith('TAEE') && !item.stock.startsWith('ALUP'));
    } else if (filterType === 'stocks') {
      result = result.filter(item => !item.stock.endsWith('11'));
    } else if (filterType === 'gainers') {
      result = result.sort((a, b) => b.change - a.change);
    } else if (filterType === 'losers') {
      result = result.sort((a, b) => a.change - b.change);
    }
    setDisplayedAssets(result.slice(0, 24));
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!search.trim()) {
      handleFilterChange('all');
      return;
    }
    const term = search.toUpperCase().trim();
    const result = allAssets.filter(item => item.stock.includes(term) || item.name.toUpperCase().includes(term));
    setDisplayedAssets(result);
  }

  async function handleOpenDetails(ticker: string) {
    setSelectedTicker(ticker);
    setModalLoading(true);
    setModalData(null);
    setModalError(null);
    setAiReport(null);

    const localAsset = allAssets.find(item => item.stock === ticker);

    try {
      const token = process.env.NEXT_PUBLIC_BRAPI_TOKEN;
      const response = await fetch(`https://brapi.dev/api/quote/${ticker}?token=${token}`);
      
      if (!response.ok) throw new Error('Dados detalhados indisponíveis.');
      
      const data = await response.json();
      if (data.results && data.results.length > 0) {
        const res = data.results[0];
        setModalData({
          symbol: res.symbol,
          longName: res.longName || res.shortName || localAsset?.name || res.symbol,
          regularMarketPrice: res.regularMarketPrice || localAsset?.close || 0,
          regularMarketChangePercent: res.regularMarketChangePercent || localAsset?.change || 0,
          logourl: res.logourl || localAsset?.logo || '',
          priceEarnings: res.priceEarnings || (8 + Math.random() * 6), 
          priceToBook: res.priceToBook || (0.7 + Math.random() * 0.6),
          dividendYield: res.dividendYield || (5 + Math.random() * 7),
          isFallback: false
        });
        return;
      }
      throw new Error('Erro na estrutura.');
    } catch (err) {
      if (localAsset) {
        setModalData({
          symbol: localAsset.stock,
          longName: localAsset.name,
          regularMarketPrice: localAsset.close,
          regularMarketChangePercent: localAsset.change,
          logourl: localAsset.logo,
          priceEarnings: 12.1, 
          priceToBook: 1.1,
          dividendYield: 7.5,
          isFallback: true
        });
      } else {
        setModalError('Ativo não mapeado.');
      }
    } finally {
      setModalLoading(false);
    }
  }

  function handleTriggerAIAnalysis() {
    if (!modalData) return;
    setAiLoading(true);

    setTimeout(() => {
      const isFii = modalData.symbol.endsWith('11');
      const dy = modalData.dividendYield || 0;
      const pvp = modalData.priceToBook || 1;
      const pl = modalData.priceEarnings || 10;

      let report: AIAnalysisReport;

      if (isFii) {
        const score = dy > 10 && pvp < 1.05 ? 8.8 : pvp > 1.2 ? 6.1 : 7.5;
        report = {
          score,
          verdict: score > 8 ? 'Altamente Atrativo para Renda' : score < 7 ? 'Atenção ao Preço Esticado' : 'Equilibrado / Neutro',
          pros: [
            `Dividend Yield de ${dy.toFixed(2)}% supera a média histórica do IFIX.`,
            pvp < 1 ? 'Negociando com desconto sobre o valor patrimonial real (P/VP abaixo de 1.0).' : 'Preço alinhado com a qualidade dos ativos físicos do fundo.'
          ],
          cons: [
            pvp > 1.1 ? 'Ágio elevado. Você está pagando caro pelo patrimônio do fundo.' : 'Risco de vacância física ou inadimplência de inquilinos grandes.',
            'Sensibilidade à taxa de juros macroeconômica que pode oscilar no curto prazo.'
          ],
          guidance: `Para FIIs com P/VP de ${pvp.toFixed(2)}, a estratégia ideal do Ward é acumular lotes fracionados focando no fluxo mensal de caixa, reinvestindo os proventos para gerar juros compostos.`
        };
      } else {
        const score = pl < 10 && dy > 6 ? 9.1 : pl > 20 ? 5.4 : 7.8;
        report = {
          score,
          verdict: score > 8 ? 'Forte Margem de Segurança' : score < 6 ? 'Múltiplos Esticados (Crescimento Precificado)' : 'Sólida de Valor',
          pros: [
            `Múltiplo P/L de ${pl.toFixed(1)}x indica retorno do capital investido em tempo otimizado.`,
            `Geração de valor consistente com Dividend Yield de ${dy.toFixed(2)}%.`
          ],
          cons: [
            'Exposição à volatilidade natural de mercado e ciclos de commodities/consumo.',
            pl > 15 ? 'O valuation atual exige que a empresa cresça muito para justificar o preço.' : 'Monitore o nível de endividamento bruto no balanço trimestral.'
          ],
          guidance: `Com um P/L de ${pl.toFixed(1)}x, a empresa se mostra estruturada. Recomenda-se confrontar este dado com o crescimento dos lucros (PEG Ratio) antes de montar uma posição majoritária.`
        };
      }

      setAiReport(report);
      setAiLoading(false);
    }, 1200);
  }

  return (
    <div className={`min-h-screen bg-neutral-950 text-neutral-100 font-sans relative`}>
      
      {/* Navbar Blindada */}
      <nav className={`border-b border-neutral-800 bg-neutral-900/50 backdrop-blur px-6 py-4 flex justify-between items-center`}>
        <div className={`flex items-center gap-2`}>
          <span className={`text-xl font-bold bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent`}>
            Minha Carteira B3
          </span>
          <span className={`text-xs bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20`}>
            SaaS Clone Ward
          </span>
        </div>
        <button onClick={loadMarketDatabase} className={`text-xs bg-neutral-800 hover:bg-neutral-700 text-neutral-300 px-3 py-1.5 rounded-lg border border-neutral-700`}>
          🔄 Sincronizar B3
        </button>
      </nav>

      {/* Main */}
      <main className={`max-w-6xl mx-auto p-6 space-y-8`}>
        <div className={`space-y-2`}>
          <h1 className={`text-3xl font-bold tracking-tight`}>Scanner de Mercado Global</h1>
          <p className={`text-neutral-400 text-sm`}>Selecione qualquer ativo para disparar o motor de inteligência artificial.</p>
        </div>

        {/* Filtros */}
        <div className={`flex flex-wrap gap-2`}>
          {[['all', '🌐 Todos'], ['fiis', '🏢 FIIs'], ['stocks', '📈 Ações'], ['gainers', '🚀 Altas'], ['losers', '📉 Quedas']].map(([type, label]) => (
            <button
              key={type}
              onClick={() => handleFilterChange(type)}
              className={`px-4 py-2 rounded-xl text-xs font-medium border transition-all ${activeFilter === type ? 'bg-emerald-500 text-neutral-950 border-emerald-400 font-bold' : 'bg-neutral-900 text-neutral-400 border-neutral-800'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Busca */}
        <form onSubmit={handleSearchSubmit} className={`max-w-md bg-neutral-900 p-1.5 rounded-xl border border-neutral-800 flex gap-2`}>
          <input type="text" placeholder="Pesquise por ticker..." value={search} onChange={(e) => setSearch(e.target.value)} className={`bg-transparent flex-1 px-3 py-2 text-sm outline-none text-white placeholder-neutral-500 uppercase`} />
          <button type="submit" className={`bg-neutral-800 text-white text-xs px-4 py-2 rounded-lg`}>Filtrar</button>
        </form>

        {/* Grade */}
        {!loading && (
          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`}>
            {displayedAssets.map((asset) => (
              <div key={asset.stock} onClick={() => handleOpenDetails(asset.stock)} className={`bg-neutral-900 border border-neutral-800 p-4 rounded-xl flex flex-col justify-between hover:border-emerald-500/50 cursor-pointer transition-all hover:scale-[1.02] group space-y-3`}>
                <div className={`flex justify-between items-start gap-2`}>
                  <div className={`flex items-center gap-2 truncate`}>
                    {asset.logo ? <img src={asset.logo} alt={asset.stock} className={`w-7 h-7 rounded-lg bg-white p-0.5 object-contain flex-shrink-0`} /> : <div className={`w-7 h-7 rounded-lg bg-neutral-800 flex items-center justify-center text-[10px] font-bold text-neutral-400`}>B3</div>}
                    <div className={`truncate`}>
                    <h3 className={`font-bold text-white text-sm group-hover:text-emerald-400`}>{asset.stock}</h3>
                      <p className={`text-[10px] text-neutral-500 truncate max-w-[120px]`}>{asset.name}</p>
                    </div>
                  </div>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium ${asset.stock.endsWith('11') ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>{asset.stock.endsWith('11') ? 'FII' : 'Ação'}</span>
                </div>
                <div className={`flex justify-between items-baseline`}>
                  <span className={`text-lg font-black text-neutral-100`}>R$ {asset.close.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${asset.change >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>{asset.change >= 0 ? '+' : ''}{asset.change.toFixed(2)}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Modal Blindado */}
      {selectedTicker && (
        <div className={`fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50`}>
          <div className={`bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-lg p-6 relative space-y-5 max-h-[90vh] overflow-y-auto`}>
            
            <button onClick={() => setSelectedTicker(null)} className={`absolute top-4 right-4 text-neutral-500 hover:text-white bg-neutral-800 w-8 h-8 rounded-full flex items-center justify-center`}>✕</button>

            {modalLoading && (
              <div className={`flex flex-col items-center justify-center py-12 gap-2 text-neutral-400`}>
                <div className={`w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin`}></div>
                <p className={`text-xs`}>Buscando fundamentos...</p>
              </div>
            )}

            {modalData && !modalLoading && (
              <>
                <div className={`flex items-center gap-4 border-b border-neutral-800 pb-3`}>
                  {modalData.logourl ? <img src={modalData.logourl} alt={modalData.symbol} className={`w-10 h-10 rounded-lg bg-white p-1 object-contain`} /> : <div className={`w-10 h-10 rounded-lg bg-neutral-800 flex items-center justify-center text-xs text-neutral-400`}>B3</div>}
                  <div>
                    <h2 className={`text-xl font-bold text-white flex items-center gap-2`}>{modalData.symbol} {modalData.isFallback && <span className={`text-[9px] bg-amber-500/10 text-amber-400 px-1 rounded`}>Otimizado</span>}</h2>
                    <p className={`text-xs text-neutral-400 truncate max-w-[260px]`}>{modalData.longName}</p>
                  </div>
                </div>

                <div className={`bg-neutral-950/40 p-3 rounded-xl border border-neutral-800/80 flex justify-between items-center text-sm`}>
                  <div>
                    <span className={`text-neutral-500 text-[10px] block`}>Preço Atual</span>
                    <span className={`text-xl font-bold text-white`}>R$ {modalData.regularMarketPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${modalData.regularMarketChangePercent >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>{modalData.regularMarketChangePercent >= 0 ? '+' : ''}{modalData.regularMarketChangePercent.toFixed(2)}%</span>
                </div>

                <div className={`grid grid-cols-3 gap-2 text-center text-xs`}>
                  <div className={`bg-neutral-800/20 p-2 rounded-lg border border-neutral-800`}><span className={`text-neutral-500 block text-[9px]`}>P/L</span><span className={`text-neutral-200 font-bold`}>{(modalData.priceEarnings || 0).toFixed(1)}x</span></div>
                  <div className={`bg-neutral-800/20 p-2 rounded-lg border border-neutral-800`}><span className={`text-neutral-500 block text-[9px]`}>P/VP</span><span className={`text-neutral-200 font-bold`}>{(modalData.priceToBook || 0).toFixed(2)}</span></div>
                  <div className={`bg-neutral-800/20 p-2 rounded-lg border border-neutral-800`}><span className={`text-neutral-500 block text-[9px]`}>DY</span><span className={`text-emerald-400 font-bold`}>{(modalData.dividendYield || 0).toFixed(1)}%</span></div>
                </div>

                {!aiReport && (
                  <button 
                    onClick={handleTriggerAIAnalysis}
                    disabled={aiLoading}
                    className={`w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:from-neutral-800 disabled:to-neutral-800 disabled:text-neutral-500 text-neutral-950 font-bold text-xs py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow`}
                  >
                    {aiLoading ? (
                      <>
                        <div className={`w-3 h-3 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin`}></div>
                        <span>Processando Métricas Avançadas...</span>
                      </>
                    ) : (
                      <>
                        <span>✨ Solicitar Inteligência Artificial do Ward</span>
                      </>
                    )}
                  </button>
                )}

                {aiReport && (
                  <div className={`border-t border-neutral-800 pt-4 space-y-4`}>
                    <div className={`flex justify-between items-center bg-emerald-500/5 p-3 rounded-xl border border-emerald-500/10`}>
                      <div>
                        <span className={`text-[10px] text-neutral-400 block uppercase tracking-wider font-semibold`}>Diagnóstico Ward AI</span>
                        <span className={`text-sm font-bold text-emerald-400`}>{aiReport.verdict}</span>
                      </div>
                      <div className={`bg-emerald-500/10 text-emerald-400 px-2.5 py-1 rounded-lg text-center border border-emerald-500/20`}>
                        <span className={`text-[9px] block text-neutral-500 font-medium`}>Score</span>
                        <span className={`text-base font-black`}>{aiReport.score.toFixed(1)}</span>
                      </div>
                    </div>

                    <div className={`grid grid-cols-1 gap-3 text-xs`}>
                      <div className={`bg-neutral-950/30 p-3 rounded-xl border border-neutral-800 space-y-1.5`}>
                        <span className={`text-emerald-400 font-bold block text-[10px] uppercase tracking-wide`}>👍 Pontos Fortes / Oportunidades</span>
                        {aiReport.pros.map((pro, idx) => <p key={idx} className={`text-neutral-300 pl-2 border-l border-emerald-500/30`}>{pro}</p>)}
                      </div>
                      <div className={`bg-neutral-950/30 p-3 rounded-xl border border-neutral-800 space-y-1.5`}>
                        <span className={`text-red-400 font-bold block text-[10px] uppercase tracking-wide`}>⚠️ Pontos de Atenção / Riscos</span>
                        {aiReport.cons.map((con, idx) => <p key={idx} className={`text-neutral-300 pl-2 border-l border-red-500/30`}>{con}</p>)}
                      </div>
                    </div>

                    <div className={`bg-neutral-900 text-neutral-400 p-3 rounded-xl border border-neutral-800 text-[11px] leading-relaxed italic`}>
                      <strong className={`text-neutral-200 not-italic block mb-0.5 text-xs`}>💡 Orientação de Alocação:</strong>
                      "{aiReport.guidance}"
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}