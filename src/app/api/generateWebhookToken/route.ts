// src/app/api/generateWebhookToken/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { adminAuth, db } from '@/lib/firebase/admin';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const idToken = body.idToken;

        if (!idToken) {
            return new NextResponse(JSON.stringify({ error: 'Unauthorized: Token is missing.' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
        }

        const decodedIdToken = await adminAuth.verifyIdToken(idToken);
        const userId = decodedIdToken.uid;
        
        const newToken = uuidv4();
        
        const userRef = db.collection('users').doc(userId);
        await userRef.update({ firefliesWebhookToken: newToken });

        return NextResponse.json({ token: newToken });

    } catch (error: any) {
        console.error('Error in generateWebhookToken API route:', error);
        
        // Specifically check for auth errors from verifyIdToken
        if (error.code && error.code.startsWith('auth/')) {
            return new NextResponse(JSON.stringify({ error: 'Unauthorized: Invalid token.' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
        }
        
        return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
}
