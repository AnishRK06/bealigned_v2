-- Update use_alignment_code function to copy post_tour_landing_route to user profile
CREATE OR REPLACE FUNCTION public.use_alignment_code(p_code VARCHAR, p_user_id UUID)
RETURNS TABLE(success BOOLEAN, user_type TEXT, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
  DECLARE
      v_code_id UUID;
      v_code_user_type TEXT;
      v_max_uses INTEGER;
      v_current_uses INTEGER;
      v_expires_at TIMESTAMPTZ;
      v_is_active BOOLEAN;
      v_post_tour_landing_route TEXT;
      v_now TIMESTAMPTZ := NOW();
  BEGIN
      -- Get the code details including landing route
      SELECT
          ac.id,
          ac.user_type,
          ac.max_uses,
          ac.current_uses,
          ac.expires_at,
          ac.is_active,
          ac.post_tour_landing_route
      INTO
          v_code_id,
          v_code_user_type,
          v_max_uses,
          v_current_uses,
          v_expires_at,
          v_is_active,
          v_post_tour_landing_route
      FROM public.alignment_codes ac
      WHERE ac.code = p_code;

      -- Check if code exists
      IF v_code_id IS NULL THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'Invalid alignment code';
          RETURN;
      END IF;

      -- Check if code is active
      IF NOT v_is_active THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'This alignment code has been deactivated';
          RETURN;
      END IF;

      -- Check if code has expired
      IF v_expires_at IS NOT NULL AND v_expires_at < v_now THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'This alignment code has expired';
          RETURN;
      END IF;

      -- Check usage limits
      IF v_max_uses IS NOT NULL AND v_current_uses >= v_max_uses THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'This alignment code has reached its usage limit';
          RETURN;
      END IF;

      -- Check if user already used this specific code
      IF EXISTS (
          SELECT 1 FROM public.user_alignment_codes
          WHERE user_id = p_user_id AND alignment_code_id = v_code_id
      ) THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'You have already used this alignment code';
          RETURN;
      END IF;

      -- Check if user has any active codes that haven''t expired
      IF EXISTS (
          SELECT 1 FROM public.user_alignment_codes
          WHERE user_id = p_user_id
            AND status = 'active'
            AND (
                (trial_ends_at IS NULL AND expires_at IS NULL)
                OR (trial_ends_at IS NOT NULL AND trial_ends_at > v_now)
                OR (expires_at IS NOT NULL AND expires_at > v_now)
            )
      ) THEN
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'You have an active alignment code that has not yet expired. Please wait for it to expire before using a new code.';
          RETURN;
      END IF;

      -- Code is valid, increment usage
      UPDATE public.alignment_codes
      SET
          current_uses = current_uses + 1,
          updated_at = v_now
      WHERE code = p_code;

      -- Create user-code association
      INSERT INTO public.user_alignment_codes (
          user_id,
          alignment_code_id,
          code,
          used_at,
          trial_ends_at,
          expires_at,
          status,
          metadata
      ) VALUES (
          p_user_id,
          v_code_id,
          p_code,
          v_now,
          CASE
              WHEN p_code = 'PILOT-PARTNERS' THEN v_now + INTERVAL '45 days'
              ELSE NULL
          END,
          v_expires_at,
          'active',
          CASE
              WHEN p_code = 'PILOT-PARTNERS' THEN jsonb_build_object(
                  'trial_period_days', 45,
                  'conversion_price', 49.95,
                  'regular_price', 79.95
              )
              ELSE '{}'::jsonb
          END
      );

      -- Update user profile with type, code, and landing route preference
      UPDATE public.profiles
      SET
          user_type = v_code_user_type,
          alignment_code_used = p_code,
          post_tour_landing_route = v_post_tour_landing_route,
          updated_at = v_now
      WHERE id = p_user_id;

      RETURN QUERY SELECT TRUE, v_code_user_type, 'Alignment code applied successfully';
  END;
$$;

-- Add comment
COMMENT ON FUNCTION public.use_alignment_code(VARCHAR, UUID) IS
'Applies an alignment code to a user profile and copies the post_tour_landing_route preference from the code to the user''s profile';
