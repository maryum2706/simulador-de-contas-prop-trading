import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  loadUserProfile,
  saveUserProfile,
  resetUserProfile as resetStorageProfile,
  DEFAULT_USER_PROFILE,
} from '../utils/userProfileStorage';

export const UserProfileContext = createContext({
  profile: DEFAULT_USER_PROFILE,
  updateProfile: () => false,
  resetProfile: () => DEFAULT_USER_PROFILE,
  uploadAvatar: async () => false,
  isEditModalOpen: false,
  setIsEditModalOpen: () => {},
});

export function UserProfileProvider({ children }) {
  const [profile, setProfile] = useState(() => loadUserProfile());
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Sync state if storage changes externally
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'prop_sim_user_profile') {
        setProfile(loadUserProfile());
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const updateProfile = useCallback((updates) => {
    const next = {
      ...profile,
      ...updates,
    };
    const success = saveUserProfile(next);
    if (success) {
      setProfile(loadUserProfile());
    }
    return success;
  }, [profile]);

  const resetProfile = useCallback(() => {
    const defaultProfile = resetStorageProfile();
    setProfile(defaultProfile);
    return defaultProfile;
  }, []);

  const uploadAvatar = useCallback((file) => {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(false);
        return;
      }
      if (!file.type.startsWith('image/')) {
        reject(new Error('Apenas imagens (PNG/JPG) são suportadas.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Url = e.target?.result;
        if (typeof base64Url === 'string') {
          const success = updateProfile({ avatarUrl: base64Url });
          resolve(success);
        } else {
          resolve(false);
        }
      };
      reader.onerror = () => {
        reject(new Error('Erro ao ler o ficheiro de imagem.'));
      };
      reader.readAsDataURL(file);
    });
  }, [updateProfile]);

  return (
    <UserProfileContext.Provider
      value={{
        profile,
        updateProfile,
        resetProfile,
        uploadAvatar,
        isEditModalOpen,
        setIsEditModalOpen,
      }}
    >
      {children}
    </UserProfileContext.Provider>
  );
}

export function useUserProfile() {
  const context = useContext(UserProfileContext);
  if (!context) {
    throw new Error('useUserProfile must be used within a UserProfileProvider');
  }
  return context;
}
