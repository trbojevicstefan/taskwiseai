
"use client";

import React, { useEffect, useCallback } from 'react';
import { usePasteAction } from '@/contexts/PasteActionContext';
import PasteActionDialog from './PasteActionDialog';

const GlobalPasteHandler = () => {
    const { openPasteDialog, isDialogOpen } = usePasteAction();

    const handlePaste = useCallback((event: ClipboardEvent) => {
        // Only trigger if a dialog/input isn't already the main focus
        const target = event.target as HTMLElement;
        const isWithinInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        
        if (isDialogOpen || isWithinInput) {
            return;
        }

        const pastedText = event.clipboardData?.getData('text/plain');
        if (pastedText && pastedText.trim().length > 0) {
            event.preventDefault();
            console.log("Global paste detected, opening dialog with text:", pastedText);
            openPasteDialog(pastedText);
        }
    }, [openPasteDialog, isDialogOpen]);

    useEffect(() => {
        document.addEventListener('paste', handlePaste);
        return () => {
            document.removeEventListener('paste', handlePaste);
        };
    }, [handlePaste]);

    return <PasteActionDialog />;
};

export default GlobalPasteHandler;
