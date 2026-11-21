import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, RotateCcw, Check, User, Camera, Shield } from 'lucide-react';
import { useUserProfile } from '../../context/UserProfileContext';

const PRESET_AVATARS = [
  { id: 'trader1', label: 'Quant', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80' },
  { id: 'trader2', label: 'Analyst', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80' },
  { id: 'trader3', label: 'Executive', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=120&q=80' },
  { id: 'trader4', label: 'Pro', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80' },
];

export default function ProfileEditModal() {
  const { profile, updateProfile, resetProfile, isEditModalOpen, setIsEditModalOpen } = useUserProfile();

  const [displayName, setDisplayName] = useState(profile.displayName || 'Code XR');
  const [roleTitle, setRoleTitle] = useState(profile.roleTitle || 'Institutional Prop Trader');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });
  const fileInputRef = useRef(null);

  // Sync state whenever modal opens or profile changes
  useEffect(() => {
    if (isEditModalOpen) {
      setDisplayName(profile.displayName || 'Code XR');
      setRoleTitle(profile.roleTitle || 'Institutional Prop Trader');
      setAvatarUrl(profile.avatarUrl || '');
      setStatusMessage({ text: '', type: '' });
    }
  }, [isEditModalOpen, profile]);

  if (!isEditModalOpen) return null;

  const getInitials = (name) => {
    if (!name) return 'XR';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ text: 'Por favor, selecione uma imagem válida (PNG ou JPG).', type: 'error' });
      return;
    }

    // Guard against huge images (> 2MB) that could exceed localStorage quota
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage({ text: 'A imagem deve ter no máximo 2MB para salvar no perfil.', type: 'error' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const result = loadEvent.target?.result;
      if (typeof result === 'string') {
        setAvatarUrl(result);
        setStatusMessage({ text: 'Imagem carregada com sucesso!', type: 'success' });
      }
    };
    reader.onerror = () => {
      setStatusMessage({ text: 'Erro ao processar imagem.', type: 'error' });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    const success = updateProfile({
      displayName,
      roleTitle,
      avatarUrl,
    });

    if (success) {
      setIsEditModalOpen(false);
    } else {
      setStatusMessage({
        text: 'Não foi possível salvar o perfil. Pode ter excedido o limite de armazenamento local.',
        type: 'error',
      });
    }
  };

  const handleReset = () => {
    const def = resetProfile();
    setDisplayName(def.displayName);
    setRoleTitle(def.roleTitle);
    setAvatarUrl(def.avatarUrl);
    setStatusMessage({ text: 'Perfil restaurado para o padrão institucional.', type: 'success' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="glass-card w-full max-w-lg rounded-3xl border border-white/20 p-6 shadow-2xl relative flex flex-col space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">Editar Perfil do Trader</h3>
              <p className="text-xs text-white/50">Personalize seu nome de exibição, cargo e foto de perfil.</p>
            </div>
          </div>
          <button
            onClick={() => setIsEditModalOpen(false)}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/70 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Alert */}
        {statusMessage.text && (
          <div
            className={`p-3 rounded-xl text-xs font-mono flex items-center space-x-2 ${
              statusMessage.type === 'error'
                ? 'bg-rose-500/20 border border-rose-500/30 text-rose-300'
                : 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-300'
            }`}
          >
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Avatar Section */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start space-y-4 sm:space-y-0 sm:space-x-5 p-4 rounded-2xl bg-black/30 border border-white/5">
          <div className="relative group shrink-0">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-amber-500 to-emerald-400 p-[2px] shadow-lg">
              <div className="w-full h-full rounded-2xl bg-slate-900 flex items-center justify-center text-xl font-bold text-white overflow-hidden">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarUrl('')}
                  />
                ) : (
                  <span>{getInitials(displayName)}</span>
                )}
              </div>
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-md transition-all"
              title="Upload Avatar (PNG/JPG)"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="text-xs font-medium text-white">Avatar Personalizado</div>
            <p className="text-[11px] text-white/50 leading-relaxed">
              Carregue uma imagem PNG ou JPG do seu dispositivo, ou escolha um avatar predefinido abaixo.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 justify-center sm:justify-start">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center space-x-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Imagem</span>
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium transition-colors"
                >
                  Remover
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Preset Avatars */}
        <div className="space-y-2">
          <label className="text-xs font-mono text-white/60">Ou selecione um avatar rápido:</label>
          <div className="flex items-center space-x-3">
            {PRESET_AVATARS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setAvatarUrl(preset.url)}
                className={`w-10 h-10 rounded-xl overflow-hidden border-2 transition-all ${
                  avatarUrl === preset.url
                    ? 'border-amber-400 scale-105 shadow-md'
                    : 'border-white/10 hover:border-white/30 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Form Inputs */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-white/70 mb-1.5">
              Nome de Exibição (Display Name)
            </label>
            <input
              type="text"
              value={displayName}
              maxLength={100}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex: Trader Quant"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400 text-white text-sm focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-white/70 mb-1.5">
              Cargo / Especialidade (Role Title)
            </label>
            <input
              type="text"
              value={roleTitle}
              maxLength={100}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Ex: Institutional Prop Trader"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 focus:border-amber-400 text-white text-sm focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center space-x-1.5 text-xs text-white/50 hover:text-white/80 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar Padrão</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 text-xs font-medium transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl glass-button-primary text-xs font-semibold flex items-center space-x-1.5 shadow-lg"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
