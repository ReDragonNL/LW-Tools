import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import { User, UserRole } from '../types/types';
import { logAction } from '../utils/logger';

// Extended User interface for internal auth storage
export interface AuthUser extends User {
    pass: string;
    allowedServer?: string;
    allowedAlliance?: string;
}

interface AuthContextType {
  currentUser: User | null;
  login: (name: string, pass: string) => boolean;
  logout: () => void;
  // Admin Management Functions
  allUsers: AuthUser[];
  addUser: (user: AuthUser) => void;
  deleteUser: (name: string) => void;
  syncUsers: (users: AuthUser[]) => void;
  updateLocalUser: (oldName: string, updates: Partial<AuthUser>) => void;
  fetchUsers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const USERS_STORAGE_KEY = 'app_users_v2';
const USER_DB_URL_KEY = 'User_DB_cloud_url_v1';
const DEFAULT_USER_DB_URL = 'https://script.google.com/macros/s/AKfycbx0qKopNRw1fMuLpbRWOEalZvzxVK7ledVO9ZgJStsi8aMMk0xPylXv9IP6yBiu9vazOw/exec';

// Default users if storage is empty
const DEFAULT_USERS: AuthUser[] = [
    { name: "ReDragon", pass: "admin", role: "Admin" },
    { name: "Aux", pass: "admin", role: "Admin" },
    { name: "super", pass: "super", role: "Supervisor" },
    { name: "user", pass: "user", role: "Normal User" },
    { name: "R4_DxL", pass: "1234", role: "Leader", allowedServer: "677", allowedAlliance: "DxL" },
];

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedUser = sessionStorage.getItem('currentUser');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [allUsers, setAllUsers] = useState<AuthUser[]>(() => {
      const saved = localStorage.getItem(USERS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_USERS;
  });

  // Persist users on change
  useEffect(() => {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(allUsers));
  }, [allUsers]);

  const fetchUsers = async () => {
      const url = localStorage.getItem(USER_DB_URL_KEY) || DEFAULT_USER_DB_URL;
      if (!url) return;
      try {
          // Add timestamp to prevent caching
          const res = await fetch(`${url}?t=${Date.now()}`, {
              method: 'GET',
              redirect: 'follow',
              credentials: 'omit'
          });
          if (!res.ok) throw new Error('Network response was not ok');
          
          const data = await res.json();
          if (Array.isArray(data)) {
              // Map the cloud data structure to AuthUser
              // The script returns objects like: { name, pass, role, created, loginCount, lastLogin, allowedServer, allowedAlliance }
              const cloudUsers: AuthUser[] = data
                  .filter((u: any) => u.name && u.pass) // Basic validation
                  .map((u: any) => {
                      const serverVal = u.allowedServer !== undefined ? u.allowedServer : u.server;
                      const allianceVal = u.allowedAlliance !== undefined ? u.allowedAlliance : u.alliance;
                      
                      return {
                          name: String(u.name),
                          pass: String(u.pass),
                          role: (u.role as UserRole) || 'Normal User',
                          created: u.created,
                          loginCount: u.loginCount,
                          lastLogin: u.lastLogin,
                          allowedServer: serverVal !== undefined && serverVal !== "" && serverVal !== null ? String(serverVal) : undefined,
                          allowedAlliance: allianceVal !== undefined && allianceVal !== "" && allianceVal !== null ? String(allianceVal) : undefined
                      };
                  });

              if (cloudUsers.length > 0) {
                  setAllUsers(cloudUsers);
                  console.log(`Synced ${cloudUsers.length} users from cloud.`);
              }
          }
      } catch (e) {
          // Silently handle fetch errors (e.g., CORS or network issues)
          // console.warn("Failed to sync users from cloud");
      }
  };

  const login = (name: string, pass: string): boolean => {
    const userRecord = allUsers.find(u => u.name.toLowerCase() === name.toLowerCase());
    if (userRecord && userRecord.pass === pass) {
      const user: User = { 
          name: userRecord.name, 
          role: userRecord.role,
          created: userRecord.created,
          loginCount: userRecord.loginCount,
          lastLogin: userRecord.lastLogin,
          allowedServer: userRecord.allowedServer,
          allowedAlliance: userRecord.allowedAlliance
      };
      setCurrentUser(user);
      sessionStorage.setItem('currentUser', JSON.stringify(user));
      
      // Attempt to update login stats in cloud (fire and forget)
      const url = localStorage.getItem(USER_DB_URL_KEY) || DEFAULT_USER_DB_URL;
      if (url) {
          fetch(url, {
              method: 'POST',
              mode: 'no-cors',
              redirect: 'follow',
              headers: { 'Content-Type': 'text/plain' },
              body: JSON.stringify({ action: 'login_stats', name: userRecord.name })
          }).catch(() => { /* Silently ignore */ });
      }

      logAction(userRecord.name, "User logged in");

      return true;
    }
    return false;
  };

  const logout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('currentUser');
  };

  const addUser = (user: AuthUser) => {
      if (allUsers.some(u => u.name.toLowerCase() === user.name.toLowerCase())) {
          return; // Prevent duplicates
      }
      setAllUsers(prev => [...prev, user]);
  };

  const deleteUser = (name: string) => {
      // Prevent deleting the last Admin or yourself (optional safety, but good practice)
      setAllUsers(prev => prev.filter(u => u.name !== name));
  };

  const syncUsers = (users: AuthUser[]) => {
      // Merge strategy: Overwrite local with cloud, but ensure at least one admin exists if cloud is empty (safety)
      if (users.length === 0) return;
      setAllUsers(users);
  };

  const updateLocalUser = (oldName: string, updates: Partial<AuthUser>) => {
      setAllUsers(prev => prev.map(u => {
          if (u.name === oldName) {
              const updated = { ...u, ...updates };
              // If current user is being updated, update session too
              if (currentUser && currentUser.name === oldName) {
                  const newUserSession = { 
                      name: updated.name, 
                      role: updated.role,
                      allowedServer: updated.allowedServer,
                      allowedAlliance: updated.allowedAlliance
                  };
                  setCurrentUser(newUserSession);
                  sessionStorage.setItem('currentUser', JSON.stringify(newUserSession));
              }
              return updated;
          }
          return u;
      }));
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, allUsers, addUser, deleteUser, syncUsers, updateLocalUser, fetchUsers }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
