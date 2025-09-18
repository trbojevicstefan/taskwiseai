// src/types/canvas.ts

export interface CanvasNode {
    id: string | number;
    title: string;
    description?: string | null;
    priority: 'high' | 'medium' | 'low';
    position: { x: number; y: number };
    parentId?: string | number | null;
}

export interface CanvasSession {
    id: string;
    userId: string;
    title: string;
    inputText: string;
    nodes: CanvasNode[];
    createdAt: any;
    lastActivityAt: any;
}

    