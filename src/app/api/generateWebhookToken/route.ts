
// src/app/api/generateWebhookToken/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { adminAuth, db } from '@/lib/firebase/admin';
import { v4 as uuidv4 } from 'uuid';
import { headers } from 'next/headers';

export async function POST(request: NextRequest) {
    try {
        const authorization = headers().get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return new NextResponse(JSON.stringify({ error: 'Unauthorized: Missing or invalid token format.' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
        }

        const idToken = authorization.split('Bearer ')[1];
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
        
        // Differentiate between auth errors and other errors
        if (error.code && error.code.startsWith('auth/')) {
            return new NextResponse(JSON.stringify({ error: 'Unauthorized: Invalid token.' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
        }
        
        return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }
}
