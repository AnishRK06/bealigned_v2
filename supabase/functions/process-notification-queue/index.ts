/**
 * Process Notification Queue (Cron Edge Function)
 *
 * Runs periodically to:
 * 1. Fetch pending notifications from queue
 * 2. Render templates with user data
 * 3. Deliver via appropriate channels (in-app, email, push, SMS)
 * 4. Update delivery status
 *
 * Designed to run via cron trigger every minute
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { renderNotification } from '../shared/template-renderer.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');

interface QueuedNotification {
  id: string;
  notification_type_key: string;
  user_id: string | null;
  recipient_email: string | null;
  template_data: Record<string, unknown>;
  channels: string[];
  priority: string;
  reference_type: string | null;
  reference_id: string | null;
  action_url: string | null;
  retry_count: number;
  max_retries: number;
}

interface NotificationTemplate {
  channel: string;
  subject_template: string | null;
  body_template: string;
  html_template: string | null;
}

const BATCH_SIZE = 50; // Process up to 50 notifications per run

Deno.serve(async (req) => {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log('[process-notification-queue] Starting queue processing...');

    // Fetch pending notifications ordered by priority and scheduled time
    const { data: pendingNotifications, error: fetchError } = await supabase
      .from('notification_queue')
      .select('*')
      .eq('status', 'pending')
      .lte('scheduled_for', new Date().toISOString())
      .order('priority', { ascending: true }) // urgent first
      .order('scheduled_for', { ascending: true })
      .limit(BATCH_SIZE)
      .returns<QueuedNotification[]>();

    if (fetchError) {
      throw new Error(`Failed to fetch pending notifications: ${fetchError.message}`);
    }

    if (!pendingNotifications || pendingNotifications.length === 0) {
      console.log('[process-notification-queue] No pending notifications');
      return new Response(
        JSON.stringify({
          success: true,
          processed: 0,
          message: 'No pending notifications',
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[process-notification-queue] Found ${pendingNotifications.length} pending notifications`);

    const results = {
      processed: 0,
      succeeded: 0,
      failed: 0,
      errors: [] as string[],
    };

    // Process each notification
    for (const notification of pendingNotifications) {
      try {
        console.log(`[process-notification-queue] Processing notification ${notification.id}`);

        // Mark as processing
        await supabase
          .from('notification_queue')
          .update({ status: 'processing' })
          .eq('id', notification.id);

        // Get user details if user_id provided
        let userEmail = notification.recipient_email;
        let userData: Record<string, unknown> = {};

        if (notification.user_id) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('email, first_name, last_name')
            .eq('id', notification.user_id)
            .single();

          if (profileError) {
            console.error(`[process-notification-queue] Failed to fetch profile: ${profileError.message}`);
          } else if (profile) {
            userEmail = userEmail || profile.email;
            userData = {
              firstName: profile.first_name,
              lastName: profile.last_name,
              email: profile.email,
            };
          }
        }

        // Merge template data with user data
        const templateData = {
          ...userData,
          ...notification.template_data,
        };

        // Track delivery status per channel
        const deliveryStatus: Record<string, { success: boolean; error?: string; sentAt?: string }> = {};

        // Process each channel
        for (const channel of notification.channels) {
          try {
            console.log(`[process-notification-queue] Delivering via ${channel}`);

            // Get template for this channel
            const { data: template, error: templateError } = await supabase
              .from('notification_templates')
              .select('channel, subject_template, body_template, html_template')
              .eq('notification_type_key', notification.notification_type_key)
              .eq('channel', channel)
              .eq('is_active', true)
              .order('version', { ascending: false })
              .limit(1)
              .single<NotificationTemplate>();

            if (templateError || !template) {
              throw new Error(`No template found for ${notification.notification_type_key}/${channel}`);
            }

            // Render template
            const rendered = renderNotification(
              channel,
              template.subject_template,
              template.body_template,
              template.html_template,
              templateData
            );

            // Deliver based on channel
            if (channel === 'in_app') {
              // In-app notification is already in queue, just mark as sent
              deliveryStatus[channel] = {
                success: true,
                sentAt: new Date().toISOString(),
              };
            } else if (channel === 'email') {
              if (!userEmail) {
                throw new Error('No email address available');
              }

              if (!RESEND_API_KEY) {
                throw new Error('RESEND_API_KEY not configured');
              }

              // Send via Resend
              const emailResponse = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${RESEND_API_KEY}`,
                },
                body: JSON.stringify({
                  from: 'BeAligned <notifications@bealigned.app>',
                  to: [userEmail],
                  subject: rendered.subject || 'BeAligned Notification',
                  html: rendered.html || rendered.body,
                  text: rendered.body,
                }),
              });

              if (!emailResponse.ok) {
                const errorData = await emailResponse.text();
                throw new Error(`Resend API error: ${emailResponse.status} - ${errorData}`);
              }

              const emailData = await emailResponse.json();
              console.log(`[process-notification-queue] Email sent via Resend:`, emailData);

              deliveryStatus[channel] = {
                success: true,
                sentAt: new Date().toISOString(),
              };
            } else if (channel === 'push') {
              // TODO: Implement push notification delivery
              console.log('[process-notification-queue] Push notifications not yet implemented');
              deliveryStatus[channel] = {
                success: false,
                error: 'Push notifications not yet implemented',
              };
            } else if (channel === 'sms') {
              // TODO: Implement SMS delivery
              console.log('[process-notification-queue] SMS not yet implemented');
              deliveryStatus[channel] = {
                success: false,
                error: 'SMS not yet implemented',
              };
            }
          } catch (channelError) {
            console.error(`[process-notification-queue] ${channel} delivery failed:`, channelError);
            deliveryStatus[channel] = {
              success: false,
              error: channelError instanceof Error ? channelError.message : String(channelError),
            };
          }
        }

        // Check if any channel succeeded
        const anySucceeded = Object.values(deliveryStatus).some((status) => status.success);

        if (anySucceeded) {
          // Mark as sent
          await supabase
            .from('notification_queue')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString(),
              delivery_status: deliveryStatus,
            })
            .eq('id', notification.id);

          console.log(`[process-notification-queue] Notification ${notification.id} sent successfully`);
          results.succeeded++;
        } else {
          // All channels failed - check if we should retry
          if (notification.retry_count < notification.max_retries) {
            await supabase
              .from('notification_queue')
              .update({
                status: 'pending',
                retry_count: notification.retry_count + 1,
                delivery_status: deliveryStatus,
                error_message: 'All delivery channels failed',
              })
              .eq('id', notification.id);

            console.log(`[process-notification-queue] Notification ${notification.id} will retry (attempt ${notification.retry_count + 1}/${notification.max_retries})`);
          } else {
            // Max retries exceeded
            await supabase
              .from('notification_queue')
              .update({
                status: 'failed',
                failed_at: new Date().toISOString(),
                delivery_status: deliveryStatus,
                error_message: 'Max retries exceeded',
              })
              .eq('id', notification.id);

            console.error(`[process-notification-queue] Notification ${notification.id} failed permanently`);
            results.failed++;
          }
        }

        results.processed++;
      } catch (error) {
        const errorMessage = `Error processing notification ${notification.id}: ${
          error instanceof Error ? error.message : String(error)
        }`;
        console.error(`[process-notification-queue] ${errorMessage}`);
        results.errors.push(errorMessage);

        // Mark as failed if not recoverable
        try {
          await supabase
            .from('notification_queue')
            .update({
              status: 'failed',
              failed_at: new Date().toISOString(),
              error_message: errorMessage,
            })
            .eq('id', notification.id);
        } catch (updateError) {
          console.error('[process-notification-queue] Failed to update error status:', updateError);
        }

        results.failed++;
        results.processed++;
      }
    }

    console.log('[process-notification-queue] Queue processing complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        ...results,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[process-notification-queue] Fatal error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
