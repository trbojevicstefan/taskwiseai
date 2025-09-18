// src/components/dashboard/explore-v2/SvgLines.tsx
import React, { useMemo } from 'react';
import type { CanvasNode } from '@/types/canvas';

interface SvgLinesProps {
  nodes: CanvasNode[];
}

const CARD_WIDTH = 256;
const CARD_HEADER_HEIGHT = 44; // Approximate height of the draggable header

export const SvgLines: React.FC<SvgLinesProps> = ({ nodes }) => {
    const lines = useMemo(() => {
        const nodeMap = new Map(nodes.map(node => [node.id, node]));
        const drawnLines = [];

        for (const node of nodes) {
            if (node.parentId && nodeMap.has(node.parentId)) {
                const parent = nodeMap.get(node.parentId);
                if (parent) {
                    const x1 = parent.position.x + CARD_WIDTH / 2;
                    const y1 = parent.position.y + CARD_HEADER_HEIGHT;
                    const x2 = node.position.x + CARD_WIDTH / 2;
                    const y2 = node.position.y;
                    
                    const d = `M${x1},${y1} C${x1},${y1 + 60} ${x2},${y2 - 60} ${x2},${y2}`;
                    
                    drawnLines.push({
                        id: `${parent.id}-${node.id}`,
                        d: d,
                    });
                }
            }
        }
        return drawnLines;
    }, [nodes]);

    return (
        <svg className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ minWidth: '2000px', minHeight: '2000px' }}>
            <defs>
                <linearGradient id="line-gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.1" />
                </linearGradient>
            </defs>
            {lines.map(line => (
                <path
                    key={line.id}
                    d={line.d}
                    stroke="url(#line-gradient)"
                    strokeWidth="2.5"
                    fill="none"
                />
            ))}
        </svg>
    );
};

    