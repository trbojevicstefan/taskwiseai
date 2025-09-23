
// src/components/auth/CreatingMeetingAnimation.tsx
"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { Progress } from '@/components/ui/progress';

const Avatar = ({ seed, x, y, delay }: { seed: string; x: number; y: number; delay: number }) => (
    <motion.div
        className="absolute w-16 h-16 rounded-full bg-background border-2 border-primary shadow-lg"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20, delay }}
    >
        <img 
            src={`https://api.dicebear.com/8.x/bottts-neutral/svg?seed=${seed}&radius=50&mouth=surprised,wideOpen,smile,square,unimpressed`} 
            alt="Orc Avatar" 
            className="w-full h-full p-1"
        />
        <motion.div 
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-3 bg-muted rounded-b-md border border-t-0"
            animate={{ 
                scaleY: [1, 1.5, 1, 0.8, 1],
                y: [0, -2, 0, 1, 0] 
            }}
            transition={{ duration: 0.7, repeat: Infinity, delay: delay + 0.5, repeatType: 'reverse' }}
        />
    </motion.div>
);

const CreatingMeetingAnimation = () => {
    const [progress, setProgress] = React.useState(13);

    React.useEffect(() => {
        const timer = setTimeout(() => setProgress(85), 500);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="w-full max-w-sm mx-auto">
            <div className="relative h-48 w-full flex items-center justify-center">
                <Avatar seed="Garrosh" x={-80} y={-40} delay={0.1} />
                <Avatar seed="Thrall" x={80} y={-20} delay={0.3} />
                <Avatar seed="Durotan" x={-30} y={60} delay={0.5} />
                 <Avatar seed="Grom" x={100} y={80} delay={0.7} />
            </div>
            <Progress value={progress} className="w-full h-3 mt-4" />
        </div>
    );
};

export default CreatingMeetingAnimation;
