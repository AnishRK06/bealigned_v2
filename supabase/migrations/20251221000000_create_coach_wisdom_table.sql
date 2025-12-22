-- Create coach_wisdom table for community page
-- This table stores coaching wisdom/quotes displayed on the community page

CREATE TABLE IF NOT EXISTS public.coach_wisdom (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    title text NOT NULL,
    content text NOT NULL,
    author text NOT NULL,
    display_order integer NOT NULL,
    is_published boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Set table ownership
ALTER TABLE public.coach_wisdom OWNER TO postgres;

-- Enable Row Level Security
ALTER TABLE public.coach_wisdom ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view published wisdom
CREATE POLICY "Anyone can view published wisdom" ON public.coach_wisdom
    FOR SELECT
    USING (is_published = true);

-- Policy: Admins can manage all wisdom entries
CREATE POLICY "Admins can manage wisdom" ON public.coach_wisdom
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.user_type = ANY (ARRAY['admin'::text, 'super_admin'::text, 'expert'::text])
        )
    );

-- Index for efficient querying of published wisdom ordered by display_order
CREATE INDEX idx_coach_wisdom_published ON public.coach_wisdom (is_published, display_order);

-- Grant permissions
GRANT ALL ON TABLE public.coach_wisdom TO anon;
GRANT ALL ON TABLE public.coach_wisdom TO authenticated;
GRANT ALL ON TABLE public.coach_wisdom TO service_role;
