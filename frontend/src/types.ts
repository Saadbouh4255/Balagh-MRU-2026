export type Status = 'new' | 'under_review' | 'in_progress' | 'resolved' | 'rejected'
export type Priority = 'low' | 'normal' | 'high' | 'urgent'
export type Category = { id: string; name_ar: string; name_fr: string; description_ar: string; description_fr: string; icon: string; is_active: boolean }
export type Report = {
  id: string; user_id: string; category_id: string; title: string; description: string;
  location_name: string; neighborhood: string | null; latitude: number | null; longitude: number | null;
  status: Status; priority: Priority; primary_image_path: string | null;
  created_at: string; updated_at: string; deleted_at: string | null; demo_batch?: string | null;
  categories?: Category | null; votes?: { count: number }[]; comments?: { count: number }[]
}
export type Profile = { id: string; full_name: string; avatar_path: string | null; neighborhood: string | null; preferred_language: 'ar' | 'fr'; preferred_theme: 'light' | 'dark'; created_at: string }
export type Notification = { id: string; report_id: string | null; title: string; body: string; type: string; is_read: boolean; created_at: string }
