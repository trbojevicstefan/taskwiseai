
// src/contexts/AuthContext.tsx
"use client";

import type { User as FirebaseUserType } from "firebase/auth";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  FloginWithEmail,
  FsignUpWithEmail,
  Flogout,
  FloginWithGoogle,
  FonAuthStateChanged,
  getUserProfile,
  createUserProfile,
  FupdateUserProfile, // Import the update function
  FupdateFirebaseAuthProfile, // Import the new specific function
} from '@/lib/firebase/auth';
import OnboardingWizard from "@/components/auth/OnboardingWizard";
import type { Person } from '@/types/person'; // Import Person

export interface Workspace {
  name: string;
}

// Combine AppUser with Person to include all fields
export interface AppUser extends Person {
  plan?: string;
  orgId?: string;
  tz?: string;
  firefliesWebhookToken?: string | null;
  workspace?: Workspace;
  onboardingCompleted?: boolean;
}


interface AuthContextType {
  user: AppUser | null;
  firebaseUser: FirebaseUserType | null;
  loading: boolean;
  login: (email?: string, password?: string) => Promise<void>;
  signup: (email?: string, password?: string, displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  updateUserProfile: (data: Partial<Omit<AppUser, 'id' | 'uid' | 'email' | 'createdAt' | 'plan' | 'orgId' | 'tz' | 'firefliesWebhookToken'>>, avoidGlobalLoading?: boolean) => Promise<void>;
  completeOnboarding: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserType | null>(null);
  const [loading, setLoading] = useState(true); // Start with loading true
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // FonAuthStateChanged now safely handles uninitialized Firebase
    const unsubscribe = FonAuthStateChanged(async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        setLoading(true);
        try {
          let profile = await getUserProfile(fbUser.uid);
          if (!profile) {
            await createUserProfile(fbUser, { 
              name: fbUser.displayName, 
              email: fbUser.email, 
              avatarUrl: fbUser.photoURL,
              workspace: { name: `${fbUser.displayName || fbUser.email?.split('@')[0]}'s Workspace` },
              onboardingCompleted: false, // New user default
            });
            profile = await getUserProfile(fbUser.uid);
          } else if (profile.onboardingCompleted === undefined) {
            // Backfill missing fields for existing users
            const updates: Partial<AppUser> = {};
            if (!profile.workspace) {
              updates.workspace = { name: `${profile.name}'s Workspace` };
            }
            if (profile.onboardingCompleted === undefined) {
              updates.onboardingCompleted = true; // Assume existing users are onboarded
            }
            await FupdateUserProfile(fbUser.uid, updates);
            profile = { ...profile, ...updates }; // Update local profile object
          }

          setUser(profile as AppUser);
          const isAuthPage = pathname === '/login' || pathname === '/signup';

          if (profile) {
              if (profile.onboardingCompleted && isAuthPage) {
                  router.push('/chat');
              } else if (!profile.onboardingCompleted) {
                  // This is the fix: redirect to the app to trigger onboarding
                  router.push('/chat');
              }
          }


        } catch (error) {
          console.error("Error fetching/creating user profile in AuthContext:", error);
          setUser(null);
        } finally {
          setLoading(false);
        }
      } else {
        setUser(null);
        const authPaths = ['/login', '/signup', '/'];
        // If user is not logged in and not on a public path, redirect to login
        if (!authPaths.includes(pathname)) {
            router.push('/login');
        }
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [router, pathname]);


  const login = async (email?: string, password?: string) => {
    if (!email || !password) throw new Error("Email and password are required.");
    setLoading(true);
    try {
      await FloginWithEmail(email, password);
    } catch (error) {
      console.error("Login error:", error);
      setLoading(false);
      throw error;
    }
  };

  const signup = async (email?: string, password?: string, displayName?: string) => {
    if (!email || !password) throw new Error("Email and password are required.");
    setLoading(true);
    try {
      await FsignUpWithEmail(email, password, displayName);
    } catch (error) {
      console.error("Signup error:", error);
      setLoading(false);
      throw error;
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      await FloginWithGoogle();
    } catch (error) {
      console.error("Google login error:", error);
      setLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await Flogout();
      router.push('/');
    } catch (error) {
      console.error("Logout error:", error);
      setLoading(false); 
    }
  };

  const updateUserProfile = async (data: Partial<Omit<AppUser, 'id' | 'uid' | 'email'>>, avoidGlobalLoading = false) => {
    if (!firebaseUser) throw new Error("No user is currently signed in.");
    if (!avoidGlobalLoading) {
      setLoading(true);
    }
    try {
      // 1. Update Firestore document
      await FupdateUserProfile(firebaseUser.uid, data);

      // 2. Update Firebase Auth profile if name or photoURL are present
      const authUpdateData: { displayName?: string | null; photoURL?: string | null } = {};
      if (data.name !== undefined) {
        authUpdateData.displayName = data.name;
      }
      if (data.avatarUrl !== undefined) {
        authUpdateData.photoURL = data.avatarUrl;
      }
      
      if (Object.keys(authUpdateData).length > 0) {
        await FupdateFirebaseAuthProfile(firebaseUser, authUpdateData);
      }
      
      // 3. Fetch the latest profile from Firestore to update local state
      const updatedProfile = await getUserProfile(firebaseUser.uid);
      setUser(updatedProfile as AppUser);
    } catch (error) {
      console.error("Error updating user profile:", error);
      throw error;
    } finally {
      if (!avoidGlobalLoading) {
        setLoading(false);
      }
    }
  };

  const completeOnboarding = async () => {
    if (!user) return;
    try {
      await updateUserProfile({ onboardingCompleted: true });
       setUser(prevUser => prevUser ? { ...prevUser, onboardingCompleted: true } : null);
    } catch (error) {
      console.error("Error completing onboarding:", error);
      // Handle error appropriately, maybe show a toast
    }
  };


  return (
    <AuthContext.Provider value={{ user, firebaseUser, loading, login, signup, logout, loginWithGoogle, updateUserProfile, completeOnboarding }}>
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
