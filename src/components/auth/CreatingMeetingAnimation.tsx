// src/components/auth/CreatingMeetingAnimation.tsx
"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Progress } from '@/components/ui/progress';
import { Logo } from '@/components/ui/logo';

const CreatingMeetingAnimation = () => {
    const [progress, setProgress] = React.useState(13);

    React.useEffect(() => {
        const timer = setTimeout(() => setProgress(85), 500);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="w-full max-w-sm mx-auto">
            <div className="relative h-48 w-full flex items-center justify-center">
                <motion.div
                    animate={{
                        scale: [1, 1.05, 1],
                        opacity: [1, 0.9, 1],
                    }}
                    transition={{
                        duration: 2,
                        ease: "easeInOut",
                        repeat: Infinity,
                    }}
                >
                    <Logo size="lg" />
                </motion.div>
            </div>
            <Progress value={progress} className="w-full h-3 mt-4" />
        </div>
    );
};

export default CreatingMeetingAnimation;
