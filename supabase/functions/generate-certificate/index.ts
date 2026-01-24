import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'
import { PDFDocument, rgb, StandardFonts } from 'https://cdn.skypack.dev/pdf-lib@1.17.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CertificateRequest {
  startDate: string
  endDate: string
  periodLabel: string // e.g., "Last 30 Days" or "Custom Range"
}

interface ReflectionStats {
  totalReflections: number
  totalTimeMinutes: number
  averageSessionMinutes: number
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

    const { startDate, endDate, periodLabel } = await req.json() as CertificateRequest

    // Fetch user profile for name
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('first_name, last_name, email')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Profile fetch error:', profileError)
      throw new Error('Could not fetch user profile')
    }

    const fullName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || profile.email

    // Fetch reflection stats for the date range
    const { data: reflections, error: reflectionError } = await supabaseClient
      .from('reflection_sessions')
      .select('id, created_at, completed_at, status')
      .eq('owner_id', user.id)
      .eq('status', 'completed')
      .gte('created_at', startDate)
      .lte('created_at', endDate)

    if (reflectionError) {
      console.error('Reflection fetch error:', reflectionError)
      throw new Error('Could not fetch reflection data')
    }

    // Calculate stats
    const completedReflections = reflections || []
    const totalReflections = completedReflections.length

    const totalTimeMinutes = completedReflections.reduce((acc, r) => {
      if (r.completed_at && r.created_at) {
        const start = new Date(r.created_at).getTime()
        const end = new Date(r.completed_at).getTime()
        return acc + (end - start) / 1000 / 60
      }
      return acc
    }, 0)

    const averageSessionMinutes = totalReflections > 0 ? totalTimeMinutes / totalReflections : 0

    const stats: ReflectionStats = {
      totalReflections,
      totalTimeMinutes,
      averageSessionMinutes,
    }

    // Generate unique certificate ID
    const certificateId = crypto.randomUUID()

    // Generate the PDF
    const pdfBytes = await generateCertificatePDF({
      fullName,
      periodLabel,
      startDate,
      endDate,
      stats,
      certificateId,
    })

    // Generate filename
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0]
    const filename = `BeAligned_Certificate_${dateStr}_${certificateId.split('-')[0]}.pdf`

    return new Response(pdfBytes, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
      status: 200,
    })
  } catch (error) {
    console.error('Generate certificate error:', error)
    return new Response(
      JSON.stringify({
        error: error.message,
        details: error.stack,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})

interface CertificateData {
  fullName: string
  periodLabel: string
  startDate: string
  endDate: string
  stats: ReflectionStats
  certificateId: string
}

async function generateCertificatePDF(data: CertificateData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([612, 792]) // Letter size
  const { width, height } = page.getSize()

  // Embed fonts
  const titleFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const italicFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique)

  // Colors
  const beAlignedBlue = rgb(0.365, 0.765, 0.918) // #5EC3EA
  const darkBlue = rgb(0.2, 0.4, 0.6)
  const black = rgb(0, 0, 0)
  const gray = rgb(0.4, 0.4, 0.4)
  const lightGray = rgb(0.85, 0.85, 0.85)

  // Center X helper
  const centerX = width / 2

  // Draw decorative border
  page.drawRectangle({
    x: 30,
    y: 30,
    width: width - 60,
    height: height - 60,
    borderColor: beAlignedBlue,
    borderWidth: 3,
  })

  // Inner decorative border
  page.drawRectangle({
    x: 40,
    y: 40,
    width: width - 80,
    height: height - 80,
    borderColor: lightGray,
    borderWidth: 1,
  })

  let yPosition = height - 100

  // BeAligned Logo Text
  const logoText = 'Be'
  const logoWidth = titleFont.widthOfTextAtSize(logoText, 48)
  page.drawText(logoText, {
    x: centerX - logoWidth / 2,
    y: yPosition,
    size: 48,
    font: titleFont,
    color: beAlignedBlue,
  })

  yPosition -= 30

  // "Aligned" text below "Be"
  const alignedText = 'Aligned'
  const alignedWidth = regularFont.widthOfTextAtSize(alignedText, 14)
  page.drawText(alignedText, {
    x: centerX - alignedWidth / 2,
    y: yPosition,
    size: 14,
    font: regularFont,
    color: gray,
  })

  yPosition -= 60

  // Certificate Title
  const titleText = 'CERTIFICATE OF REFLECTIVE PRACTICE'
  const titleWidth = titleFont.widthOfTextAtSize(titleText, 20)
  page.drawText(titleText, {
    x: centerX - titleWidth / 2,
    y: yPosition,
    size: 20,
    font: titleFont,
    color: darkBlue,
  })

  yPosition -= 50

  // Decorative line
  page.drawLine({
    start: { x: 150, y: yPosition },
    end: { x: width - 150, y: yPosition },
    thickness: 1,
    color: beAlignedBlue,
  })

  yPosition -= 40

  // "This certifies that"
  const certifiesText = 'This certifies that'
  const certifiesWidth = italicFont.widthOfTextAtSize(certifiesText, 14)
  page.drawText(certifiesText, {
    x: centerX - certifiesWidth / 2,
    y: yPosition,
    size: 14,
    font: italicFont,
    color: gray,
  })

  yPosition -= 40

  // User's Full Name (prominent)
  const nameWidth = titleFont.widthOfTextAtSize(data.fullName, 28)
  page.drawText(data.fullName, {
    x: centerX - nameWidth / 2,
    y: yPosition,
    size: 28,
    font: titleFont,
    color: black,
  })

  yPosition -= 40

  // Commitment statement
  const commitmentText = 'has demonstrated commitment to reflective parenting practice'
  const commitmentWidth = regularFont.widthOfTextAtSize(commitmentText, 12)
  page.drawText(commitmentText, {
    x: centerX - commitmentWidth / 2,
    y: yPosition,
    size: 12,
    font: regularFont,
    color: gray,
  })

  yPosition -= 20

  const commitmentText2 = 'through the BeAligned guided reflection system.'
  const commitmentWidth2 = regularFont.widthOfTextAtSize(commitmentText2, 12)
  page.drawText(commitmentText2, {
    x: centerX - commitmentWidth2 / 2,
    y: yPosition,
    size: 12,
    font: regularFont,
    color: gray,
  })

  yPosition -= 50

  // Stats Box
  const boxX = 120
  const boxWidth = width - 240
  const boxHeight = 120
  const boxY = yPosition - boxHeight

  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxWidth,
    height: boxHeight,
    color: rgb(0.97, 0.97, 0.97),
    borderColor: lightGray,
    borderWidth: 1,
  })

  // Stats content
  let statsY = yPosition - 25

  // Time Period
  const startFormatted = formatDate(data.startDate)
  const endFormatted = formatDate(data.endDate)
  const periodText = `Time Period: ${startFormatted} - ${endFormatted}`
  page.drawText(periodText, {
    x: boxX + 20,
    y: statsY,
    size: 11,
    font: regularFont,
    color: black,
  })

  statsY -= 25

  // Reflections Completed
  const reflectionsText = `Reflections Completed: ${data.stats.totalReflections}`
  page.drawText(reflectionsText, {
    x: boxX + 20,
    y: statsY,
    size: 11,
    font: regularFont,
    color: black,
  })

  statsY -= 25

  // Total Time
  const totalTimeText = `Total Time Invested: ${formatTime(data.stats.totalTimeMinutes)}`
  page.drawText(totalTimeText, {
    x: boxX + 20,
    y: statsY,
    size: 11,
    font: regularFont,
    color: black,
  })

  statsY -= 25

  // Average Session
  const avgTimeText = `Average Session Length: ${formatTime(data.stats.averageSessionMinutes)}`
  page.drawText(avgTimeText, {
    x: boxX + 20,
    y: statsY,
    size: 11,
    font: regularFont,
    color: black,
  })

  yPosition = boxY - 40

  // Decorative line
  page.drawLine({
    start: { x: 150, y: yPosition },
    end: { x: width - 150, y: yPosition },
    thickness: 1,
    color: beAlignedBlue,
  })

  yPosition -= 30

  // Disclaimer
  const disclaimerLines = [
    'This certificate verifies participation in BeAligned reflection sessions.',
    'Content of reflections remains private and is never shared.',
    'BeAligned does not provide therapy, legal advice, or substitute for professional help.',
  ]

  disclaimerLines.forEach(line => {
    const lineWidth = italicFont.widthOfTextAtSize(line, 9)
    page.drawText(line, {
      x: centerX - lineWidth / 2,
      y: yPosition,
      size: 9,
      font: italicFont,
      color: gray,
    })
    yPosition -= 14
  })

  yPosition -= 20

  // Certificate ID
  const idText = `Certificate ID: ${data.certificateId}`
  const idWidth = regularFont.widthOfTextAtSize(idText, 10)
  page.drawText(idText, {
    x: centerX - idWidth / 2,
    y: yPosition,
    size: 10,
    font: regularFont,
    color: gray,
  })

  yPosition -= 18

  // Generated Date
  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const generatedText = `Generated: ${generatedDate}`
  const generatedWidth = regularFont.widthOfTextAtSize(generatedText, 10)
  page.drawText(generatedText, {
    x: centerX - generatedWidth / 2,
    y: yPosition,
    size: 10,
    font: regularFont,
    color: gray,
  })

  yPosition -= 30

  // Footer branding
  const footerText = 'BeAligned'
  const footerWidth = titleFont.widthOfTextAtSize(footerText, 16)
  page.drawText(footerText, {
    x: centerX - footerWidth / 2,
    y: yPosition,
    size: 16,
    font: titleFont,
    color: beAlignedBlue,
  })

  yPosition -= 18

  // Trademark
  const tmText = 'Be grounded. Be clear. BeAligned.'
  const tmWidth = italicFont.widthOfTextAtSize(tmText, 10)
  page.drawText(tmText, {
    x: centerX - tmWidth / 2,
    y: yPosition,
    size: 10,
    font: italicFont,
    color: gray,
  })

  yPosition -= 18

  // Copyright
  const copyrightText = '\u00A9 The LaunchPad 2025'
  const copyrightWidth = regularFont.widthOfTextAtSize(copyrightText, 9)
  page.drawText(copyrightText, {
    x: centerX - copyrightWidth / 2,
    y: yPosition,
    size: 9,
    font: regularFont,
    color: gray,
  })

  return await pdfDoc.save()
}

function formatDate(isoString: string): string {
  const date = new Date(isoString)
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = Math.round(minutes % 60)
  if (hours > 0) {
    return `${hours} hour${hours !== 1 ? 's' : ''} ${mins} minute${mins !== 1 ? 's' : ''}`
  }
  return `${mins} minute${mins !== 1 ? 's' : ''}`
}
