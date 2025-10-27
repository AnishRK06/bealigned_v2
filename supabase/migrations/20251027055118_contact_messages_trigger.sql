-- Create function to trigger email notification on new contact message
CREATE OR REPLACE FUNCTION notify_new_contact_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  function_url text;
  service_role_key text;
BEGIN
  -- Get the edge function URL and service role key
  function_url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-message-notification';
  service_role_key := current_setting('app.settings.service_role_key', true);

  -- Call the edge function asynchronously using pg_net
  PERFORM
    net.http_post(
      url := function_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || service_role_key
      ),
      body := jsonb_build_object(
        'record', to_jsonb(NEW)
      )
    );

  RETURN NEW;
END;
$$;

-- Create trigger to call the function after insert
CREATE TRIGGER on_contact_message_created
  AFTER INSERT ON contact_messages
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_contact_message();

-- Store configuration (you'll need to update these values)
ALTER DATABASE postgres SET app.settings.supabase_url TO 'https://oohrdabehxzzwdmpmcfv.supabase.co';
