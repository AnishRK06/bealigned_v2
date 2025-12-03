

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'Survey system v1.0: Templates, campaigns, responses, history, and admin notifications';



CREATE SCHEMA IF NOT EXISTS "v3_vector";


ALTER SCHEMA "v3_vector" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






CREATE TYPE "public"."content_status" AS ENUM (
    'draft',
    'active',
    'archived'
);


ALTER TYPE "public"."content_status" OWNER TO "postgres";


CREATE TYPE "public"."content_type" AS ENUM (
    'instructions',
    'knowledge',
    'samples',
    'guidebook',
    'whitepaper',
    'program',
    'governance'
);


ALTER TYPE "public"."content_type" OWNER TO "postgres";


CREATE TYPE "public"."guide_phase_key" AS ENUM (
    'phase_1_issue',
    'phase_2_feelings',
    'phase_3_why',
    'phase_4_coparent',
    'phase_5_child',
    'phase_6_options',
    'phase_7_message',
    'phase_deep_think'
);


ALTER TYPE "public"."guide_phase_key" OWNER TO "postgres";


CREATE TYPE "public"."guide_snippet_kind" AS ENUM (
    'opening',
    'followup',
    'bridge',
    'containment',
    'example',
    'guardrail'
);


ALTER TYPE "public"."guide_snippet_kind" OWNER TO "postgres";


CREATE TYPE "public"."guide_source" AS ENUM (
    'author',
    'llm',
    'hybrid'
);


ALTER TYPE "public"."guide_source" OWNER TO "postgres";


CREATE TYPE "public"."guide_status" AS ENUM (
    'draft',
    'review',
    'approved',
    'archived'
);


ALTER TYPE "public"."guide_status" OWNER TO "postgres";


CREATE TYPE "public"."promo_kind" AS ENUM (
    'percent',
    'fixed',
    'trial_days',
    'flag'
);


ALTER TYPE "public"."promo_kind" OWNER TO "postgres";


CREATE TYPE "public"."promo_status" AS ENUM (
    'active',
    'paused',
    'expired'
);


ALTER TYPE "public"."promo_status" OWNER TO "postgres";


CREATE TYPE "public"."reflection_status" AS ENUM (
    'in_progress',
    'completed',
    'archived',
    'deep_think_pending'
);


ALTER TYPE "public"."reflection_status" OWNER TO "postgres";


CREATE TYPE "public"."turn_role" AS ENUM (
    'user',
    'assistant'
);


ALTER TYPE "public"."turn_role" OWNER TO "postgres";


CREATE TYPE "public"."turn_source" AS ENUM (
    'openai',
    'db_snippet',
    'hybrid',
    'system'
);


ALTER TYPE "public"."turn_source" OWNER TO "postgres";


CREATE TYPE "public"."user_role" AS ENUM (
    'super_admin',
    'admin',
    'expert',
    'user'
);


ALTER TYPE "public"."user_role" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."apply_training_feedback"("p_user_input" "text", "p_phase_number" integer, "p_original_response" "text") RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    v_improved_response TEXT;
    v_pattern RECORD;
    v_feedback RECORD;
BEGIN
    -- Start with original response
    v_improved_response := p_original_response;
    
    -- Look for applicable training patterns
    FOR v_pattern IN 
        SELECT * FROM training_patterns 
        WHERE phase_number = p_phase_number 
        AND is_active = true 
        AND NOT requires_review
        ORDER BY confidence_score DESC
        LIMIT 1
    LOOP
        -- Check if pattern matches
        IF (v_pattern.trigger_type = 'keyword' AND p_user_input ILIKE '%' || v_pattern.trigger_pattern || '%') OR
           (v_pattern.trigger_type = 'exact' AND p_user_input = v_pattern.trigger_pattern) OR
           (v_pattern.trigger_type = 'regex' AND p_user_input ~ v_pattern.trigger_pattern) THEN
            
            -- Apply the pattern
            v_improved_response := v_pattern.response_template;
            
            -- Update usage count
            UPDATE training_patterns 
            SET usage_count = usage_count + 1 
            WHERE id = v_pattern.id;
            
            EXIT; -- Use first matching pattern
        END IF;
    END LOOP;
    
    -- Look for recent corrections for similar inputs
    FOR v_feedback IN 
        SELECT * FROM training_feedback 
        WHERE phase_number = p_phase_number 
        AND feedback_type IN ('alternative_response', 'correction')
        AND applied_to_model = false
        ORDER BY created_at DESC
        LIMIT 5
    LOOP
        -- If we find a very similar situation, use the suggested response
        IF similarity(p_user_input, v_feedback.user_input) > 0.7 THEN
            v_improved_response := COALESCE(v_feedback.suggested_content, v_improved_response);
            
            -- Mark as applied
            UPDATE training_feedback 
            SET applied_to_model = true 
            WHERE id = v_feedback.id;
            
            EXIT;
        END IF;
    END LOOP;
    
    RETURN v_improved_response;
END;
$$;


ALTER FUNCTION "public"."apply_training_feedback"("p_user_input" "text", "p_phase_number" integer, "p_original_response" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."clear_all_sessions"("user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    user_role TEXT;
BEGIN
    -- Check if user is admin
    SELECT role INTO user_role 
    FROM profiles 
    WHERE id = user_id;
    
    IF user_role != 'admin' THEN
        RAISE EXCEPTION 'Unauthorized: Only admins can clear all sessions';
    END IF;
    
    -- Delete all drafted messages
    DELETE FROM drafted_messages;
    
    -- Delete all chat messages
    DELETE FROM chat_messages;
    
    -- Delete all reflection sessions
    DELETE FROM reflection_sessions;
END;
$$;


ALTER FUNCTION "public"."clear_all_sessions"("user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."clear_user_sessions"("user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- Delete user's drafted messages
    DELETE FROM drafted_messages WHERE owner_id = user_id;
    
    -- Delete user's chat messages
    DELETE FROM chat_messages WHERE owner_id = user_id;
    
    -- Delete user's reflection sessions
    DELETE FROM reflection_sessions WHERE owner_id = user_id;
END;
$$;


ALTER FUNCTION "public"."clear_user_sessions"("user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."expire_alignment_codes"() RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  DECLARE
      trial_expired_count INTEGER := 0;
      date_expired_count INTEGER := 0;
      current_time TIMESTAMP WITH TIME ZONE := NOW();
  BEGIN
      -- Expire codes based on trial_ends_at
      UPDATE public.user_alignment_codes
      SET
          status = 'expired',
          updated_at = current_time
      WHERE status = 'active'
        AND trial_ends_at IS NOT NULL
        AND trial_ends_at <= current_time;

      GET DIAGNOSTICS trial_expired_count = ROW_COUNT;

      -- Expire codes based on expires_at
      UPDATE public.user_alignment_codes
      SET
          status = 'expired',
          updated_at = current_time
      WHERE status = 'active'
        AND expires_at IS NOT NULL
        AND expires_at <= current_time;

      GET DIAGNOSTICS date_expired_count = ROW_COUNT;

      RETURN trial_expired_count + date_expired_count;
  END;
  $$;


ALTER FUNCTION "public"."expire_alignment_codes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_active_content"("p_content_type" "public"."content_type") RETURNS TABLE("id" "uuid", "title" "text", "content" "text", "version" integer, "tags" "text"[], "metadata" "jsonb")
    LANGUAGE "plpgsql"
    AS $$
begin
  return query
  select 
    bc.id,
    bc.title, 
    bc.content,
    bc.version,
    bc.tags,
    bc.metadata
  from bealigned_content bc
  where bc.content_type = p_content_type 
    and bc.status = 'active';
end;
$$;


ALTER FUNCTION "public"."get_active_content"("p_content_type" "public"."content_type") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_admin_ids"() RETURNS SETOF "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT id
  FROM profiles
  WHERE user_type IN ('admin', 'super_admin');
END;
$$;


ALTER FUNCTION "public"."get_admin_ids"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_admin_ids"() IS 'Returns all admin and super_admin user IDs. Uses SECURITY DEFINER to bypass RLS.';



CREATE OR REPLACE FUNCTION "public"."get_ai_config"() RETURNS TABLE("model" character varying, "temperature" numeric, "max_tokens" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(ac.model, 'gpt-3.5-turbo'::VARCHAR) as model,
        COALESCE(ac.temperature, 0.7::DECIMAL) as temperature,
        COALESCE(ac.max_tokens, 300) as max_tokens
    FROM ai_configuration ac
    WHERE ac.enabled = true
    LIMIT 1;
    
    -- If no config exists, return defaults
    IF NOT FOUND THEN
        RETURN QUERY
        SELECT 
            'gpt-3.5-turbo'::VARCHAR as model,
            0.7::DECIMAL as temperature,
            300 as max_tokens;
    END IF;
END;
$$;


ALTER FUNCTION "public"."get_ai_config"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_alignment_code_analytics"() RETURNS TABLE("code" character varying, "user_type" "text", "description" "text", "total_users" integer, "active_users" integer, "trial_users" integer, "converted_users" integer, "expired_users" integer, "conversion_rate" numeric, "average_trial_days" numeric, "created_by_email" "text", "created_at" timestamp with time zone, "last_used" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          ac.code,
          ac.user_type,
          ac.description,
          COUNT(uac.id)::INTEGER as total_users,
          COUNT(CASE WHEN uac.status = 'active' THEN 1 END)::INTEGER as active_users,
          COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL AND uac.status = 'active' THEN 1 END)::INTEGER as trial_users,
          COUNT(CASE WHEN uac.status = 'converted' THEN 1 END)::INTEGER as converted_users,
          COUNT(CASE WHEN uac.status = 'expired' THEN 1 END)::INTEGER as expired_users,
          CASE
              WHEN COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END) > 0 THEN
                  ROUND(
                      (COUNT(CASE WHEN uac.status = 'converted' THEN 1 END)::NUMERIC /
                       COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END)::NUMERIC) * 100,
                      2
                  )
              ELSE 0
          END as conversion_rate,
          ROUND(
              AVG(
                  CASE
                      WHEN uac.trial_ends_at IS NOT NULL AND uac.conversion_date IS NOT NULL THEN
                          EXTRACT(days FROM (uac.conversion_date - uac.used_at))
                      ELSE NULL
                  END
              ),
              1
          ) as average_trial_days,
          creator.email as created_by_email,
          ac.created_at,
          MAX(uac.used_at) as last_used
      FROM public.alignment_codes ac
      LEFT JOIN public.user_alignment_codes uac ON ac.id = uac.alignment_code_id
      LEFT JOIN auth.users creator ON ac.created_by = creator.id
      WHERE ac.is_active = true
      GROUP BY ac.code, ac.user_type, ac.description, creator.email, ac.created_at
      ORDER BY total_users DESC, ac.created_at DESC;
  END;
  $$;


ALTER FUNCTION "public"."get_alignment_code_analytics"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) RETURNS TABLE("code" character varying, "total_active_users" bigint, "avg_logins_per_user" numeric, "avg_minutes_per_session" numeric, "extensions_percentage" numeric, "conversion_percentage" numeric, "expiring_in_14_days" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        p_code as code,

        -- Total active users (trial or active subscription)
        COUNT(DISTINCT CASE
            WHEN a.subscription_status IN ('trial', 'active')
            THEN a.user_id
        END) as total_active_users,

        -- Average logins per user
        COALESCE(AVG(a.login_count), 0)::DECIMAL(10,2) as avg_logins_per_user,

        -- Average minutes per session
        COALESCE(AVG(
            CASE
                WHEN a.session_count > 0
                THEN a.total_session_minutes / a.session_count
            END
        ), 0)::DECIMAL(10,2) as avg_minutes_per_session,

        -- Extensions percentage (users who earned extensions)
        CASE
            WHEN COUNT(a.user_id) > 0
            THEN (COUNT(CASE WHEN a.extensions_earned > 0 THEN 1 END)::DECIMAL / COUNT(a.user_id) * 100)
            ELSE 0
        END::DECIMAL(10,2) as extensions_percentage,

        -- Conversion percentage (users who converted to paid)
        CASE
            WHEN COUNT(a.user_id) > 0
            THEN (COUNT(CASE WHEN a.converted_to_paid THEN 1 END)::DECIMAL / COUNT(a.user_id) * 100)
            ELSE 0
        END::DECIMAL(10,2) as conversion_percentage,

        -- Users expiring in 14 days
        COUNT(CASE
            WHEN a.trial_end_date IS NOT NULL
            AND a.trial_end_date BETWEEN NOW() AND NOW() + INTERVAL '14 days'
            AND a.subscription_status = 'trial'
            AND NOT a.converted_to_paid
            THEN 1
        END) as expiring_in_14_days

    FROM public.alignment_code_user_activity a
    WHERE a.alignment_code = p_code
    GROUP BY p_code;
END;
$$;


ALTER FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) IS 'Calculates live analytics for a specific alignment code';



CREATE OR REPLACE FUNCTION "public"."get_default_chat_version"() RETURNS integer
    LANGUAGE "sql" STABLE
    AS $$
  SELECT version FROM chat_versions WHERE is_default = true LIMIT 1;
$$;


ALTER FUNCTION "public"."get_default_chat_version"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_feedback_by_source"("p_source" character varying DEFAULT NULL::character varying) RETURNS TABLE("id" "uuid", "message_id" "text", "session_id" "uuid", "phase_number" integer, "feedback_type" character varying, "feedback_source" character varying, "original_content" "text", "suggested_content" "text", "admin_id" "uuid", "created_at" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        tf.id,
        tf.message_id,
        tf.session_id,
        tf.phase_number,
        tf.feedback_type,
        tf.feedback_source,
        tf.original_content,
        tf.suggested_content,
        tf.admin_id,
        tf.created_at
    FROM training_feedback tf
    WHERE p_source IS NULL OR tf.feedback_source = p_source
    ORDER BY tf.created_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_feedback_by_source"("p_source" character varying) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_phase_by_number"("phase_num" integer) RETURNS TABLE("id" "uuid", "semantic_id" "text", "title" "text", "welcome_prompt" "text", "follow_ups" "jsonb", "expected_intent" "text", "ai_guidance" "text", "transition_rules" "jsonb", "reflection_goal" "text", "validation_keywords" "text"[], "example_response" "text", "phase_order" integer, "is_active" boolean)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    pe.id,
    pe.semantic_id,
    pe.title,
    pe.welcome_prompt,
    pe.follow_ups,
    pe.expected_intent,
    pe.ai_guidance,
    pe.transition_rules,
    pe.reflection_goal,
    pe.validation_keywords,
    pe.example_response,
    pe."order" as phase_order,
    pe.is_active
  FROM phase_prompts_enhanced pe
  WHERE pe."order" = phase_num;
END;
$$;


ALTER FUNCTION "public"."get_phase_by_number"("phase_num" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_phase_by_semantic_id"("phase_id" "text") RETURNS TABLE("id" "uuid", "semantic_id" "text", "title" "text", "welcome_prompt" "text", "follow_ups" "jsonb", "expected_intent" "text", "ai_guidance" "text", "transition_rules" "jsonb", "reflection_goal" "text", "validation_keywords" "text"[], "example_response" "text", "phase_order" integer, "is_active" boolean)
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    pe.id,
    pe.semantic_id,
    pe.title,
    pe.welcome_prompt,
    pe.follow_ups,
    pe.expected_intent,
    pe.ai_guidance,
    pe.transition_rules,
    pe.reflection_goal,
    pe.validation_keywords,
    pe.example_response,
    pe."order" as phase_order,
    pe.is_active
  FROM phase_prompts_enhanced pe
  WHERE pe.semantic_id = phase_id;
END;
$$;


ALTER FUNCTION "public"."get_phase_by_semantic_id"("phase_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_public_reflection_count"() RETURNS bigint
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT COUNT(*) FROM reflection_sessions;
$$;


ALTER FUNCTION "public"."get_public_reflection_count"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_recent_code_usage"("days_back" integer DEFAULT 30) RETURNS TABLE("code" character varying, "user_email" "text", "user_name" "text", "used_at" timestamp with time zone, "status" "text", "trial_ends_at" timestamp with time zone, "days_in_trial" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          uac.code,
          p.email as user_email,
          CONCAT(p.first_name, ' ', p.last_name) as user_name,
          uac.used_at,
          uac.status,
          uac.trial_ends_at,
          CASE
              WHEN uac.trial_ends_at IS NOT NULL THEN
                  EXTRACT(days FROM (NOW() - uac.used_at))::INTEGER
              ELSE NULL
          END as days_in_trial
      FROM public.user_alignment_codes uac
      JOIN public.profiles p ON uac.user_id = p.id
      WHERE uac.used_at >= NOW() - INTERVAL '%s days' % days_back
      ORDER BY uac.used_at DESC;
  END;
  $$;


ALTER FUNCTION "public"."get_recent_code_usage"("days_back" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_top_performing_codes"("limit_count" integer DEFAULT 10) RETURNS TABLE("code" character varying, "user_type" "text", "total_users" integer, "conversion_rate" numeric, "performance_score" numeric)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          ac.code,
          ac.user_type,
          COUNT(uac.id)::INTEGER as total_users,
          CASE
              WHEN COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END) > 0 THEN
                  ROUND(
                      (COUNT(CASE WHEN uac.status = 'converted' THEN 1 END)::NUMERIC /
                       COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END)::NUMERIC) * 100,
                      2
                  )
              ELSE 100
          END as conversion_rate,
          -- Performance score: combines usage volume and conversion rate
          (COUNT(uac.id)::NUMERIC * 0.6) +
          (CASE
              WHEN COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END) > 0 THEN
                  (COUNT(CASE WHEN uac.status = 'converted' THEN 1 END)::NUMERIC /
                   COUNT(CASE WHEN uac.trial_ends_at IS NOT NULL THEN 1 END)::NUMERIC) * 40
              ELSE 40
          END) as performance_score
      FROM public.alignment_codes ac
      LEFT JOIN public.user_alignment_codes uac ON ac.id = uac.alignment_code_id
      WHERE ac.is_active = true
      GROUP BY ac.code, ac.user_type
      ORDER BY performance_score DESC, total_users DESC
      LIMIT limit_count;
  END;
  $$;


ALTER FUNCTION "public"."get_top_performing_codes"("limit_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_trial_status"("p_user_id" "uuid") RETURNS TABLE("code" character varying, "trial_ends_at" timestamp with time zone, "days_remaining" integer, "is_trial_active" boolean, "conversion_price" numeric, "regular_price" numeric)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          uac.code,
          uac.trial_ends_at,
          CASE
              WHEN uac.trial_ends_at IS NOT NULL THEN
                  EXTRACT(days FROM (uac.trial_ends_at - NOW()))::INTEGER
              ELSE NULL
          END as days_remaining,
          CASE
              WHEN uac.trial_ends_at IS NOT NULL AND uac.trial_ends_at > NOW() THEN TRUE
              ELSE FALSE
          END as is_trial_active,
          (uac.metadata->>'conversion_price')::NUMERIC as conversion_price,
          (uac.metadata->>'regular_price')::NUMERIC as regular_price
      FROM public.user_alignment_codes uac
      WHERE uac.user_id = p_user_id
        AND uac.status = 'active'
        AND uac.trial_ends_at IS NOT NULL
      ORDER BY uac.used_at DESC
      LIMIT 1;
  END;
  $$;


ALTER FUNCTION "public"."get_user_trial_status"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text" DEFAULT 'approved'::"text") RETURNS TABLE("id" "uuid", "flow_node" "text", "content" "text", "phase" "text", "kind" "text", "weight" numeric, "vars" "text"[], "tags" "text"[], "steward" "text", "status" "text", "embedding" "public"."vector", "created_at" timestamp with time zone, "updated_at" timestamp with time zone)
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    f.id,
    f.flow_node,
    f.content,
    f.phase,
    f.kind,
    f.weight,
    f.vars,
    f.tags,
    f.steward,
    f.status,
    f.embedding,
    f.created_at,
    f.updated_at
  FROM v3_vector.flows f
  WHERE f.phase = p_phase
    AND f.status = p_status
  ORDER BY COALESCE(f.weight, 0) DESC, f.created_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text") IS 'Query v3_vector.flows table across schema boundary with SECURITY DEFINER. Used by chat-v3 edge function for data-driven response composition.';



CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    INSERT INTO public.profiles (id, email, first_name, last_name)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
        COALESCE(NEW.raw_user_meta_data->>'last_name', '')
    )
    ON CONFLICT (id) DO UPDATE
    SET 
        email = EXCLUDED.email,
        first_name = COALESCE(EXCLUDED.first_name, profiles.first_name),
        last_name = COALESCE(EXCLUDED.last_name, profiles.last_name);
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE LOG 'Error in handle_new_user: %', SQLERRM;
        RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_active_subscription"("check_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  BEGIN
    RETURN EXISTS (
      SELECT 1 FROM public.subscriptions
      WHERE user_id = check_user_id
      AND status IN ('active', 'trialing')
      AND (current_period_end IS NULL OR current_period_end > NOW())
    );
  END;
  $$;


ALTER FUNCTION "public"."has_active_subscription"("check_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."initialize_user_activity_for_code"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- When a user's profile is updated with an alignment code, initialize their activity tracking
    IF NEW.alignment_code_used IS NOT NULL AND NEW.alignment_code_used != OLD.alignment_code_used THEN
        INSERT INTO public.alignment_code_user_activity (
            user_id,
            alignment_code,
            trial_start_date,
            trial_end_date
        )
        SELECT
            NEW.id,
            NEW.alignment_code_used,
            NOW(),
            NOW() + (INTERVAL '1 day' * COALESCE(ac.trial_days, 30))
        FROM public.alignment_codes ac
        WHERE ac.code = NEW.alignment_code_used
        ON CONFLICT (user_id, alignment_code) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."initialize_user_activity_for_code"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_admin"("user_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    SELECT EXISTS (
      SELECT 1 FROM profiles
      WHERE id = user_id
      AND user_type IN ('admin', 'super_admin')
    );
  $$;


ALTER FUNCTION "public"."is_admin"("user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_thread_participant"("thread_uuid" "uuid", "user_uuid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM message_thread_participants
    WHERE thread_id = thread_uuid
    AND user_id = user_uuid
  );
END;
$$;


ALTER FUNCTION "public"."is_thread_participant"("thread_uuid" "uuid", "user_uuid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."learn_from_feedback"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
    v_feedback RECORD;
    v_pattern_exists BOOLEAN;
BEGIN
    -- Process unprocessed feedback
    FOR v_feedback IN 
        SELECT * FROM training_feedback 
        WHERE applied_to_model = false 
        AND feedback_type IN ('alternative_response', 'correction')
        AND suggested_content IS NOT NULL
    LOOP
        -- Check if pattern already exists
        SELECT EXISTS(
            SELECT 1 FROM training_patterns 
            WHERE trigger_pattern = v_feedback.user_input 
            AND phase_number = v_feedback.phase_number
        ) INTO v_pattern_exists;
        
        IF NOT v_pattern_exists THEN
            -- Create new pattern
            INSERT INTO training_patterns (
                phase_number,
                trigger_pattern,
                trigger_type,
                response_template,
                learned_from_feedback_ids,
                confidence_score,
                requires_review
            ) VALUES (
                v_feedback.phase_number,
                v_feedback.user_input,
                'exact',
                v_feedback.suggested_content,
                ARRAY[v_feedback.id],
                CASE 
                    WHEN v_feedback.priority = 'critical' THEN 0.9
                    WHEN v_feedback.priority = 'high' THEN 0.7
                    ELSE 0.5
                END,
                v_feedback.priority != 'critical' -- Review unless critical
            );
        ELSE
            -- Update existing pattern
            UPDATE training_patterns 
            SET response_template = v_feedback.suggested_content,
                learned_from_feedback_ids = array_append(learned_from_feedback_ids, v_feedback.id),
                confidence_score = LEAST(confidence_score + 0.1, 1.0),
                updated_at = CURRENT_TIMESTAMP
            WHERE trigger_pattern = v_feedback.user_input 
            AND phase_number = v_feedback.phase_number;
        END IF;
        
        -- Mark feedback as processed
        UPDATE training_feedback 
        SET applied_to_model = true 
        WHERE id = v_feedback.id;
    END LOOP;
END;
$$;


ALTER FUNCTION "public"."learn_from_feedback"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_reflection_turn_metrics"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if NEW.role = 'assistant' then
    NEW.total_tokens_est := coalesce(NEW.prompt_tokens_est,0) + coalesce(NEW.completion_tokens_est,0);
    NEW.total_cost_est_usd := coalesce(NEW.input_cost_est_usd,0) + coalesce(NEW.output_cost_est_usd,0);
  end if;
  return NEW;
end;
$$;


ALTER FUNCTION "public"."log_reflection_turn_metrics"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision DEFAULT 0.7, "match_count" integer DEFAULT 5, "filter_phase" integer DEFAULT NULL::integer) RETURNS TABLE("id" "uuid", "parent_content_id" "uuid", "content" "text", "phase_number" integer, "situation_tags" "text"[], "similarity" double precision, "metadata" "jsonb")
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    bealigned_content_chunks.id,
    bealigned_content_chunks.parent_content_id,
    bealigned_content_chunks.content,
    bealigned_content_chunks.phase_number,
    bealigned_content_chunks.situation_tags,
    1 - (bealigned_content_chunks.embedding::vector <=> query_embedding) AS similarity,
    bealigned_content_chunks.metadata
  FROM bealigned_content_chunks
  WHERE
    -- Only include chunks with embeddings
    bealigned_content_chunks.embedding IS NOT NULL
    -- Filter by phase if specified
    AND (filter_phase IS NULL OR bealigned_content_chunks.phase_number = filter_phase OR bealigned_content_chunks.phase_number IS NULL)
    -- Only return results above threshold
    AND 1 - (bealigned_content_chunks.embedding::vector <=> query_embedding) > match_threshold
  ORDER BY bealigned_content_chunks.embedding::vector <=> query_embedding
  LIMIT match_count;
END;
$$;


ALTER FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer, "filter_phase" integer) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer, "filter_phase" integer) IS 'Performs semantic similarity search on bealigned_content_chunks using cosine distance. Returns chunks similar to the query embedding.';



CREATE OR REPLACE FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision DEFAULT 0.7, "match_count" integer DEFAULT 3) RETURNS TABLE("id" "uuid", "title" "text", "content_type" "text", "tags" "text"[], "similarity" double precision, "metadata" "jsonb")
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    bealigned_content.id,
    bealigned_content.title,
    bealigned_content.content_type,
    bealigned_content.tags,
    1 - (bealigned_content.embedding::vector <=> query_embedding) AS similarity,
    bealigned_content.metadata
  FROM bealigned_content
  WHERE
    bealigned_content.embedding IS NOT NULL
    AND bealigned_content.status = 'active'
    AND 1 - (bealigned_content.embedding::vector <=> query_embedding) > match_threshold
  ORDER BY bealigned_content.embedding::vector <=> query_embedding
  LIMIT match_count;
END;
$$;


ALTER FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) IS 'Performs semantic similarity search on bealigned_content (main documents) using cosine distance.';



CREATE OR REPLACE FUNCTION "public"."notify_new_contact_message"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."notify_new_contact_message"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."promote_feedback_to_exemplar"("p_id" "uuid", "p_embedding" "public"."vector") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  f admin_feedback%ROWTYPE;
  new_id UUID;
BEGIN
  -- Get the approved feedback
  SELECT * INTO f FROM admin_feedback WHERE id = p_id AND status = 'approved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Feedback % not found or not approved', p_id;
  END IF;

  -- Insert into exemplars
  INSERT INTO v3_vector.exemplars (
    phase,
    why,
    input_snippet,
    response_snippet,
    tags,
    steward,
    status,
    version_tag,
    governance_hash,
    embedding
  )
  VALUES (
    COALESCE(f.phase, 'unknown'),
    COALESCE(f.why, 'unspecified'),
    LEFT(f.model_reply, 1500),
    LEFT(f.admin_reply, 1500),
    COALESCE(f.tags, '{}'),
    COALESCE(f.steward, 'admin'),
    'approved',
    TO_CHAR(NOW(), 'YYYY-"Q"Q'),
    f.governance_hash,
    p_embedding
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;


ALTER FUNCTION "public"."promote_feedback_to_exemplar"("p_id" "uuid", "p_embedding" "public"."vector") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer DEFAULT NULL::integer, "similarity_threshold" double precision DEFAULT 0.3, "match_count" integer DEFAULT 5) RETURNS TABLE("id" "uuid", "parent_content_id" "uuid", "chunk_index" integer, "chunk_content" "text", "phase_number" integer, "situation_tags" "text"[], "similarity" double precision, "content_type" "text", "content_title" "text")
    LANGUAGE "plpgsql"
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          ch.id,
          ch.parent_content_id,
          ch.chunk_index,
          ch.content as chunk_content,
          ch.phase_number,
          ch.situation_tags,
          (1 - (ch.embedding <=> query_embedding)) as similarity,
          c.content_type::text,
          c.title as content_title
      FROM bealigned_content_chunks ch
      JOIN bealigned_content c ON ch.parent_content_id = c.id
      WHERE
          ch.embedding IS NOT NULL
          AND c.status = 'active'
          AND (p_phase_number IS NULL OR ch.phase_number = p_phase_number OR ch.phase_number IS NULL)
          AND (1 - (ch.embedding <=> query_embedding)) >= similarity_threshold
      ORDER BY similarity DESC
      LIMIT match_count;
  END;
  $$;


ALTER FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "similarity_threshold" double precision, "match_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer DEFAULT NULL::integer, "p_situation_tags" "text"[] DEFAULT NULL::"text"[], "similarity_threshold" double precision DEFAULT 0.7, "match_count" integer DEFAULT 5) RETURNS TABLE("chunk_id" "uuid", "parent_content_id" "uuid", "content_type" "public"."content_type", "chunk_content" "text", "similarity" double precision, "phase_number" integer, "situation_tags" "text"[])
    LANGUAGE "plpgsql"
    AS $$
begin
  return query
  select 
    cc.id as chunk_id,
    cc.parent_content_id,
    bc.content_type,
    cc.content as chunk_content,
    1 - (cc.embedding <=> query_embedding) as similarity,
    cc.phase_number,
    cc.situation_tags
  from bealigned_content_chunks cc
  join bealigned_content bc on cc.parent_content_id = bc.id
  where bc.status = 'active'
    and cc.embedding is not null
    and (p_phase_number is null or cc.phase_number = p_phase_number)
    and (p_situation_tags is null or cc.situation_tags && p_situation_tags)
    and 1 - (cc.embedding <=> query_embedding) > similarity_threshold
  order by cc.embedding <=> query_embedding
  limit match_count;
end;
$$;


ALTER FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "p_situation_tags" "text"[], "similarity_threshold" double precision, "match_count" integer) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "p_situation_tags" "text"[], "similarity_threshold" double precision, "match_count" integer) IS 'Searches content chunks with phase and situation filtering for precise guidance';



CREATE OR REPLACE FUNCTION "public"."search_content_by_similarity"("query_embedding" "public"."vector", "content_types" "text"[] DEFAULT NULL::"text"[], "similarity_threshold" double precision DEFAULT 0.5, "match_count" integer DEFAULT 5) RETURNS TABLE("id" "uuid", "title" "text", "content_type" "text", "content" "text", "similarity" double precision, "chunk_content" "text")
    LANGUAGE "plpgsql"
    AS $$
  BEGIN
      RETURN QUERY
      SELECT
          c.id,
          c.title,
          c.content_type::text,
          c.content,
          (1 - (ch.embedding <=> query_embedding)) as similarity,
          ch.content as chunk_content
      FROM bealigned_content_chunks ch
      JOIN bealigned_content c ON ch.parent_content_id = c.id
      WHERE
          ch.embedding IS NOT NULL
          AND c.status = 'active'
          AND (content_types IS NULL OR c.content_type::text = ANY(content_types))
          AND (1 - (ch.embedding <=> query_embedding)) >= similarity_threshold
      ORDER BY similarity DESC
      LIMIT match_count;
  END;
  $$;


ALTER FUNCTION "public"."search_content_by_similarity"("query_embedding" "public"."vector", "content_types" "text"[], "similarity_threshold" double precision, "match_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_app_access_status"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    -- When alignment_code_used is updated, sync the app_access_status
    IF NEW.alignment_code_used IS NOT NULL AND (OLD.alignment_code_used IS NULL OR NEW.alignment_code_used != OLD.alignment_code_used) THEN
        UPDATE public.profiles
        SET app_access_status = (
            SELECT app_access_status
            FROM public.alignment_codes
            WHERE code = NEW.alignment_code_used
            LIMIT 1
        )
        WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."sync_app_access_status"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trigger_learn_from_feedback"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    -- Only process critical feedback immediately
    IF NEW.priority = 'critical' THEN
        PERFORM learn_from_feedback();
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trigger_learn_from_feedback"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_faq_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_faq_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_founders_videos_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
  BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
  END;
  $$;


ALTER FUNCTION "public"."update_founders_videos_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_message_thread_timestamp"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  UPDATE message_threads
  SET updated_at = NOW()
  WHERE id = NEW.thread_id;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_message_thread_timestamp"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") RETURNS TABLE("success" boolean, "user_type" "text", "message" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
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


ALTER FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") IS 'Applies an alignment code to a user profile and copies the post_tour_landing_route preference from the code to the user''s profile';



CREATE OR REPLACE FUNCTION "public"."validate_alignment_code"("p_code" character varying) RETURNS TABLE("success" boolean, "user_type" "text", "message" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
  DECLARE
      code_exists BOOLEAN := FALSE;
      code_active BOOLEAN := FALSE;
      code_user_type TEXT := 'user';
  BEGIN
      -- Simple check if code exists and is active
      SELECT EXISTS(
          SELECT 1 FROM public.alignment_codes
          WHERE code = p_code AND is_active = true
      ), ac.user_type
      INTO code_exists, code_user_type
      FROM public.alignment_codes ac
      WHERE ac.code = p_code AND ac.is_active = true
      LIMIT 1;

      IF code_exists THEN
          RETURN QUERY SELECT TRUE, code_user_type, 'Alignment code is valid';
      ELSE
          RETURN QUERY SELECT FALSE, 'user'::TEXT, 'Invalid alignment code';
      END IF;
  END;
  $$;


ALTER FUNCTION "public"."validate_alignment_code"("p_code" character varying) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_temperature_for_version"("p_version" integer, "p_temperature" numeric) RETURNS boolean
    LANGUAGE "sql" STABLE
    AS $$
  SELECT p_temperature BETWEEN cv.temperature_min AND cv.temperature_max
  FROM chat_versions cv
  WHERE cv.version = p_version;
$$;


ALTER FUNCTION "public"."validate_temperature_for_version"("p_version" integer, "p_temperature" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_tokens_for_version"("p_version" integer, "p_max_tokens" integer) RETURNS boolean
    LANGUAGE "sql" STABLE
    AS $$
  SELECT p_max_tokens <= cv.max_tokens_cap
  FROM chat_versions cv
  WHERE cv.version = p_version;
$$;


ALTER FUNCTION "public"."validate_tokens_for_version"("p_version" integer, "p_max_tokens" integer) OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "v3_vector"."exemplars" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "phase" "text" NOT NULL,
    "why" "text" NOT NULL,
    "input_snippet" "text" NOT NULL,
    "response_snippet" "text" NOT NULL,
    "embedding" "public"."vector"(1536) NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source_ref" "text",
    "steward" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "risk_level" "text" DEFAULT 'low'::"text",
    "version_tag" "text",
    "governance_hash" "text",
    "reviewed_by" "text",
    "reviewed_at" timestamp with time zone
);


ALTER TABLE "v3_vector"."exemplars" OWNER TO "postgres";


COMMENT ON COLUMN "v3_vector"."exemplars"."reviewed_by" IS 'Admin user who approved/rejected this exemplar';



COMMENT ON COLUMN "v3_vector"."exemplars"."reviewed_at" IS 'Timestamp when this exemplar was reviewed';



CREATE OR REPLACE VIEW "public"."admin_coaching_approved" AS
 SELECT "id",
    "phase",
    "why",
    "input_snippet",
    "response_snippet",
    "tags",
    "steward",
    "status",
    "version_tag",
    "reviewed_by",
    "reviewed_at",
    "created_at",
    "source_ref"
   FROM "v3_vector"."exemplars"
  WHERE (("status" = 'approved'::"text") AND ('coaching'::"text" = ANY ("tags")))
  ORDER BY "reviewed_at" DESC NULLS LAST;


ALTER VIEW "public"."admin_coaching_approved" OWNER TO "postgres";


COMMENT ON VIEW "public"."admin_coaching_approved" IS 'Approved coaching feedback with review metadata';



CREATE OR REPLACE VIEW "public"."admin_coaching_drafts" AS
 SELECT "id",
    "phase",
    "why",
    "input_snippet",
    "response_snippet",
    "tags",
    "steward",
    "status",
    "version_tag",
    "created_at",
    "source_ref"
   FROM "v3_vector"."exemplars"
  WHERE (("status" = 'draft'::"text") AND ('coaching'::"text" = ANY ("tags")))
  ORDER BY "created_at" DESC;


ALTER VIEW "public"."admin_coaching_drafts" OWNER TO "postgres";


COMMENT ON VIEW "public"."admin_coaching_drafts" IS 'Draft coaching feedback pending review';



CREATE TABLE IF NOT EXISTS "public"."admin_feedback" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "session_id" "uuid" NOT NULL,
    "turn_id" bigint NOT NULL,
    "phase" "text",
    "why" "text",
    "model_reply" "text" NOT NULL,
    "admin_reply" "text" NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "steward" "text" DEFAULT 'admin'::"text",
    "note" "text",
    "status" "text" DEFAULT 'proposed'::"text" NOT NULL,
    "governance_hash" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "approved_at" timestamp with time zone
);


ALTER TABLE "public"."admin_feedback" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."admin_notification_preferences" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "survey_responses_in_app" boolean DEFAULT true,
    "survey_responses_email" boolean DEFAULT false,
    "survey_responses_frequency" "text" DEFAULT 'immediate'::"text",
    "deep_think_requests_in_app" boolean DEFAULT true,
    "deep_think_requests_email" boolean DEFAULT true,
    "user_signups_in_app" boolean DEFAULT false,
    "user_signups_email" boolean DEFAULT false,
    "reflection_milestones_in_app" boolean DEFAULT false,
    "reflection_milestones_email" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "admin_notification_preferences_survey_responses_frequency_check" CHECK (("survey_responses_frequency" = ANY (ARRAY['immediate'::"text", 'daily'::"text", 'weekly'::"text"])))
);


ALTER TABLE "public"."admin_notification_preferences" OWNER TO "postgres";


COMMENT ON TABLE "public"."admin_notification_preferences" IS 'Admin notification preferences for various event types';



COMMENT ON COLUMN "public"."admin_notification_preferences"."survey_responses_frequency" IS 'When to send: immediate, daily digest, or weekly summary';



CREATE TABLE IF NOT EXISTS "v3_vector"."flows" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "flow_node" "text" NOT NULL,
    "content" "text" NOT NULL,
    "embedding" "public"."vector"(1536),
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source_ref" "text",
    "steward" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "risk_level" "text" DEFAULT 'low'::"text",
    "version_tag" "text",
    "governance_hash" "text",
    "phase" "text",
    "kind" "text",
    "weight" numeric DEFAULT 1.0,
    "vars" "text"[] DEFAULT '{}'::"text"[]
);


ALTER TABLE "v3_vector"."flows" OWNER TO "postgres";


COMMENT ON TABLE "v3_vector"."flows" IS 'Phase-based guidance snippets with family tagging for bridge vs nudge separation';



COMMENT ON COLUMN "v3_vector"."flows"."kind" IS 'Type of flow snippet: ack, bridge, contain, nudge, prompt';



COMMENT ON COLUMN "v3_vector"."flows"."weight" IS 'Boost weight for scoring (higher = more likely to be selected)';



COMMENT ON COLUMN "v3_vector"."flows"."vars" IS 'Variable placeholders in content (e.g., {value}, {feeling}, {childName})';



CREATE OR REPLACE VIEW "public"."admin_phase_health" AS
 SELECT "phase",
    "count"(*) FILTER (WHERE ("table_name" = 'flows'::"text")) AS "flow_snippets",
    "count"(*) FILTER (WHERE ("table_name" = 'exemplars'::"text")) AS "exemplar_snippets",
    "count"(*) AS "total_snippets",
    "round"(((100.0 * ("count"(*) FILTER (WHERE ("table_name" = 'flows'::"text")))::numeric) / (NULLIF("count"(*), 0))::numeric), 1) AS "pct_flows",
    "round"(((100.0 * ("count"(*) FILTER (WHERE ("table_name" = 'exemplars'::"text")))::numeric) / (NULLIF("count"(*), 0))::numeric), 1) AS "pct_exemplars"
   FROM ( SELECT 'flows'::"text" AS "table_name",
            "flows"."phase"
           FROM "v3_vector"."flows"
          WHERE ("flows"."status" = 'approved'::"text")
        UNION ALL
         SELECT 'exemplars'::"text",
            "exemplars"."phase"
           FROM "v3_vector"."exemplars"
          WHERE ("exemplars"."status" = 'approved'::"text")) "t"
  GROUP BY "phase"
  ORDER BY "phase";


ALTER VIEW "public"."admin_phase_health" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_configuration" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "model" character varying(50) DEFAULT 'gpt-3.5-turbo'::character varying NOT NULL,
    "temperature" numeric(2,1) DEFAULT 0.7 NOT NULL,
    "max_tokens" integer DEFAULT 300 NOT NULL,
    "enabled" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."ai_configuration" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."aligned_insights_queue" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "session_id" "uuid" NOT NULL,
    "requested_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "due_at" timestamp with time zone,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."aligned_insights_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."alignment_code_user_activity" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "alignment_code" character varying(50) NOT NULL,
    "login_count" integer DEFAULT 0,
    "last_login_at" timestamp with time zone,
    "first_login_at" timestamp with time zone DEFAULT "now"(),
    "total_session_minutes" numeric(10,2) DEFAULT 0,
    "session_count" integer DEFAULT 0,
    "extensions_earned" integer DEFAULT 0,
    "extensions_eligible" boolean DEFAULT false,
    "converted_to_paid" boolean DEFAULT false,
    "conversion_date" timestamp with time zone,
    "trial_start_date" timestamp with time zone DEFAULT "now"(),
    "trial_end_date" timestamp with time zone,
    "subscription_status" "text" DEFAULT 'trial'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."alignment_code_user_activity" OWNER TO "postgres";


COMMENT ON TABLE "public"."alignment_code_user_activity" IS 'Tracks user activity and analytics per alignment code for the admin dashboard';



CREATE TABLE IF NOT EXISTS "public"."alignment_codes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "code" character varying(50) NOT NULL,
    "user_type" "text" NOT NULL,
    "description" "text",
    "max_uses" integer,
    "current_uses" integer DEFAULT 0,
    "expires_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "is_active" boolean DEFAULT true,
    "subscription_tier" "text" DEFAULT 'premium'::"text",
    "trial_days" integer DEFAULT 45,
    "conversion_price" numeric(10,2) DEFAULT 49.95,
    "regular_price" numeric(10,2) DEFAULT 79.95,
    "bonus_conditions" "jsonb" DEFAULT '{}'::"jsonb",
    "auto_expire_behavior" "text" DEFAULT 'require_payment'::"text",
    "requires_approval" boolean DEFAULT false,
    "app_access_status" "text" DEFAULT 'full_access'::"text",
    "custom_landing_message" "jsonb",
    "post_tour_landing_route" "text" DEFAULT 'chat'::"text",
    CONSTRAINT "alignment_codes_post_tour_landing_route_check" CHECK (("post_tour_landing_route" = ANY (ARRAY['dashboard'::"text", 'chat'::"text"])))
);


ALTER TABLE "public"."alignment_codes" OWNER TO "postgres";


COMMENT ON TABLE "public"."alignment_codes" IS 'Alignment codes control user access and onboarding. BeFlow1 provides unrestricted access for up to 20 users.';



COMMENT ON COLUMN "public"."alignment_codes"."requires_approval" IS 'When true, users must be approved by admin before gaining full access';



COMMENT ON COLUMN "public"."alignment_codes"."app_access_status" IS 'Controls app access: full_access, restrict_with_landing, approval_required, disabled';



COMMENT ON COLUMN "public"."alignment_codes"."custom_landing_message" IS 'Custom message shown on landing page for restricted codes';



COMMENT ON COLUMN "public"."alignment_codes"."post_tour_landing_route" IS 'Controls where users land after completing the app tour: "dashboard" or "chat". Copied to user profile when code is used.';



CREATE TABLE IF NOT EXISTS "public"."bealigned_content" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "content_type" "public"."content_type" NOT NULL,
    "title" "text" NOT NULL,
    "content" "text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "status" "public"."content_status" DEFAULT 'draft'::"public"."content_status" NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "embedding" "public"."vector"(1536),
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."bealigned_content" OWNER TO "postgres";


COMMENT ON TABLE "public"."bealigned_content" IS 'Versioned BeAligned content with vector embeddings (NEW)';



CREATE TABLE IF NOT EXISTS "public"."bealigned_content_chunks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "parent_content_id" "uuid",
    "chunk_index" integer NOT NULL,
    "content" "text" NOT NULL,
    "embedding" "public"."vector"(1536),
    "phase_number" integer,
    "situation_tags" "text"[] DEFAULT '{}'::"text"[],
    "created_at" timestamp with time zone DEFAULT "now"(),
    "metadata" "jsonb"
);


ALTER TABLE "public"."bealigned_content_chunks" OWNER TO "postgres";


COMMENT ON TABLE "public"."bealigned_content_chunks" IS 'Searchable content chunks for semantic retrieval (NEW)';



CREATE TABLE IF NOT EXISTS "public"."chat_versions" (
    "version" integer NOT NULL,
    "display_name" "text" NOT NULL,
    "edge_function_name" "text" NOT NULL,
    "default_model" "text" NOT NULL,
    "default_temperature" numeric NOT NULL,
    "default_max_tokens" integer NOT NULL,
    "temperature_min" numeric DEFAULT 0 NOT NULL,
    "temperature_max" numeric DEFAULT 1.2 NOT NULL,
    "max_tokens_cap" integer DEFAULT 2000 NOT NULL,
    "phase_token_overrides" "jsonb",
    "scoring_module" "text",
    "retrieval_module" "text",
    "prompts_module" "text",
    "is_default" boolean DEFAULT false NOT NULL,
    "is_admin_only" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_enabled" boolean DEFAULT true NOT NULL,
    CONSTRAINT "chat_versions_default_max_tokens_check" CHECK (("default_max_tokens" > 0)),
    CONSTRAINT "chat_versions_default_temperature_check" CHECK ((("default_temperature" >= (0)::numeric) AND ("default_temperature" <= (2)::numeric))),
    CONSTRAINT "chat_versions_temperature_max_check" CHECK ((("temperature_max" >= (0)::numeric) AND ("temperature_max" <= (2)::numeric))),
    CONSTRAINT "chat_versions_temperature_min_check" CHECK ((("temperature_min" >= (0)::numeric) AND ("temperature_min" <= (2)::numeric)))
);


ALTER TABLE "public"."chat_versions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."coaching_session_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "first_name" "text" NOT NULL,
    "contact_method" "text" NOT NULL,
    "time_zone" "text" NOT NULL,
    "coparenting_situation" "text" NOT NULL,
    "children_ages" "text"[] NOT NULL,
    "primary_focus" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "coach_notes" "text",
    "scheduled_at" timestamp with time zone,
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "contact_email" "text",
    "contact_phone" "text",
    CONSTRAINT "coaching_session_requests_contact_method_check" CHECK (("contact_method" = ANY (ARRAY['email'::"text", 'text'::"text", 'phone'::"text"]))),
    CONSTRAINT "coaching_session_requests_coparenting_situation_check" CHECK (("coparenting_situation" = ANY (ARRAY['divorced'::"text", 'never_married'::"text", 'remarried'::"text"]))),
    CONSTRAINT "coaching_session_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'contacted'::"text", 'scheduled'::"text", 'completed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."coaching_session_requests" OWNER TO "postgres";


COMMENT ON TABLE "public"."coaching_session_requests" IS 'Stores requests for free first win coaching sessions';



CREATE TABLE IF NOT EXISTS "public"."community_post_comments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "post_id" "uuid",
    "user_id" "uuid",
    "author_name" "text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."community_post_comments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."community_post_likes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "post_id" "uuid",
    "user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."community_post_likes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."community_posts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "author_name" "text" NOT NULL,
    "content" "text" NOT NULL,
    "media_url" "text",
    "media_type" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "likes" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "approved_at" timestamp with time zone,
    "approved_by" "uuid",
    "badge" "text",
    CONSTRAINT "community_posts_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."community_posts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."completion_patterns" (
    "id" integer NOT NULL,
    "phase_number" integer,
    "pattern_type" "text" NOT NULL,
    "pattern_regex" "text",
    "threshold_value" numeric(10,2),
    "description" "text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."completion_patterns" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."completion_patterns_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."completion_patterns_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."completion_patterns_id_seq" OWNED BY "public"."completion_patterns"."id";



CREATE TABLE IF NOT EXISTS "public"."completion_signals" (
    "id" integer NOT NULL,
    "signal_text" "text" NOT NULL,
    "applies_to_phases" integer[] NOT NULL,
    "signal_type" "text" DEFAULT 'explicit'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."completion_signals" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."completion_signals_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."completion_signals_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."completion_signals_id_seq" OWNED BY "public"."completion_signals"."id";



CREATE TABLE IF NOT EXISTS "public"."contact_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sender_name" "text" NOT NULL,
    "sender_email" "text" NOT NULL,
    "message" "text" NOT NULL,
    "recipient_user_id" "uuid",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."contact_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."conversation_traces" (
    "id" bigint NOT NULL,
    "session_id" "uuid" NOT NULL,
    "turn_index" integer NOT NULL,
    "phase" "text" NOT NULL,
    "substate" "text",
    "phase_emoji" "text",
    "user_input" "text" NOT NULL,
    "ai_response" "text" NOT NULL,
    "readiness" numeric,
    "phase_advanced" boolean DEFAULT false NOT NULL,
    "next_phase" "text",
    "force_advanced" boolean DEFAULT false,
    "reprompt_count" integer DEFAULT 0,
    "decision" "text",
    "model" "text",
    "temperature" numeric,
    "max_output_tokens" integer,
    "chat_version" integer,
    "retrieved_ids" "jsonb",
    "correction_id" "uuid",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "conversation_traces_readiness_check" CHECK ((("readiness" >= (0)::numeric) AND ("readiness" <= (1)::numeric)))
);


ALTER TABLE "public"."conversation_traces" OWNER TO "postgres";


COMMENT ON TABLE "public"."conversation_traces" IS 'Detailed trace log of AI conversation turns for debugging, analytics, and governance';



COMMENT ON COLUMN "public"."conversation_traces"."session_id" IS 'FK to reflection_sessions';



COMMENT ON COLUMN "public"."conversation_traces"."turn_index" IS 'Sequential turn number within the session';



COMMENT ON COLUMN "public"."conversation_traces"."phase" IS 'Phase identifier (issue, feelings, why, perspective, options, choose, message)';



COMMENT ON COLUMN "public"."conversation_traces"."substate" IS 'For complex phases like Phase 7, tracks substate (integrate, option, coauthor, etc.)';



COMMENT ON COLUMN "public"."conversation_traces"."phase_emoji" IS 'Emoji representation of the phase (e.g., 🌿 for issue, 🌊 for feelings). Used for phase markers and admin displays.';



COMMENT ON COLUMN "public"."conversation_traces"."readiness" IS 'AI-assessed readiness score (0.0-1.0) for phase advancement';



COMMENT ON COLUMN "public"."conversation_traces"."phase_advanced" IS 'Whether this turn resulted in phase advancement';



COMMENT ON COLUMN "public"."conversation_traces"."next_phase" IS 'Next phase after this turn';



COMMENT ON COLUMN "public"."conversation_traces"."force_advanced" IS 'Whether advancement was forced due to max reprompts';



COMMENT ON COLUMN "public"."conversation_traces"."reprompt_count" IS 'Number of follow-up prompts in current phase';



COMMENT ON COLUMN "public"."conversation_traces"."decision" IS 'Flow decision made by engine (advance, contain, offer_deepthink, etc.)';



COMMENT ON COLUMN "public"."conversation_traces"."chat_version" IS 'Chat version used (1, 2, or 3)';



COMMENT ON COLUMN "public"."conversation_traces"."retrieved_ids" IS 'JSONB array of retrieved vector content IDs with scores';



COMMENT ON COLUMN "public"."conversation_traces"."correction_id" IS 'FK to admin_feedback if this turn was corrected by admin';



COMMENT ON COLUMN "public"."conversation_traces"."metadata" IS 'Flexible JSONB storage for signals, context, or phase-specific data';



CREATE SEQUENCE IF NOT EXISTS "public"."conversation_traces_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."conversation_traces_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."conversation_traces_id_seq" OWNED BY "public"."conversation_traces"."id";



CREATE TABLE IF NOT EXISTS "public"."faq_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "category" "text" NOT NULL,
    "question" "text" NOT NULL,
    "answer" "text" NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "is_published" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "public"."faq_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."feedback_surveys" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "reflection_id" "uuid",
    "helpfulness_rating" integer NOT NULL,
    "clarity_level" "text" NOT NULL,
    "feeling_word" "text",
    "additional_feedback" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()) NOT NULL,
    CONSTRAINT "feedback_surveys_clarity_level_check" CHECK (("clarity_level" = ANY (ARRAY['yes'::"text", 'somewhat'::"text", 'no'::"text"]))),
    CONSTRAINT "feedback_surveys_helpfulness_rating_check" CHECK ((("helpfulness_rating" >= 1) AND ("helpfulness_rating" <= 5)))
);


ALTER TABLE "public"."feedback_surveys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."flow_config" (
    "phase" "text" NOT NULL,
    "next_phase" "text" NOT NULL,
    "min_readiness_to_advance" numeric DEFAULT 0.7 NOT NULL,
    "max_reprompts" integer DEFAULT 2 NOT NULL,
    "allow_deepthink" boolean DEFAULT false NOT NULL,
    "substate_order" "text"[],
    "enabled" boolean DEFAULT true NOT NULL,
    "version_tag" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."flow_config" OWNER TO "postgres";


COMMENT ON TABLE "public"."flow_config" IS 'Phase-level configuration for v3 flow system. Enables runtime tuning without code deploys.';



COMMENT ON COLUMN "public"."flow_config"."phase" IS 'Phase identifier: issue, feelings, why, perspective, options, choose, message';



COMMENT ON COLUMN "public"."flow_config"."next_phase" IS 'Next phase on successful completion. Use "final" for last phase.';



COMMENT ON COLUMN "public"."flow_config"."min_readiness_to_advance" IS 'Minimum readiness score (0.0-1.0) required to advance to next phase';



COMMENT ON COLUMN "public"."flow_config"."max_reprompts" IS 'Maximum number of follow-up prompts before forcing advance';



COMMENT ON COLUMN "public"."flow_config"."allow_deepthink" IS 'Whether this phase can trigger Deep Think Mode (48hr pause for human insights)';



COMMENT ON COLUMN "public"."flow_config"."substate_order" IS 'For complex phases (like message), ordered list of substates to traverse';



COMMENT ON COLUMN "public"."flow_config"."enabled" IS 'Kill switch - set false to disable phase';



CREATE TABLE IF NOT EXISTS "public"."founder_soundbite_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "situation" "text" NOT NULL,
    "priority_level" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "audio_url" "text",
    "response_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    CONSTRAINT "founder_soundbite_requests_priority_level_check" CHECK (("priority_level" = ANY (ARRAY['low'::"text", 'medium'::"text", 'high'::"text"]))),
    CONSTRAINT "founder_soundbite_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'in_progress'::"text", 'completed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."founder_soundbite_requests" OWNER TO "postgres";


COMMENT ON TABLE "public"."founder_soundbite_requests" IS 'Stores user requests for personalized audio messages from the founder';



CREATE TABLE IF NOT EXISTS "public"."founders_voice_videos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "question" "text" NOT NULL,
    "duration_seconds" integer,
    "video_url" "text",
    "thumbnail_url" "text",
    "plays" integer DEFAULT 0,
    "display_order" integer NOT NULL,
    "is_published" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."founders_voice_videos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_deepthink_defs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "trigger_phase" "public"."guide_phase_key" NOT NULL,
    "trigger_type" "text" NOT NULL,
    "title" "text" DEFAULT 'Deep Think - Aligned Insight'::"text" NOT NULL,
    "description" "text",
    "invite_prompt" "text" NOT NULL,
    "acceptance_message" "text",
    "decline_message" "text",
    "backend_notes" "text",
    "review_guidance" "jsonb",
    "turnaround_hours" integer DEFAULT 48,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."guide_deepthink_defs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_eval_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid",
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "turn_index" integer NOT NULL,
    "signals_matched" "text"[],
    "readiness_before" numeric(4,3),
    "readiness_after" numeric(4,3),
    "decision" "text",
    "reason" "text",
    "used_snippet_ids" "uuid"[],
    "deepthink_invoked" boolean DEFAULT false,
    "deepthink_invocation_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_eval_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_global_principles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "category" "text" NOT NULL,
    "description" "text",
    "examples" "jsonb",
    "weight" smallint DEFAULT 1,
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_global_principles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_defs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "phase_label" "text" NOT NULL,
    "purpose" "text" NOT NULL,
    "welcome_prompt" "text",
    "min_turns" smallint DEFAULT 1,
    "hard_max_turns" smallint,
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_phase_defs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_overlays" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "donts" "text"[],
    "dos" "text"[],
    "example_pairs" "jsonb",
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_phase_overlays" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_thresholds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "readiness_min" numeric(4,3) DEFAULT 0.70 NOT NULL,
    "require_signal" boolean DEFAULT true,
    "soft_advance" "jsonb",
    "force_contain_first_turn" boolean DEFAULT true,
    "hard_block_tags" "text"[],
    "deepthink_trigger" "jsonb" DEFAULT '{"enabled": false}'::"jsonb",
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_phase_thresholds" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."guide_phase_runtime" AS
 SELECT "d"."set_id",
    "d"."phase",
    "d"."phase_label",
    "d"."purpose",
    "d"."welcome_prompt",
    "t"."readiness_min",
    "t"."require_signal",
    "t"."soft_advance",
    "t"."force_contain_first_turn",
    "t"."hard_block_tags",
    "t"."deepthink_trigger"
   FROM ("public"."guide_phase_defs" "d"
     JOIN "public"."guide_phase_thresholds" "t" ON ((("t"."set_id" = "d"."set_id") AND ("t"."phase" = "d"."phase"))));


ALTER VIEW "public"."guide_phase_runtime" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_sets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "is_active" boolean DEFAULT false NOT NULL,
    "created_by" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "activated_at" timestamp with time zone
);


ALTER TABLE "public"."guide_phase_sets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_signals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "keywords" "text"[],
    "regexes" "text"[],
    "semantic_hints" "jsonb",
    "examples" "jsonb",
    "readiness_boost" numeric(4,3) DEFAULT 0.0,
    "block_tags" "text"[],
    "advance_if_any" boolean DEFAULT false,
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_phase_signals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_phase_snippets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid" NOT NULL,
    "phase" "public"."guide_phase_key" NOT NULL,
    "kind" "public"."guide_snippet_kind" NOT NULL,
    "tier" smallint DEFAULT 0,
    "content" "text" NOT NULL,
    "tags" "text"[],
    "diversity_group" "text",
    "status" "public"."guide_status" DEFAULT 'approved'::"public"."guide_status" NOT NULL,
    "source" "public"."guide_source" DEFAULT 'author'::"public"."guide_source" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_phase_snippets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guide_refinement_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "set_id" "uuid",
    "phase" "public"."guide_phase_key",
    "change_summary" "text" NOT NULL,
    "diff" "jsonb",
    "author" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."guide_refinement_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."message_thread_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "thread_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'participant'::"text" NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_read_at" timestamp with time zone,
    "muted" boolean DEFAULT false,
    "archived_at" timestamp with time zone,
    CONSTRAINT "message_thread_participants_role_check" CHECK (("role" = ANY (ARRAY['admin'::"text", 'participant'::"text", 'observer'::"text"])))
);


ALTER TABLE "public"."message_thread_participants" OWNER TO "postgres";


COMMENT ON TABLE "public"."message_thread_participants" IS 'Tracks participants in message threads';



COMMENT ON COLUMN "public"."message_thread_participants"."archived_at" IS 'Timestamp when participant archived this thread (null = not archived). Each participant can archive independently.';



CREATE TABLE IF NOT EXISTS "public"."message_threads" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "thread_type" "text" NOT NULL,
    "subject" "text",
    "reference_type" "text",
    "reference_id" "uuid",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "archived" boolean DEFAULT false,
    CONSTRAINT "message_threads_thread_type_check" CHECK (("thread_type" = ANY (ARRAY['direct'::"text", 'group'::"text", 'system'::"text", 'support_request'::"text"])))
);


ALTER TABLE "public"."message_threads" OWNER TO "postgres";


COMMENT ON TABLE "public"."message_threads" IS 'Security enforced through message_thread_participants RLS - threads are accessible only to participants';



CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "thread_id" "uuid" NOT NULL,
    "sender_id" "uuid",
    "message_type" "text" DEFAULT 'text'::"text" NOT NULL,
    "content" "text" NOT NULL,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    CONSTRAINT "messages_message_type_check" CHECK (("message_type" = ANY (ARRAY['text'::"text", 'system'::"text", 'attachment'::"text"])))
);


ALTER TABLE "public"."messages" OWNER TO "postgres";


COMMENT ON TABLE "public"."messages" IS 'Individual messages within threads';



CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "notification_type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "message" "text" NOT NULL,
    "action_url" "text",
    "reference_type" "text",
    "reference_id" "uuid",
    "metadata" "jsonb",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone,
    CONSTRAINT "notifications_notification_type_check" CHECK (("notification_type" = ANY (ARRAY['system'::"text", 'milestone'::"text", 'reminder'::"text", 'announcement'::"text", 'message'::"text", 'deep_think_delivered'::"text"])))
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


COMMENT ON TABLE "public"."notifications" IS 'System notifications and alerts';



CREATE TABLE IF NOT EXISTS "public"."payment_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "subscription_id" "uuid",
    "stripe_payment_intent_id" "text",
    "amount" numeric(10,2) NOT NULL,
    "currency" "text" DEFAULT 'usd'::"text",
    "status" "text" NOT NULL,
    "payment_method" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "payment_history_status_check" CHECK (("status" = ANY (ARRAY['succeeded'::"text", 'pending'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."payment_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."phase_prompts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "phase_number" integer NOT NULL,
    "phase_name" character varying(100) NOT NULL,
    "phase_header" character varying(200) NOT NULL,
    "primary_prompt" "text" NOT NULL,
    "followup_prompts" "jsonb" DEFAULT '[]'::"jsonb",
    "response_handling" character varying(20) NOT NULL,
    "response_guidance" "text" NOT NULL,
    "post_processing" "jsonb" DEFAULT '{}'::"jsonb",
    "example_responses" "jsonb" DEFAULT '[]'::"jsonb",
    "transition_rules" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "semantic_id" "text",
    "welcome_prompt" "text",
    "expected_intent" "text",
    "reflection_goal" "text",
    "validation_keywords" "text"[],
    "ai_guidance" "text",
    "phase_label" "text",
    "phase_emoji" "text",
    CONSTRAINT "phase_prompts_response_handling_check" CHECK ((("response_handling")::"text" = ANY ((ARRAY['required'::character varying, 'conditional'::character varying, 'never'::character varying])::"text"[])))
);


ALTER TABLE "public"."phase_prompts" OWNER TO "postgres";


COMMENT ON COLUMN "public"."phase_prompts"."phase_label" IS 'Full formatted phase label for display (e.g. "🌊 PHASE 2: WHAT''S BENEATH THAT?")';



COMMENT ON COLUMN "public"."phase_prompts"."phase_emoji" IS 'Phase emoji (e.g. "🌊")';



CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "first_name" "text",
    "last_name" "text",
    "display_name" "text",
    "avatar_url" "text",
    "timezone" "text" DEFAULT 'UTC'::"text",
    "locale" "text" DEFAULT 'en'::"text",
    "email_verified" boolean DEFAULT false,
    "last_seen_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_type" "text" DEFAULT 'user'::"text",
    "alignment_code_used" character varying(50),
    "terms_acknowledged_at" timestamp with time zone,
    "privacy_acknowledged_at" timestamp with time zone,
    "requires_legal_acknowledgment" boolean DEFAULT true NOT NULL,
    "tour_completed_at" timestamp with time zone,
    "first_reflection_completed_at" timestamp with time zone,
    "social_media_settings" "jsonb" DEFAULT '{}'::"jsonb",
    "your_why" "text",
    "last_daily_message_at" timestamp with time zone,
    "approval_status" "text" DEFAULT 'approved'::"text",
    "app_access_status" "text" DEFAULT 'full_access'::"text",
    "admin_view_enabled" boolean DEFAULT false,
    "post_tour_landing_route" "text" DEFAULT 'chat'::"text",
    "default_chat_version" integer,
    "bypass_deepthink_hold" boolean DEFAULT false,
    "is_testing_user" boolean DEFAULT false,
    CONSTRAINT "profiles_approval_status_check" CHECK (("approval_status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"]))),
    CONSTRAINT "profiles_post_tour_landing_route_check" CHECK (("post_tour_landing_route" = ANY (ARRAY['dashboard'::"text", 'chat'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON TABLE "public"."profiles" IS 'User profiles and authentication data';



COMMENT ON COLUMN "public"."profiles"."social_media_settings" IS 'Stores user social media platform configurations for direct sharing';



COMMENT ON COLUMN "public"."profiles"."your_why" IS 'User''s personalized "why" statement derived from reflections';



COMMENT ON COLUMN "public"."profiles"."last_daily_message_at" IS 'Timestamp of when user last saw the daily welcome message';



COMMENT ON COLUMN "public"."profiles"."approval_status" IS 'Approval status for users who registered with codes requiring approval';



COMMENT ON COLUMN "public"."profiles"."post_tour_landing_route" IS 'Controls where this user lands after completing the app tour: "dashboard" or "chat". Inherited from their alignment code.';



COMMENT ON COLUMN "public"."profiles"."is_testing_user" IS 'Identifies testing/internal users. When true, user is excluded from surveys and other production analytics. Set manually by admins.';



CREATE TABLE IF NOT EXISTS "public"."reflection_deepthink_invocations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "phase_number" integer NOT NULL,
    "trigger_type" "text" NOT NULL,
    "trigger_reason" "text",
    "similarity_score" numeric(4,3),
    "sentiment_score" numeric(4,3),
    "user_text_excerpt" "text",
    "last_ai_text_excerpt" "text",
    "deepthink_def_id" "uuid",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "queued_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "assigned_to" "text",
    "completed_at" timestamp with time zone,
    "aligned_insight" "text",
    "reviewer_notes" "text",
    "user_feedback" "jsonb"
);


ALTER TABLE "public"."reflection_deepthink_invocations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "title" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "current_phase" integer,
    "active" boolean DEFAULT true NOT NULL,
    "summary" "jsonb",
    "phase_path" "text"[],
    "tags" "text"[],
    "engine_version" "text",
    CONSTRAINT "sample_reflections_current_phase_check" CHECK ((("current_phase" >= 1) AND ("current_phase" <= 7)))
);


ALTER TABLE "public"."sample_reflections" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."reflection_deepthink_queue" AS
 SELECT "d"."id",
    "d"."reflection_id",
    "r"."title",
    "r"."user_id",
    "d"."phase_number",
    "d"."trigger_type",
    "d"."trigger_reason",
    "d"."similarity_score",
    "d"."sentiment_score",
    "d"."user_text_excerpt",
    "d"."status",
    "d"."queued_at"
   FROM ("public"."reflection_deepthink_invocations" "d"
     JOIN "public"."sample_reflections" "r" ON (("r"."id" = "d"."reflection_id")))
  WHERE ("d"."status" = 'pending'::"text")
  ORDER BY "d"."queued_at";


ALTER VIEW "public"."reflection_deepthink_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reflection_messages" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "session_id" "uuid",
    "owner_id" "uuid",
    "role" "text",
    "content" "text" NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "openai_response_id" "text",
    CONSTRAINT "chat_messages_role_check" CHECK (("role" = ANY (ARRAY['user'::"text", 'assistant'::"text", 'system'::"text"])))
);


ALTER TABLE "public"."reflection_messages" OWNER TO "postgres";


COMMENT ON TABLE "public"."reflection_messages" IS 'Individual messages within reflection sessions. Linked to reflection_sessions with CASCADE DELETE.';



COMMENT ON COLUMN "public"."reflection_messages"."openai_response_id" IS 'OpenAI response ID from Responses API (v6 only). Used for conversation continuity via previous_response_id.';



CREATE TABLE IF NOT EXISTS "public"."reflection_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "owner_id" "uuid",
    "title" "text",
    "status" "public"."reflection_status" DEFAULT 'in_progress'::"public"."reflection_status",
    "current_step" integer DEFAULT 1,
    "step_data" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "phase_followup_index" "jsonb" DEFAULT '{}'::"jsonb",
    "flow_state" "jsonb" DEFAULT '{"context": {}, "readiness": 0.0, "lastPrompt": "", "lastResponse": "", "conversationHistory": []}'::"jsonb",
    "chat_version" integer DEFAULT 2 NOT NULL,
    "ai_model" "text",
    "temperature" numeric,
    "max_tokens" integer,
    "version_config" "jsonb",
    "timezone" "text" DEFAULT 'America/Chicago'::"text"
);


ALTER TABLE "public"."reflection_sessions" OWNER TO "postgres";


COMMENT ON TABLE "public"."reflection_sessions" IS 'Chat reflection sessions - main conversation container';



COMMENT ON COLUMN "public"."reflection_sessions"."flow_state" IS 'Flow Engine v2 state: {readiness: number, context: {issue, feelings, why, perspective, options, chosenOption}, lastPrompt: string, lastResponse: string, conversationHistory: array}';



COMMENT ON COLUMN "public"."reflection_sessions"."timezone" IS 'IANA timezone identifier for the user''s timezone when the session was created';



CREATE TABLE IF NOT EXISTS "public"."safety_guardrails" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "rule_type" character varying(50) NOT NULL,
    "rule_description" "text" NOT NULL,
    "redirect_to" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "public"."safety_guardrails" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflection_branches" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "from_phase" integer NOT NULL,
    "to_phase" integer NOT NULL,
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "sample_reflection_branches_from_phase_check" CHECK ((("from_phase" >= 1) AND ("from_phase" <= 7))),
    CONSTRAINT "sample_reflection_branches_to_phase_check" CHECK ((("to_phase" >= 1) AND ("to_phase" <= 7)))
);


ALTER TABLE "public"."sample_reflection_branches" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflection_turns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "phase_number" integer NOT NULL,
    "turn_index" integer NOT NULL,
    "role" "public"."turn_role" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source" "public"."turn_source",
    "snippet_tags" "text"[],
    "guidance_bullets" "jsonb",
    "nudge_level" integer DEFAULT 0,
    "readiness_score" numeric(4,3),
    "advance_decision" boolean,
    "advance_reason" "text",
    "randomization_seed" integer,
    "model" "text",
    "temperature" numeric(3,2),
    "max_tokens" integer,
    "prompt_tokens_est" integer,
    "completion_tokens_est" integer,
    "total_tokens_est" integer,
    "latency_ms" integer,
    "input_cost_est_usd" numeric(10,6),
    "output_cost_est_usd" numeric(10,6),
    "total_cost_est_usd" numeric(10,6),
    "creative_set_id" "uuid",
    "message_build_id" "uuid",
    CONSTRAINT "sample_reflection_turns_phase_number_check" CHECK ((("phase_number" >= 1) AND ("phase_number" <= 7)))
);


ALTER TABLE "public"."sample_reflection_turns" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."sample_reflection_costs" AS
 SELECT "r"."id" AS "reflection_id",
    "min"("r"."created_at") AS "started_at",
    "max"("r"."completed_at") AS "completed_at",
    "count"(*) FILTER (WHERE ("t"."role" = 'assistant'::"public"."turn_role")) AS "assistant_turns",
    "sum"("t"."total_tokens_est") AS "tokens_total_est",
    "sum"("t"."input_cost_est_usd") AS "input_cost_est_usd",
    "sum"("t"."output_cost_est_usd") AS "output_cost_est_usd",
    "sum"("t"."total_cost_est_usd") AS "total_cost_est_usd",
    "avg"("t"."temperature") AS "avg_temperature"
   FROM ("public"."sample_reflections" "r"
     LEFT JOIN "public"."sample_reflection_turns" "t" ON (("t"."reflection_id" = "r"."id")))
  GROUP BY "r"."id";


ALTER VIEW "public"."sample_reflection_costs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflection_creative_sets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "phase_number" integer DEFAULT 6 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_idea_input" "text",
    "system_options" "jsonb",
    "selected_option" "text",
    "creative_score" numeric(5,2),
    CONSTRAINT "sample_reflection_creative_sets_phase_number_check" CHECK (("phase_number" = 6))
);


ALTER TABLE "public"."sample_reflection_creative_sets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflection_message_builds" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "phase_number" integer DEFAULT 7 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "draft_stage" integer DEFAULT 0 NOT NULL,
    "user_fragment" "text",
    "assistant_fragment" "text",
    "combined_draft" "text",
    "template_used" "text",
    "final_sentiment" "text",
    "is_final" boolean DEFAULT false,
    CONSTRAINT "sample_reflection_message_builds_phase_number_check" CHECK (("phase_number" = 7))
);


ALTER TABLE "public"."sample_reflection_message_builds" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sample_reflection_phases" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reflection_id" "uuid" NOT NULL,
    "phase_number" integer NOT NULL,
    "phase_name" "text",
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ended_at" timestamp with time zone,
    "turn_count" integer DEFAULT 0,
    "entry_reason" "text",
    "exit_reason" "text",
    "phase_summary" "text",
    "random_path_id" "text",
    CONSTRAINT "sample_reflection_phases_phase_number_check" CHECK ((("phase_number" >= 1) AND ("phase_number" <= 7)))
);


ALTER TABLE "public"."sample_reflection_phases" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_products" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "stripe_product_id" "text" NOT NULL,
    "stripe_price_id" "text" NOT NULL,
    "price" numeric(10,2) NOT NULL,
    "currency" "text" DEFAULT 'usd'::"text",
    "interval" "text" NOT NULL,
    "trial_days" integer DEFAULT 0,
    "features" "jsonb" DEFAULT '[]'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "subscription_products_interval_check" CHECK (("interval" = ANY (ARRAY['month'::"text", 'year'::"text"])))
);


ALTER TABLE "public"."subscription_products" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_tiers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "trial_days" integer NOT NULL,
    "conversion_price" numeric(10,2) NOT NULL,
    "regular_price" numeric(10,2) NOT NULL,
    "features" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_tiers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscriptions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "stripe_customer_id" "text",
    "stripe_subscription_id" "text",
    "product_id" "uuid",
    "status" "text" NOT NULL,
    "current_period_start" timestamp with time zone,
    "current_period_end" timestamp with time zone,
    "cancel_at_period_end" boolean DEFAULT false,
    "canceled_at" timestamp with time zone,
    "trial_start" timestamp with time zone,
    "trial_end" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "subscriptions_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'canceled'::"text", 'past_due'::"text", 'trialing'::"text", 'incomplete'::"text", 'incomplete_expired'::"text", 'unpaid'::"text"])))
);


ALTER TABLE "public"."subscriptions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."survey_campaigns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "survey_template_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "target_segments" "jsonb" NOT NULL,
    "cadence_rules" "jsonb" NOT NULL,
    "trigger_locations" "text"[] NOT NULL,
    "starts_at" timestamp with time zone,
    "ends_at" timestamp with time zone,
    "priority" integer DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."survey_campaigns" OWNER TO "postgres";


COMMENT ON TABLE "public"."survey_campaigns" IS 'Campaign configurations that determine survey targeting and cadence';



COMMENT ON COLUMN "public"."survey_campaigns"."target_segments" IS 'JSONB defining who sees survey: alignment_code, user_type, account_age, etc.';



COMMENT ON COLUMN "public"."survey_campaigns"."cadence_rules" IS 'JSONB defining when users see survey: occurrence count, time intervals, etc.';



COMMENT ON COLUMN "public"."survey_campaigns"."trigger_locations" IS 'Array of locations where survey can trigger';



CREATE TABLE IF NOT EXISTS "public"."survey_responses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "survey_template_id" "uuid" NOT NULL,
    "survey_campaign_id" "uuid",
    "user_id" "uuid",
    "trigger_location" "text" NOT NULL,
    "context_type" "text",
    "context_id" "uuid",
    "user_snapshot" "jsonb",
    "responses" "jsonb" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "device_type" "text",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."survey_responses" OWNER TO "postgres";


COMMENT ON TABLE "public"."survey_responses" IS 'User responses to surveys';



COMMENT ON COLUMN "public"."survey_responses"."user_snapshot" IS 'Snapshot of user metadata at response time for analytics';



COMMENT ON COLUMN "public"."survey_responses"."responses" IS 'JSONB object with question IDs as keys and response data as values';



CREATE TABLE IF NOT EXISTS "public"."survey_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "questions" "jsonb" NOT NULL,
    "requires_auth" boolean DEFAULT true,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "display_mode" "text" DEFAULT 'multi-page'::"text",
    CONSTRAINT "survey_templates_display_mode_check" CHECK (("display_mode" = ANY (ARRAY['single-page'::"text", 'multi-page'::"text"])))
);


ALTER TABLE "public"."survey_templates" OWNER TO "postgres";


COMMENT ON TABLE "public"."survey_templates" IS 'Survey template definitions with questions and structure';



COMMENT ON COLUMN "public"."survey_templates"."name" IS 'Internal identifier for the survey template';



COMMENT ON COLUMN "public"."survey_templates"."title" IS 'User-facing title displayed in the survey modal header';



COMMENT ON COLUMN "public"."survey_templates"."questions" IS 'JSONB array of question objects: [{id, type, question, options, required, followUp}]';



COMMENT ON COLUMN "public"."survey_templates"."requires_auth" IS 'If false, survey can be shown to anonymous users (website)';



COMMENT ON COLUMN "public"."survey_templates"."display_mode" IS 'Display mode for survey: single-page (all questions on one scrollable page) or multi-page (one question per screen with navigation)';



CREATE TABLE IF NOT EXISTS "public"."system_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "setting_key" "text" NOT NULL,
    "setting_value" "jsonb" NOT NULL,
    "description" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


ALTER TABLE "public"."system_settings" OWNER TO "postgres";


COMMENT ON TABLE "public"."system_settings" IS 'Stores system-wide configuration settings';



CREATE TABLE IF NOT EXISTS "public"."training_feedback" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "message_id" "text" NOT NULL,
    "session_id" "uuid",
    "phase_number" integer NOT NULL,
    "feedback_type" character varying(50) NOT NULL,
    "original_content" "text" NOT NULL,
    "suggested_content" "text",
    "feedback_notes" "text",
    "user_input" "text",
    "conversation_context" "jsonb",
    "admin_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "applied_to_model" boolean DEFAULT false,
    "effectiveness_score" double precision,
    "weight" double precision DEFAULT 1.0,
    "priority" character varying(20) DEFAULT 'normal'::character varying,
    "feedback_source" character varying(50) DEFAULT 'user_feedback'::character varying,
    CONSTRAINT "training_feedback_feedback_source_check" CHECK ((("feedback_source")::"text" = ANY ((ARRAY['user_feedback'::character varying, 'bealigned_gpt'::character varying, 'admin_review'::character varying, 'automated_test'::character varying, 'session_analysis'::character varying])::"text"[]))),
    CONSTRAINT "training_feedback_feedback_type_check" CHECK ((("feedback_type")::"text" = ANY ((ARRAY['thumbs_up'::character varying, 'thumbs_down'::character varying, 'alternative_response'::character varying, 'missing_prompt'::character varying, 'missing_user_prompt'::character varying, 'correction'::character varying])::"text"[]))),
    CONSTRAINT "training_feedback_priority_check" CHECK ((("priority")::"text" = ANY ((ARRAY['low'::character varying, 'normal'::character varying, 'high'::character varying, 'critical'::character varying])::"text"[])))
);


ALTER TABLE "public"."training_feedback" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."training_patterns" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "phase_number" integer NOT NULL,
    "trigger_pattern" "text",
    "trigger_type" character varying(50) NOT NULL,
    "response_template" "text" NOT NULL,
    "response_variables" "jsonb",
    "learned_from_feedback_ids" "uuid"[],
    "confidence_score" double precision DEFAULT 0.5,
    "usage_count" integer DEFAULT 0,
    "success_rate" double precision,
    "is_active" boolean DEFAULT true,
    "requires_review" boolean DEFAULT false,
    "auto_apply" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    "created_by" "uuid",
    "primary_source" character varying(50) DEFAULT 'user_feedback'::character varying,
    CONSTRAINT "training_patterns_trigger_type_check" CHECK ((("trigger_type")::"text" = ANY ((ARRAY['keyword'::character varying, 'regex'::character varying, 'semantic'::character varying, 'exact'::character varying])::"text"[])))
);


ALTER TABLE "public"."training_patterns" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."unified_feedback" (
    "id" integer NOT NULL,
    "session_id" "text" NOT NULL,
    "message_id" "text",
    "feedback_type" "text" NOT NULL,
    "feedback_value" "text",
    "feedback_text" "text",
    "alternative_content" "text",
    "session_context" "jsonb",
    "message_context" "jsonb",
    "source_type" "text" DEFAULT 'user'::"text",
    "processed_at" timestamp with time zone,
    "insights_generated" "jsonb",
    "actions_taken" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."unified_feedback" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."unified_feedback_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."unified_feedback_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."unified_feedback_id_seq" OWNED BY "public"."unified_feedback"."id";



CREATE TABLE IF NOT EXISTS "public"."user_alignment_codes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "alignment_code_id" "uuid" NOT NULL,
    "code" character varying(50) NOT NULL,
    "used_at" timestamp with time zone DEFAULT "now"(),
    "trial_ends_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "usage_count" integer DEFAULT 1,
    "status" "text" DEFAULT 'active'::"text",
    "conversion_date" timestamp with time zone,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "user_alignment_codes_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'expired'::"text", 'converted'::"text", 'suspended'::"text"])))
);


ALTER TABLE "public"."user_alignment_codes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "alignment_code" character varying(50),
    "session_start" timestamp with time zone DEFAULT "now"(),
    "session_end" timestamp with time zone,
    "duration_minutes" numeric(10,2),
    "messages_sent" integer DEFAULT 0,
    "reflections_completed" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_sessions" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_sessions" IS 'Detailed session tracking for calculating session duration metrics';



CREATE TABLE IF NOT EXISTS "public"."user_survey_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "survey_campaign_id" "uuid" NOT NULL,
    "trigger_location" "text" NOT NULL,
    "context_type" "text",
    "context_occurrence_count" integer,
    "total_times_shown" integer DEFAULT 0,
    "total_times_completed" integer DEFAULT 0,
    "first_shown_at" timestamp with time zone,
    "last_shown_at" timestamp with time zone,
    "last_completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_survey_history" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_survey_history" IS 'Tracks survey impressions and completions per user';



COMMENT ON COLUMN "public"."user_survey_history"."context_occurrence_count" IS 'Which occurrence (e.g., 3rd reflection) when last shown';



CREATE TABLE IF NOT EXISTS "public"."validation_phrases" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "category" character varying(50) NOT NULL,
    "phrase" "text" NOT NULL,
    "context" "text",
    "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE "public"."validation_phrases" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."waitlist_signups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "city_state" "text",
    "hear_about" "text",
    "early_access" boolean DEFAULT false,
    "waitlist_type" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "email_sent" boolean DEFAULT false,
    "email_sent_to" "text",
    "email_sent_at" timestamp with time zone,
    "email_id" "text",
    CONSTRAINT "waitlist_signups_waitlist_type_check" CHECK (("waitlist_type" = ANY (ARRAY['families'::"text", 'partners'::"text"])))
);


ALTER TABLE "public"."waitlist_signups" OWNER TO "postgres";


COMMENT ON TABLE "public"."waitlist_signups" IS 'Stores waitlist signups for BeAligned Families and Partners';



COMMENT ON COLUMN "public"."waitlist_signups"."email_sent" IS 'Whether the notification email was successfully sent';



COMMENT ON COLUMN "public"."waitlist_signups"."email_sent_to" IS 'Email address(es) the notification was sent to';



COMMENT ON COLUMN "public"."waitlist_signups"."email_sent_at" IS 'Timestamp when the email was sent';



COMMENT ON COLUMN "public"."waitlist_signups"."email_id" IS 'Resend email ID for tracking';



CREATE TABLE IF NOT EXISTS "v3_vector"."principles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "embedding" "public"."vector"(1536) NOT NULL,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source_ref" "text",
    "steward" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "risk_level" "text" DEFAULT 'low'::"text",
    "version_tag" "text",
    "governance_hash" "text"
);


ALTER TABLE "v3_vector"."principles" OWNER TO "postgres";


ALTER TABLE ONLY "public"."completion_patterns" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."completion_patterns_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."completion_signals" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."completion_signals_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."conversation_traces" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."conversation_traces_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."unified_feedback" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."unified_feedback_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."admin_feedback"
    ADD CONSTRAINT "admin_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_notification_preferences"
    ADD CONSTRAINT "admin_notification_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_notification_preferences"
    ADD CONSTRAINT "admin_notification_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."ai_configuration"
    ADD CONSTRAINT "ai_configuration_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."aligned_insights_queue"
    ADD CONSTRAINT "aligned_insights_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."alignment_code_user_activity"
    ADD CONSTRAINT "alignment_code_user_activity_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."alignment_code_user_activity"
    ADD CONSTRAINT "alignment_code_user_activity_user_id_alignment_code_key" UNIQUE ("user_id", "alignment_code");



ALTER TABLE ONLY "public"."alignment_codes"
    ADD CONSTRAINT "alignment_codes_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."alignment_codes"
    ADD CONSTRAINT "alignment_codes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bealigned_content_chunks"
    ADD CONSTRAINT "bealigned_content_chunks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bealigned_content"
    ADD CONSTRAINT "bealigned_content_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reflection_messages"
    ADD CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."chat_versions"
    ADD CONSTRAINT "chat_versions_pkey" PRIMARY KEY ("version");



ALTER TABLE ONLY "public"."coaching_session_requests"
    ADD CONSTRAINT "coaching_session_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."community_post_comments"
    ADD CONSTRAINT "community_post_comments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."community_post_likes"
    ADD CONSTRAINT "community_post_likes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."community_post_likes"
    ADD CONSTRAINT "community_post_likes_post_id_user_id_key" UNIQUE ("post_id", "user_id");



ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."completion_patterns"
    ADD CONSTRAINT "completion_patterns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."completion_signals"
    ADD CONSTRAINT "completion_signals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contact_messages"
    ADD CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."conversation_traces"
    ADD CONSTRAINT "conversation_traces_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."faq_items"
    ADD CONSTRAINT "faq_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feedback_surveys"
    ADD CONSTRAINT "feedback_surveys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."flow_config"
    ADD CONSTRAINT "flow_config_pkey" PRIMARY KEY ("phase");



ALTER TABLE ONLY "public"."founder_soundbite_requests"
    ADD CONSTRAINT "founder_soundbite_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."founders_voice_videos"
    ADD CONSTRAINT "founders_voice_videos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_deepthink_defs"
    ADD CONSTRAINT "guide_deepthink_defs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_eval_events"
    ADD CONSTRAINT "guide_eval_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_global_principles"
    ADD CONSTRAINT "guide_global_principles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_defs"
    ADD CONSTRAINT "guide_phase_defs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_defs"
    ADD CONSTRAINT "guide_phase_defs_set_id_phase_key" UNIQUE ("set_id", "phase");



ALTER TABLE ONLY "public"."guide_phase_overlays"
    ADD CONSTRAINT "guide_phase_overlays_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_overlays"
    ADD CONSTRAINT "guide_phase_overlays_set_id_phase_key" UNIQUE ("set_id", "phase");



ALTER TABLE ONLY "public"."guide_phase_sets"
    ADD CONSTRAINT "guide_phase_sets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_signals"
    ADD CONSTRAINT "guide_phase_signals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_snippets"
    ADD CONSTRAINT "guide_phase_snippets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_thresholds"
    ADD CONSTRAINT "guide_phase_thresholds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guide_phase_thresholds"
    ADD CONSTRAINT "guide_phase_thresholds_set_id_phase_key" UNIQUE ("set_id", "phase");



ALTER TABLE ONLY "public"."guide_refinement_log"
    ADD CONSTRAINT "guide_refinement_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_thread_participants"
    ADD CONSTRAINT "message_thread_participants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_thread_participants"
    ADD CONSTRAINT "message_thread_participants_thread_id_user_id_key" UNIQUE ("thread_id", "user_id");



ALTER TABLE ONLY "public"."message_threads"
    ADD CONSTRAINT "message_threads_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_history"
    ADD CONSTRAINT "payment_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."phase_prompts"
    ADD CONSTRAINT "phase_prompts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reflection_deepthink_invocations"
    ADD CONSTRAINT "reflection_deepthink_invocations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reflection_sessions"
    ADD CONSTRAINT "reflection_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."safety_guardrails"
    ADD CONSTRAINT "safety_guardrails_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflection_branches"
    ADD CONSTRAINT "sample_reflection_branches_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflection_creative_sets"
    ADD CONSTRAINT "sample_reflection_creative_sets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflection_message_builds"
    ADD CONSTRAINT "sample_reflection_message_builds_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflection_phases"
    ADD CONSTRAINT "sample_reflection_phases_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflection_turns"
    ADD CONSTRAINT "sample_reflection_turns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sample_reflections"
    ADD CONSTRAINT "sample_reflections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_products"
    ADD CONSTRAINT "subscription_products_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_products"
    ADD CONSTRAINT "subscription_products_stripe_product_id_key" UNIQUE ("stripe_product_id");



ALTER TABLE ONLY "public"."subscription_tiers"
    ADD CONSTRAINT "subscription_tiers_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."subscription_tiers"
    ADD CONSTRAINT "subscription_tiers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_stripe_customer_id_key" UNIQUE ("stripe_customer_id");



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_stripe_subscription_id_key" UNIQUE ("stripe_subscription_id");



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."survey_campaigns"
    ADD CONSTRAINT "survey_campaigns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."survey_responses"
    ADD CONSTRAINT "survey_responses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."survey_templates"
    ADD CONSTRAINT "survey_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_setting_key_key" UNIQUE ("setting_key");



ALTER TABLE ONLY "public"."training_feedback"
    ADD CONSTRAINT "training_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."training_patterns"
    ADD CONSTRAINT "training_patterns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."unified_feedback"
    ADD CONSTRAINT "unified_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_alignment_codes"
    ADD CONSTRAINT "user_alignment_codes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_alignment_codes"
    ADD CONSTRAINT "user_alignment_codes_user_id_alignment_code_id_key" UNIQUE ("user_id", "alignment_code_id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_survey_history"
    ADD CONSTRAINT "user_survey_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_survey_history"
    ADD CONSTRAINT "user_survey_history_user_id_survey_campaign_id_trigger_loca_key" UNIQUE ("user_id", "survey_campaign_id", "trigger_location");



ALTER TABLE ONLY "public"."validation_phrases"
    ADD CONSTRAINT "validation_phrases_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."waitlist_signups"
    ADD CONSTRAINT "waitlist_signups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "v3_vector"."exemplars"
    ADD CONSTRAINT "exemplars_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "v3_vector"."flows"
    ADD CONSTRAINT "flows_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "v3_vector"."principles"
    ADD CONSTRAINT "principles_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "bealigned_content_active_unique" ON "public"."bealigned_content" USING "btree" ("content_type") WHERE ("status" = 'active'::"public"."content_status");



CREATE INDEX IF NOT EXISTS "bealigned_content_chunks_embedding_idx" ON "public"."bealigned_content_chunks" USING "ivfflat" ("embedding" "public"."vector_cosine_ops");



CREATE INDEX IF NOT EXISTS "bealigned_content_chunks_parent_content_id_chunk_index_idx" ON "public"."bealigned_content_chunks" USING "btree" ("parent_content_id", "chunk_index");



CREATE INDEX IF NOT EXISTS "bealigned_content_chunks_phase_number_idx" ON "public"."bealigned_content_chunks" USING "btree" ("phase_number");



CREATE INDEX IF NOT EXISTS "bealigned_content_embedding_idx" ON "public"."bealigned_content" USING "ivfflat" ("embedding" "public"."vector_cosine_ops");



CREATE INDEX IF NOT EXISTS "idx_activity_alignment_code" ON "public"."alignment_code_user_activity" USING "btree" ("alignment_code");



CREATE INDEX IF NOT EXISTS "idx_activity_trial_end" ON "public"."alignment_code_user_activity" USING "btree" ("trial_end_date");



CREATE INDEX IF NOT EXISTS "idx_activity_user_id" ON "public"."alignment_code_user_activity" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_admin_feedback_created" ON "public"."admin_feedback" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_admin_feedback_phase" ON "public"."admin_feedback" USING "btree" ("phase");



CREATE INDEX IF NOT EXISTS "idx_admin_feedback_session" ON "public"."admin_feedback" USING "btree" ("session_id");



CREATE INDEX IF NOT EXISTS "idx_admin_feedback_status" ON "public"."admin_feedback" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_admin_notif_prefs_user" ON "public"."admin_notification_preferences" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_aiq_due_at" ON "public"."aligned_insights_queue" USING "btree" ("due_at") WHERE ("status" = 'pending'::"text");



CREATE INDEX IF NOT EXISTS "idx_aiq_session" ON "public"."aligned_insights_queue" USING "btree" ("session_id");



CREATE INDEX IF NOT EXISTS "idx_aiq_status" ON "public"."aligned_insights_queue" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_alignment_codes_access_status" ON "public"."alignment_codes" USING "btree" ("app_access_status");



CREATE INDEX IF NOT EXISTS "idx_alignment_codes_active" ON "public"."alignment_codes" USING "btree" ("is_active");



CREATE INDEX IF NOT EXISTS "idx_alignment_codes_code" ON "public"."alignment_codes" USING "btree" ("code");



CREATE INDEX IF NOT EXISTS "idx_alignment_codes_type" ON "public"."alignment_codes" USING "btree" ("user_type");



CREATE INDEX IF NOT EXISTS "idx_chat_messages_session" ON "public"."reflection_messages" USING "btree" ("session_id");



CREATE UNIQUE INDEX "idx_chat_versions_default" ON "public"."chat_versions" USING "btree" ("is_default") WHERE ("is_default" = true);



CREATE INDEX IF NOT EXISTS "idx_coaching_requests_created_at" ON "public"."coaching_session_requests" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_coaching_requests_status" ON "public"."coaching_session_requests" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_coaching_requests_user_id" ON "public"."coaching_session_requests" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_completion_patterns_active" ON "public"."completion_patterns" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX IF NOT EXISTS "idx_completion_patterns_phase" ON "public"."completion_patterns" USING "btree" ("phase_number");



CREATE INDEX IF NOT EXISTS "idx_completion_signals_phase" ON "public"."completion_signals" USING "gin" ("applies_to_phases");



CREATE INDEX IF NOT EXISTS "idx_contact_messages_recipient" ON "public"."contact_messages" USING "btree" ("recipient_user_id", "created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_contact_messages_unread" ON "public"."contact_messages" USING "btree" ("recipient_user_id", "is_read") WHERE ("is_read" = false);



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_chat_version" ON "public"."conversation_traces" USING "btree" ("chat_version");



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_correction" ON "public"."conversation_traces" USING "btree" ("correction_id") WHERE ("correction_id" IS NOT NULL);



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_created" ON "public"."conversation_traces" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_phase" ON "public"."conversation_traces" USING "btree" ("phase");



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_phase_advanced" ON "public"."conversation_traces" USING "btree" ("phase_advanced") WHERE ("phase_advanced" = true);



CREATE INDEX IF NOT EXISTS "idx_conversation_traces_session" ON "public"."conversation_traces" USING "btree" ("session_id");



CREATE INDEX IF NOT EXISTS "idx_faq_items_category" ON "public"."faq_items" USING "btree" ("category");



CREATE INDEX IF NOT EXISTS "idx_faq_items_deleted_at" ON "public"."faq_items" USING "btree" ("deleted_at") WHERE ("deleted_at" IS NULL);



CREATE INDEX IF NOT EXISTS "idx_faq_items_display_order" ON "public"."faq_items" USING "btree" ("display_order");



CREATE INDEX IF NOT EXISTS "idx_faq_items_published" ON "public"."faq_items" USING "btree" ("is_published");



CREATE INDEX IF NOT EXISTS "idx_feedback_surveys_created_at" ON "public"."feedback_surveys" USING "btree" ("created_at");



CREATE INDEX IF NOT EXISTS "idx_feedback_surveys_reflection_id" ON "public"."feedback_surveys" USING "btree" ("reflection_id");



CREATE INDEX IF NOT EXISTS "idx_feedback_surveys_user_id" ON "public"."feedback_surveys" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_flow_config_enabled" ON "public"."flow_config" USING "btree" ("enabled") WHERE ("enabled" = true);



CREATE INDEX IF NOT EXISTS "idx_founder_soundbite_requests_status" ON "public"."founder_soundbite_requests" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_founder_soundbite_requests_user_id" ON "public"."founder_soundbite_requests" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_founders_videos_display_order" ON "public"."founders_voice_videos" USING "btree" ("display_order");



CREATE INDEX IF NOT EXISTS "idx_founders_videos_published" ON "public"."founders_voice_videos" USING "btree" ("is_published", "display_order");



CREATE INDEX IF NOT EXISTS "idx_guide_eval_events_set_phase" ON "public"."guide_eval_events" USING "btree" ("set_id", "phase", "turn_index");



CREATE INDEX IF NOT EXISTS "idx_guide_global_principles_cat" ON "public"."guide_global_principles" USING "btree" ("category");



CREATE INDEX IF NOT EXISTS "idx_guide_phase_defs_set_phase" ON "public"."guide_phase_defs" USING "btree" ("set_id", "phase");



CREATE INDEX IF NOT EXISTS "idx_guide_phase_signals_set_phase" ON "public"."guide_phase_signals" USING "btree" ("set_id", "phase");



CREATE INDEX IF NOT EXISTS "idx_guide_phase_snippets_lookup" ON "public"."guide_phase_snippets" USING "btree" ("set_id", "phase", "kind", "tier");



CREATE INDEX IF NOT EXISTS "idx_guide_phase_snippets_tags" ON "public"."guide_phase_snippets" USING "gin" ("tags");



CREATE INDEX IF NOT EXISTS "idx_guide_phase_thresholds_set_phase" ON "public"."guide_phase_thresholds" USING "btree" ("set_id", "phase");



CREATE INDEX IF NOT EXISTS "idx_guide_refinement_log_set_phase" ON "public"."guide_refinement_log" USING "btree" ("set_id", "phase");



CREATE INDEX IF NOT EXISTS "idx_message_thread_participants_archived_at" ON "public"."message_thread_participants" USING "btree" ("archived_at");



CREATE INDEX IF NOT EXISTS "idx_message_threads_created_by" ON "public"."message_threads" USING "btree" ("created_by");



CREATE INDEX IF NOT EXISTS "idx_message_threads_reference" ON "public"."message_threads" USING "btree" ("reference_type", "reference_id");



CREATE INDEX IF NOT EXISTS "idx_message_threads_type" ON "public"."message_threads" USING "btree" ("thread_type");



CREATE INDEX IF NOT EXISTS "idx_messages_created_at" ON "public"."messages" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_messages_sender_id" ON "public"."messages" USING "btree" ("sender_id");



CREATE INDEX IF NOT EXISTS "idx_messages_thread_id" ON "public"."messages" USING "btree" ("thread_id");



CREATE INDEX IF NOT EXISTS "idx_notifications_created_at" ON "public"."notifications" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_notifications_is_read" ON "public"."notifications" USING "btree" ("is_read");



CREATE INDEX IF NOT EXISTS "idx_notifications_user_id" ON "public"."notifications" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_payment_history_user_id" ON "public"."payment_history" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_phase_prompts_active" ON "public"."phase_prompts" USING "btree" ("is_active");



CREATE INDEX IF NOT EXISTS "idx_phase_prompts_number" ON "public"."phase_prompts" USING "btree" ("phase_number");



CREATE UNIQUE INDEX "idx_phase_prompts_semantic_id" ON "public"."phase_prompts" USING "btree" ("semantic_id") WHERE ("is_active" = true);



CREATE INDEX IF NOT EXISTS "idx_profiles_approval_status" ON "public"."profiles" USING "btree" ("approval_status");



CREATE INDEX IF NOT EXISTS "idx_profiles_email" ON "public"."profiles" USING "btree" ("email");



CREATE INDEX IF NOT EXISTS "idx_profiles_is_testing_user" ON "public"."profiles" USING "btree" ("is_testing_user") WHERE ("is_testing_user" = true);



CREATE INDEX IF NOT EXISTS "idx_profiles_last_daily_message" ON "public"."profiles" USING "btree" ("last_daily_message_at");



CREATE INDEX IF NOT EXISTS "idx_reflection_deepthink_ref" ON "public"."reflection_deepthink_invocations" USING "btree" ("reflection_id");



CREATE INDEX IF NOT EXISTS "idx_reflection_deepthink_status" ON "public"."reflection_deepthink_invocations" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_reflection_messages_response_id" ON "public"."reflection_messages" USING "btree" ("openai_response_id") WHERE ("openai_response_id" IS NOT NULL);



CREATE INDEX IF NOT EXISTS "idx_reflection_sessions_chat_version" ON "public"."reflection_sessions" USING "btree" ("chat_version");



CREATE INDEX IF NOT EXISTS "idx_reflection_sessions_owner" ON "public"."reflection_sessions" USING "btree" ("owner_id");



CREATE INDEX IF NOT EXISTS "idx_sample_branches_ref" ON "public"."sample_reflection_branches" USING "btree" ("reflection_id");



CREATE INDEX IF NOT EXISTS "idx_sample_creatives_ref" ON "public"."sample_reflection_creative_sets" USING "btree" ("reflection_id");



CREATE INDEX IF NOT EXISTS "idx_sample_msgbuilds_ref" ON "public"."sample_reflection_message_builds" USING "btree" ("reflection_id");



CREATE INDEX IF NOT EXISTS "idx_sample_reflection_phases_ref_phase" ON "public"."sample_reflection_phases" USING "btree" ("reflection_id", "phase_number");



CREATE INDEX IF NOT EXISTS "idx_sample_reflections_active" ON "public"."sample_reflections" USING "btree" ("active");



CREATE INDEX IF NOT EXISTS "idx_sample_reflections_user" ON "public"."sample_reflections" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_sample_turns_created" ON "public"."sample_reflection_turns" USING "btree" ("created_at");



CREATE INDEX IF NOT EXISTS "idx_sample_turns_ref_phase_index" ON "public"."sample_reflection_turns" USING "btree" ("reflection_id", "phase_number", "turn_index");



CREATE INDEX IF NOT EXISTS "idx_sample_turns_role" ON "public"."sample_reflection_turns" USING "btree" ("role");



CREATE INDEX IF NOT EXISTS "idx_sessions_alignment_code" ON "public"."user_sessions" USING "btree" ("alignment_code");



CREATE INDEX IF NOT EXISTS "idx_sessions_flow_readiness" ON "public"."reflection_sessions" USING "btree" ((("flow_state" ->> 'readiness'::"text")));



CREATE INDEX IF NOT EXISTS "idx_sessions_start" ON "public"."user_sessions" USING "btree" ("session_start");



CREATE INDEX IF NOT EXISTS "idx_sessions_user_id" ON "public"."user_sessions" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_subscriptions_status" ON "public"."subscriptions" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_subscriptions_stripe_customer_id" ON "public"."subscriptions" USING "btree" ("stripe_customer_id");



CREATE INDEX IF NOT EXISTS "idx_subscriptions_user_id" ON "public"."subscriptions" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_survey_campaigns_active" ON "public"."survey_campaigns" USING "btree" ("is_active");



CREATE INDEX IF NOT EXISTS "idx_survey_campaigns_dates" ON "public"."survey_campaigns" USING "btree" ("starts_at", "ends_at");



CREATE INDEX IF NOT EXISTS "idx_survey_campaigns_priority" ON "public"."survey_campaigns" USING "btree" ("priority" DESC);



CREATE INDEX IF NOT EXISTS "idx_survey_campaigns_template" ON "public"."survey_campaigns" USING "btree" ("survey_template_id");



CREATE INDEX IF NOT EXISTS "idx_survey_campaigns_trigger_locations" ON "public"."survey_campaigns" USING "gin" ("trigger_locations");



CREATE INDEX IF NOT EXISTS "idx_survey_responses_campaign" ON "public"."survey_responses" USING "btree" ("survey_campaign_id");



CREATE INDEX IF NOT EXISTS "idx_survey_responses_completed" ON "public"."survey_responses" USING "btree" ("completed_at") WHERE ("completed_at" IS NOT NULL);



CREATE INDEX IF NOT EXISTS "idx_survey_responses_created" ON "public"."survey_responses" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_survey_responses_template" ON "public"."survey_responses" USING "btree" ("survey_template_id");



CREATE INDEX IF NOT EXISTS "idx_survey_responses_trigger_location" ON "public"."survey_responses" USING "btree" ("trigger_location");



CREATE INDEX IF NOT EXISTS "idx_survey_responses_user" ON "public"."survey_responses" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_survey_templates_active" ON "public"."survey_templates" USING "btree" ("is_active");



CREATE INDEX IF NOT EXISTS "idx_survey_templates_requires_auth" ON "public"."survey_templates" USING "btree" ("requires_auth");



CREATE INDEX IF NOT EXISTS "idx_system_settings_key" ON "public"."system_settings" USING "btree" ("setting_key");



CREATE INDEX IF NOT EXISTS "idx_thread_participants_thread_id" ON "public"."message_thread_participants" USING "btree" ("thread_id");



CREATE INDEX IF NOT EXISTS "idx_thread_participants_user_id" ON "public"."message_thread_participants" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_traces_correction" ON "public"."conversation_traces" USING "btree" ("correction_id") WHERE ("correction_id" IS NOT NULL);



CREATE INDEX IF NOT EXISTS "idx_training_feedback_admin" ON "public"."training_feedback" USING "btree" ("admin_id");



CREATE INDEX IF NOT EXISTS "idx_training_feedback_applied" ON "public"."training_feedback" USING "btree" ("applied_to_model");



CREATE INDEX IF NOT EXISTS "idx_training_feedback_phase" ON "public"."training_feedback" USING "btree" ("phase_number");



CREATE INDEX IF NOT EXISTS "idx_training_feedback_session" ON "public"."training_feedback" USING "btree" ("session_id");



CREATE INDEX IF NOT EXISTS "idx_training_feedback_source" ON "public"."training_feedback" USING "btree" ("feedback_source");



CREATE INDEX IF NOT EXISTS "idx_training_feedback_type" ON "public"."training_feedback" USING "btree" ("feedback_type");



CREATE INDEX IF NOT EXISTS "idx_training_patterns_active" ON "public"."training_patterns" USING "btree" ("is_active");



CREATE INDEX IF NOT EXISTS "idx_training_patterns_confidence" ON "public"."training_patterns" USING "btree" ("confidence_score" DESC);



CREATE INDEX IF NOT EXISTS "idx_training_patterns_phase" ON "public"."training_patterns" USING "btree" ("phase_number");



CREATE INDEX IF NOT EXISTS "idx_unified_feedback_created" ON "public"."unified_feedback" USING "btree" ("created_at");



CREATE INDEX IF NOT EXISTS "idx_unified_feedback_session" ON "public"."unified_feedback" USING "btree" ("session_id");



CREATE INDEX IF NOT EXISTS "idx_unified_feedback_source" ON "public"."unified_feedback" USING "btree" ("source_type");



CREATE INDEX IF NOT EXISTS "idx_unified_feedback_type" ON "public"."unified_feedback" USING "btree" ("feedback_type");



CREATE INDEX IF NOT EXISTS "idx_user_alignment_codes_code" ON "public"."user_alignment_codes" USING "btree" ("code");



CREATE INDEX IF NOT EXISTS "idx_user_alignment_codes_status" ON "public"."user_alignment_codes" USING "btree" ("status");



CREATE INDEX IF NOT EXISTS "idx_user_alignment_codes_user_id" ON "public"."user_alignment_codes" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_user_survey_history_last_shown" ON "public"."user_survey_history" USING "btree" ("last_shown_at" DESC);



CREATE INDEX IF NOT EXISTS "idx_user_survey_history_user_campaign" ON "public"."user_survey_history" USING "btree" ("user_id", "survey_campaign_id");



CREATE UNIQUE INDEX "only_one_active_config" ON "public"."ai_configuration" USING "btree" ("enabled") WHERE ("enabled" = true);



CREATE INDEX IF NOT EXISTS "waitlist_signups_created_at_idx" ON "public"."waitlist_signups" USING "btree" ("created_at" DESC);



CREATE INDEX IF NOT EXISTS "waitlist_signups_email_idx" ON "public"."waitlist_signups" USING "btree" ("email");



CREATE INDEX IF NOT EXISTS "waitlist_signups_type_idx" ON "public"."waitlist_signups" USING "btree" ("waitlist_type");



CREATE INDEX IF NOT EXISTS "idx_exemplars_approved_coaching" ON "v3_vector"."exemplars" USING "btree" ("status", "tags") WHERE (("status" = 'approved'::"text") AND ('coaching'::"text" = ANY ("tags")));



CREATE INDEX IF NOT EXISTS "idx_exemplars_status_draft" ON "v3_vector"."exemplars" USING "btree" ("status") WHERE ("status" = 'draft'::"text");



CREATE INDEX IF NOT EXISTS "idx_v3_exemplars_embedding" ON "v3_vector"."exemplars" USING "ivfflat" ("embedding" "public"."vector_cosine_ops") WITH ("lists"='100');



CREATE INDEX IF NOT EXISTS "idx_v3_exemplars_phase" ON "v3_vector"."exemplars" USING "btree" ("phase");



CREATE INDEX IF NOT EXISTS "idx_v3_exemplars_tags" ON "v3_vector"."exemplars" USING "gin" ("tags");



CREATE INDEX IF NOT EXISTS "idx_v3_flows_embedding" ON "v3_vector"."flows" USING "ivfflat" ("embedding" "public"."vector_cosine_ops") WITH ("lists"='100');



CREATE INDEX IF NOT EXISTS "idx_v3_flows_kind" ON "v3_vector"."flows" USING "btree" ("kind");



CREATE INDEX IF NOT EXISTS "idx_v3_flows_node" ON "v3_vector"."flows" USING "btree" ("flow_node");



CREATE INDEX IF NOT EXISTS "idx_v3_flows_phase_kind" ON "v3_vector"."flows" USING "btree" ("phase", "kind");



CREATE INDEX IF NOT EXISTS "idx_v3_flows_status_kind" ON "v3_vector"."flows" USING "btree" ("status", "kind") WHERE ("status" = 'approved'::"text");



CREATE INDEX IF NOT EXISTS "idx_v3_flows_tags" ON "v3_vector"."flows" USING "gin" ("tags");



CREATE INDEX IF NOT EXISTS "idx_v3_principles_embedding" ON "v3_vector"."principles" USING "ivfflat" ("embedding" "public"."vector_cosine_ops") WITH ("lists"='100');



CREATE INDEX IF NOT EXISTS "idx_v3_principles_tags" ON "v3_vector"."principles" USING "gin" ("tags");



CREATE OR REPLACE TRIGGER "auto_learn_from_feedback" AFTER INSERT ON "public"."training_feedback" FOR EACH ROW EXECUTE FUNCTION "public"."trigger_learn_from_feedback"();



CREATE OR REPLACE TRIGGER "on_contact_message_created" AFTER INSERT ON "public"."contact_messages" FOR EACH ROW EXECUTE FUNCTION "public"."notify_new_contact_message"();



CREATE OR REPLACE TRIGGER "set_updated_at" BEFORE UPDATE ON "public"."waitlist_signups" FOR EACH ROW EXECUTE FUNCTION "public"."handle_updated_at"();



CREATE OR REPLACE TRIGGER "trg_initialize_user_activity" AFTER UPDATE OF "alignment_code_used" ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."initialize_user_activity_for_code"();



CREATE OR REPLACE TRIGGER "trg_reflection_turn_metrics" BEFORE INSERT OR UPDATE ON "public"."sample_reflection_turns" FOR EACH ROW EXECUTE FUNCTION "public"."log_reflection_turn_metrics"();



CREATE OR REPLACE TRIGGER "trg_sync_app_access_status" AFTER UPDATE OF "alignment_code_used" ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."sync_app_access_status"();



CREATE OR REPLACE TRIGGER "trigger_faq_updated_at" BEFORE UPDATE ON "public"."faq_items" FOR EACH ROW EXECUTE FUNCTION "public"."update_faq_updated_at"();



CREATE OR REPLACE TRIGGER "update_admin_notification_preferences_updated_at" BEFORE UPDATE ON "public"."admin_notification_preferences" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_bealigned_content_updated_at" BEFORE UPDATE ON "public"."bealigned_content" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_contact_messages_updated_at" BEFORE UPDATE ON "public"."contact_messages" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_feedback_surveys_updated_at" BEFORE UPDATE ON "public"."feedback_surveys" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_founders_videos_updated_at_trigger" BEFORE UPDATE ON "public"."founders_voice_videos" FOR EACH ROW EXECUTE FUNCTION "public"."update_founders_videos_updated_at"();



CREATE OR REPLACE TRIGGER "update_phase_prompts_updated_at" BEFORE UPDATE ON "public"."phase_prompts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_profiles_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_reflection_sessions_updated_at" BEFORE UPDATE ON "public"."reflection_sessions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_subscription_products_updated_at" BEFORE UPDATE ON "public"."subscription_products" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_subscriptions_updated_at" BEFORE UPDATE ON "public"."subscriptions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_survey_campaigns_updated_at" BEFORE UPDATE ON "public"."survey_campaigns" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_survey_templates_updated_at" BEFORE UPDATE ON "public"."survey_templates" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_thread_on_new_message" AFTER INSERT ON "public"."messages" FOR EACH ROW EXECUTE FUNCTION "public"."update_message_thread_timestamp"();



CREATE OR REPLACE TRIGGER "update_user_survey_history_updated_at" BEFORE UPDATE ON "public"."user_survey_history" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."admin_notification_preferences"
    ADD CONSTRAINT "admin_notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ai_configuration"
    ADD CONSTRAINT "ai_configuration_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."alignment_code_user_activity"
    ADD CONSTRAINT "alignment_code_user_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bealigned_content_chunks"
    ADD CONSTRAINT "bealigned_content_chunks_parent_content_id_fkey" FOREIGN KEY ("parent_content_id") REFERENCES "public"."bealigned_content"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bealigned_content"
    ADD CONSTRAINT "bealigned_content_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."reflection_messages"
    ADD CONSTRAINT "chat_messages_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."coaching_session_requests"
    ADD CONSTRAINT "coaching_session_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."community_post_comments"
    ADD CONSTRAINT "community_post_comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."community_post_comments"
    ADD CONSTRAINT "community_post_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."community_post_likes"
    ADD CONSTRAINT "community_post_likes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."community_posts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."community_post_likes"
    ADD CONSTRAINT "community_post_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."community_posts"
    ADD CONSTRAINT "community_posts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."contact_messages"
    ADD CONSTRAINT "contact_messages_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."feedback_surveys"
    ADD CONSTRAINT "feedback_surveys_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."feedback_surveys"
    ADD CONSTRAINT "feedback_surveys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."admin_feedback"
    ADD CONSTRAINT "fk_admin_feedback_session" FOREIGN KEY ("session_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."aligned_insights_queue"
    ADD CONSTRAINT "fk_aiq_session" FOREIGN KEY ("session_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."conversation_traces"
    ADD CONSTRAINT "fk_conversation_traces_session" FOREIGN KEY ("session_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."founder_soundbite_requests"
    ADD CONSTRAINT "founder_soundbite_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_deepthink_defs"
    ADD CONSTRAINT "guide_deepthink_defs_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_eval_events"
    ADD CONSTRAINT "guide_eval_events_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_phase_defs"
    ADD CONSTRAINT "guide_phase_defs_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_phase_overlays"
    ADD CONSTRAINT "guide_phase_overlays_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_phase_signals"
    ADD CONSTRAINT "guide_phase_signals_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_phase_snippets"
    ADD CONSTRAINT "guide_phase_snippets_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_phase_thresholds"
    ADD CONSTRAINT "guide_phase_thresholds_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."guide_refinement_log"
    ADD CONSTRAINT "guide_refinement_log_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."guide_phase_sets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."message_thread_participants"
    ADD CONSTRAINT "message_thread_participants_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "public"."message_threads"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."message_thread_participants"
    ADD CONSTRAINT "message_thread_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."message_threads"
    ADD CONSTRAINT "message_threads_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "public"."message_threads"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_history"
    ADD CONSTRAINT "payment_history_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."payment_history"
    ADD CONSTRAINT "payment_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reflection_deepthink_invocations"
    ADD CONSTRAINT "reflection_deepthink_invocations_deepthink_def_id_fkey" FOREIGN KEY ("deepthink_def_id") REFERENCES "public"."guide_deepthink_defs"("id");



ALTER TABLE ONLY "public"."reflection_deepthink_invocations"
    ADD CONSTRAINT "reflection_deepthink_invocations_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reflection_messages"
    ADD CONSTRAINT "reflection_messages_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reflection_sessions"
    ADD CONSTRAINT "reflection_sessions_chat_version_fkey" FOREIGN KEY ("chat_version") REFERENCES "public"."chat_versions"("version") ON UPDATE CASCADE ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."reflection_sessions"
    ADD CONSTRAINT "reflection_sessions_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sample_reflection_branches"
    ADD CONSTRAINT "sample_reflection_branches_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sample_reflection_creative_sets"
    ADD CONSTRAINT "sample_reflection_creative_sets_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sample_reflection_message_builds"
    ADD CONSTRAINT "sample_reflection_message_builds_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sample_reflection_phases"
    ADD CONSTRAINT "sample_reflection_phases_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sample_reflection_turns"
    ADD CONSTRAINT "sample_reflection_turns_reflection_id_fkey" FOREIGN KEY ("reflection_id") REFERENCES "public"."sample_reflections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."subscription_products"("id");



ALTER TABLE ONLY "public"."subscriptions"
    ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."survey_campaigns"
    ADD CONSTRAINT "survey_campaigns_survey_template_id_fkey" FOREIGN KEY ("survey_template_id") REFERENCES "public"."survey_templates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."survey_responses"
    ADD CONSTRAINT "survey_responses_survey_campaign_id_fkey" FOREIGN KEY ("survey_campaign_id") REFERENCES "public"."survey_campaigns"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."survey_responses"
    ADD CONSTRAINT "survey_responses_survey_template_id_fkey" FOREIGN KEY ("survey_template_id") REFERENCES "public"."survey_templates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."survey_responses"
    ADD CONSTRAINT "survey_responses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."training_feedback"
    ADD CONSTRAINT "training_feedback_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."training_feedback"
    ADD CONSTRAINT "training_feedback_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."reflection_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."training_patterns"
    ADD CONSTRAINT "training_patterns_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."user_alignment_codes"
    ADD CONSTRAINT "user_alignment_codes_alignment_code_id_fkey" FOREIGN KEY ("alignment_code_id") REFERENCES "public"."alignment_codes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_alignment_codes"
    ADD CONSTRAINT "user_alignment_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_survey_history"
    ADD CONSTRAINT "user_survey_history_survey_campaign_id_fkey" FOREIGN KEY ("survey_campaign_id") REFERENCES "public"."survey_campaigns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_survey_history"
    ADD CONSTRAINT "user_survey_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Active content chunks are viewable by everyone" ON "public"."bealigned_content_chunks" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."bealigned_content" "bc"
  WHERE (("bc"."id" = "bealigned_content_chunks"."parent_content_id") AND ("bc"."status" = 'active'::"public"."content_status")))));



CREATE POLICY "Active content is viewable by everyone" ON "public"."bealigned_content" FOR SELECT USING (("status" = 'active'::"public"."content_status"));



CREATE POLICY "Admins can create alignment codes" ON "public"."alignment_codes" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = 'admin'::"text")))));



CREATE POLICY "Admins can delete FAQ items" ON "public"."faq_items" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can delete all messages" ON "public"."reflection_messages" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can delete all sessions" ON "public"."reflection_sessions" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can delete comments" ON "public"."community_post_comments" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can delete posts" ON "public"."community_posts" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can delete videos" ON "public"."founders_voice_videos" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can insert AI config" ON "public"."ai_configuration" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can insert FAQ items" ON "public"."faq_items" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can insert videos" ON "public"."founders_voice_videos" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can manage all campaigns" ON "public"."survey_campaigns" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'expert'::"text"]))))));



CREATE POLICY "Admins can manage all templates" ON "public"."survey_templates" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'expert'::"text"]))))));



CREATE POLICY "Admins can manage own preferences" ON "public"."admin_notification_preferences" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Admins can read all history" ON "public"."user_survey_history" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'expert'::"text"]))))));



CREATE POLICY "Admins can read all responses" ON "public"."survey_responses" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'expert'::"text"]))))));



CREATE POLICY "Admins can update AI config" ON "public"."ai_configuration" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update FAQ items" ON "public"."faq_items" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update alignment codes" ON "public"."alignment_codes" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = 'admin'::"text")))));



CREATE POLICY "Admins can update all soundbite requests" ON "public"."founder_soundbite_requests" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update coaching requests" ON "public"."coaching_session_requests" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update insights queue" ON "public"."aligned_insights_queue" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update posts" ON "public"."community_posts" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update system settings" ON "public"."system_settings" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can update videos" ON "public"."founders_voice_videos" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view AI config" ON "public"."ai_configuration" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all FAQ items" ON "public"."faq_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all activity" ON "public"."alignment_code_user_activity" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all alignment codes" ON "public"."alignment_codes" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = 'admin'::"text")))));



CREATE POLICY "Admins can view all coaching requests" ON "public"."coaching_session_requests" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all conversation traces" ON "public"."conversation_traces" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all insights queue" ON "public"."aligned_insights_queue" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



COMMENT ON POLICY "Admins can view all insights queue" ON "public"."aligned_insights_queue" IS 'Allows admin and super_admin users to view all Deep Think queue entries in the admin dashboard';



CREATE POLICY "Admins can view all posts" ON "public"."community_posts" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all profiles" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "id") OR "public"."is_admin"("auth"."uid"())));



CREATE POLICY "Admins can view all reflection sessions" ON "public"."reflection_sessions" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "owner_id") OR "public"."is_admin"("auth"."uid"())));



CREATE POLICY "Admins can view all sessions" ON "public"."user_sessions" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all soundbite requests" ON "public"."founder_soundbite_requests" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all videos" ON "public"."founders_voice_videos" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admins can view all waitlist signups" ON "public"."waitlist_signups" FOR SELECT USING (("auth"."uid"() IN ( SELECT "profiles"."id"
   FROM "public"."profiles"
  WHERE ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))));



CREATE POLICY "Admins can view system settings" ON "public"."system_settings" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Allow admins and message owners to view messages" ON "public"."reflection_messages" FOR SELECT TO "authenticated" USING (((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))) OR ("owner_id" = "auth"."uid"())));



CREATE POLICY "Anonymous users can read active, non-auth-required templates" ON "public"."survey_templates" FOR SELECT USING ((("is_active" = true) AND ("requires_auth" = false)));



CREATE POLICY "Anonymous users can read system settings" ON "public"."system_settings" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Anonymous users can validate alignment codes" ON "public"."alignment_codes" FOR SELECT TO "anon" USING ((("is_active" = true) AND (("expires_at" IS NULL) OR ("expires_at" > "now"())) AND (("max_uses" IS NULL) OR ("current_uses" < "max_uses"))));



CREATE POLICY "Anyone can insert contact messages" ON "public"."contact_messages" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can insert waitlist signups" ON "public"."waitlist_signups" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can view active products" ON "public"."subscription_products" FOR SELECT USING (("is_active" = true));



CREATE POLICY "Anyone can view approved posts" ON "public"."community_posts" FOR SELECT USING (("status" = 'approved'::"text"));



CREATE POLICY "Anyone can view comments" ON "public"."community_post_comments" FOR SELECT USING (true);



CREATE POLICY "Anyone can view likes" ON "public"."community_post_likes" FOR SELECT USING (true);



CREATE POLICY "Anyone can view published FAQ items" ON "public"."faq_items" FOR SELECT USING (("is_published" = true));



CREATE POLICY "Anyone can view published videos" ON "public"."founders_voice_videos" FOR SELECT USING (("is_published" = true));



CREATE POLICY "Authenticated users can manage chunks" ON "public"."bealigned_content_chunks" USING (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Authenticated users can manage content" ON "public"."bealigned_content" USING (("auth"."role"() = 'authenticated'::"text"));



CREATE POLICY "Authenticated users can read active campaigns" ON "public"."survey_campaigns" FOR SELECT USING ((("is_active" = true) AND ("auth"."role"() = 'authenticated'::"text")));



CREATE POLICY "Authenticated users can read active templates" ON "public"."survey_templates" FOR SELECT USING ((("is_active" = true) AND ("auth"."role"() = 'authenticated'::"text")));



CREATE POLICY "Public read chat versions" ON "public"."chat_versions" FOR SELECT USING (true);



CREATE POLICY "Service role full access to conversation traces" ON "public"."conversation_traces" USING (("auth"."role"() = 'service_role'::"text")) WITH CHECK (("auth"."role"() = 'service_role'::"text"));



CREATE POLICY "System can create notifications" ON "public"."notifications" FOR INSERT WITH CHECK (("auth"."uid"() IS NOT NULL));



CREATE POLICY "Thread creators can add participants" ON "public"."message_thread_participants" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."message_threads"
  WHERE (("message_threads"."id" = "message_thread_participants"."thread_id") AND ("message_threads"."created_by" = "auth"."uid"())))));



CREATE POLICY "Users can create coaching requests" ON "public"."coaching_session_requests" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can create comments" ON "public"."community_post_comments" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can create insights requests" ON "public"."aligned_insights_queue" FOR INSERT WITH CHECK (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can create own messages" ON "public"."reflection_messages" FOR INSERT WITH CHECK (("auth"."uid"() = "owner_id"));



CREATE POLICY "Users can create own sessions" ON "public"."reflection_sessions" FOR INSERT WITH CHECK (("auth"."uid"() = "owner_id"));



CREATE POLICY "Users can create posts" ON "public"."community_posts" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can create their own soundbite requests" ON "public"."founder_soundbite_requests" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete own feedback surveys" ON "public"."feedback_surveys" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can delete own messages" ON "public"."reflection_messages" FOR DELETE TO "authenticated" USING (("owner_id" = "auth"."uid"()));



CREATE POLICY "Users can delete own sessions" ON "public"."reflection_sessions" FOR DELETE TO "authenticated" USING (("owner_id" = "auth"."uid"()));



CREATE POLICY "Users can delete their notifications" ON "public"."notifications" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can delete their own reflection messages" ON "public"."reflection_messages" FOR DELETE USING (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can insert own feedback surveys" ON "public"."feedback_surveys" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert own profile" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "Users can insert own responses" ON "public"."survey_responses" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) OR ("user_id" IS NULL)));



CREATE POLICY "Users can insert own subscription" ON "public"."subscriptions" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own reflection messages" ON "public"."reflection_messages" FOR INSERT WITH CHECK (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can like posts" ON "public"."community_post_likes" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can manage own history" ON "public"."user_survey_history" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can read own responses" ON "public"."survey_responses" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can read their own messages" ON "public"."contact_messages" FOR SELECT USING (("auth"."uid"() = "recipient_user_id"));



CREATE POLICY "Users can send messages in their threads" ON "public"."messages" FOR INSERT WITH CHECK ((("sender_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."message_thread_participants"
  WHERE (("message_thread_participants"."thread_id" = "message_thread_participants"."thread_id") AND ("message_thread_participants"."user_id" = "auth"."uid"()))))));



CREATE POLICY "Users can unlike posts" ON "public"."community_post_likes" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update anonymous responses" ON "public"."survey_responses" FOR UPDATE USING (("user_id" IS NULL)) WITH CHECK (("user_id" IS NULL));



CREATE POLICY "Users can update own feedback surveys" ON "public"."feedback_surveys" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update own profile" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("id" = "auth"."uid"())) WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "Users can update own responses" ON "public"."survey_responses" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own sessions" ON "public"."reflection_sessions" FOR UPDATE USING (("auth"."uid"() = "owner_id"));



CREATE POLICY "Users can update own subscription" ON "public"."subscriptions" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can update their messages" ON "public"."messages" FOR UPDATE USING (("sender_id" = "auth"."uid"()));



CREATE POLICY "Users can update their notifications" ON "public"."notifications" FOR UPDATE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update their own messages" ON "public"."contact_messages" FOR UPDATE USING (("auth"."uid"() = "recipient_user_id"));



CREATE POLICY "Users can update their own pending requests" ON "public"."founder_soundbite_requests" FOR UPDATE USING ((("auth"."uid"() = "user_id") AND ("status" = 'pending'::"text")));



CREATE POLICY "Users can update their own reflection messages" ON "public"."reflection_messages" FOR UPDATE USING (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can update their participant record" ON "public"."message_thread_participants" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view active codes" ON "public"."alignment_codes" FOR SELECT TO "authenticated" USING (("is_active" = true));



CREATE POLICY "Users can view active codes for validation" ON "public"."alignment_codes" FOR SELECT TO "authenticated" USING ((("is_active" = true) AND (("expires_at" IS NULL) OR ("expires_at" > "now"())) AND (("max_uses" IS NULL) OR ("current_uses" < "max_uses"))));



CREATE POLICY "Users can view messages in their threads" ON "public"."messages" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."message_thread_participants"
  WHERE (("message_thread_participants"."thread_id" = "messages"."thread_id") AND ("message_thread_participants"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can view own alignment codes" ON "public"."user_alignment_codes" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view own coaching requests" ON "public"."coaching_session_requests" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view own conversation traces" ON "public"."conversation_traces" FOR SELECT USING (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can view own feedback surveys" ON "public"."feedback_surveys" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view own insights queue" ON "public"."aligned_insights_queue" FOR SELECT USING (("session_id" IN ( SELECT "reflection_sessions"."id"
   FROM "public"."reflection_sessions"
  WHERE ("reflection_sessions"."owner_id" = "auth"."uid"()))));



CREATE POLICY "Users can view own payment history" ON "public"."payment_history" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view own profile" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("id" = "auth"."uid"()));



CREATE POLICY "Users can view own sessions" ON "public"."reflection_sessions" FOR SELECT USING (("auth"."uid"() = "owner_id"));



CREATE POLICY "Users can view own subscription" ON "public"."subscriptions" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view subscription tiers" ON "public"."subscription_tiers" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Users can view their notifications" ON "public"."notifications" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own activity" ON "public"."alignment_code_user_activity" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own sessions" ON "public"."user_sessions" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own soundbite requests" ON "public"."founder_soundbite_requests" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can view thread participants" ON "public"."message_thread_participants" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR "public"."is_thread_participant"("thread_id", "auth"."uid"())));



ALTER TABLE "public"."admin_feedback" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "admin_feedback_read" ON "public"."admin_feedback" FOR SELECT USING ((("auth"."role"() = 'service_role'::"text") OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))))));



CREATE POLICY "admin_feedback_write" ON "public"."admin_feedback" USING ((("auth"."role"() = 'service_role'::"text") OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))))) WITH CHECK ((("auth"."role"() = 'service_role'::"text") OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))))));



ALTER TABLE "public"."admin_notification_preferences" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ai_configuration" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."aligned_insights_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."alignment_code_user_activity" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."alignment_codes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bealigned_content" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bealigned_content_chunks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chat_versions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."coaching_session_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."community_post_comments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."community_post_likes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."community_posts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."contact_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."conversation_traces" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."faq_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."feedback_surveys" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."flow_config" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "flow_config_read" ON "public"."flow_config" FOR SELECT USING (true);



CREATE POLICY "flow_config_write" ON "public"."flow_config" USING ((("auth"."role"() = 'service_role'::"text") OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))))) WITH CHECK ((("auth"."role"() = 'service_role'::"text") OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"])))))));



ALTER TABLE "public"."founder_soundbite_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."founders_voice_videos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."message_thread_participants" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payment_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."phase_prompts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "phase_prompts_admin_policy" ON "public"."phase_prompts" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "phase_prompts_read_policy" ON "public"."phase_prompts" FOR SELECT USING (("is_active" = true));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reflection_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."subscription_products" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."subscription_tiers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."subscriptions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."survey_campaigns" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."survey_responses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."survey_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."system_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "training_admin_all" ON "public"."training_feedback" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



ALTER TABLE "public"."training_feedback" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."training_patterns" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "training_patterns_admin_all" ON "public"."training_patterns" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



ALTER TABLE "public"."user_alignment_codes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_survey_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."waitlist_signups" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "Admin write access" ON "v3_vector"."exemplars" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admin write access" ON "v3_vector"."flows" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Admin write access" ON "v3_vector"."principles" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."user_type" = ANY (ARRAY['admin'::"text", 'super_admin'::"text"]))))));



CREATE POLICY "Public read access" ON "v3_vector"."exemplars" FOR SELECT USING (true);



CREATE POLICY "Public read access" ON "v3_vector"."flows" FOR SELECT USING (true);



CREATE POLICY "Public read access" ON "v3_vector"."principles" FOR SELECT USING (true);



CREATE POLICY "Public read v3 exemplars" ON "v3_vector"."exemplars" FOR SELECT USING (true);



CREATE POLICY "Public read v3 flows" ON "v3_vector"."flows" FOR SELECT USING (true);



CREATE POLICY "Public read v3 principles" ON "v3_vector"."principles" FOR SELECT USING (true);



ALTER TABLE "v3_vector"."exemplars" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "v3_vector"."flows" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "v3_vector"."principles" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."apply_training_feedback"("p_user_input" "text", "p_phase_number" integer, "p_original_response" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."apply_training_feedback"("p_user_input" "text", "p_phase_number" integer, "p_original_response" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."apply_training_feedback"("p_user_input" "text", "p_phase_number" integer, "p_original_response" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."clear_all_sessions"("user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."clear_all_sessions"("user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."clear_all_sessions"("user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."clear_user_sessions"("user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."clear_user_sessions"("user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."clear_user_sessions"("user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."expire_alignment_codes"() TO "anon";
GRANT ALL ON FUNCTION "public"."expire_alignment_codes"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."expire_alignment_codes"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_active_content"("p_content_type" "public"."content_type") TO "anon";
GRANT ALL ON FUNCTION "public"."get_active_content"("p_content_type" "public"."content_type") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_active_content"("p_content_type" "public"."content_type") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_admin_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_admin_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_admin_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_ai_config"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_ai_config"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_ai_config"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_alignment_code_analytics"("p_code" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_default_chat_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_default_chat_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_default_chat_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_feedback_by_source"("p_source" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."get_feedback_by_source"("p_source" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_feedback_by_source"("p_source" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_phase_by_number"("phase_num" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_phase_by_number"("phase_num" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_phase_by_number"("phase_num" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_phase_by_semantic_id"("phase_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_phase_by_semantic_id"("phase_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_phase_by_semantic_id"("phase_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_public_reflection_count"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_public_reflection_count"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_public_reflection_count"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_recent_code_usage"("days_back" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_recent_code_usage"("days_back" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_recent_code_usage"("days_back" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_top_performing_codes"("limit_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_top_performing_codes"("limit_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_top_performing_codes"("limit_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_trial_status"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_trial_status"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_trial_status"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_v3_flows"("p_phase" "text", "p_status" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."has_active_subscription"("check_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."has_active_subscription"("check_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_active_subscription"("check_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."initialize_user_activity_for_code"() TO "anon";
GRANT ALL ON FUNCTION "public"."initialize_user_activity_for_code"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."initialize_user_activity_for_code"() TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_admin"("user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"("user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"("user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_thread_participant"("thread_uuid" "uuid", "user_uuid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_thread_participant"("thread_uuid" "uuid", "user_uuid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_thread_participant"("thread_uuid" "uuid", "user_uuid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."learn_from_feedback"() TO "anon";
GRANT ALL ON FUNCTION "public"."learn_from_feedback"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."learn_from_feedback"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_reflection_turn_metrics"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_reflection_turn_metrics"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_reflection_turn_metrics"() TO "service_role";



GRANT ALL ON FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer, "filter_phase" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer, "filter_phase" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."match_bealigned_chunks"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer, "filter_phase" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."match_bealigned_content"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_new_contact_message"() TO "anon";
GRANT ALL ON FUNCTION "public"."notify_new_contact_message"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_new_contact_message"() TO "service_role";



GRANT ALL ON FUNCTION "public"."promote_feedback_to_exemplar"("p_id" "uuid", "p_embedding" "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."promote_feedback_to_exemplar"("p_id" "uuid", "p_embedding" "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."promote_feedback_to_exemplar"("p_id" "uuid", "p_embedding" "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "similarity_threshold" double precision, "match_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "similarity_threshold" double precision, "match_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "similarity_threshold" double precision, "match_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "p_situation_tags" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "p_situation_tags" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_chunks_by_similarity"("query_embedding" "public"."vector", "p_phase_number" integer, "p_situation_tags" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."search_content_by_similarity"("query_embedding" "public"."vector", "content_types" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."search_content_by_similarity"("query_embedding" "public"."vector", "content_types" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_content_by_similarity"("query_embedding" "public"."vector", "content_types" "text"[], "similarity_threshold" double precision, "match_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_app_access_status"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_app_access_status"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_app_access_status"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trigger_learn_from_feedback"() TO "anon";
GRANT ALL ON FUNCTION "public"."trigger_learn_from_feedback"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trigger_learn_from_feedback"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_faq_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_faq_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_faq_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_founders_videos_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_founders_videos_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_founders_videos_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_message_thread_timestamp"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_message_thread_timestamp"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_message_thread_timestamp"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."use_alignment_code"("p_code" character varying, "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_alignment_code"("p_code" character varying) TO "anon";
GRANT ALL ON FUNCTION "public"."validate_alignment_code"("p_code" character varying) TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_alignment_code"("p_code" character varying) TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_temperature_for_version"("p_version" integer, "p_temperature" numeric) TO "anon";
GRANT ALL ON FUNCTION "public"."validate_temperature_for_version"("p_version" integer, "p_temperature" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_temperature_for_version"("p_version" integer, "p_temperature" numeric) TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_tokens_for_version"("p_version" integer, "p_max_tokens" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."validate_tokens_for_version"("p_version" integer, "p_max_tokens" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_tokens_for_version"("p_version" integer, "p_max_tokens" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "service_role";












GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "service_role";









GRANT ALL ON TABLE "public"."admin_coaching_approved" TO "anon";
GRANT ALL ON TABLE "public"."admin_coaching_approved" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_coaching_approved" TO "service_role";



GRANT ALL ON TABLE "public"."admin_coaching_drafts" TO "anon";
GRANT ALL ON TABLE "public"."admin_coaching_drafts" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_coaching_drafts" TO "service_role";



GRANT ALL ON TABLE "public"."admin_feedback" TO "anon";
GRANT ALL ON TABLE "public"."admin_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_feedback" TO "service_role";



GRANT ALL ON TABLE "public"."admin_notification_preferences" TO "anon";
GRANT ALL ON TABLE "public"."admin_notification_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_notification_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."admin_phase_health" TO "anon";
GRANT ALL ON TABLE "public"."admin_phase_health" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_phase_health" TO "service_role";



GRANT ALL ON TABLE "public"."ai_configuration" TO "anon";
GRANT ALL ON TABLE "public"."ai_configuration" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_configuration" TO "service_role";



GRANT ALL ON TABLE "public"."aligned_insights_queue" TO "anon";
GRANT ALL ON TABLE "public"."aligned_insights_queue" TO "authenticated";
GRANT ALL ON TABLE "public"."aligned_insights_queue" TO "service_role";



GRANT ALL ON TABLE "public"."alignment_code_user_activity" TO "anon";
GRANT ALL ON TABLE "public"."alignment_code_user_activity" TO "authenticated";
GRANT ALL ON TABLE "public"."alignment_code_user_activity" TO "service_role";



GRANT ALL ON TABLE "public"."alignment_codes" TO "anon";
GRANT ALL ON TABLE "public"."alignment_codes" TO "authenticated";
GRANT ALL ON TABLE "public"."alignment_codes" TO "service_role";



GRANT ALL ON TABLE "public"."bealigned_content" TO "anon";
GRANT ALL ON TABLE "public"."bealigned_content" TO "authenticated";
GRANT ALL ON TABLE "public"."bealigned_content" TO "service_role";



GRANT ALL ON TABLE "public"."bealigned_content_chunks" TO "anon";
GRANT ALL ON TABLE "public"."bealigned_content_chunks" TO "authenticated";
GRANT ALL ON TABLE "public"."bealigned_content_chunks" TO "service_role";



GRANT ALL ON TABLE "public"."chat_versions" TO "anon";
GRANT ALL ON TABLE "public"."chat_versions" TO "authenticated";
GRANT ALL ON TABLE "public"."chat_versions" TO "service_role";



GRANT ALL ON TABLE "public"."coaching_session_requests" TO "anon";
GRANT ALL ON TABLE "public"."coaching_session_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."coaching_session_requests" TO "service_role";



GRANT ALL ON TABLE "public"."community_post_comments" TO "anon";
GRANT ALL ON TABLE "public"."community_post_comments" TO "authenticated";
GRANT ALL ON TABLE "public"."community_post_comments" TO "service_role";



GRANT ALL ON TABLE "public"."community_post_likes" TO "anon";
GRANT ALL ON TABLE "public"."community_post_likes" TO "authenticated";
GRANT ALL ON TABLE "public"."community_post_likes" TO "service_role";



GRANT ALL ON TABLE "public"."community_posts" TO "anon";
GRANT ALL ON TABLE "public"."community_posts" TO "authenticated";
GRANT ALL ON TABLE "public"."community_posts" TO "service_role";



GRANT ALL ON TABLE "public"."completion_patterns" TO "anon";
GRANT ALL ON TABLE "public"."completion_patterns" TO "authenticated";
GRANT ALL ON TABLE "public"."completion_patterns" TO "service_role";



GRANT ALL ON SEQUENCE "public"."completion_patterns_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."completion_patterns_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."completion_patterns_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."completion_signals" TO "anon";
GRANT ALL ON TABLE "public"."completion_signals" TO "authenticated";
GRANT ALL ON TABLE "public"."completion_signals" TO "service_role";



GRANT ALL ON SEQUENCE "public"."completion_signals_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."completion_signals_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."completion_signals_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."contact_messages" TO "anon";
GRANT ALL ON TABLE "public"."contact_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."contact_messages" TO "service_role";



GRANT ALL ON TABLE "public"."conversation_traces" TO "anon";
GRANT ALL ON TABLE "public"."conversation_traces" TO "authenticated";
GRANT ALL ON TABLE "public"."conversation_traces" TO "service_role";



GRANT ALL ON SEQUENCE "public"."conversation_traces_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."conversation_traces_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."conversation_traces_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."faq_items" TO "anon";
GRANT ALL ON TABLE "public"."faq_items" TO "authenticated";
GRANT ALL ON TABLE "public"."faq_items" TO "service_role";



GRANT ALL ON TABLE "public"."feedback_surveys" TO "anon";
GRANT ALL ON TABLE "public"."feedback_surveys" TO "authenticated";
GRANT ALL ON TABLE "public"."feedback_surveys" TO "service_role";



GRANT ALL ON TABLE "public"."flow_config" TO "anon";
GRANT ALL ON TABLE "public"."flow_config" TO "authenticated";
GRANT ALL ON TABLE "public"."flow_config" TO "service_role";



GRANT ALL ON TABLE "public"."founder_soundbite_requests" TO "anon";
GRANT ALL ON TABLE "public"."founder_soundbite_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."founder_soundbite_requests" TO "service_role";



GRANT ALL ON TABLE "public"."founders_voice_videos" TO "anon";
GRANT ALL ON TABLE "public"."founders_voice_videos" TO "authenticated";
GRANT ALL ON TABLE "public"."founders_voice_videos" TO "service_role";



GRANT ALL ON TABLE "public"."guide_deepthink_defs" TO "anon";
GRANT ALL ON TABLE "public"."guide_deepthink_defs" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_deepthink_defs" TO "service_role";



GRANT ALL ON TABLE "public"."guide_eval_events" TO "anon";
GRANT ALL ON TABLE "public"."guide_eval_events" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_eval_events" TO "service_role";



GRANT ALL ON TABLE "public"."guide_global_principles" TO "anon";
GRANT ALL ON TABLE "public"."guide_global_principles" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_global_principles" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_defs" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_defs" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_defs" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_overlays" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_overlays" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_overlays" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_thresholds" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_thresholds" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_thresholds" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_runtime" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_runtime" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_runtime" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_sets" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_sets" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_sets" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_signals" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_signals" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_signals" TO "service_role";



GRANT ALL ON TABLE "public"."guide_phase_snippets" TO "anon";
GRANT ALL ON TABLE "public"."guide_phase_snippets" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_phase_snippets" TO "service_role";



GRANT ALL ON TABLE "public"."guide_refinement_log" TO "anon";
GRANT ALL ON TABLE "public"."guide_refinement_log" TO "authenticated";
GRANT ALL ON TABLE "public"."guide_refinement_log" TO "service_role";



GRANT ALL ON TABLE "public"."message_thread_participants" TO "anon";
GRANT ALL ON TABLE "public"."message_thread_participants" TO "authenticated";
GRANT ALL ON TABLE "public"."message_thread_participants" TO "service_role";



GRANT ALL ON TABLE "public"."message_threads" TO "anon";
GRANT ALL ON TABLE "public"."message_threads" TO "authenticated";
GRANT ALL ON TABLE "public"."message_threads" TO "service_role";



GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."payment_history" TO "anon";
GRANT ALL ON TABLE "public"."payment_history" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_history" TO "service_role";



GRANT ALL ON TABLE "public"."phase_prompts" TO "anon";
GRANT ALL ON TABLE "public"."phase_prompts" TO "authenticated";
GRANT ALL ON TABLE "public"."phase_prompts" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."reflection_deepthink_invocations" TO "anon";
GRANT ALL ON TABLE "public"."reflection_deepthink_invocations" TO "authenticated";
GRANT ALL ON TABLE "public"."reflection_deepthink_invocations" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflections" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflections" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflections" TO "service_role";



GRANT ALL ON TABLE "public"."reflection_deepthink_queue" TO "anon";
GRANT ALL ON TABLE "public"."reflection_deepthink_queue" TO "authenticated";
GRANT ALL ON TABLE "public"."reflection_deepthink_queue" TO "service_role";



GRANT ALL ON TABLE "public"."reflection_messages" TO "anon";
GRANT ALL ON TABLE "public"."reflection_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."reflection_messages" TO "service_role";



GRANT ALL ON TABLE "public"."reflection_sessions" TO "anon";
GRANT ALL ON TABLE "public"."reflection_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."reflection_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."safety_guardrails" TO "anon";
GRANT ALL ON TABLE "public"."safety_guardrails" TO "authenticated";
GRANT ALL ON TABLE "public"."safety_guardrails" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_branches" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_branches" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_branches" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_turns" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_turns" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_turns" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_costs" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_costs" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_costs" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_creative_sets" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_creative_sets" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_creative_sets" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_message_builds" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_message_builds" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_message_builds" TO "service_role";



GRANT ALL ON TABLE "public"."sample_reflection_phases" TO "anon";
GRANT ALL ON TABLE "public"."sample_reflection_phases" TO "authenticated";
GRANT ALL ON TABLE "public"."sample_reflection_phases" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_products" TO "anon";
GRANT ALL ON TABLE "public"."subscription_products" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_products" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_tiers" TO "anon";
GRANT ALL ON TABLE "public"."subscription_tiers" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_tiers" TO "service_role";



GRANT ALL ON TABLE "public"."subscriptions" TO "anon";
GRANT ALL ON TABLE "public"."subscriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."subscriptions" TO "service_role";



GRANT ALL ON TABLE "public"."survey_campaigns" TO "anon";
GRANT ALL ON TABLE "public"."survey_campaigns" TO "authenticated";
GRANT ALL ON TABLE "public"."survey_campaigns" TO "service_role";



GRANT ALL ON TABLE "public"."survey_responses" TO "anon";
GRANT ALL ON TABLE "public"."survey_responses" TO "authenticated";
GRANT ALL ON TABLE "public"."survey_responses" TO "service_role";



GRANT ALL ON TABLE "public"."survey_templates" TO "anon";
GRANT ALL ON TABLE "public"."survey_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."survey_templates" TO "service_role";



GRANT ALL ON TABLE "public"."system_settings" TO "anon";
GRANT ALL ON TABLE "public"."system_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."system_settings" TO "service_role";



GRANT ALL ON TABLE "public"."training_feedback" TO "anon";
GRANT ALL ON TABLE "public"."training_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."training_feedback" TO "service_role";



GRANT ALL ON TABLE "public"."training_patterns" TO "anon";
GRANT ALL ON TABLE "public"."training_patterns" TO "authenticated";
GRANT ALL ON TABLE "public"."training_patterns" TO "service_role";



GRANT ALL ON TABLE "public"."unified_feedback" TO "anon";
GRANT ALL ON TABLE "public"."unified_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."unified_feedback" TO "service_role";



GRANT ALL ON SEQUENCE "public"."unified_feedback_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."unified_feedback_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."unified_feedback_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."user_alignment_codes" TO "anon";
GRANT ALL ON TABLE "public"."user_alignment_codes" TO "authenticated";
GRANT ALL ON TABLE "public"."user_alignment_codes" TO "service_role";



GRANT ALL ON TABLE "public"."user_sessions" TO "anon";
GRANT ALL ON TABLE "public"."user_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."user_survey_history" TO "anon";
GRANT ALL ON TABLE "public"."user_survey_history" TO "authenticated";
GRANT ALL ON TABLE "public"."user_survey_history" TO "service_role";



GRANT ALL ON TABLE "public"."validation_phrases" TO "anon";
GRANT ALL ON TABLE "public"."validation_phrases" TO "authenticated";
GRANT ALL ON TABLE "public"."validation_phrases" TO "service_role";



GRANT ALL ON TABLE "public"."waitlist_signups" TO "anon";
GRANT ALL ON TABLE "public"."waitlist_signups" TO "authenticated";
GRANT ALL ON TABLE "public"."waitlist_signups" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";






























