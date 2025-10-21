# Version Routing Implementation Guide

## Status: IN PROGRESS

### Step 1: Wire Routing into useReflectionSession ✅ PARTIAL

**Changes Made:**
1. ✅ Imported `getChatFunctionName` and `getDefaultChatVersion` from `lib/versionRouter`
2. ✅ Added `chatVersion: number` to `ReflectionSession` interface
3. ✅ Updated initial state to include `chatVersion: 2`
4. ✅ Updated `resetSession()` to include `chatVersion: 2`

**Still TODO in useReflectionSession.ts:**

1. **Update loadOrCreateSession (line ~187):**
```typescript
// Change from:
setSession({
  id: existingSession.id,
  currentStep: existingSession.current_step || 1,
  responses: existingSession.step_data || {},
  isComplete: existingSession.status === 'completed',
  threadId: existingSession.thread_id || null,
  flowState: existingSession.flow_state || {...}
})

// To:
setSession({
  id: existingSession.id,
  currentStep: existingSession.current_step || 1,
  chatVersion: existingSession.chat_version || 2,  // ADD THIS LINE
  responses: existingSession.step_data || {},
  isComplete: existingSession.status === 'completed',
  threadId: existingSession.thread_id || null,
  flowState: existingSession.flow_state || {...}
})
```

2. **Update loadSpecificSession (line ~241):**
```typescript
// Change from:
setSession({
  id: sessionData.id,
  currentStep: sessionData.current_step || 1,
  responses: sessionData.step_data || {},
  isComplete: sessionData.status === 'completed',
  threadId: sessionData.thread_id || null
})

// To:
setSession({
  id: sessionData.id,
  currentStep: sessionData.current_step || 1,
  chatVersion: sessionData.chat_version || 2,  // ADD THIS LINE
  responses: sessionData.step_data || {},
  isComplete: sessionData.status === 'completed',
  threadId: sessionData.thread_id || null
})
```

3. **Update startSession (line ~333) to use getDefaultChatVersion:**
```typescript
// BEFORE creating the session, get the default version:
const defaultVersion = await getDefaultChatVersion()

// Then in the insert:
const { data, error: sessionError } = await supabase
  .from('reflection_sessions')
  .insert({
    owner_id: user.id,
    chat_version: defaultVersion,  // ADD THIS LINE
    current_step: 1,
    step_data: {},
    status: 'in_progress'
  })
  .select()
  .single()

// And when setting session state:
setSession({
  id: data.id,
  currentStep: 1,
  chatVersion: data.chat_version || defaultVersion,  // ADD THIS LINE
  responses: {},
  isComplete: false,
  threadId: null
})
```

4. **Update the chat-v2 invocation (line ~673) to use version routing:**
```typescript
// BEFORE the invocation, get the function name:
const functionName = await getChatFunctionName(session.chatVersion)
debug.ai(`🎯 Using ${functionName} (version ${session.chatVersion})`)

// Then replace:
const response = await supabase.functions.invoke('chat-v2', {

// With:
const response = await supabase.functions.invoke(functionName, {
  body: {
    userInput: input,
    currentPhase: getPhaseNameFromNumber(session.currentStep),
    flowState: session.flowState || {...},
    sessionId: session.id,
    chatVersion: session.chatVersion  // ADD THIS LINE for backend validation
  }
})
```

---

### Step 2: Make ChatVersionSelector Read Actual Version

**File:** `app/(tabs)/chat.tsx` (line ~875)

**Change from:**
```typescript
<ChatVersionSelector
  sessionId={session.id}
  currentVersion={2} // Default to v2 for now - will be read from session later
  onVersionChange={handleVersionChange}
/>
```

**To:**
```typescript
<ChatVersionSelector
  sessionId={session.id}
  currentVersion={session.chatVersion || 2}
  onVersionChange={handleVersionChange}
/>
```

---

### Step 3: Add Backend Validation to chat-v2

**File:** `supabase/functions/chat-v2/index.ts`

**Add at the top of the handler:**
```typescript
import { loadAndValidateVersion } from "../shared/validation/index.ts"

export default async (req: Request) => {
  const body = await req.json()

  // Load version config and validate parameters
  const { versionConfig, validatedParams } = await loadAndValidateVersion(
    body.chatVersion || 2,
    {
      model: body.model,
      temperature: body.temperature,
      max_tokens: body.max_tokens
    },
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  )

  console.log('🔒 Backend validation:', {
    version: versionConfig.version,
    validatedParams
  })

  // Use validatedParams.model, validatedParams.temperature, validatedParams.max_tokens
  // for all LLM calls

  // ... rest of handler
}
```

---

## Testing Checklist

- [ ] New sessions are created with default version from database
- [ ] Existing sessions load with their stored chat_version
- [ ] Changing version mid-conversation forks to new session
- [ ] Version routing calls correct edge function (chat, chat-v2, chat-v3)
- [ ] Backend validates and clamps parameters to version limits
- [ ] ChatVersionSelector displays current session's version
- [ ] Session history shows version badge for each session

---

## Next Steps After This

1. Extract shared modules (providers, flow, telemetry, db, governance)
2. Add trace fields to conversation_traces
3. Implement chat-v3 with retrieval
4. Add admin RLS policies

