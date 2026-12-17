/**
 * Shared domain types for Narik Waras.
 * Matches Supabase tables in docs/NARIK-WARAS-FINAL.md section 10.
 */

export type UserRole = 'driver' | 'organizer';

export type ConsentScope =
  | 'work_data'
  | 'health_data'
  | 'camera'
  | 'notifications'
  | 'community';

export type DeviceType = 'touch' | 'mouse' | 'keyboard';

export type WarasColor = 'green' | 'yellow' | 'red';

export type BusyLabel = 'ramai' | 'biasa' | 'sepi';

export type StressRiskLevel = 'low' | 'medium' | 'high';

export type AlertType =
  | 'morning_checkin'
  | 'break_3_5h'
  | 'break_4h'
  | 'daily_limit'
  | 'bedtime';

export interface Profile {
  id: string;
  role: UserRole;
  display_name: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface DriverSettings {
  user_id: string;
  apps: string[];
  vehicle: string | null;
  fuel_cost_per_day_idr: number | null;
  daily_target_idr: number | null;
  max_hours_per_day: number;
  usual_start_time: string | null;
  onboarding_completed: boolean;
  is_demo: boolean;
  updated_at: string;
}
