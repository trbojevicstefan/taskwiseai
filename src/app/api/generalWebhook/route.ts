// src/app/api/generalWebhook/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/firebase/admin'; // Using server-side admin SDK
import { FieldValue } from 'firebase-admin/firestore';
import { headers } from 'next/headers';

/**
 * A general webhook to receive text data from any source.
 * Expects a POST request with a JSON body containing:
 *  - text: The text content to be processed.
 *  - title (optional): A title for the new plan.
 * The URL must contain a `token` query parameter for authentication.
 */
export async function POST(request: NextRequest) {
    console.info('General webhook API route received a request.');

    const token = request.nextUrl.searchParams.get('token');
    if (!token) {
        console.warn('Request received without a token.');
        return new NextResponse('Unauthorized: Missing token.', { status: 401 });
    }

    let payload;
    try {
        payload = await request.json();
    } catch (e) {
        console.warn('Invalid JSON payload received.');
        return new NextResponse('Bad Request: Invalid JSON.', { status: 400 });
    }
    
    const text = payload.text;
    if (!text) {
        console.warn('Payload received without a "text" field.');
        return new NextResponse('Bad Request: Missing "text" field in body.', { status: 400 });
    }

    try {
        const usersRef = db.collection('users');
        const userQuery = await usersRef.where('firefliesWebhookToken', '==', token).limit(1).get();

        if (userQuery.empty) {
            console.warn(`No user found for token: ${token}`);
            return new NextResponse('Forbidden: Invalid token.', { status: 403 });
        }

        const user = userQuery.docs[0];
        const userId = user.id;
        console.info(`Request authenticated for user ID: ${userId}`);

        const title = payload.title || `New Plan from Webhook - ${new Date().toLocaleDateString()}`;

        const newPlanData = {
            userId: userId,
            title: title,
            inputText: text,
            extractedTasks: [], // Initially empty
            createdAt: FieldValue.serverTimestamp(),
            lastActivityAt: FieldValue.serverTimestamp(),
            folderId: null,
        };

        const planningSessionsRef = db.collection(`users/${userId}/planningSessions`);
        const newPlanRef = await planningSessionsRef.add(newPlanData);
        
        console.info(`Successfully created new plan with ID: ${newPlanRef.id} for user ${userId}`);
        
        return NextResponse.json({ success: true, message: 'Plan created successfully.', planId: newPlanRef.id }, { status: 200 });

    } catch (error) {
        console.error('Error processing webhook:', error);
        return new NextResponse('Internal Server Error.', { status: 500 });
    }
}
