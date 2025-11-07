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
  FupdateUserProfile,
  FupdateFirebaseAuthProfile,
} from '@/lib/firebase/auth';
import type { Person } from '@/types/person';
import OnboardingWizard from "@/components/auth/OnboardingWizard";

export interface Workspace {
  name: string;
}

export interface AppUser extends Person {
  plan?: string;
  orgId?: string;
  tz?: string;
  firefliesWebhookToken?: string | null;
  workspace?: Workspace;
  onboardingCompleted?: boolean;
  slackTeamId?: string | null;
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
  const [loading, setLoading] = useState(true);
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
      setLoading(true);
      setFirebaseUser(fbUser);

      if (fbUser) {
        try {
          let profile = await getUserProfile(fbUser.uid);

          if (!profile) {
            console.log("No profile found for new user, creating one...");
            await createUserProfile(fbUser, {
              name: fbUser.displayName,
              email: fbUser.email,
              avatarUrl: fbUser.photoURL,
              workspace: { name: `${fbUser.displayName || fbUser.email?.split('@')[0]}'s Workspace` },
              onboardingCompleted: false,
            });
            console.log("User profile created in Firestore for", fbUser.uid);
            profile = await getUserProfile(fbUser.uid); // Re-fetch the profile
            console.log("Profile created and re-fetched.");
          }

          if (profile) {
            setUser(profile as AppUser);
            // Redirection logic is now handled in a separate effect that depends on the final state
          } else {
            console.error("Failed to load user profile even after creation attempt.");
            await Flogout();
          }
        } catch (error) {
          console.error("Error during authentication state change:", error);
          await Flogout(); // Log out on error to prevent being stuck
        } finally {
          setLoading(false); // Set loading to false after all profile operations are complete
        }
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []); // This effect runs only once on mount

  // This separate effect handles redirection based on the final, stable state of `user` and `loading`.
  useEffect(() => {
    // Do not redirect while the initial auth check is running.
    if (loading) {
      return;
    }

    const isAuthPage = pathname === '/login' || pathname === '/signup' || pathname === '/';

    if (user && isAuthPage) {
      // If user is logged in and on an auth page, redirect them away.
      // We check for onboarding status here to decide the destination.
      const destination = user.onboardingCompleted ? '/chat' : '/'; // Or a dedicated onboarding page
      router.push(destination);
    } else if (!user && !isAuthPage) {
      // If user is not logged in and not on an auth page, redirect to login.
      router.push('/login');
    }
  }, [user, loading, pathname, router]);

  const login = async (email?: string, password?: string) => {
    if (!email || !password) throw new Error("Email and password are required.");
    // Let onAuthStateChanged handle the loading state and redirection
    await FloginWithEmail(email, password);
  };

  const signup = async (email?: string, password?: string, displayName?: string) => {
    if (!email || !password) throw new Error("Email and password are required.");
    // Let onAuthStateChanged handle the loading state and redirection
    await FsignUpWithEmail(email, password, displayName);
  };

  const loginWithGoogle = async () => {
    // Let onAuthStateChanged handle the loading state and redirection
    await FloginWithGoogle();
  };

  const logout = async () => {
    try {
      await Flogout();
      setUser(null);
      setFirebaseUser(null);
      // The redirection is now handled by the useEffect hook above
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
      await FupdateUserProfile(firebaseUser.uid, data);
      const authUpdateData: { displayName?: string | null; photoURL?: string | null } = {};
      if (data.name !== undefined) authUpdateData.displayName = data.name;
      if (data.avatarUrl !== undefined) authUpdateData.photoURL = data.avatarUrl;
      if (Object.keys(authUpdateData).length > 0) {
        await FupdateFirebaseAuthProfile(firebaseUser, authUpdateData);
      }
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
      setUser(prevUser => prevUser ? { ...prevUser, onboardingCompleted: true } : null);
      await updateUserProfile({ onboardingCompleted: true }, true);
    } catch (error) {
      console.error("Error completing onboarding:", error);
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
