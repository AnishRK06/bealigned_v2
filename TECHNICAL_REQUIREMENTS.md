# BeAligned™ Platform - Technical Requirements Document

**Version:** 1.0
**Date:** December 2025
**Document Type:** Stakeholder Technical Overview

---

## Executive Summary

BeAligned™ is a mobile-first web application designed to help co-parents navigate conflict through guided reflection and AI-powered conversation. Built on modern serverless architecture, the platform combines sophisticated conversational AI with a proprietary communication methodology (BeH2O®) to deliver personalized, empathetic guidance at scale.

### Core Value Proposition
- **Accessible 24/7 Support**: AI-guided reflection available anytime, reducing dependency on expensive therapy or mediation
- **Methodology-Driven**: Built on BeH2O® principles - a proven co-parenting communication framework
- **Scalable Architecture**: Serverless infrastructure enables growth without proportional infrastructure costs
- **Data-Driven Insights**: Analytics on user engagement, reflection patterns, and communication outcomes

### Key Technical Differentiators
- **Conversational Intelligence**: Advanced AI governance system that adapts to user emotional state and complexity
- **Multi-Model AI Strategy**: Integration with OpenAI and Grok for resilience and optimization
- **Hybrid Expert System**: Seamless escalation to human experts when AI identifies complexity thresholds
- **Mobile-Native Design**: React Native (Expo) for cross-platform mobile deployment with web compatibility

---

## Architecture & Infrastructure

### Technology Stack

**Frontend:**
- **Framework**: React Native (Expo) - Cross-platform mobile (iOS/Android) with web support
- **Language**: TypeScript - Type safety and developer experience
- **UI Components**: Custom design system based on BeAligned brand identity
- **State Management**: React hooks with custom state management

**Backend:**
- **Database**: PostgreSQL (Supabase) - Relational database with real-time capabilities
- **Authentication**: Supabase Auth - Secure user authentication with email verification
- **Serverless Functions**: Supabase Edge Functions (Deno runtime) - Scalable, event-driven architecture
- **File Storage**: Supabase Storage - Secure document and media storage

**AI/LLM Integration:**
- **Primary Provider**: OpenAI (GPT-4) - Conversational AI for reflection guidance
- **Secondary Provider**: Grok (xAI) - Alternative LLM for testing and optimization
- **Custom Governance**: Proprietary prompt engineering and phase management system

**Infrastructure:**
- **Hosting**: Vercel (frontend) + Supabase (backend/database)
- **CDN**: Vercel Edge Network - Global content delivery
- **Automation**: pg_cron (scheduled jobs) + Edge Functions (event-driven processing)
- **Version Control**: Git/GitHub with automated deployment pipelines

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     USER INTERFACE LAYER                     │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Mobile     │  │   Tablet     │  │     Web      │      │
│  │   (iOS/      │  │  (Responsive)│  │   Browser    │      │
│  │   Android)   │  │              │  │              │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                 React Native (Expo)                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   APPLICATION LAYER                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Reflection   │  │    Survey    │  │ Notification │      │
│  │   System     │  │    System    │  │    System    │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │     User     │  │    Admin     │  │   Analytics  │      │
│  │ Management   │  │    Portal    │  │   Tracking   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   EDGE FUNCTIONS LAYER                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Chat AI    │  │  Notification│  │    Survey    │      │
│  │  Processing  │  │  Processing  │  │  Processing  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                   Deno Runtime (TypeScript)                  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   DATA PERSISTENCE LAYER                     │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              PostgreSQL Database                      │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│  │  │  Users   │  │Reflection│  │ Surveys  │           │   │
│  │  │ Profiles │  │ Sessions │  │Responses │           │   │
│  │  └──────────┘  └──────────┘  └──────────┘           │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│  │  │   Chat   │  │  Notif.  │  │Analytics │           │   │
│  │  │ Messages │  │  Queue   │  │  Events  │           │   │
│  │  └──────────┘  └──────────┘  └──────────┘           │   │
│  └──────────────────────────────────────────────────────┘   │
│                        Supabase                              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   EXTERNAL SERVICES                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   OpenAI     │  │     Grok     │  │    Stripe    │      │
│  │   (GPT-4)    │  │    (xAI)     │  │  (Payments)  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

### Database Architecture

**Core Tables:**
- `profiles` - User account information and preferences
- `reflection_sessions` - Individual reflection conversations
- `reflection_messages` - Chat message history
- `survey_templates` - Configurable survey definitions
- `survey_campaigns` - Targeted survey distribution
- `survey_responses` - User survey submissions
- `recurring_notifications` - Scheduled notification management
- `notification_queue` - Pending notification delivery
- `alignment_codes` - Access code management for campaigns

**Key Design Principles:**
- Row-Level Security (RLS) for data isolation
- Normalized schema with foreign key constraints
- JSONB columns for flexible metadata storage
- Indexed for performance on common queries
- Audit trails for compliance and debugging

---

## Core Features & Flows

### 1. User Authentication & Onboarding

**Access Methods:**
- Email/password authentication with verification
- Alignment code redemption for campaign-specific access
- Social authentication (future roadmap)

**Onboarding Flow:**
1. User signs up via alignment code or direct registration
2. Email verification required before platform access
3. Optional profile completion (name, co-parenting context)
4. Welcome screen introduces BeAligned methodology
5. Dashboard access with guided first reflection

**Technical Implementation:**
- Supabase Auth handles authentication logic
- Email templates customized for brand consistency
- Alignment codes link users to specific campaigns/surveys
- Profile data stored with encryption at rest

### 2. Reflection System (Core Product)

**7-Phase Guided Reflection:**

```
Phase 1: Let's Name It
  ↓ User describes the situation
Phase 2: What's Beneath That?
  ↓ Explore surface → core emotions
Phase 3: Your Why
  ↓ Identify deeper values/purpose
Phase 4: Step Into Co-Parent's Shoes
  ↓ Develop empathy and perspective
Phase 5: See Through Child's Eyes
  ↓ Center on child's experience
Phase 6: Explore Aligned Options
  ↓ Generate solutions honoring all perspectives
Phase 7: Choose + Communicate
  ↓ Craft CLEAR message for co-parent
```

**Conversational Intelligence:**
- AI detects emotional state and adapts tone
- Phase advancement based on authentic engagement (not keyword matching)
- Readiness scoring (0-1 scale) determines phase progression
- Natural language processing for empathy and reflection

**Deep Think Mode:**
- AI-detected complexity triggers expert review option
- Human expert provides "Aligned Insight" within 48 hours
- Seamless integration into reflection flow
- Builds high-value training data for AI improvement

**Technical Implementation:**
- Real-time chat interface with typing indicators
- Message history stored for continuity
- Phase state tracked in database
- Edge Function handles AI conversation logic
- OpenAI API integration with custom prompt engineering

### 3. Survey System

**Campaign-Based Surveys:**
- Administrators create survey templates
- Campaigns target specific user cohorts via alignment codes
- Pre-reflection and post-reflection survey timing
- Qualitative and quantitative question types

**Survey Features:**
- Likert scales for sentiment measurement
- Open-ended text responses
- Conditional logic (future enhancement)
- Anonymous response option
- Export capabilities for analysis

**Technical Implementation:**
- JSONB storage for flexible question schemas
- Campaign activation/deactivation controls
- Survey completion tracking per user
- Admin portal for survey creation and results viewing

### 4. Notification System

**Notification Types:**
- **In-App**: Dashboard notifications and badges
- **Email**: SMTP delivery for important updates
- **Push**: Mobile push notifications (future roadmap)
- **SMS**: Text message delivery (future roadmap)

**Why Reminder Feature:**
- Users ground their "why" through structured flow
- Schedule recurring reminders (daily, weekly, custom)
- Timezone-aware delivery
- Customizable reminder content based on user's values

**Technical Implementation:**
- Generic notification engine supporting all types
- `recurring_notifications` table for scheduled reminders
- `notification_queue` for delivery management
- pg_cron jobs process queue every 1-5 minutes
- Template rendering with variable substitution

### 5. Admin Portal

**Administrative Capabilities:**
- User management (view, moderate, support)
- Reflection review for quality assurance
- Survey campaign creation and monitoring
- Analytics dashboard for key metrics
- Alignment code generation and tracking

**Security:**
- Role-based access control (admin vs. user)
- Admin-only routes with authentication checks
- Audit logging for sensitive operations
- Data export with privacy considerations

---

## AI/LLM Integration

### Conversational Governance System

The BeAligned platform uses a sophisticated AI governance approach that balances natural conversation with methodology adherence:

**System Architecture:**
- **Base LLM**: OpenAI GPT-4 (primary) and Grok (testing)
- **Custom Prompt Engineering**: 1,537 lines of BeH2O governance
- **Phase Scaffolding**: Structured 7-phase framework
- **Dynamic Context**: User history and emotional state inform responses

**Governance Philosophy:**
> "Guide the AI, don't tell the AI"

Rather than rigid scripts or keyword matching, the system provides:
- **Principles**: BeH2O communication framework
- **Examples**: Gold standard conversation patterns
- **Guardrails**: Tone, safety, and methodology boundaries
- **Flexibility**: AI adapts to individual user needs

### Phase Completion Intelligence

**AI-Driven Advancement:**
- Conversational intelligence recognizes authentic engagement
- Readiness scores (0-1) track user progress through phases
- Advancement threshold: readiness ≥ 0.8
- No rigid keyword matching or completion rules

**Authentic Engagement Detection:**
- User has genuinely attempted phase objective
- Capacity indicators recognized (brief responses after detailed ones, closure language)
- Progress over perfection approach

**Technical Implementation:**
- System prompt includes phase guidance and examples
- AI returns JSON with content, phase, and readiness score
- Database tracks current phase for session continuity
- Phase history available for analytics and training

### Deep Think Mode (Hybrid AI-Expert System)

**Automatic Complexity Detection:**
AI recognizes when users need expert human reflection:

**Stuck Pattern Recognition:**
- Flat rejection of all options
- Repeated uncertainty ("I don't know" 2+ times)
- Shutdown after initial engagement
- Failed recovery attempts (2+ unsuccessful scaffolding)

**Escalation Flow:**
1. AI detects stuck patterns in Phase 6
2. Offers two-button choice: "Reflect Together" or "Deep Think Mode"
3. User selects Deep Think → conversation queued for expert
4. Human expert reviews full conversation
5. Expert crafts "Aligned Insight" within 48 hours
6. User receives expert guidance via in-app notification

**Strategic Value:**
- Prevents user frustration and abandonment
- Builds high-value training data corpus
- Enables continuous AI improvement
- Demonstrates human oversight and quality assurance

### Multi-Model Strategy

**Current Implementation:**
- OpenAI GPT-4 as primary conversational model
- Grok integration for A/B testing and cost optimization

**Future Opportunities:**
- Model selection based on conversation complexity
- Cost optimization through intelligent routing
- Fallback resilience if primary provider unavailable
- Fine-tuning on BeAligned conversation corpus

---

## Development Workflow

### Local Development Environment

**Setup Requirements:**
- Node.js 18+ and npm
- Supabase CLI for local database
- Expo CLI for mobile development
- Git for version control

**Development Process:**
1. Clone repository from GitHub
2. Install dependencies: `npm install`
3. Start local Supabase: `npx supabase start`
4. Configure environment variables (`.env`)
5. Run development server: `npx expo start`
6. Access via Expo Go app (mobile) or web browser

**Database Migrations:**
- Sequential SQL migration files in `supabase/migrations/`
- Test locally: `npx supabase migration up`
- Deploy to production: `npx supabase db push`
- Idempotent design (safe to re-run)

### Deployment Pipeline

**Automated Deployment:**
- Git push to `main` branch triggers Vercel deployment
- Vercel builds and deploys frontend automatically
- Environment variables managed in Vercel dashboard
- Zero-downtime deployments with rollback capability

**Database Deployment:**
- Migrations applied via Supabase CLI
- Manual execution for production safety
- Migration history tracked in database
- Backup before major schema changes

**Edge Functions:**
- Deployed via Supabase CLI: `npx supabase functions deploy`
- Version controlled alongside application code
- Environment secrets managed in Supabase dashboard
- Hot reload in development for rapid iteration

### Quality Assurance

**Testing Strategy:**
- Manual testing on development environment
- User acceptance testing (UAT) with beta users
- Production monitoring via Supabase logs
- Error tracking via application logs

**Code Quality:**
- TypeScript for type safety
- ESLint for code style consistency
- Git branch strategy for feature development
- Code review process before merge

---

## Scalability & Security

### Scalability Architecture

**Serverless Benefits:**
- **Auto-Scaling**: Edge Functions scale automatically with demand
- **Cost Efficiency**: Pay only for actual usage, not idle capacity
- **Global Distribution**: Vercel Edge Network reduces latency worldwide
- **Database Scaling**: Supabase supports horizontal scaling and read replicas

**Performance Optimization:**
- CDN caching for static assets
- Database query optimization with indexes
- Lazy loading for mobile app performance
- Rate limiting on API endpoints to prevent abuse

**Capacity Projections:**
- Current architecture supports 10,000+ concurrent users
- Database can scale to millions of reflections
- Edge Functions handle 1M+ requests/month on current plan
- Storage expandable for user documents and media

### Security & Privacy

**Data Protection:**
- **Encryption at Rest**: All database data encrypted by default
- **Encryption in Transit**: TLS/SSL for all API communication
- **Row-Level Security**: Users can only access their own data
- **Authentication**: Secure token-based authentication with refresh tokens

**Privacy Considerations:**
- User data never shared with third parties
- AI conversations processed securely via API (not used for model training without consent)
- Email verification prevents fraudulent accounts
- Admin access logged for audit trails

**Compliance Readiness:**
- GDPR-compliant data handling practices
- User data export capability (data portability)
- Account deletion with data purge option
- Privacy policy and terms of service in place

**Security Best Practices:**
- Environment variables for sensitive credentials
- Service role keys never exposed to frontend
- API rate limiting to prevent abuse
- Regular security audits of dependencies

---

## Analytics & Insights

### Platform Metrics

**User Engagement:**
- New user registrations (daily/weekly/monthly)
- Reflection completion rates
- Average reflections per user
- Session duration and time-to-completion

**Feature Usage:**
- Survey completion rates
- Deep Think Mode utilization
- Why reminder adoption
- Admin portal activity

**Quality Indicators:**
- Phase advancement patterns
- Stuck pattern frequency
- AI vs. expert escalation rates
- User satisfaction scores (via surveys)

**Technical Implementation:**
- Event tracking in database
- Custom analytics queries
- Admin dashboard visualizations
- Export capabilities for external analysis

### Training Data & AI Improvement

**Continuous Learning:**
- All reflections stored for analysis (with user consent)
- Deep Think Mode creates labeled expert examples
- Stuck patterns identify AI weaknesses
- A/B testing framework for governance improvements

**Future Opportunities:**
- Fine-tuned model on BeAligned conversation corpus
- Predictive analytics for intervention timing
- Sentiment analysis for emotional state tracking
- Cohort analysis for user segmentation

---

## Roadmap Considerations

### Near-Term Enhancements (3-6 months)

**Mobile Push Notifications:**
- Native push for iOS/Android via Expo
- Reminder delivery optimization
- In-app notification center

**Payment Integration:**
- Stripe subscription management
- Tiered pricing model (free, premium, expert)
- Usage-based billing options

**Enhanced Analytics:**
- User journey visualization
- Cohort retention analysis
- A/B test framework for features

### Medium-Term Opportunities (6-12 months)

**AI Model Fine-Tuning:**
- Train custom model on BeAligned corpus
- Improve phase advancement accuracy
- Reduce expert escalation rate

**Mobile App Store Deployment:**
- Native iOS app (App Store)
- Native Android app (Google Play)
- Offline support for mobile

**Social Features:**
- Peer support communities (moderated)
- Anonymous story sharing
- Connection to local resources

### Long-Term Vision (12+ months)

**Multi-Language Support:**
- Spanish, French, German translations
- Culturally adapted guidance
- International market expansion

**Voice Interface:**
- Voice-to-text conversation option
- Accessibility improvements
- Hands-free reflection mode

**Integration Ecosystem:**
- Calendar integration for co-parenting scheduling
- Legal platform partnerships
- Therapy provider network

**Enterprise Features:**
- White-label platform for mediators/therapists
- Organization accounts (multiple users)
- Custom branding and domain

---

## Technical Risk Assessment

### Current Risks & Mitigation

**AI Provider Dependency:**
- **Risk**: OpenAI API changes or outages
- **Mitigation**: Multi-model strategy (Grok backup), conversation caching

**Data Privacy:**
- **Risk**: User conversation data sensitivity
- **Mitigation**: Encryption, RLS, compliance best practices

**User Retention:**
- **Risk**: Incomplete reflections, low engagement
- **Mitigation**: Deep Think Mode, notifications, UX optimization

**Cost Scaling:**
- **Risk**: AI API costs grow with usage
- **Mitigation**: Usage monitoring, model optimization, tiered pricing

### Future Considerations

**Regulatory Compliance:**
- Mental health platform regulations (varies by jurisdiction)
- Data residency requirements for international expansion
- Content moderation for user-generated content

**Technical Debt:**
- Migrate to native apps for performance gains
- Expand test coverage for critical flows
- Refactor legacy code from early prototyping

---

## Conclusion

BeAligned™ represents a sophisticated convergence of AI technology, proven methodology, and user-centered design. The platform's serverless architecture provides scalability and cost efficiency, while the custom AI governance system delivers empathetic, methodology-driven guidance at scale.

**Key Strengths:**
- ✅ Modern, scalable technical foundation
- ✅ Proprietary AI governance system
- ✅ Hybrid AI-expert model for quality assurance
- ✅ Mobile-first design for accessibility
- ✅ Data-driven insights for continuous improvement

**Investment-Ready Infrastructure:**
- Proven technology stack (React Native, Supabase, Vercel)
- Low operational overhead (serverless architecture)
- Clear path to profitability (subscription model)
- Scalable to millions of users without re-architecture

The platform is production-ready with active users, demonstrated engagement, and a clear technical roadmap for growth.

---

**Document Maintained By:** Development Team
**Last Updated:** December 10, 2025
**Contact:** For technical inquiries, contact the development team via GitHub issues or internal channels.
