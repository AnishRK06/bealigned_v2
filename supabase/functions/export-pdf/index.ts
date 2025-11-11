import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'
import { PDFDocument, rgb, StandardFonts } from 'https://cdn.skypack.dev/pdf-lib@1.17.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ExportRequest {
  sessionId: string
  format?: 'pdf' | 'html'
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify user authentication
    const authHeader = req.headers.get('Authorization')!
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)
    
    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    const { sessionId, format = 'pdf' } = await req.json() as ExportRequest

    // Check if user is admin
    const { data: userProfile } = await supabaseClient
      .from('profiles')
      .select('user_type')
      .eq('id', user.id)
      .single()

    const isAdmin = userProfile?.user_type === 'admin' || userProfile?.user_type === 'super_admin'

    // Fetch session data
    // Admins can access any session, regular users only their own
    let query = supabaseClient
      .from('reflection_sessions')
      .select('*')
      .eq('id', sessionId)

    if (!isAdmin) {
      query = query.eq('owner_id', user.id)
    }

    const { data: session, error: sessionError } = await query.single()

    if (sessionError) {
      console.error('Session fetch error:', sessionError)
      throw new Error(`Session not found: ${sessionError.message}`)
    }

    if (!session) {
      throw new Error('Session not found')
    }

    // Fetch reflection messages separately
    const { data: chatMessages, error: messagesError } = await supabaseClient
      .from('reflection_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    if (messagesError) {
      console.error('Messages fetch error:', messagesError)
      throw new Error(`Messages not found: ${messagesError.message}`)
    }

    console.log(`📊 Fetched ${chatMessages?.length || 0} messages for session ${sessionId}`)
    if (chatMessages && chatMessages.length > 0) {
      console.log(`📝 First message: ${chatMessages[0].role} - ${chatMessages[0].content.substring(0, 50)}...`)
      console.log(`📝 Last message: ${chatMessages[chatMessages.length-1].role} - ${chatMessages[chatMessages.length-1].content.substring(0, 50)}...`)
    }

    // Add messages to session object
    session.chat_messages = chatMessages || []

    // Fetch session owner's profile (not the logged-in user's profile)
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('first_name, last_name, email')
      .eq('id', session.owner_id)
      .single()

    if (format === 'pdf') {
      const pdfBytes = await generatePDF(session, profile)
      
      // Generate filename matching sample format: BeAligned_Chat__2025-08-30_22-58-17_476203a0.pdf
      const now = new Date()
      const dateStr = now.toISOString().split('T')[0] // YYYY-MM-DD
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-') // HH-MM-SS
      const sessionShort = sessionId.split('-')[0] // First part of UUID
      const filename = `BeAligned_Chat__${dateStr}_${timeStr}_${sessionShort}.pdf`
      
      return new Response(pdfBytes, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
        status: 200,
      })
    } else {
      const html = generateHTML(session, profile)
      
      return new Response(html, {
        headers: {
          ...corsHeaders,
          'Content-Type': 'text/html',
        },
        status: 200,
      })
    }
  } catch (error) {
    console.error('Export PDF error:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: error.stack,
        name: error.name
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})

// Helper function to draw rounded rectangles (simulated with multiple shapes)
function drawRoundedRect(page: any, options: {
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  color: any,
  borderColor?: any,
  borderWidth?: number,
  opacity?: number
}) {
  const { x, y, width, height, radius, color, borderColor, borderWidth = 0, opacity = 1 } = options

  // Draw main rectangle body
  page.drawRectangle({
    x: x + radius,
    y,
    width: width - (radius * 2),
    height,
    color,
    opacity,
  })

  // Draw left and right side rectangles
  page.drawRectangle({
    x,
    y: y + radius,
    width: radius,
    height: height - (radius * 2),
    color,
    opacity,
  })

  page.drawRectangle({
    x: x + width - radius,
    y: y + radius,
    width: radius,
    height: height - (radius * 2),
    color,
    opacity,
  })

  // Draw four corner circles for rounded effect
  const corners = [
    { x: x + radius, y: y + radius }, // bottom-left
    { x: x + width - radius, y: y + radius }, // bottom-right
    { x: x + radius, y: y + height - radius }, // top-left
    { x: x + width - radius, y: y + height - radius }, // top-right
  ]

  corners.forEach(corner => {
    page.drawCircle({
      x: corner.x,
      y: corner.y,
      size: radius,
      color,
      opacity,
    })
  })

  // Draw border if specified
  if (borderColor && borderWidth > 0) {
    // Top border
    page.drawRectangle({
      x: x + radius,
      y: y + height - borderWidth,
      width: width - (radius * 2),
      height: borderWidth,
      color: borderColor,
    })

    // Bottom border
    page.drawRectangle({
      x: x + radius,
      y,
      width: width - (radius * 2),
      height: borderWidth,
      color: borderColor,
    })

    // Left and right borders (simplified - could be improved)
    page.drawRectangle({
      x,
      y: y + radius,
      width: borderWidth,
      height: height - (radius * 2),
      color: borderColor,
    })

    page.drawRectangle({
      x: x + width - borderWidth,
      y: y + radius,
      width: borderWidth,
      height: height - (radius * 2),
      color: borderColor,
    })
  }
}

async function generatePDF(session: any, profile: any): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  let currentPage = pdfDoc.addPage([595, 842]) // A4 size
  const { width, height } = currentPage.getSize()
  
  const titleFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const italicFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)
  
  // BeAligned brand colors matching the chat UI
  const beAlignedBlue = rgb(0.365, 0.765, 0.918) // #5EC3EA - User message bubbles
  const userBlueBorder = rgb(0.310, 0.682, 0.820) // #4FAED1 - User bubble border
  const assistantWhite = rgb(1, 1, 1) // #FFFFFF - Assistant message bubbles
  const assistantBorder = rgb(0.898, 0.906, 0.922) // #E5E7EB - Assistant bubble border
  const assistantText = rgb(0.122, 0.161, 0.216) // #1F2937 - Assistant text
  const userText = rgb(1, 1, 1) // #FFFFFF - User text
  const black = rgb(0, 0, 0)
  const gray = rgb(0.4, 0.4, 0.4)
  const lightGray = rgb(0.96, 0.96, 0.96) // Background
  
  let yPosition = height - 50
  let pageNumber = 1

  // Helper function to add new page when needed
  const checkAndAddNewPage = (spaceNeeded: number) => {
    if (yPosition - spaceNeeded < 60) { // Leave space for footer
      // Add footer to current page (we'll fix page numbers at the end)
      currentPage.drawText('BeAligned™ - Confidential', {
        x: 50,
        y: 30,
        size: 10,
        font,
        color: gray,
      })
      
      // Create new page
      currentPage = pdfDoc.addPage([595, 842])
      yPosition = height - 50
      pageNumber++
      return true
    }
    return false
  }

  // Header section - matching sample format exactly
  currentPage.drawText('BeAligned™ Chat Transcript', {
    x: 50,
    y: yPosition,
    size: 24,
    font: titleFont,
    color: black,
  })
  
  yPosition -= 40

  // Session Details section
  currentPage.drawText('Session Details', {
    x: 50,
    y: yPosition,
    size: 16,
    font: titleFont,
    color: black,
  })
  
  yPosition -= 25
  
  const sessionTitle = sanitizeTextForPDF(session.title || 'BeAligned Chat Session')
  const userEmail = sanitizeTextForPDF(profile?.email || 'user@example.com')

  // Use session's timezone (captured at time of reflection creation)
  // Default to Central Time if not set (for older sessions)
  const timezone = session.timezone || 'America/Chicago'
  const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })

  // Create timezone label for display (e.g., "America/Chicago" -> "Central Time")
  const timezoneNames: Record<string, string> = {
    'America/New_York': 'Eastern Time',
    'America/Chicago': 'Central Time',
    'America/Denver': 'Mountain Time',
    'America/Los_Angeles': 'Pacific Time',
    'America/Phoenix': 'Arizona Time',
    'America/Anchorage': 'Alaska Time',
    'Pacific/Honolulu': 'Hawaii Time',
  }
  const timezoneLabel = timezoneNames[timezone] || timezone

  const startedDate = new Date(session.created_at)
  const lastActivity = session.updated_at ? new Date(session.updated_at) : startedDate
  const messageCount = session.chat_messages?.length || 0
  const conversationId = session.id
  const generatedDate = new Date()

  const sessionDetails = [
    `Title: ${sessionTitle}`,
    `User: (${userEmail})`,
    `Started: ${sanitizeTextForPDF(dateTimeFormat.format(startedDate))} (${timezoneLabel})`,
    `Last Activity: ${sanitizeTextForPDF(dateTimeFormat.format(lastActivity))} (${timezoneLabel})`,
    `Messages: ${messageCount}`,
    `Conversation ID: ${conversationId}`,
    `Generated: ${sanitizeTextForPDF(dateTimeFormat.format(generatedDate))} (${timezoneLabel})`
  ]

  sessionDetails.forEach(detail => {
    currentPage.drawText(sanitizeTextForPDF(detail), {
      x: 50,
      y: yPosition,
      size: 10,
      font,
      color: black,
    })
    yPosition -= 15
  })
  
  yPosition -= 20

  // Conversation section
  currentPage.drawText('Conversation', {
    x: 50,
    y: yPosition,
    size: 16,
    font: titleFont,
    color: black,
  })
  
  yPosition -= 35

  // Chat messages - matching sample format with color coding
  const messages = session.chat_messages || []
  const sortedMessages = messages.sort((a: any, b: any) => 
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )

  sortedMessages.forEach((message: any, index: number) => {
    try {
      const messageTime = new Date(message.created_at)
      const timeString = sanitizeTextForPDF(messageTime.toLocaleTimeString('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }))

      const isUser = message.role === 'user'

      // Enhanced text processing - preserve emojis and markdown formatting
      const processedContent = enhanceTextForPDF(message.content)
      const maxWidth = isUser ? 60 : 70 // More room for assistant messages
      const lines = wrapText(processedContent, maxWidth)

      console.log(`Processing message ${index + 1}/${sortedMessages.length}: ${isUser ? 'user' : 'assistant'}, lines: ${lines.length}`)

    // Calculate bubble dimensions matching chat UI more closely
    const bubblePaddingX = 16 // Matches chat UI padding: 16
    const bubblePaddingY = 16 // Matches chat UI padding: 16
    const lineHeight = 15 // Slightly larger for better readability (chat uses lineHeight: 22-24)
    const fontSize = 11 // Matches chat UI fontSize: 16 (scaled for PDF)

    // Calculate actual text content height
    const textHeight = lines.length * lineHeight
    const bubbleHeight = textHeight + (bubblePaddingY * 2)

    // Calculate max width percentage (chat uses maxWidth: 85%)
    const maxBubbleWidth = width * 0.7 // 70% of page width
    const minBubbleWidth = 120

    // Estimate bubble width based on longest line (with safety check for empty lines)
    const longestLine = lines.length > 0 ? Math.max(...lines.map(l => l.length)) : 20
    const estimatedBubbleWidth = Math.min(Math.max(longestLine * 6, minBubbleWidth), maxBubbleWidth)

    const totalSpaceNeeded = bubbleHeight + 40 // Include timestamp and spacing

    checkAndAddNewPage(totalSpaceNeeded)

    // Position bubble (user messages align right, assistant left - matching chat UI)
    const marginSize = 60 // Matches chat marginLeft/Right: 40 (scaled)
    const bubbleX = isUser
      ? width - estimatedBubbleWidth - 50 // Align right for user
      : 50 + marginSize // Align left with indent for assistant

    // Draw shadow FIRST (behind the bubble) for depth
    const shadowOffset = 3
    const cornerRadius = 12 // Rounded corners (matching chat UI borderRadius: 20 scaled)

    // Shadow with rounded effect
    drawRoundedRect(currentPage, {
      x: bubbleX + shadowOffset,
      y: yPosition - bubbleHeight + 5 - shadowOffset,
      width: estimatedBubbleWidth,
      height: bubbleHeight,
      radius: cornerRadius,
      color: rgb(0.85, 0.85, 0.85),
      opacity: 0.3,
    })

    // Draw main bubble with rounded corners
    if (isUser) {
      // User bubble - BeAligned blue (#5EC3EA) with border (#4FAED1)
      drawRoundedRect(currentPage, {
        x: bubbleX,
        y: yPosition - bubbleHeight + 5,
        width: estimatedBubbleWidth,
        height: bubbleHeight,
        radius: cornerRadius,
        color: beAlignedBlue,
        borderColor: userBlueBorder,
        borderWidth: 1.5,
      })
    } else {
      // Assistant bubble - white with subtle gray border (#E5E7EB)
      drawRoundedRect(currentPage, {
        x: bubbleX,
        y: yPosition - bubbleHeight + 5,
        width: estimatedBubbleWidth,
        height: bubbleHeight,
        radius: cornerRadius,
        color: assistantWhite,
        borderColor: assistantBorder,
        borderWidth: 1,
      })
    }

    // Message content inside bubble with better line spacing
    let lineY = yPosition - bubblePaddingY - 4
    lines.forEach((line, index) => {
      currentPage.drawText(line, {
        x: bubbleX + bubblePaddingX,
        y: lineY,
        size: fontSize,
        font,
        color: isUser ? userText : assistantText,
      })
      lineY -= lineHeight
    })

    // Timestamp below bubble (subtle, matching chat UI)
    yPosition -= bubbleHeight + 12
    const timestampX = isUser
      ? bubbleX + estimatedBubbleWidth - 80 // Right-align for user
      : bubbleX // Left-align for assistant

    currentPage.drawText(timeString, {
      x: timestampX,
      y: yPosition,
      size: 9,
      font,
      color: gray,
    })

      yPosition -= 30 // Space between messages (marginBottom: 20 in chat UI)
    } catch (messageError) {
      console.error(`❌ Error processing message ${index + 1}:`, messageError)
      console.error('Message content:', message)
      throw new Error(`Failed to process message ${index + 1}: ${messageError.message}`)
    }
  })
  
  // Add final footer and fix page numbers on all pages
  const totalPages = pageNumber
  const pages = pdfDoc.getPages()
  
  pages.forEach((page, index) => {
    // Add confidential footer
    page.drawText('BeAligned™ - Confidential', {
      x: 50,
      y: 30,
      size: 10,
      font,
      color: gray,
    })
    
    // Add correct page numbers
    page.drawText(`Page ${index + 1} of ${totalPages}`, {
      x: width - 100,
      y: 30,
      size: 10,
      font,
      color: gray,
    })
  })

  return await pdfDoc.save()
}

// Sanitize text for PDF (used for session details)
function sanitizeTextForPDF(text: string): string {
  if (!text) return ''
  return text
    .replace(/[\u2013\u2014]/g, '-')  // Em/en dashes
    .replace(/[\u2018\u2019]/g, "'")  // Smart quotes
    .replace(/[\u201C\u201D]/g, '"')  // Smart double quotes
    .replace(/\u2026/g, '...')        // Ellipsis
    .replace(/\u202F/g, ' ')          // Narrow no-break space
    .replace(/[\u00A0\u2000-\u200B\u2028-\u202F\u205F\u3000]/g, ' ')  // All Unicode spaces to regular space
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')  // Remove any remaining non-WinAnsi characters
}

// Enhanced text processing that removes emojis and cleans up formatting for PDF
function enhanceTextForPDF(text: string): string {
  if (!text) return ''
  return text
    // Replace complete phase headings - clean text only
    .replace(/🌿\s*\*\*PHASE 1:\*\*\s*\*[^*]+\*/g, 'PHASE 1: LET\'S NAME IT')
    .replace(/🌊\s*\*\*PHASE 2:\*\*\s*\*[^*]+\*/g, 'PHASE 2: WHAT\'S BENEATH THAT?')
    .replace(/💫\s*\*\*PHASE 3:\*\*\s*\*[^*]+\*/g, 'PHASE 3: YOUR WHY')
    .replace(/👥\s*\*\*PHASE 4:\*\*\s*\*[^*]+\*/g, 'PHASE 4: STEP INTO YOUR CO-PARENT\'S SHOES')
    .replace(/👶\s*\*\*PHASE 5:\*\*\s*\*[^*]+\*/g, 'PHASE 5: SEE THROUGH YOUR CHILD\'S EYES')
    .replace(/💡\s*\*\*PHASE 6:\*\*\s*\*[^*]+\*/g, 'PHASE 6: EXPLORE ALIGNED OPTIONS')
    .replace(/✉️\s*\*\*PHASE 7:\*\*\s*\*[^*]+\*/g, 'PHASE 7: CHOOSE + COMMUNICATE')
    .replace(/🌿\s*\*\*Deep Think Mode\*\*/g, 'DEEP THINK MODE')

    // Remove all emojis - we'll revisit this later
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, '')  // All emoji ranges
    .replace(/[\u{2600}-\u{26FF}]/gu, '')    // Miscellaneous symbols
    .replace(/[\u{2700}-\u{27BF}]/gu, '')    // Dingbats

    // Remove markdown formatting (bold/italic)
    .replace(/\*\*(.*?)\*\*/g, '$1')  // Bold
    .replace(/\*(.*?)\*/g, '$1')      // Italic

    // Clean up smart quotes and special characters
    .replace(/[\u2013\u2014]/g, '-')  // Em/en dashes
    .replace(/[\u2018\u2019]/g, "'")  // Smart quotes
    .replace(/[\u201C\u201D]/g, '"')  // Smart double quotes
    .replace(/\u2026/g, '...')        // Ellipsis
    .replace(/[""]/g, '"')            // Curly quotes
    .replace(/['']/g, "'")            // Curly apostrophes

    // Clean up Unicode spaces (including narrow no-break space)
    .replace(/\u202F/g, ' ')          // Narrow no-break space (the main culprit)
    .replace(/[\u00A0\u2000-\u200B\u2028-\u202F\u205F\u3000]/g, ' ')  // All Unicode spaces to regular space

    // Remove any remaining non-WinAnsi characters (final safety net)
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
}

// Helper function to wrap text properly
function wrapText(text: string, maxChars: number): string[] {
  // Use enhanced text processing (already done by caller)
  const processedText = text
  
  // Split by existing line breaks first
  const paragraphs = processedText.split('\n')
  const lines: string[] = []
  
  paragraphs.forEach(paragraph => {
    if (paragraph.trim() === '') {
      lines.push('') // Preserve empty lines
      return
    }
    
    const words = paragraph.split(' ')
    let currentLine = ''
    
    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word
      
      if (testLine.length <= maxChars) {
        currentLine = testLine
      } else {
        if (currentLine) {
          lines.push(currentLine)
          currentLine = word
        } else {
          // Word is longer than maxChars, force break it
          while (word.length > maxChars) {
            lines.push(word.substring(0, maxChars))
            word = word.substring(maxChars)
          }
          currentLine = word
        }
      }
    })
    
    if (currentLine) {
      lines.push(currentLine)
    }
  })
  
  return lines
}

function generateHTML(session: any, profile: any): string {
  const stepData = session.step_data || {}
  const draftedMessage = session.drafted_messages?.[0]
  
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BeAligned Reflection - ${session.id}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.6;
      color: #1F2937;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
    }
    h1 {
      color: #7C3AED;
      border-bottom: 2px solid #7C3AED;
      padding-bottom: 10px;
    }
    h2 {
      color: #4B5563;
      margin-top: 30px;
    }
    .meta {
      background: #F9FAFB;
      padding: 15px;
      border-radius: 8px;
      margin-bottom: 30px;
    }
    .step {
      background: white;
      border: 1px solid #E5E7EB;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 20px;
    }
    .step-number {
      display: inline-block;
      background: #7C3AED;
      color: white;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      text-align: center;
      line-height: 30px;
      margin-right: 10px;
    }
    .clear-message {
      background: #EDE9FE;
      border-left: 4px solid #7C3AED;
      padding: 20px;
      margin-top: 30px;
    }
    .clear-message h3 {
      color: #7C3AED;
      margin-top: 0;
    }
    .footer {
      margin-top: 50px;
      padding-top: 20px;
      border-top: 1px solid #E5E7EB;
      text-align: center;
      color: #6B7280;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <h1>BeAligned Reflection Report</h1>
  
  <div class="meta">
    <p><strong>Name:</strong> ${profile?.first_name} ${profile?.last_name}</p>
    <p><strong>Email:</strong> ${profile?.email}</p>
    <p><strong>Date:</strong> ${new Date(session.created_at).toLocaleDateString()}</p>
    <p><strong>Status:</strong> ${session.status}</p>
  </div>
  
  <h2>Your Reflection Journey</h2>
  
  <div class="step">
    <h3><span class="step-number">1</span> Situation Description</h3>
    <p>${stepData.step1?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">2</span> Feelings Identified</h3>
    <p>${stepData.step2?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">3</span> Needs Uncovered</h3>
    <p>${stepData.step3?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">4</span> Other's Perspective</h3>
    <p>${stepData.step4?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">5</span> Common Ground</h3>
    <p>${stepData.step5?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">6</span> Solution Options</h3>
    <p>${stepData.step6?.userInput || 'Not completed'}</p>
  </div>
  
  <div class="step">
    <h3><span class="step-number">7</span> CLEAR Message Components</h3>
    <p>${stepData.step7?.userInput || 'Not completed'}</p>
  </div>
  
  ${draftedMessage ? `
  <div class="clear-message">
    <h3>Your Final CLEAR Message</h3>
    <pre style="white-space: pre-wrap; font-family: inherit;">${draftedMessage.content}</pre>
  </div>
  ` : ''}
  
  <div class="footer">
    <p>Generated by BeAligned • ${new Date().toLocaleDateString()}</p>
    <p>This document is confidential and for personal use only.</p>
  </div>
</body>
</html>
  `
}