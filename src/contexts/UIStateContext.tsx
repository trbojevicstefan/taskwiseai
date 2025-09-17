// src/contexts/UIStateContext.tsx
"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';

export type UIScale = 'small' | 'medium' | 'large' | 'very-large';

interface UIStateContextType {
    uiScale: UIScale;
    setUiScale: (scale: UIScale) => void;
    showCopyHint: boolean;
    setShowCopyHint: (show: boolean) => void;
}

const UIStateContext = createContext<UIStateContextType | undefined>(undefined);

export const UIStateProvider = ({ children }: { children: ReactNode }) => {
    const [uiScale, setUiScale] = useState<UIScale>('medium');
    const [showCopyHint, setShowCopyHint] = useState(false);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
        const storedScale = localStorage.getItem('uiScale') as UIScale;
        if (storedScale && ['small', 'medium', 'large', 'very-large'].includes(storedScale)) {
            setUiScale(storedScale);
        }
    }, []);

    useEffect(() => {
        if (isMounted) {
            document.documentElement.setAttribute('data-ui-scale', uiScale);
            localStorage.setItem('uiScale', uiScale);
        }
    }, [uiScale, isMounted]);

    const handleSetUiScale = useCallback((scale: UIScale) => {
        setUiScale(scale);
    }, []);

    if (!isMounted) {
        // Avoid rendering anything until the client has mounted, to prevent hydration mismatches
        return null; 
    }

    const value = {
        uiScale,
        setUiScale: handleSetUiScale,
        showCopyHint,
        setShowCopyHint,
    };

    return (
        <UIStateContext.Provider value={value}>
            {children}
        </UIStateContext.Provider>
    );
};

export const useUIState = (): UIStateContextType => {
    const context = useContext(UIStateContext);
    if (context === undefined) {
        throw new Error('useUIState must be used within a UIStateProvider');
    }
    return context;
};
