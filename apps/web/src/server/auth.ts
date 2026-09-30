// Resolves the staff member behind a Supabase access token (Authorization: Bearer …).
import type { SupabaseClient } from '@supabase/supabase-js';
import { bearerToken } from './http';

export interface StaffUser {
  userId: string;
  role: 'consultant' | 'admin';
  consultantId: string | null;
  canReviewArticles: boolean;
}

/** null when the token is missing, invalid, or the user is not staff. */
export async function staffFromRequest(db: SupabaseClient, req: Request): Promise<StaffUser | null | 'no_token'> {
  const token = bearerToken(req);
  if (!token) return 'no_token';
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: staff } = await db
    .from('staff')
    .select('user_id, role, consultant_id, can_review_articles')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!staff) return null;
  return {
    userId: staff.user_id,
    role: staff.role,
    consultantId: staff.consultant_id,
    canReviewArticles: staff.can_review_articles,
  };
}
