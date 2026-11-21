# Quant Prop Trading Simulator & Overfitting Engine (v2.0)

> **Ecossistema Web Quantitativo de Alta Fidelidade para Simulação de Contas Financiadas (Prop Trading), Testes de Permutação de Monte Carlo e Análise de Estabilidade de Parâmetros contra Overfitting.**

---

## 🏛️ Visão Geral

Este projeto transforma um motor quantitativo de terminal em uma **aplicação web completa de padrão institucional**, desenvolvida com **FastAPI (Python)** e **React 18 + Vite + Tailwind CSS + Recharts**, combinando alto rigor estatístico com direção de arte de fintech de ponta (estilo Bloomberg / Linear Pro / QuantConnect).

### 🎯 Principais Diferenciais Quantitativos
- **Motor de Barreiras Absorventes**: Simula a trajetória diária do trader considerando regras estritas de mesas (Trailing Drawdown Intraday Peak, EOD ou Estático, Daily Loss Limits e Trailing Lock).
- **Teste de Permutação de Aronson (Detrended MCP)**: Avalia a significância estatística do retorno médio contra a hipótese nula de ruído aleatório ($p < 0.01$ ou $p < 0.05$).
- **Suite de Reamostragem cTrader (4 Métodos)**: Comparativo de *Reshuffle*, *Bootstrap*, *Block Bootstrap* e *Stationary Bootstrap*.
- **Fluxo de Caixa Real Cronológico (JJ Simon Framework)**: Simulação histórica de ciclo de vida completo (Custos de Inscrição, Ativação PA, Violações, Aprovações, Saques e *Spend Multiplier*).
- **Matriz de De-Risk da Fase Financiada**: Dimensionamento de lote (100%, 75%, 50%) para maximizar a sobrevivência e o número de saques antes de atingir o rebaixamento.
- **Analisador de Estabilidade de Parâmetros (Anti-Overfitting)**: Leitura de pastas de otimização do cTrader (`cbotset` + `events.json`) para distinguir **platôs estáveis e robustos** de **picos isolados e frágeis (curve-fitting)**.
- **Estúdio Visual de Regras**: Criador e editor de regras de mesas (Apex, E8, Topstep, Lucid) com compilação e exportação JSON em tempo real.
- **Dossier Institucional & Exportação PDF**: Relatório formal executivo formatado para portfólio profissional de CV e apresentação a investidores.

---

## 🚀 Como Executar (Inicialização em 1 Clique)

### Opção 1: Via Windows Batch File
Dê um duplo clique no ficheiro:
```bash
run.bat
```

### Opção 2: Via Terminal Python
```bash
python launch.py
```

O script inicia o backend FastAPI na porta `8000`, compila o frontend caso necessário e abre automaticamente o navegador em:
👉 **`http://localhost:8000`**

*(Para desenvolvimento com Hot-Reload: execute `python -m uvicorn backend.main:app --reload` no backend e `npm run dev` na pasta `frontend/`).*

---

## 🎨 Sistema Visual & Dual-Theme
A plataforma conta com alternância instantânea entre dois sistemas de design através do botão na parte inferior da barra lateral (Sidebar):
1. **Dark Quant Terminal (Padrão)**: Fundo ultra-escuro (`#070A11` a `#0D111D`), cards translúcidos com *glassmorphism*, bordas sutis e acentos em esmeralda neon (`#10B981`), carmesim (`#F43F5E`) e ciano elétrico (`#06B6D4`).
2. **Smooth Corporate Dashboard**: Estética suave inspirada em painéis executivos com tons pastéis, alto contraste para apresentações formais e sombras volumétricas limpas.

---

## 📂 Estrutura Arquitetural do Projeto

```
Simulador de Contas Prop Trading/
├── backend/                               # Servidor FastAPI & Motores Quantitativos
│   ├── engine/
│   │   ├── data_loader.py                 # Ingestão de trades (.xlsx/.csv), normalização cambial e blocos diários
│   │   ├── statistics.py                  # Microestrutura (Win Rate, Sharpe, t-score, Drawdown Ernie Chan)
│   │   ├── monte_carlo.py                 # Aronson MCP, Suite cTrader e Barreiras Absorventes
│   │   ├── cashflow.py                    # Linha do tempo cronológica, De-Risk e Calculadora JJ Simon
│   │   ├── stability.py                   # Parser cTrader (cbotset/events.json), sensibilidade e platôs
│   │   └── rules_manager.py               # Leitura e escrita de regras contratuais em JSON
│   └── main.py                            # API REST & Servidor de Arquivos Estáticos
│
├── frontend/                              # Aplicação Web React (Vite + Tailwind + Recharts)
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/                    # Sidebar com Dual Theme Toggle e Header de Status
│   │   │   ├── simulator/                 # Controles, Vereditos, KPIs, Equity Curve, Fan Chart, Aronson, Cashflow
│   │   │   ├── stability/                 # Controles, Robustness Verdict, Sensibilidade, Heatmap 2D, Leaderboard
│   │   │   ├── rules/                     # Estúdio Visual de Regras de Prop Trading
│   │   │   └── report/                    # Dossier Executivo Institucional pronto para PDF/Print
│   │   ├── context/ThemeContext.jsx       # Gestor de tema (Dark Quant / Corporate)
│   │   ├── services/api.js                # Comunicação assíncrona com os endpoints do backend
│   │   └── App.jsx                        # Orquestrador central e navegação multi-módulo
│   └── dist/                              # Build otimizado para produção servido pelo FastAPI
│
├── rules/                                 # Definições JSON de mesas proprietárias (Apex, E8, Lucid, etc.)
├── trades/                                # Históricos de ordens de teste (.xlsx e .csv)
├── ORB15M_..._Optimization_Run/           # Pasta com 165 passes de otimização do cTrader para teste de platôs
├── launch.py                              # Inicializador unificado Python
├── run.bat                                # Executável de 1 clique para Windows
└── README.md
```

---

## 📊 Módulos da Aplicação

### 1. Simulador de Avaliação & Funded
- **Upload Híbrido**: Carregamento instantâneo de ficheiros existentes ou drag & drop de novas planilhas `.xlsx` ou arquivos `.csv`.
- **Vereditos Executivos**:
  - `EVAL CRUSHER`: Avalia se o modelo atinge $\ge 25\%$ de aprovação, EV positivo e $\ge 4.0$ balas de segurança no buffer.
  - `FUNDED SURVIVOR`: Avalia a significância estatística ($p < 0.05$), integridade contra a perda diária e *Spend Multiplier* $\ge 2.0x$.
- **Gráficos Interativos**:
  - *Curva de Capital Histórica & Drawdown Subaquático*: Highwatermark dinâmico e estagnação em rebaixamento.
  - *Cone de Probabilidade de Monte Carlo (Fan Chart)*: Percentis 5th, 25th, 50th (Mediana), 75th e 95th com linhas contratuais de Target e Floor.
  - *Teste de Aronson*: Histograma de retornos permutados desassociados de tendência contra a média real.
  - *Suite de Reamostragem cTrader*: 4 formulações de reamostragem estatística.
  - *Fluxo de Caixa Real*: Evolução do capital líquido real descontando taxas de inscrição, ativação e somando saques.
  - *Matriz de De-Risk*: 100%, 75% e 50% de posicionamento.
  - *Calculadora de Esteira JJ Simon*: Planejamento de contas paralelas e orçamento para atingir metas como \$5.000/mês ou \$10.000/mês.

### 2. Analisador de Estabilidade & Anti-Overfitting
- Lê passes do cTrader (`parameters.cbotset` e `events.json`).
- Gráficos de sensibilidade e detecção de **Platô Estável (Robusto)** vs **Pico Isolado (Overfitting)**.
- Heatmap 2D interativo correlacionando os 2 parâmetros mais variáveis contra a taxa de aprovação de Monte Carlo.
- Leaderboard completo de passes com ranking e inspeção detalhada de parâmetros.

### 3. Estúdio de Regras de Prop
- Configuração de taxas de inscrição, ativação, buffers, metas, trailing modes (`intraday_peak`, `eod`, `static`), limites diários e regras de consistência.
- Pré-visualização do JSON em tempo real e salvamento direto na pasta `rules/`.

### 4. Dossier Institucional (Exportação PDF)
- Layout formatado em padrão A4 de banco de investimento / hedge fund.
- Um clique em **Exportar Relatório Institucional (PDF)** gera o PDF limpo e profissional sem elementos de navegação da interface.
