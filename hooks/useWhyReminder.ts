/**
 * useWhyReminder Hook
 *
 * Manages user's Why reminder data and recurring notification setup
 * Supports up to 3 active anchors per user
 */

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { WhyFlowData } from '../components/GroundYourWhyFlow';

interface WhyReminderData {
  id: string;
  anchorName: string | null;
  whyText: string | null;
  values: string[];
  cueDescription: string | null;
  commitmentText?: string | null; // AI-generated commitment
  triggerType: 'time' | 'location' | 'action' | null;
  triggerCategory: 'time' | 'location' | 'action' | null;
  isActive: boolean;
  nextOccurrence: string | null;
  lastSent: string | null;
}

export function useWhyReminder() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [whyReminders, setWhyReminders] = useState<WhyReminderData[]>([]);
  const [archivedReminders, setArchivedReminders] = useState<WhyReminderData[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Computed values
  const activeCount = whyReminders.length;
  const canAddNew = activeCount < 3;

  // Fetch user's Why reminder data (all active + archived)
  const fetchWhyReminders = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('No user logged in');

      // Get all recurring notifications for why_reminder (exclude deleted)
      const { data: notifications, error: notificationError } = await supabase
        .from('recurring_notifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('notification_type_key', 'why_reminder')
        .is('deleted_at', null)
        .order('created_at', { ascending: true });

      if (notificationError) {
        throw notificationError;
      }

      if (notifications && notifications.length > 0) {
        const active: WhyReminderData[] = [];
        const archived: WhyReminderData[] = [];

        notifications.forEach(notification => {
          const templateData = notification.template_data as Record<string, unknown>;

          const reminderData: WhyReminderData = {
            id: notification.id,
            anchorName: notification.anchor_name || null,
            whyText: (templateData.whyText as string) || null,
            values: (templateData.values as string[]) || [],
            cueDescription: (templateData.cueDescription as string) || null,
            commitmentText: (templateData.commitmentText as string) || null, // Include AI-generated commitment
            triggerType: notification.trigger_type as 'time' | 'location' | 'action',
            triggerCategory: notification.trigger_category as 'time' | 'location' | 'action',
            isActive: notification.status === 'active',
            nextOccurrence: notification.next_occurrence_at,
            lastSent: notification.last_sent_at,
          };

          if (notification.archived_at) {
            archived.push(reminderData);
          } else {
            active.push(reminderData);
          }
        });

        setWhyReminders(active);
        setArchivedReminders(archived);
      } else {
        // No reminders set up yet
        setWhyReminders([]);
        setArchivedReminders([]);
      }
    } catch (err) {
      console.error('Error fetching Why reminders:', err);
      setError(err instanceof Error ? err.message : 'Failed to load Why reminders');
    } finally {
      setLoading(false);
    }
  };

  // Save Why reminder (create or update)
  const saveWhyReminder = async (data: WhyFlowData, anchorId?: string) => {
    try {
      setSaving(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('No user logged in');

      // Check if user is trying to create 4th anchor
      if (!anchorId && activeCount >= 3) {
        throw new Error('You already have 3 active anchors. Archive one before creating a new anchor.');
      }

      // Check for duplicate why text (only when creating new, not updating)
      if (!anchorId) {
        const normalizedNewWhy = data.whyText.trim().toLowerCase();

        // Check active whys
        const duplicateActive = whyReminders.find(
          reminder => reminder.whyText?.trim().toLowerCase() === normalizedNewWhy
        );
        if (duplicateActive) {
          throw new Error('You already have a Why with this exact description. Please create a unique Why or edit your existing one.');
        }

        // Check archived whys
        const duplicateArchived = archivedReminders.find(
          reminder => reminder.whyText?.trim().toLowerCase() === normalizedNewWhy
        );
        if (duplicateArchived) {
          throw new Error('You have an archived Why with this description. Please restore it from the archived section instead of creating a duplicate.');
        }
      }

      let result;

      if (anchorId) {
        // Update existing anchor
        const templateData = {
          whyText: data.whyText,
          values: data.values,
          cueDescription: data.cueDescription,
          commitmentText: data.commitmentText, // Store AI-generated commitment
        };

        const { error: updateError } = await supabase
          .from('recurring_notifications')
          .update({
            template_data: templateData,
            trigger_category: data.triggerCategory || 'time',
            updated_at: new Date().toISOString(),
          })
          .eq('id', anchorId)
          .eq('user_id', user.id);

        if (updateError) throw updateError;
        result = anchorId;
        console.log('Why reminder updated:', anchorId);
      } else {
        // Create new anchor using RPC function
        const { data: recurringNotificationId, error: rpcError } = await supabase.rpc(
          'create_why_reminder',
          {
            p_user_id: user.id,
            p_why_text: data.whyText,
            p_time_pattern: (data.timePattern as any) || 'daily',
            p_time_of_day: (data.timeOfDay as any) || 'morning',
            p_custom_time: null,
            p_custom_days: data.customDays || null,
            p_user_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
            p_anchor_name: null,
            p_trigger_category: data.triggerCategory || 'time',
            p_cue_description: data.cueDescription || null,
            p_values: data.values || null,
          }
        );

        if (rpcError) throw rpcError;
        result = recurringNotificationId;
        console.log('Why reminder created:', recurringNotificationId);

        // Update template_data to include commitmentText if provided
        if (data.commitmentText && recurringNotificationId) {
          const { error: updateError } = await supabase
            .from('recurring_notifications')
            .update({
              template_data: {
                firstName: null, // Will be fetched from profile by RPC
                whyText: data.whyText,
                anchorName: null,
                cueDescription: data.cueDescription,
                values: data.values,
                commitmentText: data.commitmentText, // Add AI-generated commitment
              }
            })
            .eq('id', recurringNotificationId)
            .eq('user_id', user.id);

          if (updateError) {
            console.error('Failed to update commitment text:', updateError);
            // Don't throw - reminder is still created, just without commitment text
          } else {
            console.log('Commitment text stored:', data.commitmentText);
          }
        }
      }

      // Refresh data
      await fetchWhyReminders();

      return result;
    } catch (err) {
      console.error('Error saving Why reminder:', err);
      setError(err instanceof Error ? err.message : 'Failed to save Why reminder');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  // Archive a specific anchor
  const archiveReminder = async (reminderId: string) => {
    try {
      setSaving(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('No user logged in');

      // Set archived_at timestamp
      const { error: updateError } = await supabase
        .from('recurring_notifications')
        .update({
          archived_at: new Date().toISOString(),
          status: 'paused'
        })
        .eq('id', reminderId)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Refresh data
      await fetchWhyReminders();
    } catch (err) {
      console.error('Error archiving anchor:', err);
      setError(err instanceof Error ? err.message : 'Failed to archive anchor');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  // Restore (un-archive) a specific anchor
  const restoreReminder = async (reminderId: string) => {
    try {
      setSaving(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('No user logged in');

      // Check if user already has 3 active anchors
      if (activeCount >= 3) {
        throw new Error('You already have 3 active anchors. Archive one before restoring.');
      }

      // Clear archived_at and set status to active
      const { error: updateError } = await supabase
        .from('recurring_notifications')
        .update({
          archived_at: null,
          status: 'active'
        })
        .eq('id', reminderId)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Refresh data
      await fetchWhyReminders();
    } catch (err) {
      console.error('Error restoring anchor:', err);
      setError(err instanceof Error ? err.message : 'Failed to restore anchor');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  // Permanently delete (soft delete) a specific anchor
  const deleteReminder = async (reminderId: string) => {
    try {
      setSaving(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('No user logged in');

      // Set deleted_at timestamp (soft delete)
      const { error: updateError } = await supabase
        .from('recurring_notifications')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', reminderId)
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Refresh data
      await fetchWhyReminders();
    } catch (err) {
      console.error('Error deleting anchor:', err);
      setError(err instanceof Error ? err.message : 'Failed to delete anchor');
      throw err;
    } finally {
      setSaving(false);
    }
  };

  // Load on mount
  useEffect(() => {
    fetchWhyReminders();
  }, []);

  return {
    // Data
    whyReminders,
    archivedReminders,
    activeCount,
    canAddNew,

    // State
    loading,
    saving,
    error,

    // Actions
    saveWhyReminder,
    archiveReminder,
    restoreReminder,
    deleteReminder,
    refresh: fetchWhyReminders,
  };
}
