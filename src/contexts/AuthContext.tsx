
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
import type { Person } from '@/types/person'; // Import Person
import OnboardingWizard from "@/components/auth/OnboardingWizard";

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
  slackTeamId?: string | null; // Add slackTeamId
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
  refreshUserProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserType | null>(null);
  const [loading, setLoading] = useState(true); // Start with loading true
  const router = useRouter();
  const pathname = usePathname();

  const refreshUserProfile = async () => {
    if (firebaseUser) {
        const updatedProfile = await getUserProfile(firebaseUser.uid);
        setUser(updatedProfile as AppUser);
    }
  };

  useEffect(() => {
    const unsubscribe = FonAuthStateChanged(async (fbUser) => {
      // On any auth change, reset state and set loading to true. This prevents using stale data.
      setUser(null);
      setFirebaseUser(fbUser);
      setLoading(true);

      if (fbUser) {
        try {
          let profile = await getUserProfile(fbUser.uid);

          // If profile doesn't exist, it's a new sign-up.
          // Create it, then fetch it again to ensure we have server-generated fields.
          if (!profile) {
            console.log("No profile found for new user, creating one...");
            await createUserProfile(fbUser, { 
              name: fbUser.displayName, 
              email: fbUser.email, 
              avatarUrl: fbUser.photoURL,
              workspace: { name: `${fbUser.displayName || fbUser.email?.split('@')[0]}'s Workspace` },
              onboardingCompleted: false,
            });
            // CRITICAL: Re-fetch the profile after creation.
            profile = await getUserProfile(fbUser.uid);
            console.log("Profile created and re-fetched.");
          }

          if (profile) {
            setUser(profile as AppUser);
            const isAuthPage = pathname === '/login' || pathname === '/signup' || pathname === '/';
            if (profile.onboardingCompleted && isAuthPage) {
              router.push('/chat');
            }
          } else {
            // This case should ideally not be reached after the fix.
            // It's a safeguard.
            console.error("Failed to load user profile even after creation attempt.");
            await Flogout(); // Log out to prevent being stuck.
          }
        } catch (error) {
          console.error("Error during authentication process:", error);
          setUser(null);
          await Flogout(); // Log out on error
        } finally {
          // Only set loading to false AFTER all profile operations are complete.
          setLoading(false);
        }
      } else {
        // No user is authenticated, finish loading.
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
      // The onAuthStateChanged listener will handle the rest.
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
      // The onAuthStateChanged listener will handle the rest.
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
      // The onAuthStateChanged listener will handle the rest.
    } catch (error) {
      console.error("Google login error:", error);
      setLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await Flogout();
      setUser(null);
      setFirebaseUser(null);
      router.push('/');
    } catch (error) {
      console.error("Logout error:", error);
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
      await refreshUserProfile();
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
      // Update state immediately for a responsive feel
      setUser(prevUser => prevUser ? { ...prevUser, onboardingCompleted: true } : null);
      // Then update the backend
      await updateUserProfile({ onboardingCompleted: true }, true); // avoid global loader
    } catch (error) {
      console.error("Error completing onboarding:", error);
      // Revert state on error
      setUser(prevUser => prevUser ? { ...prevUser, onboardingCompleted: false } : null);
    }
  };


  return (
    <AuthContext.Provider value={{ user, firebaseUser, loading, login, signup, logout, loginWithGoogle, updateUserProfile, completeOnboarding, refreshUserProfile }}>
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
