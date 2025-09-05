// src/app/api/generateWebhookToken/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { adminAuth, db } from '@/lib/firebase/admin';
import { v4 as uuidv4 } from 'uuid';
import { cookies } from 'next/headers';

export async function POST(request: NextRequest) {
    try {
        const sessionCookie = cookies().get('__session')?.value || '';
        if (!sessionCookie) {
            return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
        }

        const decodedIdToken = await adminAuth.verifySessionCookie(sessionCookie, true);
        const userId = decodedIdToken.uid;
        
        const newToken = uuidv4();
        
        const userRef = db.collection('users').doc(userId);
        await userRef.update({ firefliesWebhookToken: newToken });

        return NextResponse.json({ token: newToken });

    } catch (error) {
        console.error('Error in generateWebhookToken API route:', error);
        return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 });
    }
}
