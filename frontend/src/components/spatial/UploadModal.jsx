import React, { useRef, useState } from 'react';
import { Upload, X, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';

export default function UploadModal({
  isOpen,
  onClose,
  onUploadFile,
  tradeFiles = [],
  selectedFile = '',
  onSelectFile,
}) {
  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = async (file) => {
    setUploading(true);
    setStatusMessage('Carregando ficheiro e processando normalização...');
    try {
      await onUploadFile(file);
      setStatusMessage('Ficheiro carregado com sucesso!');
      setTimeout(() => {
        onClose();
        setStatusMessage('');
      }, 1000);
    } catch (err) {
      setStatusMessage(`Erro: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="glass-panel w-full max-w-lg rounded-3xl p-6 relative shadow-2xl border border-white/20 animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Carregar Histórico de Trades</h3>
              <p className="text-xs text-white/50">Planilhas do cTrader, MT4, MT5 ou CSV (.xlsx / .csv)</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drag & Drop Area */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-5 p-8 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            dragOver
              ? 'border-emerald-400 bg-emerald-500/10'
              : 'border-white/20 hover:border-white/40 hover:bg-white/5'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-white mb-3">
            <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
          </div>
          <div className="text-sm font-semibold text-white">
            {uploading ? 'A enviar...' : 'Clique ou arraste um ficheiro aqui'}
          </div>
          <div className="text-xs text-white/40 mt-1">
            Formatos suportados: .xlsx, .xls, .csv
          </div>
        </div>

        {/* Status Message */}
        {statusMessage && (
          <div className="mt-3 text-xs font-mono text-center text-amber-300">
            {statusMessage}
          </div>
        )}

        {/* Existing Files Quick Selector */}
        <div className="mt-5 pt-4 border-t border-white/10">
          <div className="text-xs font-semibold text-white/70 mb-2">
            Ou selecione um ficheiro já disponível:
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
            {tradeFiles.map((f) => (
              <button
                key={f.filename}
                onClick={() => {
                  onSelectFile(f.filename);
                  onClose();
                }}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-mono flex items-center justify-between transition-colors ${
                  selectedFile === f.filename
                    ? 'bg-white/20 text-white border border-white/30'
                    : 'bg-black/30 hover:bg-white/10 text-white/70'
                }`}
              >
                <span className="truncate">{f.filename}</span>
                <span className="text-[10px] text-white/40 shrink-0 ml-2">{f.size_kb} KB</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

