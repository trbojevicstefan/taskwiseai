
"use client";

import React, { useEffect } from 'react';
import { usePasteAction } from '@/contexts/PasteActionContext';
import PasteActionDialog from './PasteActionDialog';

const GlobalPasteHandler = () => {
    const { openPasteDialog } = usePasteAction();

    useEffect(() => {
        const handlePaste = (event: ClipboardEvent) => {
            // Prevent the default paste behavior
            // But only if we're not inside an input, textarea, or contenteditable element
            const target = event.target as HTMLElement;
            if (
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.isContentEditable
            ) {
                // If it's one of these, let the default paste happen and do nothing.
                return;
            }

            const pastedText = event.clipboardData?.getData('text/plain');
            if (pastedText && pastedText.trim().length > 0) {
                event.preventDefault(); // Stop the browser from pasting the text into the page
                console.log("Global paste detected, opening dialog with text:", pastedText);
                openPasteDialog(pastedText);
            }
        };

        document.addEventListener('paste', handlePaste);

        return () => {
            document.removeEventListener('paste', handlePaste);
        };
    }, [openPasteDialog]);

    // This component renders the dialog, which is controlled by the context.
    return <PasteActionDialog />;
};

export default GlobalPasteHandler;
