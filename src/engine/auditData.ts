export interface AuditFinding {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  category: 'Broken Link' | 'Broken Video Embed' | 'Content Bug' | 'Metadata & SEO' | 'Theme & Security';
  title: string;
  live_url: string;
  reproduced_on: string;
  observed_evidence: string;
  customer_impact: string;
  drop_in_fix_title: string;
  drop_in_fix_code: string;
}

export const FISENT_LIVE_AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'AUD-01',
    severity: 'HIGH',
    category: 'Broken Link',
    title: 'Homepage READ MORE card links to HTTP 404 for BizAI Actions announcement',
    live_url: 'https://fisent.com/insights/fisent-bizai-adds-intelligent-actions-to-further-accelerate-genai-business-process-automation/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'Clicking READ MORE on the homepage "Production-Proven Content Automation" section navigates to /insights/fisent-bizai-adds-intelligent-actions-... which renders "Page not found - Fisent Technologies Inc." (HTTP 404). The live announcement actually lives at https://fisent.com/bizai-intelligent-actions/.',
    customer_impact: 'Enterprise prospects evaluating BizAI Actions directly from the homepage hero grid hit a dead 404 page.',
    drop_in_fix_title: 'Cloudflare Bulk Redirect / WordPress 301 Rule',
    drop_in_fix_code: `# Cloudflare Redirect Rule or .htaccess 301
Redirect 301 /insights/fisent-bizai-adds-intelligent-actions-to-further-accelerate-genai-business-process-automation/ https://fisent.com/bizai-intelligent-actions/

# Update homepage Elementor button href:
- href="https://fisent.com/insights/fisent-bizai-adds-intelligent-actions-to-further-accelerate-genai-business-process-automation/"
+ href="https://fisent.com/bizai-intelligent-actions/"`,
  },
  {
    id: 'AUD-02',
    severity: 'HIGH',
    category: 'Broken Video Embed',
    title: 'Malformed double-URL Vimeo iframe with truncated privacy hash on BizAI Studio pages',
    live_url: 'https://fisent.com/bizai-studio/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'Both /bizai-studio/ and /bizai-studio-enterprise-content-automation-platform/ render a 0x0 broken iframe with src="https://player.vimeo.com/video/https://vimeo.com/1184886540/4342942b0?title=0&byline=0&portrait=0" (full Vimeo URL pasted into a numeric video ID slot, plus the trailing "e" truncated from privacy hash 4342942b0e).',
    customer_impact: 'Fires failed cross-origin player requests and breaks the first video container on Fisent flagship BizAI Studio landing pages.',
    drop_in_fix_title: 'Valid Vimeo Player Embed HTML',
    drop_in_fix_code: `<!-- Remove broken 0x0 WPBakery/Elementor iframe and keep canonical privacy hash 4342942b0e -->
<iframe
  src="https://player.vimeo.com/video/1184886540?h=4342942b0e&title=0&byline=0&portrait=0&dnt=1"
  title="Introducing Fisent BizAI Studio"
  width="1140"
  height="641"
  frameborder="0"
  allow="autoplay; fullscreen; picture-in-picture"
  allowfullscreen
></iframe>`,
  },
  {
    id: 'AUD-03',
    severity: 'HIGH',
    category: 'Broken Video Embed',
    title: 'Empty YouTube video ID iframe on PegaWorld 2026 Westinghouse case study page',
    live_url: 'https://fisent.com/pegaworld-2026-click-ship-done-westinghouse-accelerates-orders-with-pega-fisent-bizai/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'DOM inspection reveals <iframe src="https://www.youtube.com/embed/?wmode=transparent"> (width: 0, height: 0) with an empty YouTube video ID.',
    customer_impact: 'Prospects reading the flagship Westinghouse nuclear order automation story see no playable PegaWorld 2026 session video.',
    drop_in_fix_title: 'Embed Valid Video ID or Link Official PegaWorld 2026 Replay',
    drop_in_fix_code: `<!-- Option A: Populate valid YouTube video ID -->
<iframe
  src="https://www.youtube.com/embed/4nduLlJ4doA?rel=0"
  title="Fisent BizAI Studio & Westinghouse PegaWorld 2026"
  width="1140"
  height="641"
  frameborder="0"
  allowfullscreen
></iframe>

<!-- Option B: Direct link to Pega official session replay + transcript -->
<a href="https://www.pega.com/insights/resources/pegaworld-2026-click-ship-done-westinghouse-accelerates-orders-pega-ai" rel="noopener">
  Watch the PegaWorld 2026 Westinghouse + Fisent Session Replay
</a>`,
  },
  {
    id: 'AUD-04',
    severity: 'HIGH',
    category: 'Content Bug',
    title: 'Healthcare "caregiver invoices" copy pasted onto Mortgage Loan Estimate and AEGIS Endorsement pages',
    live_url: 'https://fisent.com/bizai-use-case-loan-estimate-package-automation/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'On /bizai-use-case-loan-estimate-package-automation/, the "Fisent BizAI Solution" section immediately beneath "build accurate, compliant Loan Estimates at scale" reads: "Fisent BizAI automates the ingestion, review, and processing of all caregiver invoices." Similarly, /bizai-use-case-a-processing-automation/ (AEGIS London policy endorsement) routes "Non-compliant, duplicate, or unsupported invoices" to compliance.',
    customer_impact: 'Mortgage lending and Lloyd insurance buyers reviewing vertical use-case pages encounter healthcare billing copy mid-page.',
    drop_in_fix_title: 'Corrected Vertical Solution Copy for Loan Estimate & Policy Endorsements',
    drop_in_fix_code: `# /bizai-use-case-loan-estimate-package-automation/ (Fisent BizAI Solution)
- Fisent BizAI automates the ingestion, review, and processing of all caregiver invoices.
+ Fisent BizAI automates the ingestion, splitting, extraction, and TRID compliance validation of residential mortgage Loan Estimate packages across broker, title, and investor documents.

# /bizai-use-case-a-processing-automation/ (Key Benefits bullet 4)
- Non-compliant, duplicate, or unsupported invoices are routed directly to the compliance team with highlighted discrepancies.
+ Out-of-authority, duplicate, or non-compliant mid-term policy endorsements are routed directly to underwriting specialists in Pega with cited clause discrepancies.`,
  },
  {
    id: 'AUD-05',
    severity: 'MEDIUM',
    category: 'Content Bug',
    title: 'Inverted hallucination claim ("unapparelled accuracy or hallucinations") and typo on /faq/',
    live_url: 'https://fisent.com/faq/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'Expanding the first FAQ accordion ("How does Fisent mitigate hallucinations and ensure response accuracy?") prints: "Fisent BizAI provides unapparelled accuracy or hallucinations by applying a variety of implementation techniques..." and later refers to GEF as a "testing harnass".',
    customer_impact: 'The phrasing accidentally says BizAI "provides ... hallucinations" on the exact FAQ meant to reassure regulated financial buyers about accuracy.',
    drop_in_fix_title: 'Corrected FAQ Copy',
    drop_in_fix_code: `- Fisent BizAI provides unapparelled accuracy or hallucinations by applying a variety of implementation techniques and design controls...
+ Fisent BizAI delivers high accuracy while mitigating hallucinations by applying structured implementation controls, multi-model confidence scoring, and empirical GEF evaluation...

- Fisent's proprietary "GenAI Efficacy Framework" is a testing harnass...
+ Fisent's proprietary "GenAI Efficacy Framework" (GEF) is a testing harness...`,
  },
  {
    id: 'AUD-06',
    severity: 'MEDIUM',
    category: 'Metadata & SEO',
    title: 'Concatenated customer <title>, generic og:title ("What does Fisent do?"), and invalid video-sitemap.xml',
    live_url: 'https://fisent.com/connection-case-study/',
    reproduced_on: '2026-12-22',
    observed_evidence: '/connection-case-study/ <title> appends Orco Group headline onto Connection ("...Fisent Technologies Inc. Orco Group Adopts GenAI..."); /bizai-studio/ sets og:title="What does Fisent do?"; /video-sitemap.xml uses https://fisent.com (HTML page) as <video:thumbnail_loc> and jams a raw Vimeo share URL directly into <video:description>.',
    customer_impact: 'LinkedIn, Slack, and Google Search previews show mismatched customer names and broken video rich-result metadata.',
    drop_in_fix_title: 'Clean Yoast SEO & Video Sitemap Entries',
    drop_in_fix_code: `<!-- /connection-case-study/ -->
<title>Connection Automates Purchase Order Matching with Fisent BizAI - Fisent Technologies</title>

<!-- /bizai-studio/ -->
<meta property="og:title" content="Fisent BizAI Studio — Enterprise Content Automation Command Center" />

<!-- /video-sitemap.xml -->
<video:thumbnail_loc>https://fisent.com/wp-content/uploads/2026/05/bizai-studio-thumb.jpg</video:thumbnail_loc>
<video:description>Fisent BizAI Studio enables enterprise teams to design, test, evaluate, and promote agentic content workflows.</video:description>`,
  },
  {
    id: 'AUD-07',
    severity: 'MEDIUM',
    category: 'Theme & Security',
    title: 'Startit WordPress theme demo links/logo hotlinked on homepage and #new_tab fragment leakage',
    live_url: 'https://fisent.com/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'The homepage side-area DOM links to https://startit.qodeinteractive.com/elementor/ and hotlinks https://startit.qodeinteractive.com/elementor/wp-content/uploads/2015/10/logo-sidearea.png. External links across navigation/footer append literal #new_tab fragments (e.g., aws.amazon.com/.../#new_tab).',
    customer_impact: 'Loads an external 2015 third-party theme asset on every homepage visit and pollutes outbound URLs with plugin fragments.',
    drop_in_fix_title: 'Remove Demo Side-Area Widget & Replace #new_tab with target="_blank"',
    drop_in_fix_code: `<!-- Remove Qode Startit demo side-area widget in Appearance -> Widgets -> Side Area -->
<!-- Replace Page Links To "#new_tab" URL hack with standard anchor attributes -->
- <a href="https://aws.amazon.com/blogs/apn/automating-compliance-testing-with-fisent-bizai-on-pega-and-amazon-bedrock/#new_tab">
+ <a href="https://aws.amazon.com/blogs/apn/automating-compliance-testing-with-fisent-bizai-on-pega-and-amazon-bedrock/" target="_blank" rel="noopener noreferrer">`,
  },
  {
    id: 'AUD-08',
    severity: 'MEDIUM',
    category: 'Theme & Security',
    title: 'Wildcard CSP, incomplete HSTS, publicly readable /wp-json/, stale 2025 footer & 2021 privacy notice',
    live_url: 'https://fisent.com/privacy-notice/',
    reproduced_on: '2026-12-22',
    observed_evidence: 'HTTP response returns Content-Security-Policy: default-src * \'unsafe-inline\' \'unsafe-eval\' data: blob:; and Strict-Transport-Security: max-age=31536000; (missing includeSubDomains). /wp-json/ (469 KB) remains HTTP 200 despite robots.txt Disallow. Footer displays Copyright © 2025, and /privacy-notice/ is last updated March 11, 2021 referencing http://www.fisent.com.',
    customer_impact: 'Bank and insurer infosec reviewers auditing fisent.com alongside trust.fisent.com flag wildcard CSP headers and a 5-year-old privacy policy.',
    drop_in_fix_title: 'Cloudflare Transform Rule Hardened Headers',
    drop_in_fix_code: `# Cloudflare Response Header Transform Rule for fisent.com
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Content-Security-Policy: default-src 'self'; script-src 'self' https://www.googletagmanager.com https://challenges.cloudflare.com; frame-src 'self' https://player.vimeo.com https://www.youtube.com https://challenges.cloudflare.com; img-src 'self' data: https://fisent.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com;`,
  },
];
