import { createRemoteJWKSet, jwtVerify } from "jose";

// Checks the "Authorization: Bearer <Firebase ID token>" header against Google's public keys.
// Returns the signed-in customer's details, or null if there's no valid sign-in.
export const PROJECT = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
const KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function signedInUser(req) {
    if (!PROJECT) return null;
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, KEYS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
        return payload.sub ? payload : null;
    } catch {
        return null;
    }
}
