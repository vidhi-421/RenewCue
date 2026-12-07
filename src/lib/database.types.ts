// Mirrors the Phase 1 migration. Timestamps, dates and UUIDs use wire strings.
import type { Service, EmailReview, Language, LeadDays } from './types'

type Table<Row, RequiredKeys extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, RequiredKeys> & Partial<Omit<Row, RequiredKeys>>
  Update: Partial<Row>
  Relationships: []
}

export type Database = {
  public: {
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
    Tables: {
        profiles: Table<{
          user_id: string
          created_at: string
          full_name: string
          timezone: string
          onboarding_completed: boolean
        }, 'user_id' | 'full_name' | 'timezone'>
        user_preferences: Table<{
          user_id: string
          created_at: string
          language: Language
          lead_days: LeadDays
          email_enabled: boolean
          in_app_enabled: boolean
          whatsapp_enabled: boolean
        }, 'user_id' | 'language' | 'lead_days'>
        subscriptions: Table<{
          id: string
          user_id: string
          created_at: string
          name: string
          plan: Service['plan']
          amount: number | null
          currency: Service['currency']
          frequency: Service['frequency'] | null
          status: Service['status']
          trial_end_date: string | null
          trial_end_time: string | null
          trial_end_timezone: string | null
          next_charge_date: string | null
          next_charge_time: string | null
          next_charge_timezone: string | null
          cutoff_date: string | null
          cutoff_time: string | null
          cutoff_timezone: string | null
          provider_url: string | null
          source: Service['source']
          language: Language | null
          lead_days: LeadDays | null
          send_time: string
          whatsapp_enabled: boolean
        }, 'user_id' | 'name' | 'plan' | 'currency' | 'status' | 'source' | 'send_time'>
        subscription_history: Table<{
          id: string
          user_id: string
          created_at: string
          subscription_id: string
          event_text: string
        }, 'user_id' | 'subscription_id' | 'event_text'>
        reminder_jobs: Table<{
          id: string
          user_id: string
          created_at: string
          subscription_id: string
          scheduled_at: string
          language: Language
          channel: string
          state: string
          retry_at: string | null
        }, 'user_id' | 'subscription_id' | 'scheduled_at' | 'language' | 'channel'>
        reminder_deliveries: Table<{
          id: string
          user_id: string
          created_at: string
          job_id: string
          attempt: number
          outcome: string
        }, 'user_id' | 'job_id' | 'attempt' | 'outcome'>
        notifications: Table<{
          id: string
          user_id: string
          created_at: string
          job_id: string
          message: string
          is_read: boolean
        }, 'user_id' | 'job_id' | 'message'>
        email_reviews: Table<{
          id: string
          user_id: string
          created_at: string
          details: Omit<EmailReview, 'id'>
          state: string
        }, 'user_id' | 'details'>
        mailbox_connections: Table<{
          user_id: string
          created_at: string
          address: string
        }, 'user_id' | 'address'>
        phone_verifications: Table<{
          user_id: string
          created_at: string
          phone_e164: string
          verified_at: string | null
          consented_at: string | null
        }, 'user_id' | 'phone_e164'>
    }
  }
}
