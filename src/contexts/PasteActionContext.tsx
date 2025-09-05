
"use client";

import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';

interface PasteActionContextType {
    isDialogOpen: boolean;
    pastedText: string | null;
    openPasteDialog: (text: string) => void;
    closePasteDialog: () => void;
}

const PasteActionContext = createContext<PasteActionContextType | undefined>(undefined);

export const PasteActionProvider = ({ children }: { children: ReactNode }) => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [pastedText, setPastedText] = useState<string | null>(null);

    const openPasteDialog = useCallback((text: string) => {
        setPastedText(text);
        setIsDialogOpen(true);
    }, []);

    const closePasteDialog = useCallback(() => {
        setIsDialogOpen(false);
        // We can clear the text after the dialog is fully closed if needed
        setTimeout(() => setPastedText(null), 300);
    }, []);

    const value = {
        isDialogOpen,
        pastedText,
        openPasteDialog,
        closePasteDialog,
    };

    return (
        <PasteActionContext.Provider value={value}>
            {children}
        </PasteActionContext.Provider>
    );
};

export const usePasteAction = (): PasteActionContextType => {
    const context = useContext(PasteActionContext);
    if (context === undefined) {
        throw new Error('usePasteAction must be used within a PasteActionProvider');
    }
    return context;
};
