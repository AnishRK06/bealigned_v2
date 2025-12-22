/**
 * Process Recurring Notifications (Cron Edge Function)
 *
 * Runs every 5 minutes to:
 * 1. Find recurring notifications due for delivery
 * 2. Create notification queue entries
 * 3. Update last_sent_at and calculate next_occurrence_at
 *
 * Designed to run via cron trigger
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface RecurringNotification {
  id: string;
  user_id: string;
  notification_type_key: string;
  template_data: Record<string, unknown>;
  reference_type: string | null;
  reference_id: string | null;
  action_url: string | null;
  next_occurrence_at: string;
  send_count: number;
  max_occurrences: number | null;
  end_date: string | null;
}

Deno.serve(async (req) => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log('[process-recurring-notifications] Starting cron job...');

    // Find all recurring notifications due for delivery
    const { data: dueNotifications, error: fetchError } = await supabase
      .from('recurring_notifications')
      .select('*')
      .eq('status', 'active')
      .lte('next_occurrence_at', new Date().toISOString())
      .returns<RecurringNotification[]>();

    if (fetchError) {
      throw new Error(`Failed to fetch due notifications: ${fetchError.message}`);
    }

    if (!dueNotifications || dueNotifications.length === 0) {
      console.log('[process-recurring-notifications] No notifications due at this time');
      return new Response(
        JSON.stringify({
          success: true,
          processed: 0,
          message: 'No notifications due',
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[process-recurring-notifications] Found ${dueNotifications.length} notifications to process`);

    const results = {
      processed: 0,
      queued: 0,
      completed: 0,
      errors: [] as string[],
    };

    // Process each notification
    for (const notification of dueNotifications) {
      try {
        console.log(`[process-recurring-notifications] Processing notification ${notification.id}`);

        // Get notification type details
        const { data: notificationType, error: typeError } = await supabase
          .from('notification_types')
          .select('default_channels, default_priority')
          .eq('type_key', notification.notification_type_key)
          .single();

        if (typeError) {
          throw new Error(`Failed to fetch notification type: ${typeError.message}`);
        }

        // Create notification in queue using send_notification function
        const { data: queuedNotification, error: queueError } = await supabase.rpc(
          'send_notification',
          {
            p_notification_type: notification.notification_type_key,
            p_user_id: notification.user_id,
            p_template_data: notification.template_data,
            p_channels: notificationType.default_channels,
            p_priority: notificationType.default_priority,
            p_reference_type: notification.reference_type,
            p_reference_id: notification.reference_id,
            p_action_url: notification.action_url,
          }
        );

        if (queueError) {
          // User may have disabled this notification type
          if (queueError.message.includes('disabled')) {
            console.log(`[process-recurring-notifications] User disabled notification: ${notification.id}`);
          } else {
            throw new Error(`Failed to queue notification: ${queueError.message}`);
          }
        } else if (queuedNotification) {
          console.log(`[process-recurring-notifications] Queued notification ${queuedNotification}`);
          results.queued++;
        }

        // Update recurring notification
        const newSendCount = notification.send_count + 1;

        // Check if this was the last occurrence
        const isComplete =
          (notification.max_occurrences !== null && newSendCount >= notification.max_occurrences) ||
          (notification.end_date !== null && new Date() >= new Date(notification.end_date));

        if (isComplete) {
          // Mark as completed
          const { error: updateError } = await supabase
            .from('recurring_notifications')
            .update({
              status: 'completed',
              last_sent_at: new Date().toISOString(),
              send_count: newSendCount,
            })
            .eq('id', notification.id);

          if (updateError) {
            throw new Error(`Failed to mark notification as completed: ${updateError.message}`);
          }

          console.log(`[process-recurring-notifications] Completed notification ${notification.id}`);
          results.completed++;
        } else {
          // Calculate next occurrence and update
          const { data: nextOccurrence, error: calcError } = await supabase.rpc(
            'calculate_next_occurrence',
            { p_recurring_notification_id: notification.id }
          );

          if (calcError) {
            throw new Error(`Failed to calculate next occurrence: ${calcError.message}`);
          }

          const { error: updateError } = await supabase
            .from('recurring_notifications')
            .update({
              last_sent_at: new Date().toISOString(),
              send_count: newSendCount,
              next_occurrence_at: nextOccurrence,
            })
            .eq('id', notification.id);

          if (updateError) {
            throw new Error(`Failed to update recurring notification: ${updateError.message}`);
          }

          console.log(
            `[process-recurring-notifications] Updated notification ${notification.id}, next at ${nextOccurrence}`
          );
        }

        results.processed++;
      } catch (error) {
        const errorMessage = `Error processing notification ${notification.id}: ${
          error instanceof Error ? error.message : String(error)
        }`;
        console.error(`[process-recurring-notifications] ${errorMessage}`);
        results.errors.push(errorMessage);
      }
    }

    console.log('[process-recurring-notifications] Cron job complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        ...results,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[process-recurring-notifications] Fatal error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
